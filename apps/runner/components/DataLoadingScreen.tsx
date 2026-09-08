import { StyleSheet, View } from "react-native";
import { LoadingDots } from "./LoadingDots";

// Shown after the brand splash finishes but the session/profile fetch is
// still in flight (a cold backend instance can take up to ~50s) — a plain
// centered loader instead of piling a second loading state onto the splash.
export function DataLoadingScreen() {
  return (
    <View style={styles.container}>
      <LoadingDots />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FDF8F0",
    alignItems: "center",
    justifyContent: "center",
  },
});
