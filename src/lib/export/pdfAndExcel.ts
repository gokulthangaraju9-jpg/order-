import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { Customer, FactorySettings, Invoice, Item } from "../types";
import { paisaToRupees } from "../domain/money";

export function downloadInvoicePdf(
  invoice: Invoice,
  customer: Customer,
  settings: FactorySettings,
  items: Item[]
) {
  const doc = new jsPDF();
  doc.setFontSize(15);
  doc.text(settings.factoryName, 14, 18);
  doc.setFontSize(9);
  doc.text(`GSTIN: ${settings.gstin} | State: ${settings.stateName} (${settings.stateCode})`, 14, 24);
  doc.text(settings.address, 14, 29);

  doc.setFontSize(13);
  doc.text("TAX INVOICE", 155, 18);
  doc.setFontSize(9);
  doc.text(`Invoice No: ${invoice.invoiceNumber}`, 140, 24);
  doc.text(`Date: ${invoice.invoiceDate}`, 140, 29);
  doc.text(`Status: ${invoice.status.toUpperCase()}`, 140, 34);

  doc.line(14, 38, 196, 38);

  doc.setFontSize(10);
  doc.text("Bill To:", 14, 45);
  doc.setFontSize(9);
  doc.text(customer.name, 14, 50);
  doc.text(`GSTIN: ${customer.gstin ?? "Unregistered"}`, 14, 55);
  doc.text(
    `Place of Supply: ${invoice.placeOfSupplyState} (${invoice.placeOfSupplyCode}) — ${
      invoice.isInterstate ? "Interstate (IGST)" : "Intrastate (CGST + SGST)"
    }`,
    14,
    60
  );

  const rows = invoice.lines.map((line, idx) => {
    const item = items.find((i) => i.id === line.itemId);
    return [
      String(idx + 1),
      item?.name ?? line.itemId,
      line.hsnCode,
      String(line.qty),
      `Rs ${paisaToRupees(line.unitPricePaisa).toFixed(2)}`,
      `Rs ${paisaToRupees(line.taxablePaisa).toFixed(2)}`,
      invoice.isInterstate
        ? `IGST ${line.gstRateBps / 100}%: Rs ${paisaToRupees(line.igstPaisa).toFixed(2)}`
        : `CGST ${line.gstRateBps / 200}%: Rs ${paisaToRupees(line.cgstPaisa).toFixed(2)}\nSGST ${line.gstRateBps / 200}%: Rs ${paisaToRupees(line.sgstPaisa).toFixed(2)}`,
      `Rs ${paisaToRupees(line.totalPaisa).toFixed(2)}`,
    ];
  });

  autoTable(doc, {
    startY: 66,
    head: [["#", "Item", "HSN", "Qty", "Rate", "Taxable", "GST", "Total"]],
    body: rows,
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255] },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 120;

  doc.setFontSize(9.5);
  doc.text(`Taxable Value: Rs ${paisaToRupees(invoice.taxablePaisa).toFixed(2)}`, 132, finalY + 10);
  if (invoice.isInterstate) {
    doc.text(`IGST: Rs ${paisaToRupees(invoice.igstPaisa).toFixed(2)}`, 132, finalY + 16);
  } else {
    doc.text(`CGST: Rs ${paisaToRupees(invoice.cgstPaisa).toFixed(2)}`, 132, finalY + 16);
    doc.text(`SGST: Rs ${paisaToRupees(invoice.sgstPaisa).toFixed(2)}`, 132, finalY + 22);
  }
  doc.setFontSize(11);
  doc.text(`Grand Total: Rs ${paisaToRupees(invoice.totalPaisa).toFixed(2)}`, 132, finalY + 30);

  doc.save(`${invoice.invoiceNumber.replaceAll("/", "-")}.pdf`);
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Array<Record<string, string | number>>
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function exportRowsToCsv(
  filename: string,
  rows: Array<Record<string, string | number>>
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTableToPdf(
  filename: string,
  title: string,
  headers: string[],
  rows: string[][]
) {
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(13);
  doc.text(title, 14, 16);
  autoTable(doc, {
    startY: 22,
    head: [headers],
    body: rows,
    theme: "grid",
    styles: { fontSize: 8 },
    headStyles: { fillColor: [24, 24, 27], textColor: [255, 255, 255] },
  });
  doc.save(`${filename}.pdf`);
}
