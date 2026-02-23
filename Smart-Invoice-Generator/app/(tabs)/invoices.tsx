import React, { useCallback, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  Pressable,
  Platform,
  Alert,
  RefreshControl,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import {
  InvoiceData,
  formatCurrency,
  calculateSubtotal,
  calculateGrandTotal,
  PAYMENT_STATUSES,
} from "@/lib/gst-utils";
import { getInvoices, deleteInvoice } from "@/lib/invoice-storage";

export default function InvoicesScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");

  const loadInvoices = useCallback(async () => {
    const data = await getInvoices();
    setInvoices(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadInvoices();
    }, [loadInvoices])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadInvoices();
    setRefreshing(false);
  };

  const handleDelete = (invoice: InvoiceData) => {
    if (Platform.OS === "web") {
      if (confirm(`Delete Invoice #${invoice.invoiceNo}?`)) {
        deleteInvoice(invoice.id).then(loadInvoices);
      }
      return;
    }
    Alert.alert("Delete Invoice", `Delete Invoice #${invoice.invoiceNo}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteInvoice(invoice.id);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          loadInvoices();
        },
      },
    ]);
  };

  const filtered = invoices.filter((inv) => {
    const matchSearch =
      !search ||
      inv.invoiceNo.toLowerCase().includes(search.toLowerCase()) ||
      inv.partyName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "All" || inv.paymentStatus === filterStatus;
    return matchSearch && matchStatus;
  });

  const statusColor = (status: string) => {
    if (status === "Paid") return Colors.success;
    if (status === "Pending") return Colors.warning;
    return "#6366F1";
  };

  const handleEdit = (invoice: InvoiceData) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/create", params: { editId: invoice.id } });
  };

  const renderItem = ({ item }: { item: InvoiceData }) => {
    const subtotal = calculateSubtotal(item.items);
    const grandTotal = calculateGrandTotal(subtotal, item.gstPercentage);
    const itemCount = item.items.filter((i) => i.description.trim()).length;

    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push({ pathname: "/invoice/[id]", params: { id: item.id } });
        }}
        onLongPress={() => handleDelete(item)}
      >
        <View style={styles.cardHeader}>
          <View style={styles.invoiceNumBadge}>
            <Text style={styles.invoiceNumText}>#{item.invoiceNo}</Text>
          </View>
          <View style={styles.cardActions}>
            <Pressable
              onPress={() => handleEdit(item)}
              hitSlop={8}
              style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name="create-outline" size={18} color={Colors.primary} />
            </Pressable>
            <View style={[styles.statusBadge, { backgroundColor: statusColor(item.paymentStatus || "Pending") + "18" }]}>
              <Text style={[styles.statusText, { color: statusColor(item.paymentStatus || "Pending") }]}>
                {item.paymentStatus || "Pending"}
              </Text>
            </View>
          </View>
        </View>
        <Text style={styles.partyName} numberOfLines={1}>
          {item.partyName || "No party name"}
        </Text>
        <View style={styles.cardFooter}>
          <View style={styles.cardMeta}>
            <Text style={styles.metaText}>
              {new Date(item.createdAt).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
              })}
            </Text>
            <View style={styles.dot} />
            <Text style={styles.metaText}>{itemCount} item{itemCount !== 1 ? "s" : ""}</Text>
            <View style={styles.dot} />
            <Text style={styles.metaText}>{item.isInterState ? "IGST" : "GST"}</Text>
          </View>
          <Text style={styles.amountText}>{"\u20B9"}{formatCurrency(grandTotal)}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 + webTopInset }]}>
        <Text style={styles.headerTitle}>Invoices</Text>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push("/create");
          }}
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={22} color={Colors.white} />
        </Pressable>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by invoice # or party name"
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

      <View style={styles.filters}>
        {["All", ...PAYMENT_STATUSES].map((status) => (
          <Pressable
            key={status}
            onPress={() => {
              setFilterStatus(status);
              Haptics.selectionAsync();
            }}
            style={[
              styles.filterChip,
              filterStatus === status && styles.filterChipActive,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                filterStatus === status && styles.filterTextActive,
              ]}
            >
              {status}
            </Text>
          </Pressable>
        ))}
      </View>

      {filtered.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="document-text-outline" size={48} color={Colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>
            {search || filterStatus !== "All" ? "No matching invoices" : "No invoices yet"}
          </Text>
          <Text style={styles.emptySubtitle}>
            {search || filterStatus !== "All"
              ? "Try adjusting your search or filter"
              : "Create your first invoice to get started"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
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
  headerTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 24,
    color: Colors.white,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  searchInput: {
    flex: 1,
    fontFamily: "DMSans_400Regular",
    fontSize: 14,
    color: Colors.text,
    padding: 0,
  },
  filters: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 12,
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: Colors.white,
  },
  list: { padding: 16, gap: 10 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardPressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primaryLight + "15",
    alignItems: "center",
    justifyContent: "center",
  },
  invoiceNumBadge: {
    backgroundColor: Colors.primaryLight + "18",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  invoiceNumText: {
    fontFamily: "DMSans_700Bold",
    fontSize: 13,
    color: Colors.primary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 11,
  },
  partyName: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 16,
    color: Colors.text,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: {
    fontFamily: "DMSans_400Regular",
    fontSize: 12,
    color: Colors.textMuted,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Colors.textMuted,
  },
  amountText: {
    fontFamily: "DMSans_700Bold",
    fontSize: 18,
    color: Colors.text,
  },
  emptyState: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 40 },
  emptyIconWrap: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: Colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 18,
    color: Colors.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontFamily: "DMSans_400Regular",
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
});
