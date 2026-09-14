import { COLORS, RADIUS, SHADOW, FONT } from "../../../../lib/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { SOCKET_EVENTS, type ChatDeletedUpdate, type ChatMessage, type ChatReadUpdate } from "@runnr/types";
import { useTranslation } from "react-i18next";
import { useSession } from "../../../../context/session";
import { getErrand, uploadChatMedia } from "../../../../lib/errands";
import { getSocket } from "../../../../lib/socket";
import { LoadingDots } from "../../../../components/LoadingDots";
import { ConfirmModal } from "../../../../components/ConfirmModal";
import { MessageActionsModal } from "../../../../components/MessageActionsModal";
import { friendlyErrorMessage } from "../../../../lib/errorMessage";
import { useAppFont } from "../../../../lib/useAppFont";

interface Message {
  id: string;
  senderRole: "customer" | "runner";
  text: string;
  sentAt: string;
  read: boolean;
  // Shown immediately on send rather than waiting for the server's own
  // broadcast to round-trip back — that round trip not always reaching this
  // same socket promptly (or at all, if the room-join raced it) is what
  // made a just-sent message seem to vanish until reconciled below.
  pending?: boolean;
  attachmentType?: "image" | "voice";
  attachmentUrl?: string;
  durationMs?: number;
  // The picked/recorded file's local path — shown immediately so the
  // sender sees their own photo/voice note before the upload finishes.
  localUri?: string;
  uploading?: boolean;
  failed?: boolean;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function VoiceBubble({
  uri,
  durationMs,
  mine,
  uploading,
  onRequestDelete,
}: {
  uri: string | null;
  durationMs: number;
  mine: boolean;
  uploading?: boolean;
  onRequestDelete?: () => void;
}) {
  const player = useAudioPlayer(uri ?? undefined);
  const status = useAudioPlayerStatus(player);
  const totalSeconds = status.duration || durationMs / 1000;
  const progress = totalSeconds ? Math.min(1, status.currentTime / totalSeconds) : 0;

  async function togglePlayback() {
    if (status.playing) {
      player.pause();
      return;
    }
    // Once playback reaches the end, the player's position sticks at the
    // end — calling play() again is a no-op until it's explicitly seeked
    // back to the start, or a second tap never resumes anything.
    if (status.didJustFinish || (totalSeconds > 0 && status.currentTime >= totalSeconds - 0.05)) {
      await player.seekTo(0);
    }
    player.play();
  }

  return (
    // Tapping anywhere on the row EXCEPT the play button itself brings up
    // delete — a single tap, not a long-press, per how this actually reads
    // as "holding" being unresponsive on a phone. The play button is its
    // own nested Pressable, which captures taps landing on it before they
    // reach this outer one.
    <Pressable style={styles.voiceRow} onPress={onRequestDelete} disabled={!onRequestDelete}>
      <Pressable
        style={[styles.voicePlayBtn, mine && styles.voicePlayBtnMine]}
        disabled={!uri}
        onPress={togglePlayback}
        hitSlop={8}
      >
        <Ionicons name={status.playing ? "pause" : "play"} size={13} color={mine ? COLORS.white : COLORS.navy} />
      </Pressable>
      <View style={styles.voiceBarTrack}>
        <View style={[styles.voiceBarFill, mine && styles.voiceBarFillMine, { width: `${progress * 100}%` }]} />
      </View>
      <Text style={[styles.voiceDuration, mine && styles.voiceDurationMine]}>
        {uploading ? "…" : formatDuration(status.playing || status.currentTime > 0 ? status.currentTime : totalSeconds)}
      </Text>
    </Pressable>
  );
}

export default function ChatScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const [envoyName, setEnvoyName] = useState<string | null>(null);
  const [envoyPhotoUrl, setEnvoyPhotoUrl] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionsTarget, setActionsTarget] = useState<{ id: string; text: string; canDelete: boolean } | null>(null);
  const listRef = useRef<FlatList>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);

  const loadChat = useCallback(async () => {
    setLoading(true);
    try {
      setError(null);
      const errand = await getErrand(id);
      setEnvoyName(errand.runner?.user.fullName ?? t("chat.yourEnvoyFallback"));
      setEnvoyPhotoUrl(errand.runner?.user.photoUrl ?? null);
      setMessages(
        errand.chatMessages
          .filter((m) => m.text || m.attachmentUrl)
          .map((m) => ({
            id: m.id,
            senderRole: m.senderRole,
            text: m.text ?? "",
            sentAt: m.sentAt,
            read: m.readAt != null,
            attachmentType: m.attachmentType ?? undefined,
            attachmentUrl: m.attachmentUrl ?? undefined,
            durationMs: m.durationMs ?? undefined,
          })),
      );
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("chat.loadErrorFallback")));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadChat();
  }, [loadChat]);

  // The backend's free-tier host spins down when idle and can take up to a
  // minute to wake back up on the first request after — a bare loading
  // spinner for that whole stretch reads as the chat being permanently
  // stuck, with nothing telling the user it's still actually working.
  const [showColdStartHint, setShowColdStartHint] = useState(false);
  useEffect(() => {
    if (!loading) {
      setShowColdStartHint(false);
      return;
    }
    const timer = setTimeout(() => setShowColdStartHint(true), 5000);
    return () => clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit("errand:join", id);
    // Marks whatever the envoy has already sent as read — a no-op if
    // there's nothing unread — so their bubbles flip to a double tick.
    socket.emit(SOCKET_EVENTS.CHAT_READ, { errandId: id });

    function onMessage(message: ChatMessage) {
      if (message.errandId !== id || (!message.text && !message.attachmentUrl)) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        // The server's echo of a message THIS client just sent — reconcile
        // it into the pending optimistic copy (matched by the clientId this
        // same tab generated) instead of appending a second bubble for it.
        if (message.clientId) {
          const pendingIndex = prev.findIndex((m) => m.id === message.clientId);
          if (pendingIndex !== -1) {
            const next = [...prev];
            next[pendingIndex] = {
              id: message.id,
              senderRole: message.senderRole,
              text: message.text ?? "",
              sentAt: message.sentAt,
              read: false,
              attachmentType: message.attachmentType,
              attachmentUrl: message.attachmentUrl,
              durationMs: message.durationMs,
            };
            return next;
          }
        }
        return [
          ...prev,
          {
            id: message.id,
            senderRole: message.senderRole,
            text: message.text ?? "",
            sentAt: message.sentAt,
            read: false,
            attachmentType: message.attachmentType,
            attachmentUrl: message.attachmentUrl,
            durationMs: message.durationMs,
          },
        ];
      });
      // A message arriving while this screen is open means it was seen the
      // instant it landed — tell the envoy right away instead of waiting
      // for the next mount.
      if (message.senderRole === "runner") socket.emit(SOCKET_EVENTS.CHAT_READ, { errandId: id });
    }
    socket.on(SOCKET_EVENTS.CHAT_MESSAGE, onMessage);

    function onRead(update: ChatReadUpdate) {
      if (update.errandId !== id || update.readerRole !== "runner") return;
      setMessages((prev) => prev.map((m) => (m.senderRole === "customer" ? { ...m, read: true } : m)));
    }
    socket.on(SOCKET_EVENTS.CHAT_READ, onRead);

    function onDeleted(update: ChatDeletedUpdate) {
      if (update.errandId !== id) return;
      setMessages((prev) => prev.filter((m) => m.id !== update.messageId));
    }
    socket.on(SOCKET_EVENTS.CHAT_DELETED, onDeleted);

    return () => {
      socket.off(SOCKET_EVENTS.CHAT_MESSAGE, onMessage);
      socket.off(SOCKET_EVENTS.CHAT_READ, onRead);
      socket.off(SOCKET_EVENTS.CHAT_DELETED, onDeleted);
    };
  }, [id]);

  function deleteMessage(messageId: string) {
    // Optimistic — the CHAT_DELETED broadcast (which also reaches this same
    // socket) would remove it too, but not waiting on that round trip keeps
    // this feeling instant, same as how sending a message shows immediately.
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    getSocket().emit(SOCKET_EVENTS.CHAT_DELETE, { errandId: id, messageId });
  }

  function newTempId() {
    return `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  const send = useCallback(() => {
    const text = draft.trim();
    if (!text) return;
    const tempId = newTempId();
    setMessages((prev) => [
      ...prev,
      { id: tempId, senderRole: "customer", text, sentAt: new Date().toISOString(), read: false, pending: true },
    ]);
    getSocket().emit(SOCKET_EVENTS.CHAT_MESSAGE, {
      errandId: id,
      senderId: profile?.id ?? "",
      senderRole: "customer",
      text,
      id: "",
      sentAt: "",
      clientId: tempId,
    });
    setDraft("");
  }, [draft, id, profile?.id]);

  async function sendAttachment(
    tempId: string,
    localUri: string,
    upload: () => ReturnType<typeof uploadChatMedia>,
    attachmentType: "image" | "voice",
    durationMs?: number,
  ) {
    try {
      const { url } = await upload();
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, uploading: false } : m)));
      getSocket().emit(SOCKET_EVENTS.CHAT_MESSAGE, {
        errandId: id,
        senderId: profile?.id ?? "",
        senderRole: "customer",
        text: "",
        id: "",
        sentAt: "",
        clientId: tempId,
        attachmentUrl: url,
        attachmentType,
        durationMs,
      });
    } catch {
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, uploading: false, failed: true } : m)));
    }
  }

  // Every handler below is wrapped end-to-end — these run straight off a
  // button tap with nothing else catching a rejection, so a permission API
  // failing or the picker throwing would otherwise be an unhandled
  // rejection with no visible error, not just a silently-ignored tap.
  async function pickImage() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(t("chat.photoPermissionError"));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const tempId = newTempId();
      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          senderRole: "customer",
          text: "",
          sentAt: new Date().toISOString(),
          read: false,
          pending: true,
          uploading: true,
          attachmentType: "image",
          localUri: asset.uri,
        },
      ]);
      await sendAttachment(
        tempId,
        asset.uri,
        () =>
          uploadChatMedia(id, asset.uri, asset.mimeType ?? "image/jpeg"),
        "image",
      );
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("chat.pickImageErrorFallback")));
    }
  }

  async function startRecording() {
    try {
      const status = await requestRecordingPermissionsAsync();
      if (!status.granted) {
        setError(t("chat.microphonePermissionError"));
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("chat.startRecordingErrorFallback")));
    }
  }

  async function stopRecordingAndSend() {
    try {
      await recorder.stop();
      const uri = recorder.uri;
      const durationMs = Math.round(recorderState.durationMillis ?? 0);
      if (!uri || durationMs < 500) return;
      const tempId = newTempId();
      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          senderRole: "customer",
          text: "",
          sentAt: new Date().toISOString(),
          read: false,
          pending: true,
          uploading: true,
          attachmentType: "voice",
          localUri: uri,
          durationMs,
        },
      ]);
      await sendAttachment(
        tempId,
        uri,
        () => uploadChatMedia(id, uri, "audio/m4a"),
        "voice",
        durationMs,
      );
    } catch (err) {
      setError(friendlyErrorMessage(err instanceof Error ? err.message : t("chat.sendRecordingErrorFallback")));
    }
  }

  async function cancelRecording() {
    await recorder.stop().catch(() => {});
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <View style={styles.headerTitleRow}>
          <View style={styles.headerAvatar}>
            {envoyPhotoUrl ? (
              <Image source={{ uri: envoyPhotoUrl }} style={styles.headerAvatarImage} />
            ) : (
              envoyName && <Text style={styles.headerAvatarText}>{envoyName[0].toUpperCase()}</Text>
            )}
          </View>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {envoyName ?? ""}
          </Text>
        </View>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
          {showColdStartHint && <Text style={styles.coldStartHint}>{t("chat.coldStartHint")}</Text>}
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={loadChat}>
            <Text style={[styles.retryButtonText, { fontFamily: font("bold") }]}>{t("common.retry")}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <Text style={[styles.emptyText, { fontFamily: font("regular") }]}>
              {t("chat.sayHelloToYourEnvoy")}
            </Text>
          }
          renderItem={({ item }) => {
            const mine = item.senderRole === "customer";
            // A still-optimistic message has no real server id yet (a
            // temp id this client made up) — deleting it before the send
            // round-trip resolves would emit a delete for an id the
            // backend has never heard of.
            const canDelete = mine && !item.pending;
            const requestDelete = () => canDelete && setConfirmDeleteId(item.id);
            return (
              <View style={[styles.bubbleRow, mine && styles.bubbleRowMine]}>
                <View
                  style={[
                    styles.bubble,
                    mine ? styles.bubbleMine : styles.bubbleTheirs,
                    item.attachmentType === "image" && styles.bubbleImageWrap,
                  ]}
                >
                  {item.attachmentType === "image" ? (
                    <Pressable
                      onPress={() => setPreviewUri(item.localUri ?? item.attachmentUrl ?? null)}
                      onLongPress={requestDelete}
                    >
                      <Image source={{ uri: item.localUri ?? item.attachmentUrl }} style={styles.imageBubble} />
                      {item.uploading && (
                        <View style={styles.uploadOverlay}>
                          <LoadingDots size={5} colors={[COLORS.white, COLORS.white, COLORS.white]} />
                        </View>
                      )}
                    </Pressable>
                  ) : item.attachmentType === "voice" ? (
                    <VoiceBubble
                      uri={item.localUri ?? item.attachmentUrl ?? null}
                      durationMs={item.durationMs ?? 0}
                      mine={mine}
                      uploading={item.uploading}
                      onRequestDelete={canDelete ? requestDelete : undefined}
                    />
                  ) : (
                    <Pressable onPress={() => setActionsTarget({ id: item.id, text: item.text, canDelete })}>
                      <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{item.text}</Text>
                    </Pressable>
                  )}
                </View>
                <View style={styles.bubbleMetaRow}>
                  {item.failed && <Text style={styles.failedText}>Failed to send</Text>}
                  <Text style={styles.bubbleTime}>{formatTime(item.sentAt)}</Text>
                  {mine && (
                    <Ionicons
                      name={item.read ? "checkmark-done" : "checkmark"}
                      size={14}
                      color={item.read ? COLORS.amber : COLORS.muted}
                    />
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      {recorderState.isRecording ? (
        <View style={[styles.inputRow, { paddingBottom: 14 + insets.bottom }]}>
          <View style={styles.recordingRow}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>
              {t("chat.recording", { time: formatDuration((recorderState.durationMillis ?? 0) / 1000) })}
            </Text>
          </View>
          <Pressable style={styles.recordingCancel} onPress={cancelRecording} hitSlop={10}>
            <Ionicons name="trash-outline" size={18} color={COLORS.slate} />
          </Pressable>
          <Pressable style={styles.sendButton} onPress={stopRecordingAndSend}>
            <Ionicons name="send" size={17} color={COLORS.white} />
          </Pressable>
        </View>
      ) : (
        <View style={[styles.inputRow, { paddingBottom: 14 + insets.bottom }]}>
          <TextInput
            style={[styles.input, { fontFamily: font("regular") }]}
            placeholder={t("chat.typeAMessage")}
            placeholderTextColor="#9AA6B2"
            value={draft}
            onChangeText={setDraft}
            multiline
          />
          {!draft.trim() && (
            <Pressable style={styles.iconButton} onPress={pickImage} hitSlop={8}>
              <Ionicons name="attach" size={22} color={COLORS.slate} />
            </Pressable>
          )}
          {draft.trim() ? (
            <Pressable style={styles.sendButton} onPress={send}>
              <Ionicons name="send" size={17} color={COLORS.white} />
            </Pressable>
          ) : (
            <Pressable style={styles.sendButton} onPress={startRecording}>
              <Ionicons name="mic" size={18} color={COLORS.white} />
            </Pressable>
          )}
        </View>
      )}

      <Modal visible={previewUri != null} transparent animationType="fade" onRequestClose={() => setPreviewUri(null)}>
        <Pressable style={styles.previewBackdrop} onPress={() => setPreviewUri(null)}>
          {previewUri && <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" />}
        </Pressable>
      </Modal>

      <MessageActionsModal
        visible={actionsTarget != null}
        canCopy={!!actionsTarget?.text}
        canDelete={!!actionsTarget?.canDelete}
        copyLabel={t("chat.copy")}
        deleteLabel={t("chat.delete")}
        onCopy={() => {
          if (actionsTarget) Clipboard.setStringAsync(actionsTarget.text);
          setActionsTarget(null);
        }}
        onDelete={() => {
          if (actionsTarget) setConfirmDeleteId(actionsTarget.id);
          setActionsTarget(null);
        }}
        onClose={() => setActionsTarget(null)}
      />

      <ConfirmModal
        visible={confirmDeleteId != null}
        icon="trash-outline"
        title={t("chat.deleteConfirmTitle")}
        message={t("chat.deleteConfirmMessage")}
        confirmLabel={t("chat.delete")}
        danger
        onConfirm={() => {
          if (confirmDeleteId) deleteMessage(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitleRow: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  headerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatarText: { color: COLORS.white, fontSize: 12.5, fontFamily: FONT.extrabold },
  headerAvatarImage: { width: 28, height: 28, borderRadius: 14 },
  headerTitle: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.bold },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  error: { color: COLORS.red, fontSize: 13, textAlign: "center", paddingHorizontal: 30 },
  coldStartHint: {
    color: COLORS.slate,
    fontSize: 12.5,
    textAlign: "center",
    paddingHorizontal: 30,
    marginTop: 14,
  },
  retryButton: {
    marginTop: 18,
    backgroundColor: COLORS.amber,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  retryButtonText: { color: COLORS.white, fontSize: 13.5, fontFamily: FONT.bold },
  list: { padding: 16, flexGrow: 1 },
  emptyText: { color: COLORS.muted, fontSize: 13, textAlign: "center", marginTop: 40 },
  bubbleRow: { marginBottom: 12, maxWidth: "78%", alignSelf: "flex-start" },
  bubbleRowMine: { alignSelf: "flex-end", alignItems: "flex-end" },
  bubble: {
    borderRadius: RADIUS.lg,
    paddingVertical: 10,
    paddingHorizontal: 14,
    ...SHADOW.card,
  },
  bubbleImageWrap: { padding: 4 },
  bubbleTheirs: { backgroundColor: COLORS.white, borderBottomLeftRadius: 4 },
  bubbleMine: { backgroundColor: COLORS.amber, borderBottomRightRadius: 4 },
  bubbleText: { color: COLORS.navy, fontSize: 15.5, lineHeight: 21 },
  bubbleTextMine: { color: COLORS.white },
  bubbleMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  bubbleTime: { color: COLORS.muted, fontSize: 10 },
  failedText: { color: COLORS.red, fontSize: 10, fontFamily: FONT.bold, marginRight: 2 },
  imageBubble: { width: 200, height: 200, borderRadius: 14 },
  uploadOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 14,
    backgroundColor: "rgba(24,24,24,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  voiceRow: { flexDirection: "row", alignItems: "center", gap: 8, width: 170, paddingVertical: 2 },
  voicePlayBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  voicePlayBtnMine: { backgroundColor: "rgba(255,255,255,0.25)" },
  voiceBarTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: COLORS.border, overflow: "hidden" },
  voiceBarFill: { height: 3, borderRadius: 2, backgroundColor: COLORS.amber },
  voiceBarFillMine: { backgroundColor: COLORS.white },
  voiceDuration: { color: COLORS.slate, fontSize: 11 },
  voiceDurationMine: { color: "rgba(255,255,255,0.9)" },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    padding: 14,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  iconButton: { paddingVertical: 9, paddingHorizontal: 2 },
  input: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 16,
    color: COLORS.navy,
    fontSize: 15.5,
    maxHeight: 100,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  sendButtonDisabled: { opacity: 0.5 },
  recordingRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 6 },
  recordingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.red },
  recordingText: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.bold },
  recordingCancel: { padding: 8 },
  previewBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.9)", alignItems: "center", justifyContent: "center" },
  previewImage: { width: "100%", height: "80%" },
});
