/** CM-001042 — appears on screens, invoices and print-file names. */
export function formatOrderNumber(seq: number): string {
  return `CM-${String(seq).padStart(6, "0")}`;
}

/** INV-2026-001042 */
export function formatInvoiceNumber(seq: number, date: Date = new Date()): string {
  return `INV-${date.getFullYear()}-${String(seq).padStart(6, "0")}`;
}
