import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  Pressable,
  Platform,
  Switch,
  Alert,
  KeyboardAvoidingView,
  Modal,
  FlatList,
} from "react-native";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import {
  InvoiceItem,
  InvoiceData,
  Customer,
  Product,
  calculateItemAmount,
  calculateSubtotal,
  calculateGST,
  calculateGrandTotal,
  formatCurrency,
  generateId,
  getTodayStr,
  PAYMENT_MODES,
  PAYMENT_STATUSES,
  GST_SLABS,
} from "@/lib/gst-utils";
import {
  saveInvoice,
  getNextInvoiceNumber,
  getInvoiceById,
  getCustomers,
  getProducts,
} from "@/lib/invoice-storage";

function createEmptyItem(): InvoiceItem {
  return { id: generateId(), description: "", hsnCode: "", quantity: "", rate: "" };
}

export default function CreateInvoiceScreen() {
  const insets = useSafeAreaInsets();
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  const [editingInvoice, setEditingInvoice] = useState<InvoiceData | null>(null);
  const isEditing = !!editId;

  const [invoiceNo, setInvoiceNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(getTodayStr());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const onDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setInvoiceDate(selectedDate.toISOString().split("T")[0]);
    }
  };

  const challanNo = invoiceNo;
  const challanDate = invoiceDate;
  const [partyName, setPartyName] = useState("");
  const [partyMobile, setPartyMobile] = useState("");
  const [partyGstNo, setPartyGstNo] = useState("");
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [gstPercentage, setGstPercentage] = useState("12");
  const [isInterState, setIsInterState] = useState(false);
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [paymentStatus, setPaymentStatus] = useState("Paid");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([createEmptyItem(), createEmptyItem(), createEmptyItem(), createEmptyItem()]);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productPickerIndex, setProductPickerIndex] = useState(0);
  const [customerSearch, setCustomerSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");

  useEffect(() => {
    const loadData = async () => {
      if (editId) {
        const inv = await getInvoiceById(editId);
        if (inv) {
          setEditingInvoice(inv);
          setInvoiceNo(inv.invoiceNo);
          setInvoiceDate(inv.invoiceDate);
          setPartyName(inv.partyName);
          setPartyMobile(inv.partyMobile);
          setPartyGstNo(inv.partyGstNo);
          setCustomerId(inv.customerId);
          setGstPercentage(inv.gstPercentage.toString());
          setIsInterState(inv.isInterState);
          setPaymentMode(inv.paymentMode);
          setPaymentStatus(inv.paymentStatus);
          setNotes(inv.notes || "");
          setItems(inv.items.length > 0 ? inv.items : [createEmptyItem()]);
        }
      } else {
        const num = await getNextInvoiceNumber();
        setInvoiceNo(num.toString());
      }
      const [c, p] = await Promise.all([getCustomers(), getProducts()]);
      setCustomers(c);
      setProducts(p);
    };
    loadData();
  }, [editId]);

  const selectCustomer = (c: Customer) => {
    setCustomerId(c.id);
    setPartyName(c.name);
    setPartyMobile(c.mobile);
    setPartyGstNo(c.gstin);
    setShowCustomerPicker(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const selectProduct = (p: Product, index: number) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        description: p.name,
        hsnCode: p.hsnCode,
        rate: p.price,
        productId: p.id,
      };
      return updated;
    });
    setGstPercentage(p.gstSlab.toString());
    setShowProductPicker(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: string) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const addItem = () => {
    setItems((prev) => [...prev, createEmptyItem()]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const removeItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const gstPct = parseFloat(gstPercentage) || 0;
  const subtotal = calculateSubtotal(items);
  const gst = calculateGST(subtotal, gstPct, isInterState);
  const grandTotal = calculateGrandTotal(subtotal, gstPct);

  const handleSave = async () => {
    if (!partyName.trim()) {
      if (Platform.OS === "web") alert("Please enter party name");
      else Alert.alert("Required", "Please enter party name");
      return;
    }
    const hasItems = items.some((i) => i.description.trim());
    if (!hasItems) {
      if (Platform.OS === "web") alert("Please add at least one item");
      else Alert.alert("Required", "Please add at least one item");
      return;
    }

    const invoice: InvoiceData = {
      id: isEditing && editingInvoice ? editingInvoice.id : generateId(),
      invoiceNo,
      challanNo,
      invoiceDate,
      challanDate,
      partyName,
      partyMobile,
      partyGstNo,
      partyAddress: customers.find(c => c.id === customerId)?.address || "",
      customerId,
      items,
      gstPercentage: gstPct,
      isInterState,
      paymentMode,
      paymentStatus,
      notes,
      createdAt: isEditing && editingInvoice ? editingInvoice.createdAt : new Date().toISOString(),
    };

    await saveInvoice(invoice);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace({ pathname: "/invoice/[id]", params: { id: invoice.id } });
  };

  const filteredCustomers = customers.filter(
    (c) => !customerSearch || c.name.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const filteredProducts = products.filter(
    (p) => !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase())
  );

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + 8 + webTopInset }]}>
          <Pressable onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </Pressable>
          <Text style={styles.headerTitle}>{isEditing ? "Edit Invoice" : "New Invoice"}</Text>
          <Pressable onPress={handleSave} style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]}>
            <Ionicons name="checkmark" size={20} color={Colors.white} />
            <Text style={styles.saveBtnText}>{isEditing ? "Update" : "Save"}</Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 30 + webBottomInset }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Invoice Details</Text>
            <View style={styles.row}>
              <View style={styles.halfField}>
                <Text style={styles.label}>Invoice No.</Text>
                <TextInput style={styles.input} value={invoiceNo} onChangeText={setInvoiceNo} placeholder="1" keyboardType="number-pad" placeholderTextColor={Colors.textMuted} />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.label}>Invoice Date</Text>
                <Pressable onPress={() => setShowDatePicker(true)} style={styles.dateSelector}>
                  <Text style={styles.dateSelectorText}>{invoiceDate}</Text>
                  <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Party Details</Text>
              {customers.length > 0 && (
                <Pressable onPress={() => setShowCustomerPicker(true)} style={styles.pickerBtn}>
                  <Ionicons name="people" size={16} color={Colors.primary} />
                  <Text style={styles.pickerBtnText}>Select</Text>
                </Pressable>
              )}
            </View>
            <Text style={styles.label}>Party Name (M/s) *</Text>
            <TextInput style={styles.input} value={partyName} onChangeText={setPartyName} placeholder="Enter party / company name" placeholderTextColor={Colors.textMuted} />
            <View style={styles.row}>
              <View style={styles.halfField}>
                <Text style={styles.label}>Mobile No.</Text>
                <TextInput style={styles.input} value={partyMobile} onChangeText={setPartyMobile} placeholder="Mobile number" keyboardType="phone-pad" placeholderTextColor={Colors.textMuted} />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.label}>Party GST No.</Text>
                <TextInput style={styles.input} value={partyGstNo} onChangeText={setPartyGstNo} placeholder="GST Number" autoCapitalize="characters" placeholderTextColor={Colors.textMuted} />
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>GST & Payment</Text>
            <View style={styles.row}>
              <View style={styles.halfField}>
                <Text style={styles.label}>GST %</Text>
                <View style={styles.slabRow}>
                  {GST_SLABS.map((slab) => (
                    <Pressable
                      key={slab}
                      onPress={() => { setGstPercentage(slab.toString()); Haptics.selectionAsync(); }}
                      style={[styles.slabChip, gstPct === slab && styles.slabChipActive]}
                    >
                      <Text style={[styles.slabText, gstPct === slab && styles.slabTextActive]}>{slab}%</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={styles.halfField}>
                <Text style={styles.label}>Inter-State</Text>
                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>{isInterState ? "IGST" : "CGST+SGST"}</Text>
                  <Switch
                    value={isInterState}
                    onValueChange={(val) => { setIsInterState(val); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    trackColor={{ false: Colors.border, true: Colors.primaryLight }}
                    thumbColor={Colors.white}
                  />
                </View>
              </View>
            </View>
            <Text style={styles.label}>Payment Mode</Text>
            <View style={styles.chipRow}>
              {PAYMENT_MODES.map((mode) => (
                <Pressable key={mode} onPress={() => { setPaymentMode(mode); Haptics.selectionAsync(); }}
                  style={[styles.modeChip, paymentMode === mode && styles.modeChipActive]}>
                  <Text style={[styles.modeChipText, paymentMode === mode && styles.modeChipTextActive]}>{mode}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Payment Status</Text>
            <View style={styles.chipRow}>
              {PAYMENT_STATUSES.map((status) => (
                <Pressable key={status} onPress={() => { setPaymentStatus(status); Haptics.selectionAsync(); }}
                  style={[styles.modeChip, paymentStatus === status && styles.modeChipActive]}>
                  <Text style={[styles.modeChipText, paymentStatus === status && styles.modeChipTextActive]}>{status}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Items</Text>
              <Pressable onPress={addItem} style={styles.pickerBtn}>
                <Ionicons name="add-circle" size={18} color={Colors.primary} />
                <Text style={styles.pickerBtnText}>Add</Text>
              </Pressable>
            </View>

            {items.map((item, index) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View style={styles.itemNumBadge}>
                    <Text style={styles.itemNumText}>{index + 1}</Text>
                  </View>
                  <View style={styles.itemHeaderActions}>
                    {products.length > 0 && (
                      <Pressable onPress={() => { setProductPickerIndex(index); setShowProductPicker(true); }}>
                        <Ionicons name="search" size={18} color={Colors.primary} />
                      </Pressable>
                    )}
                    {items.length > 1 && (
                      <Pressable onPress={() => removeItem(index)}>
                        <Ionicons name="close-circle" size={20} color={Colors.error} />
                      </Pressable>
                    )}
                  </View>
                </View>
                <TextInput style={styles.input} value={item.description} onChangeText={(v) => updateItem(index, "description", v)} placeholder="Description of goods" placeholderTextColor={Colors.textMuted} />
                <View style={[styles.row, { marginTop: 8 }]}>
                  <View style={styles.thirdField}>
                    <TextInput style={styles.input} value={item.hsnCode} onChangeText={(v) => updateItem(index, "hsnCode", v)} placeholder="HSN" placeholderTextColor={Colors.textMuted} />
                  </View>
                  <View style={styles.thirdField}>
                    <TextInput style={styles.input} value={item.quantity} onChangeText={(v) => updateItem(index, "quantity", v)} placeholder="Qty" keyboardType="decimal-pad" placeholderTextColor={Colors.textMuted} />
                  </View>
                  <View style={styles.thirdField}>
                    <TextInput style={styles.input} value={item.rate} onChangeText={(v) => updateItem(index, "rate", v)} placeholder="Rate" keyboardType="decimal-pad" placeholderTextColor={Colors.textMuted} />
                  </View>
                </View>
                {(parseFloat(item.quantity) > 0 && parseFloat(item.rate) > 0) && (
                  <Text style={styles.itemAmount}>{"\u20B9"}{formatCurrency(calculateItemAmount(item.quantity, item.rate))}</Text>
                )}
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Notes</Text>
            <TextInput style={[styles.input, { minHeight: 60, textAlignVertical: "top" }]} value={notes} onChangeText={setNotes} placeholder="Optional notes" multiline placeholderTextColor={Colors.textMuted} />
          </View>

          <View style={styles.totalSection}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>{"\u20B9"}{formatCurrency(subtotal)}</Text>
            </View>
            {isInterState ? (
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>IGST ({gstPct}%)</Text>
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
        </ScrollView>
      </View>

      <Modal visible={showCustomerPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Customer</Text>
              <Pressable onPress={() => setShowCustomerPicker(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>
            <View style={styles.modalSearch}>
              <Ionicons name="search" size={16} color={Colors.textMuted} />
              <TextInput style={styles.modalSearchInput} placeholder="Search customers" placeholderTextColor={Colors.textMuted} value={customerSearch} onChangeText={setCustomerSearch} />
            </View>
            <FlatList
              data={filteredCustomers}
              keyExtractor={(c) => c.id}
              renderItem={({ item: c }) => (
                <Pressable style={styles.modalItem} onPress={() => selectCustomer(c)}>
                  <View style={styles.modalAvatar}>
                    <Text style={styles.modalAvatarText}>{c.name.charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalItemName}>{c.name}</Text>
                    {c.mobile ? <Text style={styles.modalItemSub}>{c.mobile}</Text> : null}
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.modalEmpty}>No customers found</Text>}
            />
          </View>
        </View>
      </Modal>

      <Modal visible={showProductPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Product</Text>
              <Pressable onPress={() => setShowProductPicker(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>
            <View style={styles.modalSearch}>
              <Ionicons name="search" size={16} color={Colors.textMuted} />
              <TextInput style={styles.modalSearchInput} placeholder="Search products" placeholderTextColor={Colors.textMuted} value={productSearch} onChangeText={setProductSearch} />
            </View>
            <FlatList
              data={filteredProducts}
              keyExtractor={(p) => p.id}
              renderItem={({ item: p }) => (
                <Pressable style={styles.modalItem} onPress={() => selectProduct(p, productPickerIndex)}>
                  <View style={[styles.modalAvatar, { backgroundColor: Colors.primaryLight + "15" }]}>
                    <Ionicons name="cube" size={18} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalItemName}>{p.name}</Text>
                    <Text style={styles.modalItemSub}>{"\u20B9"}{p.price} | HSN: {p.hsnCode || "N/A"} | GST: {p.gstSlab}%</Text>
                  </View>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.modalEmpty}>No products found</Text>}
            />
          </View>
        </View>
      </Modal>

      {showDatePicker && (
        <DateTimePicker
          value={new Date(invoiceDate || new Date())}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onDateChange}
        />
      )}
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
  headerTitle: { fontFamily: "DMSans_700Bold", fontSize: 20, color: Colors.white, flex: 1, textAlign: "center" },
  saveBtn: {
    flexDirection: "row", alignItems: "center", backgroundColor: Colors.accent,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, gap: 4,
  },
  saveBtnText: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.white },
  scrollContent: { padding: 16 },
  section: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.text, marginBottom: 8 },
  label: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.textSecondary, marginBottom: 4, marginTop: 8 },
  input: {
    backgroundColor: Colors.surfaceAlt, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11,
    fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.text, borderWidth: 1, borderColor: Colors.borderLight,
  },
  dateSelector: {
    backgroundColor: Colors.surfaceAlt, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11,
    borderWidth: 1, borderColor: Colors.borderLight, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
  },
  dateSelectorText: { fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.text },
  row: { flexDirection: "row", gap: 10 },
  halfField: { flex: 1 },
  thirdField: { flex: 1 },
  switchRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    backgroundColor: Colors.surfaceAlt, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8,
    marginTop: 8, borderWidth: 1, borderColor: Colors.borderLight,
  },
  switchLabel: { fontFamily: "DMSans_500Medium", fontSize: 13, color: Colors.text },
  slabRow: { flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 4 },
  slabChip: {
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8,
    backgroundColor: Colors.surfaceAlt, borderWidth: 1, borderColor: Colors.borderLight,
  },
  slabChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  slabText: { fontFamily: "DMSans_600SemiBold", fontSize: 12, color: Colors.textSecondary },
  slabTextActive: { color: Colors.white },
  chipRow: { flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 4 },
  modeChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.surfaceAlt, borderWidth: 1, borderColor: Colors.borderLight,
  },
  modeChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  modeChipText: { fontFamily: "DMSans_500Medium", fontSize: 12, color: Colors.textSecondary },
  modeChipTextActive: { color: Colors.white },
  pickerBtn: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8 },
  pickerBtnText: { fontFamily: "DMSans_600SemiBold", fontSize: 13, color: Colors.primary },
  itemCard: {
    backgroundColor: Colors.surfaceAlt, borderRadius: 12, padding: 12, marginBottom: 10,
    borderWidth: 1, borderColor: Colors.borderLight,
  },
  itemHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  itemHeaderActions: { flexDirection: "row", gap: 12, alignItems: "center" },
  itemNumBadge: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.primary,
    alignItems: "center", justifyContent: "center",
  },
  itemNumText: { fontFamily: "DMSans_700Bold", fontSize: 12, color: Colors.white },
  itemAmount: { fontFamily: "DMSans_600SemiBold", fontSize: 13, color: Colors.primary, textAlign: "right", marginTop: 8 },
  totalSection: {
    backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  totalLabel: { fontFamily: "DMSans_500Medium", fontSize: 14, color: Colors.textSecondary },
  totalValue: { fontFamily: "DMSans_600SemiBold", fontSize: 14, color: Colors.text },
  grandTotalRow: {
    borderBottomWidth: 0, backgroundColor: Colors.primary + "0A",
    marginHorizontal: -16, paddingHorizontal: 16, marginBottom: -16,
    borderBottomLeftRadius: 16, borderBottomRightRadius: 16, paddingVertical: 14,
  },
  grandTotalLabel: { fontFamily: "DMSans_700Bold", fontSize: 16, color: Colors.primary },
  grandTotalValue: { fontFamily: "DMSans_700Bold", fontSize: 20, color: Colors.primary },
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
  modalItemSub: { fontFamily: "DMSans_400Regular", fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  modalEmpty: { fontFamily: "DMSans_400Regular", fontSize: 14, color: Colors.textMuted, textAlign: "center", padding: 20 },
});
