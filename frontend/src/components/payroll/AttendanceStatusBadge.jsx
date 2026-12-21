import { ATTENDANCE_SHORT_CODES } from '../../utils/attendanceCalculationUtils';
import './AttendanceStatusBadge.css';

const TONE_MAP = {
  Present: 'present',
  Absent: 'absent',
  'Half Day': 'halfday',
  'Approved Leave': 'leave',
  'Weekly Off': 'weekoff',
  Holiday: 'holiday',
  'Work From Home': 'present',
  'On Duty': 'present',
  'Not Marked': 'unmarked',
  'Not Applicable': 'unmarked',
};

export function AttendanceStatusBadge({
  status = 'Not Marked',
  compact = false,
  conflict = false,
  className = '',
}) {
  const tone = TONE_MAP[status] || 'unmarked';
  const shortCode = ATTENDANCE_SHORT_CODES[status] || 'NM';

  return (
    <span
      className={`ui-att-badge ui-att-badge--${tone} ${compact ? 'ui-att-badge--compact' : ''} ${
        conflict ? 'ui-att-badge--conflict' : ''
      } ${className}`.trim()}
      title={conflict ? `${status} (Conflict: Attendance vs Approved Leave)` : status}
    >
      <span>{compact ? shortCode : status}</span>
      {conflict && <span className="ui-att-badge__conflict" aria-hidden="true">!</span>}
    </span>
  );
}

export default AttendanceStatusBadge;
