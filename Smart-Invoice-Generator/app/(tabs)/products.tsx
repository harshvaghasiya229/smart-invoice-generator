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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { Product, formatCurrency } from "@/lib/gst-utils";
import { getProducts, deleteProduct } from "@/lib/invoice-storage";

export default function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const data = await getProducts();
    setProducts(data);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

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
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 + webTopInset }]}>
        <Text style={styles.headerTitle}>Products</Text>
        <Pressable
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/product-form"); }}
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={22} color={Colors.white} />
        </Pressable>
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
