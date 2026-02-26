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
import { Product, formatCurrency, generateId } from "@/lib/gst-utils";
import { getProducts, deleteProduct, saveProduct } from "@/lib/invoice-storage";

export default function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    const data = await getProducts();
    setProducts(data);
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
        // Product, HSN, Price
        const name = row.Product || row.product || row.Name || row.name;
        if (!name) continue;

        const product: Product = {
          id: generateId(),
          name: String(name),
          price: String(row.Price || row.price || row.Rate || row.rate || "0"),
          hsnCode: String(row.HSN || row.hsn || ""),
          gstSlab: 0,
          unit: "Pcs",
          createdAt: new Date().toISOString(),
        };
        await saveProduct(product);
        count++;
      }

      await load();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Import Successful", `Imported ${count} products.`);
    } catch (error) {
      console.error("Excel import error:", error);
      Alert.alert("Import Failed", "Could not process the Excel file. Please check the format.");
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = (p: Product) => {
    if (Platform.OS === "web") {
      if (confirm(`Delete ${p.name}?`)) deleteProduct(p.id).then(load);
      return;
    }
    Alert.alert("Delete Product", `Delete ${p.name}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteProduct(p.id).then(load) },
    ]);
  };

  const filtered = products.filter(
    (p) => !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.hsnCode.includes(search)
  );

  const renderItem = ({ item }: { item: Product }) => (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push({ pathname: "/product-form", params: { id: item.id } });
      }}
      onLongPress={() => handleDelete(item)}
    >
      <View style={styles.iconWrap}>
        <Ionicons name="cube" size={20} color={Colors.primary} />
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
        <View style={styles.cardRow}>
          {item.hsnCode ? <Text style={styles.cardSub}>HSN: {item.hsnCode}</Text> : null}
          <Text style={styles.cardSub}>GST: {item.gstSlab}%</Text>
          {item.unit ? <Text style={styles.cardSub}>Unit: {item.unit}</Text> : null}
        </View>
      </View>
      <Text style={styles.priceText}>{"\u20B9"}{formatCurrency(parseFloat(item.price) || 0)}</Text>
      <Pressable 
        onPress={() => handleDelete(item)}
        style={({ pressed }) => [{ padding: 8, marginLeft: 8 }, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name="trash-outline" size={20} color={Colors.error} />
      </Pressable>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 + webTopInset }]}>
        <Text style={styles.headerTitle}>Products</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={handleImportExcel}
            disabled={importing}
            style={({ pressed }) => [styles.importBtn, pressed && { opacity: 0.85 }]}
          >
            {importing ? <ActivityIndicator size="small" color={Colors.white} /> : <Ionicons name="cloud-upload" size={18} color={Colors.white} />}
          </Pressable>
          <Pressable
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/product-form"); }}
            style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="add" size={22} color={Colors.white} />
          </Pressable>
        </View>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search products or HSN code"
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
            <Ionicons name="cube-outline" size={48} color={Colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>{search ? "No results" : "No products yet"}</Text>
          <Text style={styles.emptySubtitle}>
            {search ? "Try a different search" : "Add products to quickly add them to invoices"}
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
    backgroundColor: Colors.primary, paddingBottom: 18, paddingHorizontal: 20,
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end",
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
  },
  headerTitle: { fontFamily: "DMSans_700Bold", fontSize: 24, color: Colors.white },
  headerActions: { flexDirection: "row", gap: 8 },
  importBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center", justifyContent: "center",
  },
  addBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.surface,
    marginHorizontal: 16, marginTop: 14, borderRadius: 12, paddingHorizontal: 14,
    paddingVertical: 10, gap: 10, borderWidth: 1, borderColor: Colors.borderLight,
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
  iconWrap: {
    width: 44, height: 44, borderRadius: 12,
    backgroundColor: Colors.primaryLight + "15",
    alignItems: "center", justifyContent: "center",
  },
  cardContent: { flex: 1 },
  cardName: { fontFamily: "DMSans_600SemiBold", fontSize: 15, color: Colors.text },
  cardRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  cardSub: { fontFamily: "DMSans_400Regular", fontSize: 11, color: Colors.textMuted },
  priceText: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.primary },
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
