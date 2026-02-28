import React, { useCallback, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
  Platform,
  Alert,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as DocumentPicker from "expo-document-picker";
import * as XLSX from "xlsx";
import Colors from "@/constants/colors";
import { Customer, generateId } from "@/lib/gst-utils";
import { getCustomers, deleteCustomer, saveCustomer } from "@/lib/invoice-storage";

export default function CustomersScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    const data = await getCustomers();
    setCustomers(data);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleImportExcel = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
      });

      if (result.canceled) return;

      setImporting(true);
      const file = result.assets[0];
      
      let data: any;
      if (Platform.OS === "web") {
        const response = await fetch(file.uri);
        const blob = await response.blob();
        const reader = new FileReader();
        data = await new Promise((resolve) => {
          reader.onload = (e) => resolve(e.target?.result);
          reader.readAsArrayBuffer(blob);
        });
      } else {
        const response = await fetch(file.uri);
        const arrayBuffer = await response.arrayBuffer();
        data = arrayBuffer;
      }

      const workbook = XLSX.read(data, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

      let count = 0;
      for (const row of jsonData) {
        // Strict mapping based on Screenshot: BUSINESS NAME, BUSINESS ADDRESS, CONTACT NUMBER, GST NO
        const name = row["BUSINESS NAME"] || row["Business Name"] || row["business name"] || row.Name || row.name;
        if (!name) continue;

        const customer: Customer = {
          id: generateId(),
          name: String(name).trim(),
          mobile: String(row["CONTACT NUMBER"] || row["Contact Number"] || row["contact number"] || row.Mobile || row.mobile || "").trim(),
          gstin: String(row["GST NO"] || row["GST No"] || row["gst no"] || row.GSTIN || row.gstin || "").trim(),
          address: String(row["BUSINESS ADDRESS"] || row["Business Address"] || row["business address"] || row.Address || row.address || "").trim(),
          email: "",
          createdAt: new Date().toISOString(),
        };
        await saveCustomer(customer);
        count++;
      }

      await load();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Import Successful", `Imported ${count} customers.`);
    } catch (error) {
      console.error("Excel import error:", error);
      Alert.alert("Import Failed", "Could not process the Excel file. Please check the format.");
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = (c: Customer) => {
    if (Platform.OS === "web") {
      if (confirm(`Delete ${c.name}?`)) deleteCustomer(c.id).then(load);
      return;
    }
    Alert.alert("Delete Customer", `Delete ${c.name}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteCustomer(c.id).then(load) },
    ]);
  };

  const filtered = customers.filter(
    (c) => !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.mobile.includes(search)
  );

  const renderItem = ({ item }: { item: Customer }) => (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push({ pathname: "/customer-form", params: { id: item.id } });
      }}
      onLongPress={() => handleDelete(item)}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
        {item.mobile ? <Text style={styles.cardSub}>{item.mobile}</Text> : null}
        {item.gstin ? <Text style={styles.cardGstin}>GSTIN: {item.gstin}</Text> : null}
      </View>
      <Pressable 
        onPress={() => handleDelete(item)}
        style={({ pressed }) => [{ padding: 8 }, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="trash-outline" size={20} color={Colors.error} />
      </Pressable>
      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 + webTopInset }]}>
        <Text style={styles.headerTitle}>Customers</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={handleImportExcel}
            disabled={importing}
            style={({ pressed }) => [styles.importBtn, pressed && { opacity: 0.85 }]}
          >
            {importing ? <ActivityIndicator size="small" color={Colors.white} /> : <Ionicons name="cloud-upload" size={18} color={Colors.white} />}
          </Pressable>
          <Pressable
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/customer-form"); }}
            style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="person-add" size={18} color={Colors.white} />
          </Pressable>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search customers"
          placeholderTextColor={Colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
          </Pressable>
        )}
      </View>

      {filtered.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="people-outline" size={48} color={Colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>{search ? "No results" : "No customers yet"}</Text>
          <Text style={styles.emptySubtitle}>
            {search ? "Try a different search term" : "Add your first customer to get started"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primary,
    paddingBottom: 18,
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTitle: { fontFamily: "DMSans_700Bold", fontSize: 24, color: Colors.white },
  headerActions: { flexDirection: "row", gap: 8 },
  importBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center", justifyContent: "center",
  },
  addBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: Colors.surface, marginHorizontal: 16, marginTop: 14,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10,
    gap: 10, borderWidth: 1, borderColor: Colors.borderLight,
  },
  searchInput: {
    flex: 1, fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.text, padding: 0,
  },
  list: { padding: 16, gap: 8 },
  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 14,
    flexDirection: "row", alignItems: "center", gap: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.primaryLight + "20",
    alignItems: "center", justifyContent: "center",
  },
  avatarText: { fontFamily: "DMSans_700Bold", fontSize: 18, color: Colors.primary },
  cardContent: { flex: 1 },
  cardName: { fontFamily: "DMSans_600SemiBold", fontSize: 15, color: Colors.text },
  cardSub: { fontFamily: "DMSans_400Regular", fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  cardGstin: { fontFamily: "DMSans_400Regular", fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  emptyState: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 40 },
  emptyIconWrap: {
    width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.surfaceAlt,
    alignItems: "center", justifyContent: "center", marginBottom: 16,
  },
  emptyTitle: { fontFamily: "DMSans_700Bold", fontSize: 18, color: Colors.text, marginBottom: 8 },
  emptySubtitle: {
    fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.textSecondary,
    textAlign: "center", lineHeight: 20,
  },
});
