import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { resolvePharmacyLogo } from './logoUtils';
import { getInvoiceDrugClassification } from './drugClassification';
import { getPharmacyInvoiceProfile } from './pharmacyInvoiceProfile';

const formatExportColumnHeader = (column) => (column === 'drug_classification' ? 'Drug Classification' : column.replace(/_/g, ' '));

async function loadLogoDataUrl(settings) {
  const logo = resolvePharmacyLogo(settings);
  if (logo.startsWith('data:image/')) return logo;

  const response = await fetch(logo);
  if (!response.ok) throw new Error('Unable to load pharmacy logo.');
  const blob = await response.blob();
  if (!blob.type.startsWith('image/')) throw new Error('The pharmacy logo URL did not return an image.');

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Unable to read pharmacy logo.'));
    reader.readAsDataURL(blob);
  });
}

export function exportReportExcel(reportName, rows, columns) {
  const worksheet = XLSX.utils.json_to_sheet(rows.map((row) => {
    const mapped = {};
    columns.forEach((column) => {
      mapped[formatExportColumnHeader(column)] = row[column] ?? '';
    });
    return mapped;
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, reportName);
  XLSX.writeFile(workbook, `${reportName}.xlsx`);
}

export function exportReportPdf(reportName, rows, columns, settings = {}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(16);
  try {
    doc.addImage(resolvePharmacyLogo(settings), 'JPEG', 40, 20, 50, 30);
  } catch {
    // ignore image load issues and keep the text header
  }
  doc.text(settings?.pharmacy_name || 'GenPharma', 100, 40);
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 40, 60);
  doc.text(`Filters: ${reportName}`, 40, 78);

  const tableRows = rows.map((row) => columns.map((column) => row[column] ?? ''));
  autoTable(doc, {
    startY: 100,
    head: [columns.map((column) => formatExportColumnHeader(column))],
    body: tableRows,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  doc.save(`${reportName}.pdf`);
}

export async function exportInvoicePdf(invoice, settings = {}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const pharmacy = getPharmacyInvoiceProfile(settings);
  let y = 40;

  const rows = (invoice?.items || []).map((item) => {
    const quantity = Number(item.quantity || 0);
    const unitPrice = Number(item.unit_price || 0);
    const lineSubtotal = Number((unitPrice * quantity).toFixed(2));
    const gstPercent = Number(item.gst_percent ?? invoice?.gst_percent ?? 0);
    const gstAmount = Number(((lineSubtotal * gstPercent) / 100).toFixed(2));
    const lineTotal = Number((lineSubtotal + gstAmount).toFixed(2));
    const classification = getInvoiceDrugClassification(item, settings) || 'Standard';
    const packQuantity = Number(item.pack_quantity || 0);
    const looseQuantity = Number(item.loose_quantity || (packQuantity ? 0 : quantity));

    const row = [
      item.medicine_name || item.inventoryBatch?.medicine?.medicine_name || '—',
      item.batch_no || item.inventoryBatch?.batch_no || '—',
      item.expiry_date || item.inventoryBatch?.expiry_date || '—',
      packQuantity
        ? `${packQuantity} pack${packQuantity === 1 ? '' : 's'}${looseQuantity ? ` + ${looseQuantity} loose` : ''} (${quantity} units)`
        : `${quantity} units`,
      unitPrice,
      gstPercent,
      lineTotal,
    ];
    if (settings?.show_drug_classification) row.splice(3, 0, classification);
    return row;
  });

  let logoWarning = '';
  try {
    const logoData = await loadLogoDataUrl(settings);
    const logoType = logoData.match(/^data:image\/(jpeg|png|webp);/i)?.[1]?.toUpperCase() || 'JPEG';
    doc.addImage(logoData, logoType, margin, y - 10, 60, 40);
  } catch (error) {
    logoWarning = `Invoice PDF was created without the pharmacy logo: ${error.message}`;
  }

  doc.setFontSize(18);
  if (pharmacy.pharmacyName) doc.text(pharmacy.pharmacyName, margin + 72, y);
  y += 20;
  doc.setFontSize(10);
  const pharmacyDetails = [
    pharmacy.ownerName,
    pharmacy.address,
    pharmacy.cityState,
    pharmacy.contact,
    pharmacy.website,
    pharmacy.gstin ? `GSTIN: ${pharmacy.gstin}` : '',
    pharmacy.drugLicenseNumber ? `Drug Licence: ${pharmacy.drugLicenseNumber}` : '',
    pharmacy.pharmacistLicenseNumber ? `Pharmacist Licence: ${pharmacy.pharmacistLicenseNumber}` : '',
    pharmacy.pharmacistLicenseExpiry ? `Pharmacist Licence Expiry: ${pharmacy.pharmacistLicenseExpiry}` : '',
  ].filter(Boolean);
  pharmacyDetails.forEach((detail) => {
    doc.text(detail, margin, y);
    y += 14;
  });
  y += 8;
  y += 24;
  doc.setFontSize(12);
  doc.text(`Invoice No: ${invoice?.invoice_no || ''}`, margin, y);
  doc.text(`Date: ${invoice?.invoice_date || ''}`, pageWidth - margin - 120, y);
  y += 20;
  doc.text(`Customer: ${invoice?.customer?.customer_name || 'Walk-in Customer'}`, margin, y);
  y += 24;

  autoTable(doc, {
    startY: y,
    head: [settings?.show_drug_classification
      ? ['Medicine Name', 'Batch', 'Expiry', 'Drug Class', 'Sale / Qty', 'Unit Price', 'GST %', 'Line Total']
      : ['Medicine Name', 'Batch', 'Expiry', 'Sale / Qty', 'Unit Price', 'GST %', 'Line Total']],
    body: rows,
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [15, 23, 42] },
    theme: 'grid',
    margin: { left: margin, right: margin },
    didDrawPage: (data) => {
      const currentPage = doc.internal.getCurrentPageInfo().pageNumber;
      if (currentPage > 1) {
        doc.setFontSize(9);
        doc.text('Continued...', margin, pageHeight - 20);
      }
    },
  });

  const finalY = doc.lastAutoTable.finalY + 18;
  doc.setFontSize(10);
  const subtotal = Number(invoice?.subtotal || 0);
  const discountAmount = Number(invoice?.discount_amount || 0);
  const gstAmount = Number(invoice?.gst_amount || 0);
  const totalAmount = Number((subtotal - discountAmount + gstAmount).toFixed(2));
  doc.text(`Subtotal: ${subtotal}`, margin, finalY);
  doc.text(`Discount: -${discountAmount}`, margin + 135, finalY);
  doc.text(`GST: ${gstAmount}`, margin + 270, finalY);
  doc.text(`Grand Total: ${totalAmount}`, margin + 405, finalY);

  doc.setFontSize(10);
  if (pharmacy.invoiceFooter) {
    doc.text(pharmacy.invoiceFooter, margin, Math.min(pageHeight - 40, finalY + 30));
  }
  doc.text('Authorized Signature', pageWidth - margin - 120, Math.min(pageHeight - 40, finalY + 30));

  doc.save(`invoice-${invoice?.invoice_no || 'preview'}.pdf`);
  return { warning: logoWarning };
}
