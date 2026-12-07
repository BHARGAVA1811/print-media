import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import { Breadcrumbs, Button, ConfirmDialog, InputField, SearchableDropdown } from '../../../components';
import {
  LeaveApplicationTable,
  LeaveApprovalDrawer,
  PayrollReportFilters,
} from '../../../components/payroll';
import { leaveService } from '../../../services/leaveService';
import { leaveApprovalService } from '../../../services/leaveApprovalService';
import { leavePolicyService } from '../../../services/leavePolicyService';
import { employeeService } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './LeaveApplicationList.css';

export function LeaveApplicationList() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [filters, setFilters] = useState({
    branchId: activeBranch || 'ALL',
    departmentId: '',
    employeeId: '',
    status: 'all',
    fromDate: '',
    toDate: '',
  });
  const [leaveTypeCode, setLeaveTypeCode] = useState('');
  const [search, setSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [employees, setEmployees] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [applications, setApplications] = useState([]);

  const [drawerApp, setDrawerApp] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [withdrawTarget, setWithdrawTarget] = useState(null);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      employeeService.getEmployees({ companyId }),
      leavePolicyService.getLeavePolicies({ companyId }),
      leaveService.getLeaveApplications({
        companyId,
        branchId: filters.branchId,
        departmentId: filters.departmentId,
        employeeId: filters.employeeId,
        leaveTypeCode,
        status: filters.status,
        dateFrom: filters.fromDate,
        dateTo: filters.toDate,
        search,
      }),
    ])
      .then(([masterRes, empRes, polRes, appRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setEmployees(empRes);
        setPolicies(polRes);
        setApplications(appRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, filters, leaveTypeCode, search, refreshTick, addToast]);

  const handleWithdraw = async () => {
    if (!withdrawTarget) return;
    try {
      await leaveService.withdrawLeaveApplication(withdrawTarget.id, 'Withdrawn by applicant');
      addToast({ title: 'Application Withdrawn', message: withdrawTarget.applicationNumber, type: 'success' });
      setWithdrawTarget(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Withdraw failed', message: err.message, type: 'error' });
    }
  };

  const handleCancelApproved = async () => {
    if (!cancelTarget) return;
    try {
      await leaveService.cancelApprovedLeave(cancelTarget.id, 'Cancelled with ledger reversal');
      addToast({
        title: 'Leave Cancelled & Reversed',
        message: `${cancelTarget.applicationNumber} reversed in leave ledger.`,
        type: 'success',
      });
      setCancelTarget(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Cancellation failed', message: err.message, type: 'error' });
    }
  };

  const handleDrawerDecision = async (action, app, meta) => {
    try {
      if (action === 'approve') {
        await leaveApprovalService.approveLeaveApplication(app.id, meta);
      } else if (action === 'reject') {
        await leaveApprovalService.rejectLeaveApplication(app.id, meta);
      } else if (action === 'return') {
        await leaveApprovalService.returnLeaveForCorrection(app.id, meta);
      }
      addToast({ title: 'Leave Updated', message: `${app.applicationNumber} processed.`, type: 'success' });
      setDrawerApp(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Action Failed', message: err.message, type: 'error' });
    }
  };

  return (
    <div className="screen-pay-leave-list">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Leave', to: '/payroll/leave' },
          { label: 'Applications' },
        ]}
      />

      <div className="screen-pay-leave-list__header">
        <div>
          <h1>Leave Applications</h1>
          <p>Search, inspect, edit, withdraw, or cancel employee leave requests.</p>
        </div>
        <div className="screen-pay-leave-list__actions">
          <Button
            variant="outline"
            icon={Download}
            onClick={() => leaveService.exportLeaveApplicationsCsv(applications)}
          >
            Export CSV
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => navigate('/payroll/leave/apply')}>
            New Leave Application
          </Button>
        </div>
      </div>

      <PayrollReportFilters
        branches={masters.branches}
        departments={masters.departments}
        employees={employees}
        filters={filters}
        onChange={setFilters}
        onReset={() => {
          setFilters({
            branchId: 'ALL',
            departmentId: '',
            employeeId: '',
            status: 'all',
            fromDate: '',
            toDate: '',
          });
          setLeaveTypeCode('');
          setSearch('');
        }}
        showEmployee
        showStatus
        statusOptions={[
          { value: 'all', label: 'All Statuses' },
          { value: 'Draft', label: 'Draft' },
          { value: 'Pending Approval', label: 'Pending Approval' },
          { value: 'Approved', label: 'Approved' },
          { value: 'Rejected', label: 'Rejected' },
          { value: 'Returned', label: 'Returned' },
          { value: 'Withdrawn', label: 'Withdrawn' },
          { value: 'Cancelled', label: 'Cancelled' },
        ]}
      />

      <div className="screen-pay-leave-list__subfilters">
        <SearchableDropdown
          label="Leave Type"
          clearable={false}
          options={[
            { value: '', label: 'All Leave Types' },
            ...policies.map((p) => ({
              value: p.leaveTypeCode,
              label: `${p.leaveTypeCode} — ${p.leaveTypeName}`,
            })),
          ]}
          value={leaveTypeCode}
          onChange={(val) => setLeaveTypeCode(val || '')}
        />
        <InputField
          label="Keyword Search"
          placeholder="Application #, employee name, or reason..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <LeaveApplicationTable
        applications={applications}
        onInspect={(row) => setDrawerApp(row)}
        onEdit={(row) => navigate(`/payroll/leave/applications/${row.id}/edit`)}
        onWithdraw={(row) => setWithdrawTarget(row)}
        onCancelApproved={(row) => setCancelTarget(row)}
      />

      <LeaveApprovalDrawer
        isOpen={Boolean(drawerApp)}
        application={drawerApp}
        history={drawerApp?.history || []}
        onClose={() => setDrawerApp(null)}
        onApprove={(app, meta) => handleDrawerDecision('approve', app, meta)}
        onReject={(app, meta) => handleDrawerDecision('reject', app, meta)}
        onReturn={(app, meta) => handleDrawerDecision('return', app, meta)}
      />

      <ConfirmDialog
        isOpen={Boolean(withdrawTarget)}
        title="Withdraw Leave Application?"
        message={`Withdraw ${withdrawTarget?.applicationNumber || ''}? Pending requests can be re-applied later.`}
        confirmLabel="Withdraw"
        onConfirm={handleWithdraw}
        onCancel={() => setWithdrawTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        title="Cancel Approved Leave?"
        message={`Cancelling ${cancelTarget?.applicationNumber || ''} creates a compensating REVERSAL entry in the leave ledger.`}
        confirmLabel="Cancel & Reverse Balance"
        variant="danger"
        onConfirm={handleCancelApproved}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}

export default LeaveApplicationList;
