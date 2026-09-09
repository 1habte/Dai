import { COLORS, RADIUS, SHADOW, FONT } from "../../../../lib/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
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
import { SOCKET_EVENTS, type ChatMessage, type ChatReadUpdate } from "@runnr/types";
import { useSession } from "../../../../context/session";
import { getErrand } from "../../../../lib/errands";
import { getSocket } from "../../../../lib/socket";
import { LoadingDots } from "../../../../components/LoadingDots";
import { friendlyErrorMessage } from "../../../../lib/errorMessage";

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
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const [envoyName, setEnvoyName] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    (async () => {
      try {
        setError(null);
        const errand = await getErrand(id);
        setEnvoyName(errand.runner?.user.fullName ?? "Your envoy");
        setMessages(
          errand.chatMessages
            .filter((m) => m.text)
            .map((m) => ({
              id: m.id,
              senderRole: m.senderRole,
              text: m.text!,
              sentAt: m.sentAt,
              read: m.readAt != null,
            })),
        );
      } catch (err) {
        setError(friendlyErrorMessage(err instanceof Error ? err.message : "Could not load this chat"));
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit("errand:join", id);
    // Marks whatever the envoy has already sent as read — a no-op if
    // there's nothing unread — so their bubbles flip to a double tick.
    socket.emit(SOCKET_EVENTS.CHAT_READ, { errandId: id });

    function onMessage(message: ChatMessage) {
      if (message.errandId !== id || !message.text) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        // The server's echo of a message THIS client just sent — reconcile
        // it into the pending optimistic copy (real id, real timestamp)
        // instead of appending a second bubble for the same text.
        if (message.senderRole === "customer") {
          const pendingIndex = prev.findIndex((m) => m.pending && m.text === message.text);
          if (pendingIndex !== -1) {
            const next = [...prev];
            next[pendingIndex] = {
              id: message.id,
              senderRole: message.senderRole,
              text: message.text!,
              sentAt: message.sentAt,
              read: false,
            };
            return next;
          }
        }
        return [
          ...prev,
          { id: message.id, senderRole: message.senderRole, text: message.text!, sentAt: message.sentAt, read: false },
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

    return () => {
      socket.off(SOCKET_EVENTS.CHAT_MESSAGE, onMessage);
      socket.off(SOCKET_EVENTS.CHAT_READ, onRead);
    };
  }, [id]);

  const send = useCallback(() => {
    const text = draft.trim();
    if (!text) return;
    const tempId = `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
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
    });
    setDraft("");
  }, [draft, id, profile?.id]);

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={[styles.header, { paddingTop: 16 + insets.top }]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={10}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </Pressable>
        <View style={styles.headerTitleRow}>
          <View style={styles.headerAvatar}>
            <Text style={styles.headerAvatarText}>{envoyName?.[0]?.toUpperCase() ?? "R"}</Text>
          </View>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {envoyName ?? "Chat"}
          </Text>
        </View>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <LoadingDots />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={<Text style={styles.emptyText}>Say hello to your envoy.</Text>}
          renderItem={({ item }) => {
            const mine = item.senderRole === "customer";
            return (
              <View style={[styles.bubbleRow, mine && styles.bubbleRowMine]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{item.text}</Text>
                </View>
                <View style={styles.bubbleMetaRow}>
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

      <View style={[styles.inputRow, { paddingBottom: 14 + insets.bottom }]}>
        <TextInput
          style={styles.input}
          placeholder="Type a message"
          placeholderTextColor="#9AA6B2"
          value={draft}
          onChangeText={setDraft}
          multiline
        />
        <Pressable style={[styles.sendButton, !draft.trim() && styles.sendButtonDisabled]} onPress={send} disabled={!draft.trim()}>
          <Ionicons name="send" size={17} color={COLORS.white} />
        </Pressable>
      </View>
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
  headerTitle: { color: COLORS.navy, fontSize: 16, fontFamily: FONT.bold },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  error: { color: COLORS.red, fontSize: 13, textAlign: "center", paddingHorizontal: 30 },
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
  bubbleTheirs: { backgroundColor: COLORS.white, borderBottomLeftRadius: 4 },
  bubbleMine: { backgroundColor: COLORS.amber, borderBottomRightRadius: 4 },
  bubbleText: { color: COLORS.navy, fontSize: 15.5, lineHeight: 21 },
  bubbleTextMine: { color: COLORS.white },
  bubbleMetaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  bubbleTime: { color: COLORS.muted, fontSize: 10 },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    padding: 14,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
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
});
