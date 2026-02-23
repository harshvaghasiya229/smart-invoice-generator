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
  Linking,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import Colors from "@/constants/colors";
import {
  InvoiceData,
  calculateItemAmount,
  calculateSubtotal,
  calculateGST,
  calculateGrandTotal,
  amountToWords,
  formatCurrency,
  formatDate,
} from "@/lib/gst-utils";
import { getInvoiceById, deleteInvoice } from "@/lib/invoice-storage";
import { generateInvoiceHTML } from "@/lib/invoice-pdf";

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (id) {
      getInvoiceById(id).then((data) => {
        setInvoice(data);
        setLoading(false);
      });
    }
  }, [id]);

  const generatePDF = async (): Promise<string | null> => {
    if (!invoice) return null;
    try {
      const html = generateInvoiceHTML(invoice);
      const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
      return uri;
    } catch (err) {
      console.error("PDF error:", err);
      return null;
    }
  };

  const handleShare = async () => {
    if (!invoice) return;
    setSharing(true);
    try {
      const html = generateInvoiceHTML(invoice);
      if (Platform.OS === "web") {
        await Print.printAsync({ html });
      } else {
        const uri = await generatePDF();
        if (uri) {
          const canShare = await Sharing.isAvailableAsync();
          if (canShare) {
            await Sharing.shareAsync(uri, {
              mimeType: "application/pdf",
              dialogTitle: `Invoice #${invoice.invoiceNo}`,
              UTI: "com.adobe.pdf",
            });
          } else {
            await Print.printAsync({ html });
          }
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error("Share error:", err);
    }
    setSharing(false);
  };

  const handleWhatsApp = async () => {
    if (!invoice) return;
    const grandTotal = calculateGrandTotal(calculateSubtotal(invoice.items), invoice.gstPercentage);
    const message = `Invoice #${invoice.invoiceNo} from HARSH ENTERPRISE\nParty: ${invoice.partyName}\nAmount: Rs.${formatCurrency(grandTotal)}\nDate: ${formatDate(invoice.invoiceDate)}`;

    const phone = invoice.partyMobile ? invoice.partyMobile.replace(/[^0-9]/g, "") : "";
    const whatsappUrl = phone
      ? `whatsapp://send?phone=91${phone}&text=${encodeURIComponent(message)}`
      : `whatsapp://send?text=${encodeURIComponent(message)}`;

    try {
      const supported = await Linking.canOpenURL(whatsappUrl);
      if (supported) {
        await Linking.openURL(whatsappUrl);
      } else {
        const webUrl = `https://wa.me/${phone ? "91" + phone : ""}?text=${encodeURIComponent(message)}`;
        await Linking.openURL(webUrl);
      }
    } catch {
      if (Platform.OS === "web") alert("WhatsApp is not available");
      else Alert.alert("Error", "Could not open WhatsApp");
    }
  };

  const handlePrint = async () => {
    if (!invoice) return;
    try {
      const html = generateInvoiceHTML(invoice);
      await Print.printAsync({ html });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (err) {
      console.error("Print error:", err);
    }
  };

  const handleDeleteInvoice = () => {
    if (!invoice) return;
    if (Platform.OS === "web") {
      if (confirm(`Delete Invoice #${invoice.invoiceNo}?`)) {
        deleteInvoice(invoice.id).then(() => router.back());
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
          router.back();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!invoice) {
    return (
      <View style={[styles.container, styles.center]}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.textMuted} />
        <Text style={styles.errorText}>Invoice not found</Text>
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <Text style={styles.backLinkText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const filledItems = invoice.items.filter((i) => i.description.trim());
  const subtotal = calculateSubtotal(invoice.items);
  const gst = calculateGST(subtotal, invoice.gstPercentage, invoice.isInterState);
  const grandTotal = calculateGrandTotal(subtotal, invoice.gstPercentage);
  const words = amountToWords(grandTotal);

  const statusColor = invoice.paymentStatus === "Paid" ? Colors.success : invoice.paymentStatus === "Partial" ? "#6366F1" : Colors.warning;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 + webTopInset }]}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={Colors.white} />
        </Pressable>
        <Text style={styles.headerTitle}>Invoice #{invoice.invoiceNo}</Text>
        <View style={styles.headerActions}>
          <Pressable onPress={() => router.push({ pathname: "/create", params: { editId: id } })} style={styles.headerBtn}>
            <Ionicons name="create-outline" size={18} color={Colors.white} />
          </Pressable>
          <Pressable onPress={handlePrint} style={styles.headerBtn}>
            <Ionicons name="print-outline" size={18} color={Colors.white} />
          </Pressable>
          <Pressable onPress={handleDeleteInvoice} style={styles.headerBtn}>
            <Ionicons name="trash-outline" size={18} color="#ff6b6b" />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 110 + webBottomInset }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statusRow}>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + "18" }]}>
            <Text style={[styles.statusText, { color: statusColor }]}>{invoice.paymentStatus || "Pending"}</Text>
          </View>
          <View style={styles.paymentModeBadge}>
            <Ionicons name="wallet-outline" size={14} color={Colors.textSecondary} />
            <Text style={styles.paymentModeText}>{invoice.paymentMode || "Cash"}</Text>
          </View>
        </View>

        <View style={styles.invoiceCard}>
          <View style={styles.companyHeader}>
            <Text style={styles.taxInvoiceLabel}>TAX INVOICE</Text>
            <Text style={styles.companyName}>HARSH ENTERPRISE</Text>
            <View style={styles.addressBar}>
              <Text style={styles.addressText}>
                A-7/13, Alok-5, Nirant Cross Road, Vatstral, Ahmedabad - 382418
              </Text>
            </View>
          </View>

          <View style={styles.detailsGrid}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>M/s</Text>
              <Text style={styles.detailValue}>{invoice.partyName}</Text>
            </View>
            <View style={styles.twoCol}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Invoice No.</Text>
                <Text style={styles.detailValue}>{invoice.invoiceNo}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Date</Text>
                <Text style={styles.detailValue}>{formatDate(invoice.invoiceDate)}</Text>
              </View>
            </View>
            <View style={styles.twoCol}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Challan</Text>
                <Text style={styles.detailValue}>{invoice.challanNo}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Date</Text>
                <Text style={styles.detailValue}>{formatDate(invoice.challanDate)}</Text>
              </View>
            </View>
            {invoice.partyMobile ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Mobile</Text>
                <Text style={styles.detailValue}>{invoice.partyMobile}</Text>
              </View>
            ) : null}
            {invoice.partyGstNo ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Party GST</Text>
                <Text style={styles.detailValue}>{invoice.partyGstNo}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.tableHeader}>
            <Text style={[styles.thText, { width: 28 }]}>#</Text>
            <Text style={[styles.thText, { flex: 1 }]}>Description</Text>
            <Text style={[styles.thText, { width: 50 }]}>HSN</Text>
            <Text style={[styles.thText, { width: 32 }]}>Qty</Text>
            <Text style={[styles.thText, { width: 55, textAlign: "right" }]}>Rate</Text>
            <Text style={[styles.thText, { width: 65, textAlign: "right" }]}>Amt</Text>
          </View>
          {filledItems.map((item, i) => {
            const amount = calculateItemAmount(item.quantity, item.rate);
            return (
              <View key={item.id} style={styles.tableRow}>
                <Text style={[styles.tdText, { width: 28, textAlign: "center" }]}>{i + 1}</Text>
                <Text style={[styles.tdText, { flex: 1 }]} numberOfLines={2}>{item.description}</Text>
                <Text style={[styles.tdText, { width: 50, textAlign: "center" }]}>{item.hsnCode}</Text>
                <Text style={[styles.tdText, { width: 32, textAlign: "center" }]}>{item.quantity}</Text>
                <Text style={[styles.tdText, { width: 55, textAlign: "right" }]}>{formatCurrency(parseFloat(item.rate) || 0)}</Text>
                <Text style={[styles.tdText, { width: 65, textAlign: "right" }]}>{formatCurrency(amount)}</Text>
              </View>
            );
          })}

          <View style={styles.divider} />

          <View style={styles.totalsSection}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{"\u20B9"}{formatCurrency(subtotal)}</Text>
            </View>
            {invoice.isInterState ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>IGST ({gst.igstRate}%)</Text>
                <Text style={styles.totalValue}>{"\u20B9"}{formatCurrency(gst.igst)}</Text>
              </View>
            ) : (
              <>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>CGST ({gst.cgstRate}%)</Text>
                  <Text style={styles.totalValue}>{"\u20B9"}{formatCurrency(gst.cgst)}</Text>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>SGST ({gst.sgstRate}%)</Text>
                  <Text style={styles.totalValue}>{"\u20B9"}{formatCurrency(gst.sgst)}</Text>
                </View>
              </>
            )}
            <View style={[styles.totalRow, styles.grandTotalRow]}>
              <Text style={styles.grandTotalLabel}>Grand Total</Text>
              <Text style={styles.grandTotalValue}>{"\u20B9"}{formatCurrency(grandTotal)}</Text>
            </View>
          </View>

          <View style={styles.wordsSection}>
            <Text style={styles.wordsLabel}>Amount in Words:</Text>
            <Text style={styles.wordsValue}>{words}</Text>
          </View>

          <View style={styles.bankSection}>
            <Text style={styles.bankTitle}>Bank Details</Text>
            <Text style={styles.bankText}>Bank of India - Vastral Branch</Text>
          </View>

          {invoice.notes ? (
            <View style={styles.notesSection}>
              <Text style={styles.notesTitle}>Notes</Text>
              <Text style={styles.notesText}>{invoice.notes}</Text>
            </View>
          ) : null}

          <View style={styles.termsSection}>
            <Text style={styles.termsTitle}>Terms & Conditions</Text>
            <Text style={styles.termsText}>1. Goods once sold will not be returned.</Text>
            <Text style={styles.termsText}>2. Credit facility is not available.</Text>
            <Text style={styles.termsText}>3. Check product condition at the time of delivery.</Text>
            <Text style={styles.termsText}>4. All disputes are subject to Gujarat jurisdiction.</Text>
          </View>

          <View style={styles.signatureSection}>
            <Text style={styles.signatureLabel}>For HARSH ENTERPRISE</Text>
            <Text style={styles.signatureText}>Authorised Signatory</Text>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 + webBottomInset }]}>
        <Pressable
          onPress={handleWhatsApp}
          style={({ pressed }) => [styles.actionBtn, styles.whatsappBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="logo-whatsapp" size={20} color={Colors.white} />
        </Pressable>
        <Pressable
          onPress={handleShare}
          disabled={sharing}
          style={({ pressed }) => [
            styles.actionBtn,
            styles.shareBtn,
            pressed && { opacity: 0.85 },
            sharing && { opacity: 0.6 },
          ]}
        >
          {sharing ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Ionicons name="share-outline" size={20} color={Colors.white} />
          )}
          <Text style={styles.shareBtnText}>{sharing ? "Generating..." : "Share PDF"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: Colors.background },
  center: { justifyContent: "center", alignItems: "center" },
  errorText: { fontFamily: "DMSans_500Medium", fontSize: 16, color: Colors.textMuted, marginTop: 12 },
  backLink: { marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: Colors.primary, borderRadius: 10 },
  backLinkText: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.white },
  header: {
    backgroundColor: Colors.primary, paddingBottom: 14, paddingHorizontal: 16,
    flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between",
    borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
  },
  headerTitle: { fontFamily: "DMSans_700Bold", fontSize: 18, color: Colors.white, flex: 1, textAlign: "center" },
  headerActions: { flexDirection: "row", gap: 6 },
  headerBtn: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center", justifyContent: "center",
  },
  scrollContent: { padding: 16 },
  statusRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  statusBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 },
  statusText: { fontFamily: "DMSans_600SemiBold", fontSize: 12 },
  paymentModeBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
    backgroundColor: Colors.surfaceAlt,
  },
  paymentModeText: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.textSecondary },
  invoiceCard: {
    backgroundColor: Colors.surface, borderRadius: 16, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3,
  },
  companyHeader: { alignItems: "center", paddingTop: 16, paddingBottom: 4 },
  taxInvoiceLabel: { fontFamily: "DMSans_600SemiBold", fontSize: 10, color: Colors.textMuted, letterSpacing: 2, marginBottom: 4 },
  companyName: { fontFamily: "DMSans_700Bold", fontSize: 22, color: Colors.primary, marginBottom: 8 },
  addressBar: {
    backgroundColor: Colors.accent, paddingVertical: 6, paddingHorizontal: 20,
    width: "90%", borderRadius: 4, marginBottom: 12,
  },
  addressText: { fontFamily: "DMSans_600SemiBold", fontSize: 10, color: Colors.white, textAlign: "center" },
  detailsGrid: { padding: 14, gap: 5, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  detailRow: { flexDirection: "row", gap: 6, alignItems: "center" },
  twoCol: { flexDirection: "row", gap: 14 },
  detailLabel: { fontFamily: "DMSans_600SemiBold", fontSize: 11, color: Colors.textSecondary, width: 65 },
  detailValue: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.text, flex: 1 },
  tableHeader: {
    flexDirection: "row", backgroundColor: Colors.surfaceAlt, paddingHorizontal: 10, paddingVertical: 9,
    borderTopWidth: 1, borderTopColor: Colors.border, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  thText: { fontFamily: "DMSans_700Bold", fontSize: 9, color: Colors.textSecondary, textTransform: "uppercase" as const },
  tableRow: {
    flexDirection: "row", paddingHorizontal: 10, paddingVertical: 9,
    borderBottomWidth: 1, borderBottomColor: Colors.borderLight, alignItems: "center",
  },
  tdText: { fontFamily: "DMSans_400Regular", fontSize: 11, color: Colors.text },
  divider: { height: 1, backgroundColor: Colors.border },
  totalsSection: { padding: 14 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  totalLabel: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.textSecondary },
  totalValue: { fontFamily: "DMSans_600SemiBold", fontSize: 12, color: Colors.text },
  grandTotalRow: {
    backgroundColor: Colors.primary + "08", marginHorizontal: -14, paddingHorizontal: 14,
    paddingVertical: 12, marginTop: 6,
  },
  grandTotalLabel: { fontFamily: "DMSans_700Bold", fontSize: 15, color: Colors.primary },
  grandTotalValue: { fontFamily: "DMSans_700Bold", fontSize: 18, color: Colors.primary },
  wordsSection: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: Colors.surfaceAlt },
  wordsLabel: { fontFamily: "DMSans_600SemiBold", fontSize: 10, color: Colors.textSecondary, marginBottom: 2 },
  wordsValue: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.text, fontStyle: "italic" as const },
  bankSection: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  bankTitle: { fontFamily: "DMSans_700Bold", fontSize: 11, color: Colors.text, marginBottom: 3 },
  bankText: { fontFamily: "DMSans_400Regular", fontSize: 11, color: Colors.textSecondary },
  notesSection: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  notesTitle: { fontFamily: "DMSans_700Bold", fontSize: 11, color: Colors.text, marginBottom: 3 },
  notesText: { fontFamily: "DMSans_400Regular", fontSize: 11, color: Colors.textSecondary },
  termsSection: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  termsTitle: { fontFamily: "DMSans_700Bold", fontSize: 11, color: Colors.text, marginBottom: 4, textDecorationLine: "underline" as const },
  termsText: { fontFamily: "DMSans_400Regular", fontSize: 10, color: Colors.textSecondary, lineHeight: 16 },
  signatureSection: { alignItems: "flex-end", paddingHorizontal: 14, paddingVertical: 14, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  signatureLabel: { fontFamily: "DMSans_700Bold", fontSize: 11, color: Colors.text, marginBottom: 20 },
  signatureText: { fontFamily: "DMSans_500Medium", fontSize: 10, color: Colors.textSecondary },
  bottomBar: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    paddingHorizontal: 16, paddingTop: 12,
    backgroundColor: Colors.surface, borderTopWidth: 1, borderTopColor: Colors.borderLight,
    flexDirection: "row", gap: 10,
    shadowColor: "#000", shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 5,
  },
  actionBtn: {
    alignItems: "center", justifyContent: "center", borderRadius: 14,
  },
  whatsappBtn: {
    width: 52, height: 52, backgroundColor: "#25D366",
  },
  shareBtn: {
    flex: 1, height: 52, backgroundColor: Colors.accent,
    flexDirection: "row", gap: 8,
  },
  shareBtnText: { fontFamily: "DMSans_700Bold", fontSize: 15, color: Colors.white },
});
