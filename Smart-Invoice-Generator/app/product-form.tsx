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
import { Product, generateId } from "@/lib/gst-utils";
import { getProducts, saveProduct } from "@/lib/invoice-storage";

export default function ProductFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const isEdit = !!id;

  const [name, setName] = useState("");
  const [hsnCode, setHsnCode] = useState("");
  const [price, setPrice] = useState("");
  const [gstSlab, setGstSlab] = useState(12);
  const [unit, setUnit] = useState("Pcs");

  const units = ["Pcs", "Kg", "Ltr", "Mtr", "Box", "Set", "Pair", "Dozen"];

  useEffect(() => {
    if (id) {
      getProducts().then((products) => {
        const p = products.find((pr) => pr.id === id);
        if (p) {
          setName(p.name);
          setHsnCode(p.hsnCode);
          setPrice(p.price);
          setGstSlab(p.gstSlab);
          setUnit(p.unit);
        }
      });
    }
  }, [id]);

  const handleSave = async () => {
    if (!name.trim()) {
      if (Platform.OS === "web") alert("Please enter product name");
      else Alert.alert("Required", "Please enter product name");
      return;
    }

    const product: Product = {
      id: id || generateId(),
      name: name.trim(),
      hsnCode: hsnCode.trim(),
      price: price.trim(),
      gstSlab,
      unit,
      createdAt: new Date().toISOString(),
    };

    await saveProduct(product);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + 8 + webTopInset }]}>
          <Pressable onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </Pressable>
          <Text style={styles.headerTitle}>{isEdit ? "Edit Product" : "New Product"}</Text>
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
            <Text style={styles.label}>Product Name *</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter product name" placeholderTextColor={Colors.textMuted} />

            <Text style={styles.label}>HSN / SAC Code</Text>
            <TextInput style={styles.input} value={hsnCode} onChangeText={setHsnCode} placeholder="e.g. 8471" placeholderTextColor={Colors.textMuted} />

            <View style={styles.row}>
              <View style={styles.halfField}>
                <Text style={styles.label}>Price ({"\u20B9"})</Text>
                <TextInput style={styles.input} value={price} onChangeText={setPrice} placeholder="0.00" keyboardType="decimal-pad" placeholderTextColor={Colors.textMuted} />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.label}>Unit</Text>
                <View style={styles.chipRow}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
                    {units.map((u) => (
                      <Pressable
                        key={u}
                        onPress={() => { setUnit(u); Haptics.selectionAsync(); }}
                        style={[styles.chip, unit === u && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, unit === u && styles.chipTextActive]}>{u}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              </View>
            </View>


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
  row: { flexDirection: "row", gap: 12 },
  halfField: { flex: 1 },
  chipRow: { marginTop: 4 },
  chipScroll: { gap: 6 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8,
    backgroundColor: Colors.surfaceAlt, borderWidth: 1, borderColor: Colors.borderLight,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
});
