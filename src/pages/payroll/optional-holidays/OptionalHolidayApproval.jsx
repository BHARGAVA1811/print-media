import { useEffect, useState } from 'react';
import { CheckCircle2, Star, XCircle } from 'lucide-react';
import { Breadcrumbs, Button, Card, DataTable, DatePicker, InputField, SearchableDropdown } from '../../../components';
import { PayrollStatusBadge } from '../../../components/payroll';
import { optionalHolidayService } from '../../../services/optionalHolidayService';
import { employeeService } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useApp } from '../../../hooks/useApp';
import { useToast } from '../../../hooks/useToast';
import { getPayrollTodayISO } from '../../../utils/payrollDateUtils';
import './OptionalHolidayApproval.css';

export function OptionalHolidayApproval() {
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
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [], departments: [] });
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      optionalHolidayService.getOptionalHolidayApplications({
        companyId,
        branchId,
        departmentId,
        status: viewMode === 'ALL' ? 'all' : viewMode,
      }),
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
  }, [companyId, branchId, departmentId, viewMode, refreshTick, addToast]);

  const handleBulk = async (action) => {
    if (!selectedKeys.length) {
      addToast({ title: 'Select rows', message: 'Check at least one request.', type: 'warning' });
      return;
    }
    if (action === 'reject' && !remarks.trim()) {
      addToast({ title: 'Remarks Required', message: 'Enter remarks before rejecting.', type: 'error' });
      return;
    }
    try {
      for (const appId of selectedKeys) {
        if (action === 'approve') {
          await optionalHolidayService.approveOptionalHoliday(appId, { approvedDate, remarks });
        } else {
          await optionalHolidayService.rejectOptionalHoliday(appId, { approvedDate, remarks });
        }
      }
      addToast({
        title: action === 'approve' ? 'Optional Holidays Approved' : 'Requests Rejected',
        message: `Updated ${selectedKeys.length} request(s).`,
        type: 'success',
      });
      setSelectedKeys([]);
      setRemarks('');
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Action Failed', message: err.message, type: 'error' });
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
  ];

  const favorited = isFavorite('/payroll/optional-holidays/approvals');

  return (
    <div className="screen-pay-oh-appr">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Optional Holidays', to: '/payroll/optional-holidays' },
          { label: 'Optional Holiday Approval' },
        ]}
      />

      <div className="screen-pay-oh-appr__header">
        <div>
          <h1>Optional Holiday Approval</h1>
          <p>Approve employee restricted-holiday requests (deducts Optional Holiday balance only for approved applicants).</p>
        </div>
        <Button
          variant="outline"
          icon={Star}
          onClick={() =>
            toggleFavorite({
              path: '/payroll/optional-holidays/approvals',
              label: 'Optional Holiday Approval',
              module: 'Payroll',
            })
          }
        >
          {favorited ? 'Favorited' : 'Add To Favorites'}
        </Button>
      </div>

      <Card title="Personal Details / View Filters">
        <div className="screen-pay-oh-appr__grid">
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
              { value: 'ALL', label: 'All Requests' },
            ]}
            value={viewMode}
            onChange={(val) => setViewMode(val || 'Pending Approval')}
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={rows}
        rowKey="id"
        selectable={viewMode === 'Pending Approval'}
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
      />

      <Card title="Approval Details">
        <div className="screen-pay-oh-appr__decision">
          <DatePicker
            label="Approved Date"
            required
            value={approvedDate}
            onChange={(e) => setApprovedDate(e.target.value)}
          />
          <InputField
            label="Remarks"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Mandatory when rejecting..."
          />
          <div className="screen-pay-oh-appr__btns">
            <Button variant="primary" icon={CheckCircle2} onClick={() => handleBulk('approve')}>
              Approve
            </Button>
            <Button variant="danger" icon={XCircle} onClick={() => handleBulk('reject')}>
              Reject
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default OptionalHolidayApproval;
