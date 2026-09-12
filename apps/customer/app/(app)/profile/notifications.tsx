import { COLORS, RADIUS, SHADOW, FONT } from "../../../lib/theme";
import { useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";
import { ScreenHeader } from "../../../components/ScreenHeader";
import { registerForPushNotifications, unregisterPushNotifications } from "../../../lib/pushNotifications";
import { useAppFont } from "../../../lib/useAppFont";

const STORAGE_KEY = "runnr:notification-prefs";

type Prefs = { orderUpdates: boolean; promotions: boolean };
const DEFAULT_PREFS: Prefs = { orderUpdates: true, promotions: false };

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const font = useAppFont();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);
  const [working, setWorking] = useState(false);
  const [deniedNotice, setDeniedNotice] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) setPrefs(JSON.parse(raw));
      setLoaded(true);
    });
  }, []);

  function savePrefs(next: Prefs) {
    setPrefs(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  async function onToggleOrderUpdates(value: boolean) {
    setDeniedNotice(false);
    setWorking(true);
    try {
      if (value) {
        const token = await registerForPushNotifications();
        if (!token) {
          setDeniedNotice(true);
          return; // leave the switch off — permission wasn't granted
        }
      } else {
        await unregisterPushNotifications();
      }
      savePrefs({ ...prefs, orderUpdates: value });
    } finally {
      setWorking(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title={t("notifications.title")} />

      {loaded && (
        <View style={styles.body}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={[styles.rowLabel, { fontFamily: font("semibold") }]}>{t("notifications.orderUpdates")}</Text>
              <Text style={[styles.rowHint, { fontFamily: font("regular") }]}>
                {t("notifications.orderUpdatesHint")}
              </Text>
            </View>
            <Switch
              value={prefs.orderUpdates}
              onValueChange={onToggleOrderUpdates}
              disabled={working}
              trackColor={{ true: COLORS.amber }}
            />
          </View>
          {deniedNotice && (
            <Text style={[styles.deniedText, { fontFamily: font("regular") }]}>
              {t("notifications.deniedNotice")}
            </Text>
          )}
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={[styles.rowLabel, { fontFamily: font("semibold") }]}>{t("notifications.promotions")}</Text>
              <Text style={[styles.rowHint, { fontFamily: font("regular") }]}>
                {t("notifications.promotionsHint")}
              </Text>
            </View>
            <Switch
              value={prefs.promotions}
              onValueChange={(v) => savePrefs({ ...prefs, promotions: v })}
              trackColor={{ true: COLORS.amber }}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  body: { padding: 20 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  rowText: { flex: 1, marginRight: 12 },
  rowLabel: { color: COLORS.navy, fontSize: 14, fontFamily: FONT.semibold, marginBottom: 2 },
  rowHint: { color: COLORS.slate, fontSize: 12 },
  deniedText: { color: COLORS.red, fontSize: 12, marginTop: -4, marginBottom: 12, lineHeight: 17 },
});
