import { useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { COLORS } from "../lib/theme";
import { LoadingDots } from "../components/LoadingDots";

// Reached via runnr://payment-return — the fallback redirect inside the
// backend's payment-return HTML page (see PublicTrackingController) for
// when expo-web-browser's openAuthSessionAsync didn't intercept the
// checkout's navigation itself (e.g. Chapa's page bounced out to the full
// external browser for an OTP/bank step, which can escape the in-app
// session). Before this existed, landing here with no matching route at
// all showed Expo Router's raw "Unmatched Route" screen.
//
// Doesn't verify anything itself — whichever screen actually started the
// checkout may still be waiting on its own openAuthSessionAsync promise,
// and Home's active-errand poll / Wallet's focus effect already re-verify
// independently of that, so this just needs to land somewhere real.
export default function PaymentReturnScreen() {
  useEffect(() => {
    router.replace("/");
  }, []);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg }}>
      <LoadingDots />
    </View>
  );
}
