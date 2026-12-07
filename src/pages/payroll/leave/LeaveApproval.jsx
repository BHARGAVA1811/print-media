import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Star, XCircle } from 'lucide-react';
import { Breadcrumbs, Button, Card, DatePicker, InputField, SearchableDropdown } from '../../../components';
import { LeaveApplicationTable, LeaveApprovalDrawer, PayrollSummaryCards } from '../../../components/payroll';
import { leaveApprovalService } from '../../../services/leaveApprovalService';
import { employeeService } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useApp } from '../../../hooks/useApp';
import { useToast } from '../../../hooks/useToast';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import './LeaveApproval.css';

export function LeaveApproval() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { isFavorite, toggleFavorite } = useApp();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [departmentId, setDepartmentId] = useState('');
  const [viewMode, setViewMode] = useState('Pending Approval');
  const [approvedDate, setApprovedDate] = useState(() => getPayrollTodayISO());
  const [remarks, setRemarks] = useState('');
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [drawerApp, setDrawerApp] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [queue, setQueue] = useState([]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      leaveApprovalService.getApprovalQueue({
        companyId,
        branchId,
        departmentId,
        viewMode,
      }),
    ])
      .then(([masterRes, queueRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setQueue(queueRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, departmentId, viewMode, refreshTick, addToast]);

  const handleBulkDecision = async (decision) => {
    if (!selectedKeys.length) {
      addToast({ title: 'Select applications', message: 'Check at least one row to approve/reject.', type: 'warning' });
      return;
    }
    if (decision === 'reject' && !remarks.trim()) {
      addToast({ title: 'Remarks Required', message: 'Enter rejection remarks before rejecting.', type: 'error' });
      return;
    }
    try {
      for (const appId of selectedKeys) {
        if (decision === 'approve') {
          await leaveApprovalService.approveLeaveApplication(appId, { approvedDate, remarks });
        } else {
          await leaveApprovalService.rejectLeaveApplication(appId, { approvedDate, remarks });
        }
      }
      addToast({
        title: decision === 'approve' ? 'Leaves Approved' : 'Leaves Rejected',
        message: `Processed ${selectedKeys.length} leave request(s).`,
        type: 'success',
      });
      setSelectedKeys([]);
      setRemarks('');
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Action Failed', message: err.message, type: 'error' });
    }
  };

  const handleSingleAction = async (action, app, meta) => {
    try {
      if (action === 'approve') {
        await leaveApprovalService.approveLeaveApplication(app.id, meta);
      } else if (action === 'reject') {
        await leaveApprovalService.rejectLeaveApplication(app.id, meta);
      } else {
        await leaveApprovalService.returnLeaveForCorrection(app.id, meta);
      }
      addToast({ title: 'Decision Recorded', message: `${app.applicationNumber} updated.`, type: 'success' });
      setDrawerApp(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Action Failed', message: err.message, type: 'error' });
    }
  };

  const favorited = isFavorite('/payroll/leave/approvals');

  return (
    <div className="screen-pay-leave-appr">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Leave', to: '/payroll/leave' },
          { label: 'Leave Approval' },
        ]}
      />

      <div className="screen-pay-leave-appr__header">
        <div>
          <h1>Leave Approval</h1>
          <p>
            Review pending employee leave applications, deduct ledger balances on approval, or
            reject with mandatory remarks.
          </p>
        </div>
        <div className="screen-pay-leave-appr__actions">
          <Button
            variant="outline"
            icon={Star}
            onClick={() =>
              toggleFavorite({
                path: '/payroll/leave/approvals',
                label: 'Leave Approval',
                module: 'Payroll',
              })
            }
          >
            {favorited ? 'Favorited' : 'Add To Favorites'}
          </Button>
          <Button variant="outline" onClick={() => navigate('/payroll/leave/applications')}>
            All Applications
          </Button>
        </div>
      </div>

      <PayrollSummaryCards
        columns={3}
        cards={[
          {
            key: 'queue-count',
            label: `Queue (${viewMode})`,
            value: queue.length,
            subtext: 'Matching current Branch & Department filter',
            icon: 'pending',
            tone: 'warning',
          },
          {
            key: 'selected-count',
            label: 'Selected for Batch Action',
            value: selectedKeys.length,
            subtext: 'Use checkboxes below for bulk approve/reject',
            icon: 'present',
            tone: 'info',
          },
          {
            key: 'total-days',
            label: 'Total Requested Days in View',
            value: queue.reduce((sum, item) => sum + Number(item.requestedDays || 0), 0),
            subtext: 'Combined paid + LOP requested days',
            icon: 'holiday',
            tone: 'neutral',
          },
        ]}
      />

      <Card title="Personal Details / Queue Filters">
        <div className="screen-pay-leave-appr__grid">
          <SearchableDropdown
            label="Branch"
            required
            clearable={false}
            options={[
              { value: 'ALL', label: 'All Branches' },
              ...(masters.branches || []).map((b) => ({ value: b.id, label: b.name })),
            ]}
            value={branchId}
            onChange={(val) => setBranchId(val || 'ALL')}
          />
          <SearchableDropdown
            label="Department"
            required
            clearable={false}
            options={[
              { value: '', label: 'All Departments' },
              ...(masters.departments || []).map((d) => ({ value: d.id, label: d.name })),
            ]}
            value={departmentId}
            onChange={(val) => setDepartmentId(val || '')}
          />
          <SearchableDropdown
            label="View"
            clearable={false}
            options={[
              { value: 'Pending Approval', label: 'Pending Approval' },
              { value: 'Approved', label: 'Approved' },
              { value: 'Rejected', label: 'Rejected' },
              { value: 'ALL', label: 'All Applications' },
            ]}
            value={viewMode}
            onChange={(val) => setViewMode(val || 'Pending Approval')}
          />
        </div>
      </Card>

      <LeaveApplicationTable
        applications={queue}
        selectable={viewMode === 'Pending Approval'}
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        onInspect={(row) => setDrawerApp(row)}
        onQuickApprove={(row) => handleSingleAction('approve', row, { approvedDate, remarks })}
        onQuickReject={(row) => setDrawerApp(row)}
      />

      <Card title="Approval Details (Bulk Decision)">
        <div className="screen-pay-leave-appr__decision">
          <DatePicker
            label="Approved Date"
            required
            value={approvedDate}
            onChange={(e) => setApprovedDate(e.target.value)}
          />
          <InputField
            label="Remarks"
            multiline
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Mandatory when rejecting; optional when approving..."
          />
          <div className="screen-pay-leave-appr__decision-btns">
            <Button variant="primary" icon={CheckCircle2} onClick={() => handleBulkDecision('approve')}>
              Approve Selected
            </Button>
            <Button variant="danger" icon={XCircle} onClick={() => handleBulkDecision('reject')}>
              Reject Selected
            </Button>
          </div>
        </div>
      </Card>

      <LeaveApprovalDrawer
        isOpen={Boolean(drawerApp)}
        application={drawerApp}
        history={drawerApp?.history || []}
        onClose={() => setDrawerApp(null)}
        onApprove={(app, meta) => handleSingleAction('approve', app, meta)}
        onReject={(app, meta) => handleSingleAction('reject', app, meta)}
        onReturn={(app, meta) => handleSingleAction('return', app, meta)}
      />
    </div>
  );
}

export default LeaveApproval;
