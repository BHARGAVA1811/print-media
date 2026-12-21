import { useState } from 'react';
import { X, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import Button from '../Button';
import DatePicker from '../DatePicker';
import InputField from '../InputField';
import { PayrollStatusBadge } from './PayrollStatusBadge';
import { LeaveActivityTimeline } from './LeaveActivityTimeline';
import { getPayrollTodayISO } from '../../utils/payrollDateUtils';
import './LeaveApprovalDrawer.css';

export function LeaveApprovalDrawer({
  isOpen,
  onClose,
  application,
  history = [],
  onApprove,
  onReject,
  onReturn,
}) {
  const [approvedDate, setApprovedDate] = useState(() => getPayrollTodayISO());
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  if (!isOpen || !application) return null;

  const isPending = application.status === 'Pending Approval';

  const handleRejectClick = () => {
    if (!remarks.trim()) {
      setError('Approval/rejection remarks are mandatory when rejecting.');
      return;
    }
    setError('');
    onReject?.(application, { approvedDate, remarks: remarks.trim() });
  };

  const handleReturnClick = () => {
    if (!remarks.trim()) {
      setError('Please enter clarification notes before returning the application.');
      return;
    }
    setError('');
    onReturn?.(application, { remarks: remarks.trim() });
  };

  const handleApproveClick = () => {
    setError('');
    onApprove?.(application, { approvedDate, remarks: remarks.trim() });
  };

  return (
    <div className="ui-pay-drawer__backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="ui-pay-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="ui-pay-drawer__header">
          <div>
            <h3>{application.applicationNumber}</h3>
            <p>
              {application.employeeName} ({application.employeeCode}) • {application.departmentName}
            </p>
          </div>
          <button type="button" className="ui-pay-drawer__close" onClick={onClose} aria-label="Close drawer">
            <X size={18} />
          </button>
        </div>

        <div className="ui-pay-drawer__body">
          <div className="ui-pay-drawer__summary">
            <div>
              <span>Status</span>
              <PayrollStatusBadge status={application.status} />
            </div>
            <div>
              <span>Leave Type</span>
              <strong>
                {application.leaveTypeCode} — {application.leaveTypeName}
              </strong>
            </div>
            <div>
              <span>Period</span>
              <strong>
                {application.fromDate} → {application.toDate} ({application.requestedDays} days)
              </strong>
            </div>
            <div>
              <span>Paid / LOP Split</span>
              <strong>
                {application.paidDays} Paid / {application.lossOfPayDays} LOP
              </strong>
            </div>
            <div>
              <span>Reason</span>
              <p>{application.reason || '—'}</p>
            </div>
            {(application.contactAddress || application.contactPhone) && (
              <div>
                <span>Leave Contact</span>
                <p>
                  {application.contactAddress || '—'} • {application.contactPhone || '—'}
                </p>
              </div>
            )}
          </div>

          {isPending && (onApprove || onReject || onReturn) && (
            <div className="ui-pay-drawer__decision">
              <h4>Approval Decision</h4>
              <DatePicker
                label="Approved Date"
                required
                value={approvedDate}
                onChange={(e) => setApprovedDate(e.target.value)}
              />
              <InputField
                label="Remarks"
                multiline
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Approval note, rejection reason, or clarification request..."
              />
              {error && <p className="ui-pay-drawer__error">{error}</p>}
              <div className="ui-pay-drawer__actions">
                {onApprove && (
                  <Button variant="primary" icon={CheckCircle2} onClick={handleApproveClick}>
                    Approve
                  </Button>
                )}
                {onReject && (
                  <Button variant="danger" icon={XCircle} onClick={handleRejectClick}>
                    Reject
                  </Button>
                )}
                {onReturn && (
                  <Button variant="outline" icon={RotateCcw} onClick={handleReturnClick}>
                    Return for Edit
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="ui-pay-drawer__history">
            <h4>Approval Audit Trail</h4>
            <LeaveActivityTimeline items={history} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default LeaveApprovalDrawer;
