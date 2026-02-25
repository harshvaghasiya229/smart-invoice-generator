import {
  InvoiceData,
  calculateItemAmount,
  calculateSubtotal,
  calculateGST,
  calculateGrandTotal,
  amountToWords,
  formatCurrency,
  formatDate,
} from "./gst-utils";

export function generateInvoiceHTML(invoice: InvoiceData): string {
  const subtotal = calculateSubtotal(invoice.items);
  const gst = calculateGST(subtotal, invoice.gstPercentage, invoice.isInterState);
  const grandTotal = calculateGrandTotal(subtotal, invoice.gstPercentage);
  const amountWords = amountToWords(grandTotal);

  const itemRows = invoice.items
    .filter((item) => item.description.trim() !== "")
    .map((item, i) => {
      const amount = calculateItemAmount(item.quantity, item.rate);
      return `
      <tr>
        <td style="text-align:center;padding:6px 4px;border:1px solid #333;">${i + 1}</td>
        <td style="padding:6px 8px;border:1px solid #333;">${item.description}</td>
        <td style="text-align:center;padding:6px 4px;border:1px solid #333;">${item.hsnCode}</td>
        <td style="text-align:center;padding:6px 4px;border:1px solid #333;">${item.quantity || ""}</td>
        <td style="text-align:right;padding:6px 8px;border:1px solid #333;">${item.rate ? formatCurrency(parseFloat(item.rate)) : ""}</td>
        <td style="text-align:right;padding:6px 8px;border:1px solid #333;">${amount > 0 ? formatCurrency(amount) : ""}</td>
      </tr>`;
    })
    .join("");

  const emptyRows = Math.max(0, 4 - invoice.items.filter((i) => i.description.trim()).length);
  let emptyRowsHTML = "";
  for (let i = 0; i < emptyRows; i++) {
    emptyRowsHTML += `
    <tr>
      <td style="padding:6px 4px;border:1px solid #333;">&nbsp;</td>
      <td style="padding:6px 8px;border:1px solid #333;">&nbsp;</td>
      <td style="padding:6px 4px;border:1px solid #333;">&nbsp;</td>
      <td style="padding:6px 4px;border:1px solid #333;">&nbsp;</td>
      <td style="padding:6px 8px;border:1px solid #333;">&nbsp;</td>
      <td style="padding:6px 8px;border:1px solid #333;">&nbsp;</td>
    </tr>`;
  }

  const htmlContent = `
<div class="invoice-box">
  <div class="header-row">
    <div class="header-col">GSTIN : 24AELPV7892J1ZK</div>
    <div class="header-center">TAX INVOICE</div>
    <div class="header-col" style="text-align: right;">M. 9428606712</div>
  </div>
  <div class="company-name">HARSH ENTERPRISE</div>
  <div class="address-bar">A-7/13, Alok-5, Nirant Cross Road, Vatstral, Ahmedabad - 382418</div>
  <div class="info-section">
    <div class="info-left">
      <div style="font-size:11px;padding:2px 0;"><b>M/s</b>&nbsp;&nbsp;${invoice.partyName}</div>
      <div style="font-size:10px;padding:2px 0;margin-top:2px;">${invoice.partyAddress || ""}</div>
    </div>
    <div class="info-right">
      <div class="info-row"><span class="info-label">Invoice No. :</span><span style="font-weight:bold;">${invoice.invoiceNo}</span><span style="margin-left:auto;"><b>Date:</b> ${formatDate(invoice.invoiceDate)}</span></div>
      <div class="info-row"><span class="info-label">Challan No. :</span><span>${invoice.challanNo}</span><span style="margin-left:auto;"><b>Date:</b> ${formatDate(invoice.challanDate)}</span></div>
      <div class="info-row"><span class="info-label">Party's Mobile No. :</span><span>${invoice.partyMobile || ""}</span></div>
      <div class="info-row"><span class="info-label">Party's GST No. :</span><span>${invoice.partyGstNo || ""}</span></div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:30px;">NO</th>
        <th>DESCRIPTION OF GOODS</th>
        <th style="width:70px;">HSN/SAC CODE</th>
        <th style="width:40px;">Qty</th>
        <th style="width:70px;">RATE</th>
        <th style="width:80px;">AMOUNT</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows}
      ${emptyRowsHTML}
    </tbody>
  </table>
  <div class="footer-section">
    <div class="bank-info">
      <div style="display: flex;"><b style="width: 80px;">Our Bank</b><span>: Bank of India</span></div>
      <div style="display: flex;"><b style="width: 80px;"></b><span>&nbsp; Vastral Branch</span></div>
      <div style="display: flex; margin-top: 4px;"><b style="width: 80px;">A/C No.</b><span>: 205920110000430</span></div>
      <div style="display: flex; margin-top: 4px;"><b style="width: 80px;">IFSCN</b><span>: BKID0002059</span></div>
    </div>
    <div class="totals">
      <div class="total-row"><span>Total</span><span>${formatCurrency(subtotal)}</span></div>
      ${
        invoice.isInterState
          ? `<div class="total-row"><span>IGST ${gst.igstRate}%</span><span>${formatCurrency(gst.igst)}</span></div>`
          : `<div class="total-row"><span>CGST ${gst.cgstRate}%</span><span>${formatCurrency(gst.cgst)}</span></div>
             <div class="total-row"><span>SGST ${gst.sgstRate}%</span><span>${formatCurrency(gst.sgst)}</span></div>`
      }
      <div class="total-row grand-total"><span>Grand Total</span><span>&#x20B9;${formatCurrency(grandTotal)}</span></div>
    </div>
  </div>
  <div class="words-section">
    <b>Rupees in word :</b>
    <div style="text-align: center; margin-top: 5px; font-weight: bold;">${amountWords}</div>
  </div>
  <div class="bottom-section">
    <div class="terms">
      <div><b><u>Terms & Conditions</u></b></div>
      <div style="margin-top:6px;">1. Goods once sold will not to be returned.</div>
      <div>2. Credit facility is not available.</div>
      <div>3. Check product condition at the time of delivery</div>
      <div>4. All disputes are subject to Gujarat juridiction</div>
    </div>
    <div class="signature">
      <div><b>Reciever's Signature:</b></div>
      <div>
        <div>For <b>HARSH ENTERPRISE</b></div>
        <div style="margin-top:30px; font-weight: bold;">Authorised Signatory</div>
      </div>
    </div>
  </div>
</div>`;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  @page { margin: 20px; }
  body { font-family: Arial, sans-serif; font-size: 11px; color: #1a1a1a; margin: 0; padding: 10px; }
  .invoice-box { max-width: 700px; margin: auto; border: 2px solid #333; }
  .header-row { display: flex; border-bottom: 1px solid #333; font-size: 10px; height: 24px; align-items: center; }
  .header-col { flex: 1; padding: 0 10px; font-weight: bold; }
  .header-center { flex: 1.5; text-align: center; border-left: 1px solid #333; border-right: 1px solid #333; height: 100%; display: flex; align-items: center; justify-content: center; }
  .company-name { text-align: center; font-size: 42px; font-weight: 900; color: #E53E3E; padding: 15px 0 10px; font-family: 'Arial Black', sans-serif; letter-spacing: 1px; }
  .address-bar { background: #1A365D; color: white; text-align: center; padding: 6px 10px; font-size: 13px; font-weight: bold; margin: 0 10px 10px; border-radius: 2px; }
  .info-section { display: flex; border-top: 1px solid #333; }
  .info-left { flex: 1.3; padding: 6px 10px; border-right: 1px solid #333; }
  .info-right { flex: 1; }
  .info-row { display: flex; padding: 3px 8px; border-bottom: 1px solid #ddd; font-size: 10px; }
  .info-label { font-weight: bold; width: 110px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #f0f0f0; font-weight: bold; padding: 8px 4px; border: 1px solid #333; font-size: 10px; }
  .footer-section { display: flex; border-top: 2px solid #333; }
  .bank-info { flex: 1; padding: 8px 10px; border-right: 1px solid #333; font-size: 11px; line-height: 1.5; }
  .totals { flex: 1; }
  .total-row { display: flex; justify-content: space-between; padding: 4px 10px; border-bottom: 1px solid #ddd; font-size: 10px; }
  .grand-total { font-weight: bold; font-size: 12px; background: #f5f5f5; }
  .words-section { padding: 8px 10px; border-top: 1px solid #333; font-size: 11px; }
  .bottom-section { display: flex; border-top: 1px solid #333; }
  .terms { flex: 1; padding: 8px 10px; font-size: 10px; border-right: 1px solid #333; }
  .signature { flex: 0.8; padding: 8px 10px; text-align: center; font-size: 10px; display: flex; flex-direction: column; justify-content: space-between; min-height: 100px; }
</style>
</head>
<body>
  ${htmlContent}
</body>
</html>`;
}
