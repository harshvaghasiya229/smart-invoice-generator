import React, { useCallback, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { getSettings, saveSettings, AppSettings } from "@/lib/invoice-storage";

function SettingRow({
  icon,
  label,
  value,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.settingRow, pressed && { opacity: 0.9 }]}
      onPress={onPress}
      disabled={!onPress}
    >
      <View style={styles.settingIcon}>
        <Ionicons name={icon} size={18} color={Colors.primary} />
      </View>
      <Text style={styles.settingLabel}>{label}</Text>
      {value ? <Text style={styles.settingValue} numberOfLines={1}>{value}</Text> : null}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} /> : null}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [settings, setSettingsState] = useState<AppSettings>({
    darkMode: false,
    language: "English",
    invoicePrefix: "HE",
    companyName: "HARSH ENTERPRISE",
    companyAddress: "A-7/13, Alok-5, Nirant Cross Road, Vatstral, Ahmedabad - 382418",
    companyGstin: "",
  });
  const [editField, setEditField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const load = useCallback(async () => {
    const s = await getSettings();
    setSettingsState(s);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const startEdit = (field: string, currentValue: string) => {
    setEditField(field);
    setEditValue(currentValue);
  };

  const saveField = async () => {
    if (editField) {
      const updated = { ...settings, [editField]: editValue };
      await saveSettings(updated);
      setSettingsState(updated);
      setEditField(null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const cancelEdit = () => {
    setEditField(null);
    setEditValue("");
  };

  const selectLanguage = () => {
    const langs = ["English", "Hindi", "Gujarati"];
    if (Platform.OS === "web") {
      const choice = prompt("Select language:\n1. English\n2. Hindi\n3. Gujarati", "1");
      if (choice) {
        const idx = parseInt(choice, 10) - 1;
        if (idx >= 0 && idx < langs.length) {
          saveSettings({ language: langs[idx] }).then(load);
        }
      }
      return;
    }
    Alert.alert("Select Language", undefined, [
      ...langs.map((lang) => ({
        text: lang,
        onPress: () => saveSettings({ language: lang }).then(load),
      })),
      { text: "Cancel", style: "cancel" as const },
    ]);
  };

  const fieldLabel = (field: string): string => {
    const map: Record<string, string> = {
      companyName: "Company Name",
      companyAddress: "Company Address",
      companyGstin: "Company GSTIN",
      invoicePrefix: "Invoice Prefix",
    };
    return map[field] || field;
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 + webTopInset }]}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {editField ? (
          <View style={styles.editCard}>
            <Text style={styles.editTitle}>Edit {fieldLabel(editField)}</Text>
            <TextInput
              style={styles.editInput}
              value={editValue}
              onChangeText={setEditValue}
              autoFocus
              multiline={editField === "companyAddress"}
              placeholderTextColor={Colors.textMuted}
            />
            <View style={styles.editActions}>
              <Pressable onPress={cancelEdit} style={styles.editCancelBtn}>
                <Text style={styles.editCancelText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveField} style={styles.editSaveBtn}>
                <Text style={styles.editSaveText}>Save</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Business Details</Text>
        <View style={styles.section}>
          <SettingRow
            icon="business"
            label="Company Name"
            value={settings.companyName}
            onPress={() => startEdit("companyName", settings.companyName)}
          />
          <SettingRow
            icon="location"
            label="Address"
            value={settings.companyAddress.substring(0, 30) + "..."}
            onPress={() => startEdit("companyAddress", settings.companyAddress)}
          />
          <SettingRow
            icon="card"
            label="GSTIN"
            value={settings.companyGstin || "Not set"}
            onPress={() => startEdit("companyGstin", settings.companyGstin)}
          />
          <SettingRow
            icon="pricetag"
            label="Invoice Prefix"
            value={settings.invoicePrefix}
            onPress={() => startEdit("invoicePrefix", settings.invoicePrefix)}
          />
        </View>

        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.section}>
          <SettingRow
            icon="language"
            label="Language"
            value={settings.language}
            onPress={selectLanguage}
          />
        </View>

        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.section}>
          <SettingRow icon="information-circle" label="Version" value="1.0.0" />
          <SettingRow icon="code-slash" label="Developer" value="Harsh Enterprise" />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primary, paddingBottom: 18, paddingHorizontal: 20,
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
  },
  headerTitle: { fontFamily: "DMSans_700Bold", fontSize: 24, color: Colors.white },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  sectionTitle: {
    fontFamily: "DMSans_700Bold", fontSize: 14, color: Colors.textSecondary,
    marginBottom: 8, marginTop: 8, marginLeft: 4, textTransform: "uppercase" as const,
    letterSpacing: 0.5,
  },
  section: {
    backgroundColor: Colors.surface, borderRadius: 16, overflow: "hidden",
    marginBottom: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  settingRow: {
    flexDirection: "row", alignItems: "center", padding: 14, gap: 12,
    borderBottomWidth: 1, borderBottomColor: Colors.borderLight,
  },
  settingIcon: {
    width: 32, height: 32, borderRadius: 8, backgroundColor: Colors.primaryLight + "12",
    alignItems: "center", justifyContent: "center",
  },
  settingLabel: {
    fontFamily: "DMSans_500Medium", fontSize: 14, color: Colors.text, flex: 1,
  },
  settingValue: {
    fontFamily: "DMSans_400Regular", fontSize: 13, color: Colors.textMuted,
    maxWidth: 130, textAlign: "right" as const,
  },
  editCard: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  editTitle: {
    fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.text, marginBottom: 12,
  },
  editInput: {
    backgroundColor: Colors.surfaceAlt, borderRadius: 10, paddingHorizontal: 14,
    paddingVertical: 12, fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.text,
    borderWidth: 1, borderColor: Colors.borderLight, minHeight: 44,
  },
  editActions: {
    flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 12,
  },
  editCancelBtn: {
    paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10,
    backgroundColor: Colors.surfaceAlt,
  },
  editCancelText: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.textSecondary },
  editSaveBtn: {
    paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10,
    backgroundColor: Colors.primary,
  },
  editSaveText: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.white },
});
