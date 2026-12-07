import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, RotateCcw } from 'lucide-react';
import { Breadcrumbs, Button, ConfirmDialog, DataTable, SearchableDropdown } from '../../../components';
import { PayrollStatusBadge } from '../../../components/payroll';
import { optionalHolidayService } from '../../../services/optionalHolidayService';
import { employeeService } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './OptionalHolidayApplicationList.css';

export function OptionalHolidayApplicationList() {
  const navigate = useNavigate();
  const { selectedCompany, activeBranch } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [branchId, setBranchId] = useState(activeBranch || 'ALL');
  const [status, setStatus] = useState('all');
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [] });
  const [rows, setRows] = useState([]);
  const [withdrawTarget, setWithdrawTarget] = useState(null);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      optionalHolidayService.getOptionalHolidayApplications({ companyId, branchId, status }),
    ])
      .then(([masterRes, listRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setRows(listRes);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, status, refreshTick, addToast]);

  const handleWithdraw = async () => {
    if (!withdrawTarget) return;
    try {
      await optionalHolidayService.withdrawOptionalHolidayApplication(withdrawTarget.id);
      addToast({ title: 'Request Withdrawn', message: withdrawTarget.applicationNumber, type: 'success' });
      setWithdrawTarget(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Withdraw failed', message: err.message, type: 'error' });
    }
  };

  const columns = [
    { key: 'applicationNumber', header: 'Application #', sortable: true },
    {
      key: 'employeeName',
      header: 'Employee',
      render: (_, r) => `${r.employeeCode} — ${r.employeeName}`,
    },
    { key: 'holidayName', header: 'Optional Holiday' },
    { key: 'holidayDate', header: 'Date', sortable: true },
    {
      key: 'status',
      header: 'Status',
      render: (_, r) => <PayrollStatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, r) =>
        r.status === 'Pending Approval' ? (
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setWithdrawTarget(r)}>
            Withdraw
          </Button>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="screen-pay-oh-list">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Optional Holidays' },
        ]}
      />

      <div className="screen-pay-oh-list__header">
        <div>
          <h1>Optional Holiday Applications</h1>
          <p>
            Track employee-opted restricted holidays (balance deducts only after approval; never
            auto-applied globally).
          </p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => navigate('/payroll/optional-holidays/apply')}>
          Apply Optional Holiday
        </Button>
      </div>

      <div className="screen-pay-oh-list__filters">
        <SearchableDropdown
          label="Branch"
          clearable={false}
          options={[
            { value: 'ALL', label: 'All Branches' },
            ...(masters.branches || []).map((b) => ({ value: b.id, label: b.name })),
          ]}
          value={branchId}
          onChange={(val) => setBranchId(val || 'ALL')}
        />
        <SearchableDropdown
          label="Status"
          clearable={false}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'Pending Approval', label: 'Pending Approval' },
            { value: 'Approved', label: 'Approved' },
            { value: 'Rejected', label: 'Rejected' },
            { value: 'Withdrawn', label: 'Withdrawn' },
          ]}
          value={status}
          onChange={(val) => setStatus(val || 'all')}
        />
      </div>

      <DataTable columns={columns} data={rows} rowKey="id" />

      <ConfirmDialog
        isOpen={Boolean(withdrawTarget)}
        title="Withdraw Optional Holiday Request?"
        message={`Withdraw ${withdrawTarget?.applicationNumber || ''}?`}
        confirmLabel="Withdraw"
        onConfirm={handleWithdraw}
        onCancel={() => setWithdrawTarget(null)}
      />
    </div>
  );
}

export default OptionalHolidayApplicationList;
