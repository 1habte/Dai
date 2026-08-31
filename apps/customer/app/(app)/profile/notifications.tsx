import { useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ScreenHeader } from "../../../components/ScreenHeader";

const COLORS = {
  navy: "#031B35",
  amber: "#FE5601",
  slate: "#6D7278",
  white: "#FFFFFF",
  bg: "#F6F7F9",
  border: "#E4E7EB",
};

const STORAGE_KEY = "runnr:notification-prefs";

type Prefs = { orderUpdates: boolean; promotions: boolean };
const DEFAULT_PREFS: Prefs = { orderUpdates: true, promotions: false };

export default function NotificationsScreen() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) setPrefs(JSON.parse(raw));
      setLoaded(true);
    });
  }, []);

  function update(key: keyof Prefs, value: boolean) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Notifications" />

      {loaded && (
        <View style={styles.body}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Order updates</Text>
              <Text style={styles.rowHint}>Status changes on your requests</Text>
            </View>
            <Switch
              value={prefs.orderUpdates}
              onValueChange={(v) => update("orderUpdates", v)}
              trackColor={{ true: COLORS.amber }}
            />
          </View>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Promotions</Text>
              <Text style={styles.rowHint}>Occasional offers and news</Text>
            </View>
            <Switch
              value={prefs.promotions}
              onValueChange={(v) => update("promotions", v)}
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
  rowLabel: { color: COLORS.navy, fontSize: 14, fontWeight: "600", marginBottom: 2 },
  rowHint: { color: COLORS.slate, fontSize: 12 },
});
