/**
 * Sanitized Dynamic Document File Name Generator (Phase 12).
 * Preserves existing document numbers, strips invalid OS chars, never generates new numbers or exposes sensitive PII.
 */

const PREFIX_BY_TYPE = {
  'print-invoice': 'Invoice',
  'electronic-invoice': 'Invoice',
  'credit-note': 'CreditNote',
  'debit-note': 'DebitNote',
  'print-ro': 'ReleaseOrder',
  'electronic-ro': 'ReleaseOrder',
  'print-order': 'OrderForm',
  'electronic-order': 'OrderForm',
  'publisher-bill': 'PublisherBill',
  'channel-bill': 'ChannelBill',
  'recovery-receipt': 'Receipt',
  'cash-receipt': 'CashReceipt',
  'bank-deposit': 'BankDeposit',
  'cash-payment': 'CashPayment',
  'bank-payment': 'BankPayment',
  'payslip': 'Payslip',
  'attendance-report': 'AttendanceReport',
  'leave-report': 'LeaveReport',
  'bank-book': 'BankBook',
  'cash-book': 'CashBook',
  'day-book': 'DayBook',
  'trial-balance': 'TrialBalance',
  'accounts-ledger': 'AccountsLedger',
  'group-ledger': 'GroupAccountsLedger',
  'outstanding-statement': 'OutstandingStatement',
  'gst-register-print': 'GSTRegister_PrintMedia',
  'gst-register-electronic': 'GSTRegister_ElectronicMedia',
};

export function sanitizeFileNameSegment(raw = '') {
  return Array.from(String(raw || '').trim())
    .map((ch) => (ch.charCodeAt(0) < 32 ? '-' : ch))
    .join('')
    .replace(/[<>:"/\\|?*]+/g, '-')
    .replace(/\s+/g, '_')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 80);
}

export function buildDocumentFileName({
  documentType = 'document',
  documentNumber = '',
  fromDate = '',
  toDate = '',
  extension = 'pdf',
}) {
  const prefix = PREFIX_BY_TYPE[documentType] || sanitizeFileNameSegment(documentType) || 'Document';
  let ref = sanitizeFileNameSegment(documentNumber);

  if (!ref && fromDate && toDate) {
    ref = `${sanitizeFileNameSegment(fromDate)}_to_${sanitizeFileNameSegment(toDate)}`;
  } else if (!ref && fromDate) {
    ref = sanitizeFileNameSegment(fromDate);
  } else if (!ref) {
    ref = 'Preview';
  }

  const cleanExt = String(extension || 'pdf').replace(/^\.+/, '').toLowerCase();
  return `${prefix}_${ref}.${cleanExt}`;
}
