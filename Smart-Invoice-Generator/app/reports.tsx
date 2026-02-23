import React, { useCallback, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import {
  InvoiceData,
  formatCurrency,
  calculateSubtotal,
  calculateGST,
  calculateGrandTotal,
} from "@/lib/gst-utils";
import { getInvoices } from "@/lib/invoice-storage";

interface MonthlyData {
  month: string;
  label: string;
  invoiceCount: number;
  totalSales: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalGST: number;
}

export default function ReportsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [monthlyData, setMonthlyData] = useState<MonthlyData[]>([]);
  const [totals, setTotals] = useState({ sales: 0, cgst: 0, sgst: 0, igst: 0, gst: 0, invoices: 0 });

  const load = useCallback(async () => {
    const invoices = await getInvoices();
    const map: Record<string, MonthlyData> = {};

    let totalSales = 0;
    let totalCGST = 0;
    let totalSGST = 0;
    let totalIGST = 0;

    for (const inv of invoices) {
      const invDate = inv.createdAt.split("T")[0];
      const monthKey = invDate.substring(0, 7);
      const date = new Date(invDate);
      const label = date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });

      if (!map[monthKey]) {
        map[monthKey] = { month: monthKey, label, invoiceCount: 0, totalSales: 0, cgst: 0, sgst: 0, igst: 0, totalGST: 0 };
      }

      const subtotal = calculateSubtotal(inv.items);
      const gst = calculateGST(subtotal, inv.gstPercentage, inv.isInterState);
      const grand = calculateGrandTotal(subtotal, inv.gstPercentage);

      map[monthKey].invoiceCount++;
      map[monthKey].totalSales += grand;
      map[monthKey].cgst += gst.cgst;
      map[monthKey].sgst += gst.sgst;
      map[monthKey].igst += gst.igst;
      map[monthKey].totalGST += gst.cgst + gst.sgst + gst.igst;

      totalSales += grand;
      totalCGST += gst.cgst;
      totalSGST += gst.sgst;
      totalIGST += gst.igst;
    }

    const sorted = Object.values(map).sort((a, b) => b.month.localeCompare(a.month));
    setMonthlyData(sorted);
    setTotals({
      sales: totalSales,
      cgst: totalCGST,
      sgst: totalSGST,
      igst: totalIGST,
      gst: totalCGST + totalSGST + totalIGST,
      invoices: invoices.length,
    });
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 + webTopInset }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </Pressable>
        <Text style={styles.headerTitle}>GST Reports</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Overall Summary</Text>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Sales</Text>
              <Text style={styles.summaryValue}>{"\u20B9"}{formatCurrency(totals.sales)}</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total GST</Text>
              <Text style={styles.summaryValue}>{"\u20B9"}{formatCurrency(totals.gst)}</Text>
            </View>
          </View>
          <View style={styles.gstBreakdown}>
            <View style={styles.gstRow}>
              <View style={[styles.gstDot, { backgroundColor: "#10B981" }]} />
              <Text style={styles.gstLabel}>CGST</Text>
              <Text style={styles.gstValue}>{"\u20B9"}{formatCurrency(totals.cgst)}</Text>
            </View>
            <View style={styles.gstRow}>
              <View style={[styles.gstDot, { backgroundColor: "#6366F1" }]} />
              <Text style={styles.gstLabel}>SGST</Text>
              <Text style={styles.gstValue}>{"\u20B9"}{formatCurrency(totals.sgst)}</Text>
            </View>
            <View style={styles.gstRow}>
              <View style={[styles.gstDot, { backgroundColor: "#F59E0B" }]} />
              <Text style={styles.gstLabel}>IGST</Text>
              <Text style={styles.gstValue}>{"\u20B9"}{formatCurrency(totals.igst)}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Monthly Breakdown</Text>

        {monthlyData.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="bar-chart-outline" size={48} color={Colors.textMuted} />
            <Text style={styles.emptyText}>No data yet. Create invoices to see reports.</Text>
          </View>
        ) : (
          monthlyData.map((m) => (
            <View key={m.month} style={styles.monthCard}>
              <View style={styles.monthHeader}>
                <Text style={styles.monthLabel}>{m.label}</Text>
                <View style={styles.monthBadge}>
                  <Text style={styles.monthBadgeText}>{m.invoiceCount} inv.</Text>
                </View>
              </View>
              <View style={styles.monthRow}>
                <Text style={styles.rowLabel}>Sales</Text>
                <Text style={styles.rowValue}>{"\u20B9"}{formatCurrency(m.totalSales)}</Text>
              </View>
              <View style={styles.monthRow}>
                <Text style={styles.rowLabel}>CGST</Text>
                <Text style={styles.rowValue}>{"\u20B9"}{formatCurrency(m.cgst)}</Text>
              </View>
              <View style={styles.monthRow}>
                <Text style={styles.rowLabel}>SGST</Text>
                <Text style={styles.rowValue}>{"\u20B9"}{formatCurrency(m.sgst)}</Text>
              </View>
              <View style={styles.monthRow}>
                <Text style={styles.rowLabel}>IGST</Text>
                <Text style={styles.rowValue}>{"\u20B9"}{formatCurrency(m.igst)}</Text>
              </View>
              <View style={[styles.monthRow, styles.monthTotalRow]}>
                <Text style={styles.monthTotalLabel}>Total GST</Text>
                <Text style={styles.monthTotalValue}>{"\u20B9"}{formatCurrency(m.totalGST)}</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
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
  headerTitle: { fontFamily: "DMSans_700Bold", fontSize: 20, color: Colors.white, flex: 1, textAlign: "center" },
  scrollContent: { padding: 16 },
  summaryCard: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 20,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
  },
  summaryTitle: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.text, marginBottom: 14 },
  summaryGrid: { flexDirection: "row", gap: 12, marginBottom: 16 },
  summaryItem: {
    flex: 1, backgroundColor: Colors.surfaceAlt, borderRadius: 12, padding: 14,
  },
  summaryLabel: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.textSecondary, marginBottom: 4 },
  summaryValue: { fontFamily: "DMSans_700Bold", fontSize: 18, color: Colors.text },
  gstBreakdown: { gap: 8 },
  gstRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  gstDot: { width: 10, height: 10, borderRadius: 5 },
  gstLabel: { fontFamily: "DMSans_500Medium", fontSize: 14, color: Colors.textSecondary, flex: 1 },
  gstValue: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.text },
  sectionTitle: { fontFamily: "DMSans_700Bold", fontSize: 18, color: Colors.text, marginBottom: 12 },
  monthCard: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  monthHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  monthLabel: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.text },
  monthBadge: {
    backgroundColor: Colors.primaryLight + "18", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
  },
  monthBadgeText: { fontFamily: "DMSans_600SemiBold", fontSize: 12, color: Colors.primary },
  monthRow: {
    flexDirection: "row", justifyContent: "space-between", paddingVertical: 6,
    borderBottomWidth: 1, borderBottomColor: Colors.borderLight,
  },
  rowLabel: { fontFamily: "DMSans_400Regular", fontSize: 13, color: Colors.textSecondary },
  rowValue: { fontFamily: "DMSans_500Medium", fontSize: 13, color: Colors.text },
  monthTotalRow: { borderBottomWidth: 0, paddingTop: 10 },
  monthTotalLabel: { fontFamily: "DMSans_700Bold", fontSize: 14, color: Colors.primary },
  monthTotalValue: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.primary },
  emptyState: { alignItems: "center", paddingVertical: 40 },
  emptyText: { fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.textMuted, marginTop: 12, textAlign: "center" },
});
