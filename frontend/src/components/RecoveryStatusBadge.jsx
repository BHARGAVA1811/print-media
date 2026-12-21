import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  PhoneCall,
} from 'lucide-react';
import './RecoveryStatusBadge.css';

const TONE_MAP = {
  // Payment & invoice statuses
  Paid: { tone: 'success', Icon: CheckCircle2 },
  Posted: { tone: 'success', Icon: CheckCircle2 },
  Completed: { tone: 'success', Icon: CheckCircle2 },
  Current: { tone: 'success', Icon: CheckCircle2 },
  'Not Due / Due Today': { tone: 'success', Icon: CheckCircle2 },

  'Partially Paid': { tone: 'warning', Icon: Clock },
  Contacted: { tone: 'info', Icon: PhoneCall },
  Scheduled: { tone: 'info', Icon: CalendarClock },
  Upcoming: { tone: 'info', Icon: CalendarClock },
  'Due Today': { tone: 'info', Icon: CalendarClock },
  'Payment Promised': { tone: 'warning', Icon: Clock },
  Rescheduled: { tone: 'warning', Icon: CalendarClock },

  Unpaid: { tone: 'neutral', Icon: Clock },
  Overdue: { tone: 'danger', Icon: AlertTriangle },
  'Above 90 Days': { tone: 'danger', Icon: AlertTriangle },
  '61–90 Days': { tone: 'orange', Icon: AlertTriangle },
  '31–60 Days': { tone: 'warning', Icon: Clock },
  '1–30 Days': { tone: 'info', Icon: Clock },
  'Due Date Not Available': { tone: 'neutral', Icon: Clock },

  High: { tone: 'danger', Icon: AlertTriangle },
  Medium: { tone: 'warning', Icon: Clock },
  Low: { tone: 'neutral', Icon: CheckCircle2 },

  Cancelled: { tone: 'muted', Icon: Ban },
  Reversed: { tone: 'danger', Icon: Ban },
  Draft: { tone: 'muted', Icon: Clock },
};

export function RecoveryStatusBadge({
  status = 'Unpaid',
  isOverdue = false,
  overdueDays = 0,
  size = 'sm',
}) {
  const cfg = TONE_MAP[status] || { tone: 'neutral', Icon: Clock };
  const Icon = cfg.Icon;

  return (
    <span className="ui-rec-badge-wrap">
      <span className={`ui-rec-badge is-${cfg.tone} is-${size}`}>
        <Icon size={size === 'md' ? 13 : 11} aria-hidden="true" />
        <span>{status}</span>
      </span>
      {isOverdue && status !== 'Overdue' && overdueDays > 0 ? (
        <span className="ui-rec-badge is-danger is-sm" title={`${overdueDays} days overdue`}>
          <AlertTriangle size={11} aria-hidden="true" />
          <span>{overdueDays}d Overdue</span>
        </span>
      ) : null}
    </span>
  );
}

export default RecoveryStatusBadge;
