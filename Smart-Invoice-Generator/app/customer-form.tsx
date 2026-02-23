import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  Pressable,
  Platform,
  Alert,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { Customer, generateId, validateGSTIN } from "@/lib/gst-utils";
import { getCustomerById, saveCustomer } from "@/lib/invoice-storage";

export default function CustomerFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const isEdit = !!id;

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [gstinError, setGstinError] = useState("");

  useEffect(() => {
    if (id) {
      getCustomerById(id).then((c) => {
        if (c) {
          setName(c.name);
          setMobile(c.mobile);
          setGstin(c.gstin);
          setAddress(c.address);
          setEmail(c.email);
        }
      });
    }
  }, [id]);

  const handleSave = async () => {
    if (!name.trim()) {
      if (Platform.OS === "web") alert("Please enter customer name");
      else Alert.alert("Required", "Please enter customer name");
      return;
    }
    if (gstin && !validateGSTIN(gstin)) {
      setGstinError("Invalid GSTIN format");
      return;
    }
    setGstinError("");

    const customer: Customer = {
      id: id || generateId(),
      name: name.trim(),
      mobile: mobile.trim(),
      gstin: gstin.trim().toUpperCase(),
      address: address.trim(),
      email: email.trim(),
      createdAt: new Date().toISOString(),
    };

    await saveCustomer(customer);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + 8 + webTopInset }]}>
          <Pressable onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </Pressable>
          <Text style={styles.headerTitle}>{isEdit ? "Edit Customer" : "New Customer"}</Text>
          <Pressable onPress={handleSave} style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]}>
            <Ionicons name="checkmark" size={20} color={Colors.white} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.section}>
            <Text style={styles.label}>Customer Name *</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter name" placeholderTextColor={Colors.textMuted} />

            <Text style={styles.label}>Mobile Number</Text>
            <TextInput style={styles.input} value={mobile} onChangeText={setMobile} placeholder="Mobile number" keyboardType="phone-pad" placeholderTextColor={Colors.textMuted} />

            <Text style={styles.label}>Email</Text>
            <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email address" keyboardType="email-address" autoCapitalize="none" placeholderTextColor={Colors.textMuted} />

            <Text style={styles.label}>GSTIN</Text>
            <TextInput style={[styles.input, gstinError ? styles.inputError : null]} value={gstin} onChangeText={(v) => { setGstin(v); setGstinError(""); }} placeholder="e.g. 24AABCU9603R1ZM" autoCapitalize="characters" placeholderTextColor={Colors.textMuted} />
            {gstinError ? <Text style={styles.errorText}>{gstinError}</Text> : null}

            <Text style={styles.label}>Address</Text>
            <TextInput style={[styles.input, styles.multiline]} value={address} onChangeText={setAddress} placeholder="Customer address" multiline numberOfLines={3} placeholderTextColor={Colors.textMuted} />
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primary, paddingBottom: 14, paddingHorizontal: 16,
    flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between",
    borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
  },
  headerTitle: {
    fontFamily: "DMSans_700Bold", fontSize: 18, color: Colors.white, flex: 1, textAlign: "center",
  },
  saveBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  scrollContent: { padding: 16 },
  section: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  label: {
    fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.textSecondary,
    marginBottom: 4, marginTop: 12,
  },
  input: {
    backgroundColor: Colors.surfaceAlt, borderRadius: 10, paddingHorizontal: 14,
    paddingVertical: 12, fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.text,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  inputError: { borderColor: Colors.error },
  multiline: { minHeight: 80, textAlignVertical: "top" as const },
  errorText: { fontFamily: "DMSans_400Regular", fontSize: 12, color: Colors.error, marginTop: 4 },
});
