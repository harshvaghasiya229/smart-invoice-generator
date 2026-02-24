export interface Customer {
  id: string;
  name: string;
  mobile: string;
  gstin: string;
  address: string;
  email: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  hsnCode: string;
  price: string;
  gstSlab: number;
  unit: string;
  createdAt: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  hsnCode: string;
  quantity: string;
  rate: string;
  productId?: string;
}

export interface InvoiceData {
  id: string;
  invoiceNo: string;
  challanNo: string;
  invoiceDate: string;
  challanDate: string;
  partyName: string;
  partyMobile: string;
  partyGstNo: string;
  partyAddress?: string;
  customerId?: string;
  items: InvoiceItem[];
  gstPercentage: number;
  isInterState: boolean;
  paymentMode: string;
  paymentStatus: string;
  notes: string;
  createdAt: string;
}

export function calculateItemAmount(quantity: string, rate: string): number {
  const qty = parseFloat(quantity) || 0;
  const r = parseFloat(rate) || 0;
  return qty * r;
}

export function calculateSubtotal(items: InvoiceItem[]): number {
  return items.reduce((sum, item) => {
    return sum + calculateItemAmount(item.quantity, item.rate);
  }, 0);
}

export function calculateGST(subtotal: number, gstPercentage: number, isInterState: boolean) {
  const halfRate = gstPercentage / 2;
  if (isInterState) {
    return {
      cgst: 0,
      sgst: 0,
      igst: subtotal * (gstPercentage / 100),
      cgstRate: halfRate,
      sgstRate: halfRate,
      igstRate: gstPercentage,
    };
  }
  return {
    cgst: subtotal * (halfRate / 100),
    sgst: subtotal * (halfRate / 100),
    igst: 0,
    cgstRate: halfRate,
    sgstRate: halfRate,
    igstRate: gstPercentage,
  };
}

export function calculateGrandTotal(subtotal: number, gstPercentage: number): number {
  return subtotal + subtotal * (gstPercentage / 100);
}

const ones = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];
const tens = [
  "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
];

function convertToWords(num: number): string {
  if (num === 0) return "Zero";
  if (num < 0) return "Minus " + convertToWords(-num);

  let words = "";

  if (Math.floor(num / 10000000) > 0) {
    words += convertToWords(Math.floor(num / 10000000)) + " Crore ";
    num %= 10000000;
  }
  if (Math.floor(num / 100000) > 0) {
    words += convertToWords(Math.floor(num / 100000)) + " Lakh ";
    num %= 100000;
  }
  if (Math.floor(num / 1000) > 0) {
    words += convertToWords(Math.floor(num / 1000)) + " Thousand ";
    num %= 1000;
  }
  if (Math.floor(num / 100) > 0) {
    words += convertToWords(Math.floor(num / 100)) + " Hundred ";
    num %= 100;
  }
  if (num > 0) {
    if (words !== "") words += "and ";
    if (num < 20) {
      words += ones[num];
    } else {
      words += tens[Math.floor(num / 10)];
      if (num % 10 > 0) {
        words += " " + ones[num % 10];
      }
    }
  }
  return words.trim();
}

export function amountToWords(amount: number): string {
  if (amount === 0) return "Zero Rupees Only";
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);

  let result = convertToWords(rupees) + " Rupees";
  if (paise > 0) {
    result += " and " + convertToWords(paise) + " Paise";
  }
  result += " Only";
  return result;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

export function generateId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

export function validateGSTIN(gstin: string): boolean {
  if (!gstin) return true;
  const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  return gstRegex.test(gstin.toUpperCase());
}

export const GST_SLABS = [0, 5, 12, 18, 28];

export const PAYMENT_MODES = ["Cash", "UPI", "Bank Transfer", "Cheque", "Credit"];

export const PAYMENT_STATUSES = ["Paid", "Pending", "Partial"];

export function getTodayStr(): string {
  return new Date().toISOString().split("T")[0];
}
