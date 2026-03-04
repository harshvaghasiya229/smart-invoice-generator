import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  Alert,
  ActivityIndicator,
  TextInput,
  FlatList,
  Modal,
} from "react-native";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import Colors from "@/constants/colors";
import {
  InvoiceData,
  calculateSubtotal,
  calculateGrandTotal,
  formatCurrency,
} from "@/lib/gst-utils";
import { getInvoices } from "@/lib/invoice-storage";
import { generateInvoiceHTML } from "@/lib/invoice-pdf";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function getMonthOptions() {
  const options: { label: string; value: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    options.push({ label, value });
  }
  return options;
}

export default function DownloadBillsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  const [filterType, setFilterType] = useState<"month" | "range" | "party">("month");
  const [selectedMonth, setSelectedMonth] = useState(getMonthOptions()[0].value);
  const [partyDateFrom, setPartyDateFrom] = useState("");
  const [partyDateTo, setPartyDateTo] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  
  const [showDatePicker, setShowDatePicker] = useState<{show: boolean, field: string}>({show: false, field: ""});

  const onDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowDatePicker({show: false, field: ""});
    if (selectedDate) {
      const dateStr = selectedDate.toISOString().split("T")[0];
      if (showDatePicker.field === "dateFrom") setDateFrom(dateStr);
      else if (showDatePicker.field === "dateTo") setDateTo(dateStr);
      else if (showDatePicker.field === "partyDateFrom") setPartyDateFrom(dateStr);
      else if (showDatePicker.field === "partyDateTo") setPartyDateTo(dateStr);
    }
  };

  const [partySearch, setPartySearch] = useState("");
  const [selectedParty, setSelectedParty] = useState("");
  const [showPartyPicker, setShowPartyPicker] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  const [allInvoices, setAllInvoices] = useState<InvoiceData[]>([]);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    getInvoices().then(setAllInvoices);
  }, []);

  const partyNames = [...new Set(allInvoices.map((inv) => inv.partyName))].sort();

  const filteredInvoices = allInvoices.filter((inv) => {
    const invDate = inv.invoiceDate || inv.createdAt.split("T")[0];
    if (filterType === "month") {
      return invDate.startsWith(selectedMonth);
    }
    if (filterType === "range") {
      if (dateFrom && invDate < dateFrom) return false;
      if (dateTo && invDate > dateTo) return false;
      return true;
    }
    if (filterType === "party") {
      if (!selectedParty || inv.partyName.toLowerCase() !== selectedParty.toLowerCase()) return false;
      if (partyDateFrom && invDate < partyDateFrom) return false;
      if (partyDateTo && invDate > partyDateTo) return false;
      return true;
    }
    return true;
  });

  const totalAmount = filteredInvoices.reduce((sum, inv) => {
    const subtotal = calculateSubtotal(inv.items);
    return sum + calculateGrandTotal(subtotal, inv.gstPercentage);
  }, 0);

  const handleDownload = async () => {
    if (filteredInvoices.length === 0) {
      if (Platform.OS === "web") alert("No invoices found for the selected filter");
      else Alert.alert("No Invoices", "No invoices found for the selected filter");
      return;
    }

    setGenerating(true);
    try {
      const combinedHTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <style>
    @page { margin: 0; size: A4; }
    body { margin: 0; padding: 0; }
    .page-wrapper {
      width: 210mm;
      height: 297mm;
      margin: 0;
      padding: 0;
      background: white;
      overflow: hidden;
      page-break-after: always;
      page-break-inside: avoid;
    }
    .page-wrapper:last-child {
      page-break-after: avoid;
    }
    @media print {
      body { margin: 0; }
      .page-wrapper { margin: 0; width: 210mm; height: 297mm; border: none; }
    }
  </style>
</head>
<body>
${filteredInvoices.map((inv, i) => {
  const pageHtml = generateInvoiceHTML(inv);
  const styleMatch = pageHtml.match(/<style>([\s\S]*?)<\/style>/);
  const bodyMatch = pageHtml.match(/<body>([\s\S]*?)<\/body>/);
  const styles = styleMatch ? styleMatch[1] : "";
  const content = bodyMatch ? bodyMatch[1] : pageHtml;
  
  return `
    <style>${styles}</style>
    <div class="page-wrapper">
      ${content}
    </div>`;
}).join("")}
</body>
</html>`;

      if (Platform.OS === "web") {
        await Print.printAsync({ html: combinedHTML });
      } else {
        const { uri } = await Print.printToFileAsync({
          html: combinedHTML,
          width: 595,
          height: 842,
        });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            dialogTitle: `Invoices - ${filteredInvoices.length} bills`,
            UTI: "com.adobe.pdf",
          });
        } else {
          await Print.printAsync({ html: combinedHTML });
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error("Download error:", err);
      if (Platform.OS === "web") alert("Failed to generate PDF");
      else Alert.alert("Error", "Failed to generate PDF");
    }
    setGenerating(false);
  };

  const monthOptions = getMonthOptions();
  const filteredParties = partyNames.filter(
    (p) => !partySearch || p.toLowerCase().includes(partySearch.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 + webTopInset }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </Pressable>
        <Text style={styles.headerTitle}>Download Bills</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 120 + webBottomInset }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Filter By</Text>
          <View style={styles.filterRow}>
            {(["month", "range", "party"] as const).map((type) => (
              <Pressable
                key={type}
                onPress={() => { setFilterType(type); Haptics.selectionAsync(); }}
                style={[styles.filterChip, filterType === type && styles.filterChipActive]}
              >
                <Ionicons
                  name={type === "month" ? "calendar" : type === "range" ? "calendar-outline" : "person"}
                  size={16}
                  color={filterType === type ? Colors.white : Colors.textSecondary}
                />
                <Text style={[styles.filterChipText, filterType === type && styles.filterChipTextActive]}>
                  {type === "month" ? "Month" : type === "range" ? "Date Range" : "Party Name"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {filterType === "month" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Month</Text>
            <Pressable
              onPress={() => setShowMonthPicker(true)}
              style={styles.selectMonthBtn}
            >
              <Ionicons name="calendar" size={18} color={Colors.primary} />
              <Text style={styles.selectMonthBtnText}>
                {monthOptions.find(m => m.value === selectedMonth)?.label || "Choose Month"}
              </Text>
              <Ionicons name="chevron-down" size={18} color={Colors.textMuted} style={{ marginLeft: "auto" }} />
            </Pressable>
          </View>
        )}

        {filterType === "range" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Date Range</Text>
            <View style={styles.row}>
              <View style={styles.halfField}>
                <Text style={styles.label}>From</Text>
                <Pressable onPress={() => setShowDatePicker({show: true, field: "dateFrom"})} style={styles.dateSelector}>
                  <Text style={[styles.dateSelectorText, !dateFrom && {color: Colors.textMuted}]}>
                    {dateFrom || "YYYY-MM-DD"}
                  </Text>
                  <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
                </Pressable>
              </View>
              <View style={styles.halfField}>
                <Text style={styles.label}>To</Text>
                <Pressable onPress={() => setShowDatePicker({show: true, field: "dateTo"})} style={styles.dateSelector}>
                  <Text style={[styles.dateSelectorText, !dateTo && {color: Colors.textMuted}]}>
                    {dateTo || "YYYY-MM-DD"}
                  </Text>
                  <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
                </Pressable>
              </View>
            </View>
          </View>
        )}

        {filterType === "party" && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Party & Duration</Text>
            {selectedParty ? (
              <View style={styles.selectedPartyRow}>
                <View style={styles.selectedPartyBadge}>
                  <Text style={styles.selectedPartyText}>{selectedParty}</Text>
                </View>
                <Pressable onPress={() => setSelectedParty("")}>
                  <Ionicons name="close-circle" size={22} color={Colors.error} />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={() => setShowPartyPicker(true)}
                style={styles.selectPartyBtn}
              >
                <Ionicons name="people" size={18} color={Colors.primary} />
                <Text style={styles.selectPartyBtnText}>Choose Party</Text>
              </Pressable>
            )}

            <View style={[styles.row, { marginTop: 12 }]}>
              <View style={styles.halfField}>
                <Text style={styles.label}>From Date</Text>
                <Pressable onPress={() => setShowDatePicker({show: true, field: "partyDateFrom"})} style={styles.dateSelector}>
                  <Text style={[styles.dateSelectorText, !partyDateFrom && {color: Colors.textMuted}]}>
                    {partyDateFrom || "YYYY-MM-DD"}
                  </Text>
                  <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
                </Pressable>
              </View>
              <View style={styles.halfField}>
                <Text style={styles.label}>To Date</Text>
                <Pressable onPress={() => setShowDatePicker({show: true, field: "partyDateTo"})} style={styles.dateSelector}>
                  <Text style={[styles.dateSelectorText, !partyDateTo && {color: Colors.textMuted}]}>
                    {partyDateTo || "YYYY-MM-DD"}
                  </Text>
                  <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
                </Pressable>
              </View>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preview</Text>
          <View style={styles.previewStats}>
            <View style={styles.previewStat}>
              <Text style={styles.previewStatValue}>{filteredInvoices.length}</Text>
              <Text style={styles.previewStatLabel}>Invoices</Text>
            </View>
            <View style={styles.previewDivider} />
            <View style={styles.previewStat}>
              <Text style={styles.previewStatValue}>{"\u20B9"}{formatCurrency(totalAmount)}</Text>
              <Text style={styles.previewStatLabel}>Total Amount</Text>
            </View>
          </View>

          {filteredInvoices.length > 0 && (
            <View style={styles.invoiceList}>
              {filteredInvoices.slice(0, 10).map((inv) => {
                const subtotal = calculateSubtotal(inv.items);
                const grand = calculateGrandTotal(subtotal, inv.gstPercentage);
                return (
                  <View key={inv.id} style={styles.invoiceRow}>
                    <View style={styles.invoiceRowLeft}>
                      <Text style={styles.invoiceRowNum}>#{inv.invoiceNo}</Text>
                      <Text style={styles.invoiceRowParty} numberOfLines={1}>{inv.partyName}</Text>
                    </View>
                    <Text style={styles.invoiceRowAmount}>{"\u20B9"}{formatCurrency(grand)}</Text>
                  </View>
                );
              })}
              {filteredInvoices.length > 10 && (
                <Text style={styles.moreText}>+{filteredInvoices.length - 10} more invoices</Text>
              )}
            </View>
          )}

          {filteredInvoices.length === 0 && (
            <View style={styles.emptyPreview}>
              <Ionicons name="document-text-outline" size={36} color={Colors.textMuted} />
              <Text style={styles.emptyPreviewText}>No invoices match this filter</Text>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 + webBottomInset }]}>
        <Pressable
          onPress={handleDownload}
          disabled={generating || filteredInvoices.length === 0}
          style={({ pressed }) => [
            styles.downloadBtn,
            pressed && { opacity: 0.85 },
            (generating || filteredInvoices.length === 0) && { opacity: 0.5 },
          ]}
        >
          {generating ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Ionicons name="download-outline" size={22} color={Colors.white} />
          )}
          <Text style={styles.downloadBtnText}>
            {generating ? "Generating..." : `Download ${filteredInvoices.length} Bill${filteredInvoices.length !== 1 ? "s" : ""}`}
          </Text>
        </Pressable>
      </View>

      <Modal visible={showPartyPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Party</Text>
              <Pressable onPress={() => setShowPartyPicker(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>
            <View style={styles.modalSearch}>
              <Ionicons name="search" size={16} color={Colors.textMuted} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search party name"
                placeholderTextColor={Colors.textMuted}
                value={partySearch}
                onChangeText={setPartySearch}
              />
            </View>
            <FlatList
              data={filteredParties}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.modalItem}
                  onPress={() => {
                    setSelectedParty(item);
                    setShowPartyPicker(false);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <View style={styles.modalAvatar}>
                    <Text style={styles.modalAvatarText}>{item.charAt(0)}</Text>
                  </View>
                  <Text style={styles.modalItemName}>{item}</Text>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.modalEmpty}>No parties found</Text>}
            />
          </View>
        </View>
      </Modal>

      <Modal visible={showMonthPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Month</Text>
              <Pressable onPress={() => setShowMonthPicker(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>
            <FlatList
              data={monthOptions}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.modalItem}
                  onPress={() => {
                    setSelectedMonth(item.value);
                    setShowMonthPicker(false);
                    Haptics.selectionAsync();
                  }}
                >
                  <View style={[styles.modalAvatar, selectedMonth === item.value && { backgroundColor: Colors.primaryLight + "40" }]}>
                    <Ionicons name="calendar" size={18} color={Colors.primary} />
                  </View>
                  <Text style={[styles.modalItemName, selectedMonth === item.value && { color: Colors.primary, fontFamily: "DMSans_700Bold" }]}>
                    {item.label}
                  </Text>
                  {selectedMonth === item.value && (
                    <Ionicons name="checkmark-circle" size={20} color={Colors.primary} style={{ marginLeft: "auto" }} />
                  )}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>

      {showDatePicker.show && (
        <DateTimePicker
          value={new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onDateChange}
        />
      )}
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
  section: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  sectionTitle: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.text, marginBottom: 12 },
  filterRow: { flexDirection: "row", gap: 8 },
  filterChip: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 10, borderRadius: 12, backgroundColor: Colors.surfaceAlt,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterChipText: { fontFamily: "DMSans_600SemiBold", fontSize: 12, color: Colors.textSecondary },
  filterChipTextActive: { color: Colors.white },
  monthGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  monthChip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10,
    backgroundColor: Colors.surfaceAlt, borderWidth: 1, borderColor: Colors.borderLight,
  },
  monthChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  monthChipText: { fontFamily: "DMSans_500Medium", fontSize: 13, color: Colors.textSecondary },
  monthChipTextActive: { color: Colors.white },
  row: { flexDirection: "row", gap: 12 },
  halfField: { flex: 1 },
  label: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.textSecondary, marginBottom: 4 },
  input: {
    backgroundColor: Colors.surfaceAlt, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
    fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.text, borderWidth: 1, borderColor: Colors.borderLight,
  },
  selectedPartyRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  selectedPartyBadge: {
    flex: 1, backgroundColor: Colors.primaryLight + "15", borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12,
  },
  selectedPartyText: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.primary },
  selectMonthBtn: {
    flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.surfaceAlt,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: Colors.borderLight,
  },
  selectMonthBtnText: { fontFamily: "DMSans_500Medium", fontSize: 14, color: Colors.text },
  selectPartyBtn: {
    flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.surfaceAlt,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: Colors.borderLight,
  },
  selectPartyBtnText: { fontFamily: "DMSans_500Medium", fontSize: 14, color: Colors.primary },
  dateSelector: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: Colors.surfaceAlt, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  dateSelectorText: { fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.text },
  previewStats: {
    flexDirection: "row", backgroundColor: Colors.surfaceAlt, borderRadius: 12, overflow: "hidden",
  },
  previewStat: { flex: 1, alignItems: "center", paddingVertical: 14 },
  previewStatValue: { fontFamily: "DMSans_700Bold", fontSize: 20, color: Colors.text },
  previewStatLabel: { fontFamily: "DMSans_400Regular", fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  previewDivider: { width: 1, backgroundColor: Colors.borderLight },
  invoiceList: { marginTop: 12 },
  invoiceRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.borderLight,
  },
  invoiceRowLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  invoiceRowNum: { fontFamily: "DMSans_700Bold", fontSize: 13, color: Colors.primary, width: 50 },
  invoiceRowParty: { fontFamily: "DMSans_500Medium", fontSize: 13, color: Colors.text, flex: 1 },
  invoiceRowAmount: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.text },
  moreText: { fontFamily: "DMSans_400Regular", fontSize: 12, color: Colors.textMuted, textAlign: "center", paddingTop: 10 },
  emptyPreview: { alignItems: "center", paddingVertical: 24, gap: 8 },
  emptyPreviewText: { fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.textMuted },
  bottomBar: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    paddingHorizontal: 16, paddingTop: 12,
    backgroundColor: Colors.surface, borderTopWidth: 1, borderTopColor: Colors.borderLight,
    shadowColor: "#000", shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 5,
  },
  downloadBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    backgroundColor: Colors.accent, borderRadius: 14, paddingVertical: 16,
  },
  downloadBtnText: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.white },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalContent: {
    backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    maxHeight: "70%", padding: 16,
  },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  modalTitle: { fontFamily: "DMSans_700Bold", fontSize: 18, color: Colors.text },
  modalSearch: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.surfaceAlt,
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, gap: 8, marginBottom: 10,
  },
  modalSearchInput: { flex: 1, fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.text, padding: 0 },
  modalItem: {
    flexDirection: "row", alignItems: "center", padding: 12, gap: 12,
    borderBottomWidth: 1, borderBottomColor: Colors.borderLight,
  },
  modalAvatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryLight + "20",
    alignItems: "center", justifyContent: "center",
  },
  modalAvatarText: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.primary },
  modalItemName: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.text },
  modalEmpty: { fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.textMuted, textAlign: "center", padding: 20 },
});
