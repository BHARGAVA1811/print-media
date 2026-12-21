import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock } from 'lucide-react';
import Button from './Button';
import Card from './Card';
import EmptyState from './EmptyState';
import StatusBadge from './StatusBadge';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import './UpcomingMediaSchedule.css';

export function UpcomingMediaSchedule({ schedule = [], loading = false }) {
  const [activeTab, setActiveTab] = useState('All');

  const filtered = useMemo(() => {
    if (activeTab === 'All') return schedule;
    return schedule.filter((item) => item.mediaType === activeTab);
  }, [schedule, activeTab]);

  const diaryTarget =
    activeTab === 'Electronic'
      ? '/billing/release-orders/diary-electronic'
      : '/billing/release-orders/diary-print';

  return (
    <Card
      title="Upcoming Media Schedule"
      subtitle="Sorted by date & time (cancelled orders excluded)"
      headerActions={
        <Link to={diaryTarget}>
          <Button variant="outline" size="sm" icon={ArrowRight} iconPosition="right">
            View RO Diary
          </Button>
        </Link>
      }
      className="ui-schedule"
    >
      <div className="ui-schedule__tabs" role="tablist" aria-label="Schedule Media Tabs">
        {[
          { id: 'All', label: 'All' },
          { id: 'Print', label: 'Print Media' },
          { id: 'Electronic', label: 'Electronic Media' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`ui-schedule__tab ${
              activeTab === tab.id ? 'ui-schedule__tab--active' : ''
            }`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="ui-schedule__loading">Loading media schedule...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No upcoming schedules"
          description="No active upcoming Print or Electronic placements found for this scope."
        />
      ) : (
        <ul className="ui-schedule__list">
          {filtered.slice(0, 6).map((item) => (
            <li key={item.id} className="ui-schedule__item">
              <div className="ui-schedule__date-col">
                <strong className="tabular-nums">{formatDateDDMMYYYY(item.scheduleDate)}</strong>
                <span>{item.telecastTime || 'Print Edition'}</span>
              </div>
              <div className="ui-schedule__info">
                <div className="ui-schedule__top">
                  <strong>{item.clientName}</strong>
                  <StatusBadge status={item.status} />
                </div>
                <div className="ui-schedule__meta">
                  <span>{item.publicationOrChannel}</span>
                  <span>&middot;</span>
                  <span>{item.editionOrProgramme}</span>
                  <span>&middot;</span>
                  <span>{item.mediaType}</span>
                </div>
                <div className="ui-schedule__ro">RO: {item.roNumber}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default UpcomingMediaSchedule;
