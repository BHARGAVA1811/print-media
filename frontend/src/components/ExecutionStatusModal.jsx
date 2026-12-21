import { useEffect, useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import DatePicker from './DatePicker';
import InputField from './InputField';
import OrderAttachmentUpload from './OrderAttachmentUpload';
import { attachmentService } from '../services/attachmentService';
import { validateTelecastTimeRange } from '../utils/orderCalculationUtils';
import './ExecutionStatusModal.css';

const MODE_TITLES = {
  Published: 'Mark Advertisement as Published',
  Telecast: 'Mark Spot as Telecast',
  'Not Telecast': 'Mark Spot as Not Telecast',
  Cancelled: 'Cancel Advertisement Entry',
  RemarksOnly: 'Execution Remarks & Proof Attachment',
  Reschedule: 'Reschedule Telecast Window',
};

export function ExecutionStatusModal({
  isOpen,
  mode = 'Published',
  mediaType = 'Print',
  targetLabel = '',
  defaultDate = '',
  defaultTimeFrom = '19:00',
  defaultTimeTo = '20:00',
  defaultDuration = 30,
  initialRemarks = '',
  initialAttachmentIds = [],
  loading = false,
  onClose,
  onSubmit,
}) {
  const [actualDate, setActualDate] = useState(defaultDate);
  const [actualTime, setActualTime] = useState(defaultTimeFrom);
  const [actualDuration, setActualDuration] = useState(String(defaultDuration || 0));
  const [remarks, setRemarks] = useState(initialRemarks);
  const [reason, setReason] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState(defaultDate);
  const [rescheduleTimeFrom, setRescheduleTimeFrom] = useState(defaultTimeFrom);
  const [rescheduleTimeTo, setRescheduleTimeTo] = useState(defaultTimeTo);
  const [rescheduleIsNextDay, setRescheduleIsNextDay] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    attachmentService.getAttachmentsByIds(initialAttachmentIds || []).then((atts) => {
      if (active) setAttachments(atts);
    });
    return () => {
      active = false;
    };
  }, [isOpen, initialAttachmentIds]);

  if (!isOpen) return null;

  const isPositiveExec = mode === 'Published' || mode === 'Telecast';
  const requiresReason = mode === 'Not Telecast' || mode === 'Cancelled' || mode === 'Reschedule';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isPositiveExec && !actualDate) {
      setError('Actual execution date is required.');
      return;
    }
    if (requiresReason && !reason.trim()) {
      setError('Please enter a mandatory reason.');
      return;
    }
    if (mode === 'Reschedule') {
      if (!rescheduleDate) {
        setError('Reschedule date is required.');
        return;
      }
      const timeErr = validateTelecastTimeRange(
        rescheduleTimeFrom,
        rescheduleTimeTo,
        rescheduleIsNextDay
      );
      if (timeErr) {
        setError(timeErr);
        return;
      }
    }

    onSubmit?.({
      actualExecutionDate: actualDate,
      actualExecutionTime: actualTime,
      actualDurationSeconds: Number(actualDuration || 0),
      remarks: remarks.trim(),
      reason: reason.trim(),
      proofAttachmentIds: attachments.map((a) => a.id),
      rescheduleDate,
      rescheduleTimeFrom,
      rescheduleTimeTo,
      rescheduleIsNextDay,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={MODE_TITLES[mode] || 'Update Execution Status'}
      size="md"
    >
      <form className="ui-exec-modal" onSubmit={handleSubmit} noValidate>
        {targetLabel ? (
          <div className="ui-exec-modal__banner">
            Target: <strong>{targetLabel}</strong>
          </div>
        ) : null}

        {isPositiveExec ? (
          <div className="ui-exec-modal__grid">
            <DatePicker
              label={mode === 'Telecast' ? 'Actual Telecast Date' : 'Actual Publication Date'}
              value={actualDate}
              onChange={(e) => {
                setActualDate(e.target.value);
                setError('');
              }}
              required
            />
            {mediaType === 'Electronic' && (
              <>
                <div className="ui-field">
                  <label className="ui-field__label">Actual Telecast Time</label>
                  <input
                    type="time"
                    className="ui-exec-modal__input"
                    value={actualTime}
                    onChange={(e) => setActualTime(e.target.value)}
                  />
                </div>
                <InputField
                  label="Actual Aired Duration (sec)"
                  type="number"
                  min="0"
                  value={actualDuration}
                  onChange={(e) => setActualDuration(e.target.value)}
                  helperText="Booked duration and rate remain unchanged for audit."
                />
              </>
            )}
          </div>
        ) : null}

        {mode === 'Reschedule' ? (
          <div className="ui-exec-modal__grid">
            <DatePicker
              label="New Scheduled Telecast Date"
              value={rescheduleDate}
              onChange={(e) => {
                setRescheduleDate(e.target.value);
                setError('');
              }}
              required
            />
            <div className="ui-field">
              <label className="ui-field__label">New Time From</label>
              <input
                type="time"
                className="ui-exec-modal__input"
                value={rescheduleTimeFrom}
                onChange={(e) => setRescheduleTimeFrom(e.target.value)}
              />
            </div>
            <div className="ui-field">
              <label className="ui-field__label">New Time To</label>
              <input
                type="time"
                className="ui-exec-modal__input"
                value={rescheduleTimeTo}
                onChange={(e) => setRescheduleTimeTo(e.target.value)}
              />
            </div>
            <label className="ui-exec-modal__check">
              <input
                type="checkbox"
                checked={rescheduleIsNextDay}
                onChange={(e) => setRescheduleIsNextDay(e.target.checked)}
              />
              <span>Overnight / Ends Next Day</span>
            </label>
          </div>
        ) : null}

        {requiresReason ? (
          <InputField
            label={
              mode === 'Reschedule'
                ? 'Reschedule Reason (Audit Trail)'
                : mode === 'Not Telecast'
                  ? 'Reason Spot Was Not Telecast'
                  : 'Cancellation Reason'
            }
            multiline
            rows={2}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError('');
            }}
            required
          />
        ) : null}

        <InputField
          label="Execution Remarks"
          multiline
          rows={2}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Tear sheet edition note, broadcast log reference, or proof comments"
        />

        {(isPositiveExec || mode === 'RemarksOnly') ? (
          <OrderAttachmentUpload
            attachments={attachments}
            onAddAttachment={(att) => setAttachments((p) => [...p, att])}
            onRemoveAttachment={async (id) => {
              await attachmentService.removeAttachment(id);
              setAttachments((p) => p.filter((a) => a.id !== id));
            }}
            onError={(msg) => setError(msg)}
          />
        ) : null}

        {error ? <div className="ui-exec-modal__error">{error}</div> : null}

        <div className="ui-exec-modal__actions">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={mode === 'Cancelled' ? 'danger' : 'primary'}
            loading={loading}
          >
            {mode === 'Published'
              ? 'Confirm Published'
              : mode === 'Telecast'
                ? 'Confirm Telecast'
                : mode === 'Not Telecast'
                  ? 'Confirm Not Telecast'
                  : mode === 'Reschedule'
                    ? 'Confirm Reschedule'
                    : mode === 'Cancelled'
                      ? 'Confirm Ad Cancellation'
                      : 'Save Remarks & Proof'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default ExecutionStatusModal;
