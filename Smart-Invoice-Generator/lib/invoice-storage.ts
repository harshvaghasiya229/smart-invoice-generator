import AsyncStorage from "@react-native-async-storage/async-storage";
import { InvoiceData, Customer, Product } from "./gst-utils";

const INVOICES_KEY = "@smartinvoice_invoices";
const CUSTOMERS_KEY = "@smartinvoice_customers";
const PRODUCTS_KEY = "@smartinvoice_products";
const COUNTER_KEY = "@smartinvoice_counter";
const SETTINGS_KEY = "@smartinvoice_settings";

export interface AppSettings {
  darkMode: boolean;
  language: string;
  invoicePrefix: string;
  companyName: string;
  companyAddress: string;
  companyGstin: string;
}

const defaultSettings: AppSettings = {
  darkMode: false,
  language: "English",
  invoicePrefix: "HE",
  companyName: "HARSH ENTERPRISE",
  companyAddress: "A-7/13, Alok-5, Nirant Cross Road, Vatstral, Ahmedabad - 382418",
  companyGstin: "",
};

export async function getInvoices(): Promise<InvoiceData[]> {
  const data = await AsyncStorage.getItem(INVOICES_KEY);
  if (!data) return [];
  return JSON.parse(data);
}

export async function saveInvoice(invoice: InvoiceData): Promise<void> {
  const invoices = await getInvoices();
  const existing = invoices.findIndex((i) => i.id === invoice.id);
  if (existing >= 0) {
    invoices[existing] = invoice;
  } else {
    invoices.unshift(invoice);
  }
  await AsyncStorage.setItem(INVOICES_KEY, JSON.stringify(invoices));
}

export async function deleteInvoice(id: string): Promise<void> {
  const invoices = await getInvoices();
  const filtered = invoices.filter((i) => i.id !== id);
  await AsyncStorage.setItem(INVOICES_KEY, JSON.stringify(filtered));
}

export async function getNextInvoiceNumber(): Promise<number> {
  const val = await AsyncStorage.getItem(COUNTER_KEY);
  const next = val ? parseInt(val, 10) + 1 : 1;
  await AsyncStorage.setItem(COUNTER_KEY, next.toString());
  return next;
}

export async function getInvoiceById(id: string): Promise<InvoiceData | null> {
  const invoices = await getInvoices();
  return invoices.find((i) => i.id === id) || null;
}

export async function getCustomers(): Promise<Customer[]> {
  const data = await AsyncStorage.getItem(CUSTOMERS_KEY);
  if (!data) return [];
  return JSON.parse(data);
}

export async function saveCustomer(customer: Customer): Promise<void> {
  const customers = await getCustomers();
  const existing = customers.findIndex((c) => c.id === customer.id);
  if (existing >= 0) {
    customers[existing] = customer;
  } else {
    customers.unshift(customer);
  }
  await AsyncStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
}

export async function deleteCustomer(id: string): Promise<void> {
  const customers = await getCustomers();
  const filtered = customers.filter((c) => c.id !== id);
  await AsyncStorage.setItem(CUSTOMERS_KEY, JSON.stringify(filtered));
}

export async function getCustomerById(id: string): Promise<Customer | null> {
  const customers = await getCustomers();
  return customers.find((c) => c.id === id) || null;
}

export async function getProducts(): Promise<Product[]> {
  const data = await AsyncStorage.getItem(PRODUCTS_KEY);
  if (!data) return [];
  return JSON.parse(data);
}

export async function saveProduct(product: Product): Promise<void> {
  const products = await getProducts();
  const existing = products.findIndex((p) => p.id === product.id);
  if (existing >= 0) {
    products[existing] = product;
  } else {
    products.unshift(product);
  }
  await AsyncStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
}

export async function deleteProduct(id: string): Promise<void> {
  const products = await getProducts();
  const filtered = products.filter((p) => p.id !== id);
  await AsyncStorage.setItem(PRODUCTS_KEY, JSON.stringify(filtered));
}

export async function getSettings(): Promise<AppSettings> {
  const data = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!data) return defaultSettings;
  return { ...defaultSettings, ...JSON.parse(data) };
}

export async function saveSettings(settings: Partial<AppSettings>): Promise<void> {
  const current = await getSettings();
  const merged = { ...current, ...settings };
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
}

export async function getDashboardStats() {
  const invoices = await getInvoices();
  const today = new Date().toISOString().split("T")[0];
  const currentMonth = today.substring(0, 7);

  let todaySales = 0;
  let monthlyGST = 0;
  let pendingPayments = 0;
  let monthlyInvoiceCount = 0;

  for (const inv of invoices) {
    const invDate = inv.createdAt.split("T")[0];
    const invMonth = invDate.substring(0, 7);

    const subtotal = inv.items.reduce((s, item) => {
      const qty = parseFloat(item.quantity) || 0;
      const rate = parseFloat(item.rate) || 0;
      return s + qty * rate;
    }, 0);
    const gstAmount = subtotal * (inv.gstPercentage / 100);
    const grandTotal = subtotal + gstAmount;

    if (invDate === today) {
      todaySales += grandTotal;
    }

    if (invMonth === currentMonth) {
      monthlyGST += gstAmount;
      monthlyInvoiceCount++;
    }

    if (inv.paymentStatus === "Pending" || inv.paymentStatus === "Partial") {
      pendingPayments += grandTotal;
    }
  }

  return {
    todaySales,
    monthlyGST,
    totalInvoices: invoices.length,
    monthlyInvoiceCount,
    pendingPayments,
  };
}
