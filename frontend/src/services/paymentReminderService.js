import { mockDelay } from './apiClient';
import { buildScopedRecoveryContext } from './recoveryService';
import { getLocalTodayISO } from '../utils/recoveryCalculationUtils';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';

export const REMINDER_TEMPLATES = [
  { key: 'friendly', label: 'Friendly Payment Reminder' },
  { key: 'due_today', label: 'Invoice Due Today' },
  { key: 'overdue', label: 'Overdue Payment Reminder' },
  { key: 'commitment', label: 'Payment Commitment Follow-up' },
  { key: 'statement', label: 'Outstanding Statement Reminder' },
];

export const paymentReminderService = {
  async generatePaymentReminder({
    companyId,
    company = null,
    clientId,
    invoiceIds = [],
    followUp = null,
    templateKey = 'overdue',
    asOnDate = getLocalTodayISO(),
  }) {
    if (!companyId || !clientId) {
      throw new Error('Company and Client are required to prepare a payment reminder.');
    }

    const ctx = buildScopedRecoveryContext({
      companyId,
      branchId: 'ALL',
      asOnDate,
    });

    const client = ctx.accountLookup[clientId];
    if (!client) {
      throw new Error('Client not found in active company.');
    }

    // Strictly enforce single-client invoice isolation — never expose another client's bills
    const openClientInvoices = ctx.evaluatedInvoices
      .filter((i) => i.clientId === clientId && i.isActiveReceivable && i.outstandingAmount > 0)
      .sort((a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99'));

    const selectedInvoices =
      Array.isArray(invoiceIds) && invoiceIds.length > 0
        ? openClientInvoices.filter((i) => invoiceIds.includes(i.id))
        : openClientInvoices;

    const totalOutstanding = selectedInvoices.reduce(
      (s, i) => s + Number(i.outstandingAmount || 0),
      0
    );
    const primaryInvoice = selectedInvoices[0] || null;
    const invoiceSummaryLines =
      selectedInvoices.length > 0
        ? selectedInvoices
            .map(
              (inv) =>
                `• ${inv.billNumber} | Dated: ${formatDateDDMMYYYY(inv.billDate)} | Due: ${
                  inv.dueDate ? formatDateDDMMYYYY(inv.dueDate) : 'On Receipt'
                } | Balance: ${formatCurrencyINR(inv.outstandingAmount)}${
                  inv.isOverdue ? ` (${inv.overdueDays} days overdue)` : ''
                }`
            )
            .join('\n')
        : '• No specific open invoice selected';

    const agencyName = company?.name || 'Advertising Agency';
    const agencyContactParts = [company?.location, company?.gstin ? `GSTIN: ${company.gstin}` : '']
      .filter(Boolean)
      .join(' · ');

    const greeting = `Dear ${client.personName || client.name},`;
    const closing = `\n\nKindly review and share payment confirmation or UTR details at your convenience.\n\nWarm regards,\nAccounts Receivable Desk\n${agencyName}${
      agencyContactParts ? `\n${agencyContactParts}` : ''
    }`;

    let subject = '';
    let body = '';

    switch (templateKey) {
      case 'friendly':
        subject = `Gentle Payment Reminder — Outstanding Balance ${formatCurrencyINR(totalOutstanding)} (${client.name})`;
        body = `${greeting}\n\nThis is a friendly reminder regarding the upcoming / open balance of ${formatCurrencyINR(
          totalOutstanding
        )} for ${client.name} as of ${formatDateDDMMYYYY(asOnDate)}:\n\n${invoiceSummaryLines}${closing}`;
        break;
      case 'due_today':
        subject = `Payment Due Today — ${primaryInvoice?.billNumber || client.name}`;
        body = `${greeting}\n\nPlease note that payment of ${formatCurrencyINR(
          totalOutstanding
        )} falls due today (${formatDateDDMMYYYY(asOnDate)}) against:\n\n${invoiceSummaryLines}${closing}`;
        break;
      case 'commitment': {
        const promisedText =
          followUp?.promisedPaymentAmount > 0
            ? `${formatCurrencyINR(followUp.promisedPaymentAmount)} committed for ${formatDateDDMMYYYY(
                followUp.promisedPaymentDate
              )}`
            : 'recent payment discussion';
        subject = `Payment Commitment Follow-up — ${client.name}`;
        body = `${greeting}\n\nFollowing up on our ${promisedText} regarding total open receivables of ${formatCurrencyINR(
          totalOutstanding
        )}:\n\n${invoiceSummaryLines}${closing}`;
        break;
      }
      case 'statement':
        subject = `Outstanding Statement as on ${formatDateDDMMYYYY(asOnDate)} — ${client.name}`;
        body = `${greeting}\n\nPlease find below your Outstanding Statement summary as of ${formatDateDDMMYYYY(
          asOnDate
        )} totalling ${formatCurrencyINR(totalOutstanding)}:\n\n${invoiceSummaryLines}${closing}`;
        break;
      case 'overdue':
      default:
        subject = `Overdue Payment Reminder — ${primaryInvoice?.billNumber || client.name} (${formatCurrencyINR(
          totalOutstanding
        )})`;
        body = `${greeting}\n\nOur records indicate an overdue receivable balance of ${formatCurrencyINR(
          totalOutstanding
        )} as of ${formatDateDDMMYYYY(asOnDate)} for the following invoice(s):\n\n${invoiceSummaryLines}${closing}`;
        break;
    }

    return mockDelay(
      {
        templateKey,
        recipientName: client.name,
        recipientContact: client.personName || '',
        recipientEmail: client.email || '',
        recipientMobile: client.mobile || client.phone || '',
        subject,
        message: body,
        totalOutstanding,
        invoiceCount: selectedInvoices.length,
      },
      30
    );
  },

  getMailtoHref(email, subject, body) {
    const cleanEmail = String(email || '').trim();
    return `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(
      subject || ''
    )}&body=${encodeURIComponent(body || '')}`;
  },

  getWhatsAppHref(mobile, body) {
    const digits = String(mobile || '').replace(/\D/g, '');
    const normalized = digits.length === 10 ? `91${digits}` : digits;
    const prefix = normalized ? `https://wa.me/${normalized}?text=` : 'https://wa.me/?text=';
    return `${prefix}${encodeURIComponent(body || '')}`;
  },
};
