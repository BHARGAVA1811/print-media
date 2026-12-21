import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from '../Modal';
import Button from '../Button';
import InputField from '../InputField';
import SearchableDropdown from '../SearchableDropdown';
import DatePicker from '../DatePicker';
import {
  ATTENDANCE_STATUSES,
  calculateWorkingHours,
} from '../../utils/attendanceCalculationUtils';
import './AttendanceEditModal.css';

const STATUS_OPTIONS = ATTENDANCE_STATUSES.map((status) => ({
  value: status,
  label: status,
}));

function AttendanceEditForm({ row, onClose, onSave }) {
  const [date, setDate] = useState(row.date || '');
  const [status, setStatus] = useState(row.status || 'Present');
  const [checkInTime, setCheckInTime] = useState(row.checkInTime || '');
  const [checkOutTime, setCheckOutTime] = useState(row.checkOutTime || '');
  const [remarks, setRemarks] = useState(row.remarks || '');
  const [error, setError] = useState('');

  const hoursCalc = calculateWorkingHours({
    checkInTime,
    checkOutTime,
    breakMinutes: Number(row?.shift?.breakMinutes || 0),
    isOvernightShift: Boolean(row?.shift?.isOvernight),
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!date) {
      setError('Date is required.');
      return;
    }
    if (hoursCalc.error) {
      setError(hoursCalc.error);
      return;
    }
    if (status === 'Half Day' && !remarks.trim()) {
      setError('Please note remarks for a half-day adjustment.');
      return;
    }
    setError('');
    onSave?.({
      ...row,
      date,
      status,
      checkInTime,
      checkOutTime,
      workingHours: hoursCalc.hours,
      remarks: remarks.trim(),
    });
  };

  return (
    <form className="ui-att-modal-form" onSubmit={handleSubmit}>
      {row.hasLeaveConflict && (
        <div className="ui-att-modal-alert">
          <AlertTriangle size={16} />
          <span>
            Approved leave overlaps this date. Updating punch details preserves the leave conflict
            warning until resolved.
          </span>
        </div>
      )}

      <div className="ui-att-modal-grid">
        <DatePicker
          label="Attendance Date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          disabled={Boolean(row.lockDate)}
          helperText=""
        />
        <SearchableDropdown
          label="Attendance Status"
          required
          clearable={false}
          options={STATUS_OPTIONS}
          value={status}
          onChange={(val) => setStatus(val || 'Not Marked')}
        />
      </div>

      <div className="ui-att-modal-grid">
        <InputField
          label="Check-In Time"
          type="time"
          value={checkInTime}
          onChange={(e) => setCheckInTime(e.target.value)}
          helperText={row?.shift?.startTime ? `Shift start: ${row.shift.startTime}` : ''}
        />
        <InputField
          label="Check-Out Time"
          type="time"
          value={checkOutTime}
          onChange={(e) => setCheckOutTime(e.target.value)}
          helperText={row?.shift?.endTime ? `Shift end: ${row.shift.endTime}` : ''}
        />
      </div>

      <div className="ui-att-modal-hours">
        <span>Calculated Working Hours</span>
        <strong>
          {hoursCalc.available ? hoursCalc.formatted : hoursCalc.error || 'Unavailable (requires both punches)'}
        </strong>
      </div>

      <InputField
        label="Remarks / Punch Note"
        multiline
        rows={3}
        value={remarks}
        onChange={(e) => setRemarks(e.target.value)}
        placeholder="Field visit, biometric regularization, half-day note..."
      />

      {error && <p className="ui-att-modal-error">{error}</p>}

      <div className="ui-att-modal-footer">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          Save Attendance
        </Button>
      </div>
    </form>
  );
}

export function AttendanceEditModal({
  isOpen,
  onClose,
  row,
  onSave,
}) {
  if (!isOpen || !row) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit Attendance — ${row.employeeName}`}
      subtitle={`${row.employeeCode || row.employeeId} • ${row.date}`}
      size="md"
    >
      <AttendanceEditForm
        key={`${row.employeeId}-${row.date}-${row.status}-${row.checkInTime}-${row.checkOutTime}`}
        row={row}
        onClose={onClose}
        onSave={onSave}
      />
    </Modal>
  );
}

export default AttendanceEditModal;
