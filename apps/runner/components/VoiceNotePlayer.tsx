import { COLORS, RADIUS } from "../lib/theme";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useTranslation } from "react-i18next";

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// A customer's voice note, attached to an errand's inputs instead of typed
// text (see new-errand.tsx's voice recorder) — the only place a runner can
// actually listen to it, since the compact list cards just show a label.
export function VoiceNotePlayer({ uri }: { uri: string }) {
  const { t } = useTranslation();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  async function toggle() {
    if (status.playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.05)) {
      await player.seekTo(0);
    }
    player.play();
  }

  return (
    <Pressable style={styles.row} onPress={toggle}>
      <View style={styles.playBtn}>
        <Ionicons name={status.playing ? "pause" : "play"} size={13} color={COLORS.white} />
      </View>
      <Text style={styles.label}>
        {t("activeJob.voiceNote")} · {formatDuration(status.duration)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  playBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { color: COLORS.navy, fontSize: 12.5 },
});
