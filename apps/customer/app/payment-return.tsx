import { useEffect } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { COLORS } from "../lib/theme";
import { LoadingDots } from "../components/LoadingDots";

// Reached via runnr://payment-return — the fallback redirect inside the
// backend's payment-return HTML page (see PublicTrackingController) for
// when expo-web-browser's openAuthSessionAsync didn't intercept the
// checkout's navigation itself (e.g. Chapa's page bounced out to the full
// external browser for an OTP/bank step, which can escape the in-app
// session). Before this existed, landing here with no matching route at
// all showed Expo Router's raw "Unmatched Route" screen, and before THAT
// was fixed, this unconditionally went to Home regardless of where the
// checkout actually started — so a wallet top-up landed you on Home with
// no feedback at all instead of back on Wallet.
//
// Doesn't verify anything itself — whichever screen actually started the
// checkout may still be waiting on its own openAuthSessionAsync promise,
// and Home's active-errand poll / Wallet's own focus effect already
// re-verify independently of that, so this just needs to land somewhere
// real and let that screen's own logic take it from there.
export default function PaymentReturnScreen() {
  const { flow } = useLocalSearchParams<{ flow?: string }>();

  useEffect(() => {
    router.replace(flow === "topup" ? { pathname: "/wallet", params: { justToppedUp: "1" } } : "/");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg }}>
      <LoadingDots />
    </View>
  );
}
