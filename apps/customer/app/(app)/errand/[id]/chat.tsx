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
import { useLocalSearchParams } from "expo-router";
import { SOCKET_EVENTS, type ChatMessage } from "@runnr/types";
import { useSession } from "../../../../context/session";
import { getErrand } from "../../../../lib/errands";
import { getSocket } from "../../../../lib/socket";
import { LoadingDots } from "../../../../components/LoadingDots";
import { ScreenHeader } from "../../../../components/ScreenHeader";
import { friendlyErrorMessage } from "../../../../lib/errorMessage";

interface Message {
  id: string;
  senderRole: "customer" | "runner";
  text: string;
  sentAt: string;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function ChatScreen() {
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
            .map((m) => ({ id: m.id, senderRole: m.senderRole, text: m.text!, sentAt: m.sentAt })),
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

    function onMessage(message: ChatMessage) {
      if (message.errandId !== id || !message.text) return;
      setMessages((prev) =>
        prev.some((m) => m.id === message.id)
          ? prev
          : [...prev, { id: message.id, senderRole: message.senderRole, text: message.text!, sentAt: message.sentAt }],
      );
    }
    socket.on(SOCKET_EVENTS.CHAT_MESSAGE, onMessage);

    return () => {
      socket.off(SOCKET_EVENTS.CHAT_MESSAGE, onMessage);
    };
  }, [id]);

  const send = useCallback(() => {
    const text = draft.trim();
    if (!text) return;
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
      <ScreenHeader title={envoyName ? `Chat with ${envoyName}` : "Chat"} />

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
                <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>{formatTime(item.sentAt)}</Text>
              </View>
            );
          }}
        />
      )}

      <View style={styles.inputRow}>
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
  bubbleTime: { color: COLORS.muted, fontSize: 10, marginTop: 4, marginLeft: 4 },
  bubbleTimeMine: { marginLeft: 0, marginRight: 4 },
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
