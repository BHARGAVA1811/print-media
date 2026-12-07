import {
  CalendarClock,
  CheckCircle2,
  FileText,
  IndianRupee,
  PhoneCall,
  XCircle,
} from 'lucide-react';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import './FollowUpActivityTimeline.css';

const EVENT_ICON_MAP = {
  'Follow-up Created': { Icon: CalendarClock, tone: 'info' },
  'Client Contacted': { Icon: PhoneCall, tone: 'info' },
  'Note Added': { Icon: FileText, tone: 'neutral' },
  'Payment Promised': { Icon: IndianRupee, tone: 'warning' },
  'Follow-up Rescheduled': { Icon: CalendarClock, tone: 'warning' },
  'Follow-up Completed': { Icon: CheckCircle2, tone: 'success' },
  'Follow-up Cancelled': { Icon: XCircle, tone: 'danger' },
};

export function FollowUpActivityTimeline({ activities = [] }) {
  if (!activities || activities.length === 0) {
    return (
      <div className="ui-rec-timeline__empty">
        No recorded follow-up activity history yet.
      </div>
    );
  }

  return (
    <ol className="ui-rec-timeline">
      {activities.map((act) => {
        const meta = EVENT_ICON_MAP[act.activityType] || { Icon: FileText, tone: 'neutral' };
        const Icon = meta.Icon;
        const dateStr = formatDateDDMMYYYY(String(act.performedAt || '').slice(0, 10));
        return (
          <li key={act.id} className="ui-rec-timeline__item">
            <span className={`ui-rec-timeline__marker is-${meta.tone}`}>
              <Icon size={13} />
            </span>
            <div className="ui-rec-timeline__content">
              <div className="ui-rec-timeline__top">
                <strong>{act.activityType}</strong>
                <span>
                  {act.performedBy || 'admin'} · {dateStr}
                </span>
              </div>
              {act.previousStatus && act.newStatus && act.previousStatus !== act.newStatus ? (
                <div className="ui-rec-timeline__transition">
                  Status: {act.previousStatus} → <strong>{act.newStatus}</strong>
                </div>
              ) : null}
              {act.previousFollowUpDate &&
              act.newFollowUpDate &&
              act.previousFollowUpDate !== act.newFollowUpDate ? (
                <div className="ui-rec-timeline__transition">
                  Scheduled Date: {formatDateDDMMYYYY(act.previousFollowUpDate)} →{' '}
                  <strong>{formatDateDDMMYYYY(act.newFollowUpDate)}</strong>
                </div>
              ) : null}
              {act.notes ? <p className="ui-rec-timeline__notes">{act.notes}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default FollowUpActivityTimeline;
