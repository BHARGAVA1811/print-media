import { Eye, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import DataTable from '../DataTable';
import Button from '../Button';
import { PayrollStatusBadge } from './PayrollStatusBadge';
import './LeaveApplicationTable.css';

export function LeaveApplicationTable({
  applications = [],
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  onInspect,
  onEdit,
  onWithdraw,
  onQuickApprove,
  onQuickReject,
  onCancelApproved,
}) {
  const columns = [
    {
      key: 'applicationNumber',
      header: 'Application #',
      sortable: true,
      render: (_, row) => (
        <div className="ui-pay-leave-table__num">
          <strong>{row.applicationNumber}</strong>
          <span>Applied {row.applyDate || row.applicationDate}</span>
        </div>
      ),
    },
    {
      key: 'employeeName',
      header: 'Employee',
      sortable: true,
      render: (_, row) => (
        <div className="ui-pay-leave-table__emp">
          <strong>{row.employeeName}</strong>
          <span>
            {row.employeeCode} • {row.departmentName}
          </span>
        </div>
      ),
    },
    {
      key: 'leaveTypeName',
      header: 'Leave Type',
      sortable: true,
      render: (_, row) => (
        <span className="ui-pay-leave-table__type">
          <b>{row.leaveTypeCode}</b> {row.leaveTypeName}
        </span>
      ),
    },
    {
      key: 'fromDate',
      header: 'Period & Days',
      sortable: true,
      render: (_, row) => (
        <div className="ui-pay-leave-table__period">
          <span>
            {row.fromDate} → {row.toDate}
          </span>
          <small>
            {row.requestedDays} day(s)
            {row.isHalfDay ? ` (${row.halfDaySession || 'Half Day'})` : ''}
            {row.lossOfPayDays > 0 ? ` • ${row.lossOfPayDays} LOP` : ''}
          </small>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (_, row) => <PayrollStatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, row) => (
        <div className="ui-pay-leave-table__actions" onClick={(e) => e.stopPropagation()}>
          {onInspect && (
            <Button
              size="sm"
              variant="ghost"
              icon={Eye}
              onClick={() => onInspect(row)}
              title="Inspect details"
            >
              Inspect
            </Button>
          )}
          {onEdit && (row.status === 'Draft' || row.status === 'Pending Approval' || row.status === 'Returned') && (
            <Button size="sm" variant="outline" onClick={() => onEdit(row)}>
              Edit
            </Button>
          )}
          {onQuickApprove && row.status === 'Pending Approval' && (
            <Button
              size="sm"
              variant="primary"
              icon={CheckCircle2}
              onClick={() => onQuickApprove(row)}
            >
              Approve
            </Button>
          )}
          {onQuickReject && row.status === 'Pending Approval' && (
            <Button
              size="sm"
              variant="danger"
              icon={XCircle}
              onClick={() => onQuickReject(row)}
            >
              Reject
            </Button>
          )}
          {onWithdraw && (row.status === 'Draft' || row.status === 'Pending Approval') && (
            <Button
              size="sm"
              variant="ghost"
              icon={RotateCcw}
              onClick={() => onWithdraw(row)}
            >
              Withdraw
            </Button>
          )}
          {onCancelApproved && row.status === 'Approved' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onCancelApproved(row)}
            >
              Cancel Leave
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={applications}
      rowKey="id"
      selectable={selectable}
      selectedKeys={selectedKeys}
      onSelectionChange={onSelectionChange}
      onRowClick={onInspect}
      emptyTitle="No leave applications found"
      emptyDescription="Try widening your date or status filters, or create a new leave application."
    />
  );
}

export default LeaveApplicationTable;
