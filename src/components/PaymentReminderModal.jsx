import { useEffect, useState } from 'react';
import { Copy, ExternalLink, Info, Mail, MessageCircle } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import {
  REMINDER_TEMPLATES,
  paymentReminderService,
} from '../services/paymentReminderService';
import { getLocalTodayISO } from '../utils/recoveryCalculationUtils';
import { useToast } from '../hooks/useToast';
import './PaymentReminderModal.css';

export function PaymentReminderModal({
  isOpen,
  onClose,
  companyId,
  company = null,
  clientId = '',
  invoiceIds = [],
  followUp = null,
  defaultTemplate = 'overdue',
  asOnDate = getLocalTodayISO(),
}) {
  const { addToast } = useToast();
  const [templateKey, setTemplateKey] = useState(defaultTemplate);
  const [draft, setDraft] = useState({
    recipientName: '',
    recipientEmail: '',
    recipientMobile: '',
    subject: '',
    message: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !companyId || !clientId) return undefined;
    let active = true;
    paymentReminderService
      .generatePaymentReminder({
        companyId,
        company,
        clientId,
        invoiceIds,
        followUp,
        templateKey,
        asOnDate,
      })
      .then((res) => {
        if (!active) return;
        setDraft({
          recipientName: res.recipientName,
          recipientEmail: res.recipientEmail,
          recipientMobile: res.recipientMobile,
          subject: res.subject,
          message: res.message,
        });
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, companyId, company, clientId, invoiceIds, followUp, templateKey, asOnDate]);

  const handleCopy = async () => {
    try {
      const fullText = `Subject: ${draft.subject}\n\n${draft.message}`;
      await navigator.clipboard.writeText(fullText);
      addToast({
        type: 'success',
        title: 'Reminder Copied',
        message: 'Subject and reminder message copied to clipboard for your review.',
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Copy Failed',
        message: 'Clipboard access blocked. Copy the message text manually from the preview box.',
      });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Prepare Payment Reminder — ${draft.recipientName || 'Client'}`}
      subtitle="Review and edit reminder before sharing manually (never sends messages automatically)"
      size="lg"
    >
      <div className="ui-rec-reminder">
        <div className="ui-rec-reminder__notice">
          <Info size={15} />
          <span>
            Review carefully before sending. Opening Email or WhatsApp prepares a local draft only —
            delivery status is not tracked or claimed automatically.
          </span>
        </div>

        <div className="ui-rec-reminder__row">
          <label className="ui-rec-reminder__field">
            <span>Reminder Template</span>
            <select
              value={templateKey}
              onChange={(e) => {
                setLoading(true);
                setTemplateKey(e.target.value);
              }}
            >
              {REMINDER_TEMPLATES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label className="ui-rec-reminder__field">
            <span>Recipient Email</span>
            <input
              type="text"
              value={draft.recipientEmail}
              onChange={(e) => setDraft((p) => ({ ...p, recipientEmail: e.target.value }))}
              placeholder="client@example.com"
            />
          </label>

          <label className="ui-rec-reminder__field">
            <span>WhatsApp / Mobile</span>
            <input
              type="text"
              value={draft.recipientMobile}
              onChange={(e) => setDraft((p) => ({ ...p, recipientMobile: e.target.value }))}
              placeholder="10-digit mobile"
            />
          </label>
        </div>

        <label className="ui-rec-reminder__field">
          <span>Email Subject</span>
          <input
            type="text"
            value={draft.subject}
            onChange={(e) => setDraft((p) => ({ ...p, subject: e.target.value }))}
            disabled={loading}
          />
        </label>

        <label className="ui-rec-reminder__field">
          <span>Message Preview &amp; Editor</span>
          <textarea
            rows={10}
            value={loading ? 'Generating single-client reminder...' : draft.message}
            onChange={(e) => setDraft((p) => ({ ...p, message: e.target.value }))}
            disabled={loading}
          />
        </label>

        <div className="ui-rec-reminder__actions">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button variant="outline" icon={Copy} onClick={handleCopy} disabled={loading}>
            Copy Message
          </Button>
          <a
            href={paymentReminderService.getMailtoHref(
              draft.recipientEmail,
              draft.subject,
              draft.message
            )}
            className="ui-rec-reminder__ext-link"
          >
            <Mail size={14} /> Open Email Draft <ExternalLink size={12} />
          </a>
          <a
            href={paymentReminderService.getWhatsAppHref(draft.recipientMobile, draft.message)}
            target="_blank"
            rel="noopener noreferrer"
            className="ui-rec-reminder__ext-link is-wa"
          >
            <MessageCircle size={14} /> Open WhatsApp Draft <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </Modal>
  );
}

export default PaymentReminderModal;
