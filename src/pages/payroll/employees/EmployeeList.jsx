import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Edit3, Eye, Power, Search, UserPlus } from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  ConfirmDialog,
  DataTable,
  InputField,
  Pagination,
  SearchableDropdown,
} from '../../../components';
import { PayrollStatusBadge, PayrollSummaryCards } from '../../../components/payroll';
import { employeeService, EMPLOYMENT_TYPES } from '../../../services/employeeService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './EmployeeList.css';

const PAGE_SIZE = 10;

export function EmployeeList() {
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [branchId, setBranchId] = useState('ALL');
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('all');
  const [employmentType, setEmploymentType] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const [masters, setMasters] = useState({ branches: [], departments: [], shifts: [] });
  const [employees, setEmployees] = useState([]);
  const [loadedKey, setLoadedKey] = useState('');
  const [confirmToggle, setConfirmToggle] = useState(null);

  const requestKey = `${companyId}|${branchId}|${departmentId}|${status}|${employmentType}|${search}|${refreshTick}`;

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      employeeService.getMasters(companyId),
      employeeService.getEmployees({
        companyId,
        branchId,
        departmentId,
        status,
        employmentType,
        search,
      }),
    ])
      .then(([masterRes, empRes]) => {
        if (!active) return;
        setMasters(masterRes);
        setEmployees(empRes);
        setLoadedKey(requestKey);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, branchId, departmentId, status, employmentType, search, requestKey, addToast]);

  const branchMap = useMemo(
    () => Object.fromEntries((masters.branches || []).map((b) => [b.id, b.name])),
    [masters.branches]
  );

  const pagedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return employees.slice(start, start + PAGE_SIZE);
  }, [employees, page]);

  const activeCount = employees.filter((e) => e.status === 'Active' || e.status === 'On Notice').length;
  const noticeCount = employees.filter((e) => e.status === 'On Notice').length;

  const handleToggleConfirm = async () => {
    if (!confirmToggle) return;
    try {
      const updated = await employeeService.toggleEmployeeStatus(confirmToggle.id);
      addToast({
        title: `Employee ${updated.status}`,
        message: `${updated.name} is now ${updated.status}.`,
        type: 'success',
      });
      setConfirmToggle(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      addToast({ title: 'Update Failed', message: err.message, type: 'error' });
    }
  };

  const columns = [
    {
      key: 'code',
      header: 'Code & Name',
      sortable: true,
      render: (_, row) => (
        <div className="screen-pay-emp-list__name-cell">
          <strong>{row.name}</strong>
          <span>
            {row.code} • {row.email || row.mobile || '—'}
          </span>
        </div>
      ),
    },
    {
      key: 'departmentName',
      header: 'Department / Role',
      sortable: true,
      render: (_, row) => (
        <div className="screen-pay-emp-list__name-cell">
          <strong>{row.departmentName || '—'}</strong>
          <span>{row.designation || row.role || 'Staff'}</span>
        </div>
      ),
    },
    {
      key: 'branchId',
      header: 'Branch / Shift',
      render: (_, row) => (
        <div className="screen-pay-emp-list__name-cell">
          <strong>{branchMap[row.branchId] || row.branchId}</strong>
          <span>{row.shiftName || 'Default Shift'}</span>
        </div>
      ),
    },
    {
      key: 'employmentType',
      header: 'Type & DOJ',
      render: (_, row) => (
        <div className="screen-pay-emp-list__name-cell">
          <strong>{row.employmentType}</strong>
          <span>Joined {row.joiningDate}</span>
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
        <div className="screen-pay-emp-list__actions" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant="ghost"
            icon={Eye}
            onClick={() => navigate(`/payroll/employees/${row.id}`)}
          >
            Profile
          </Button>
          <Button
            size="sm"
            variant="outline"
            icon={Edit3}
            onClick={() => navigate(`/payroll/employees/${row.id}/edit`)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={Power}
            onClick={() => setConfirmToggle(row)}
          >
            {row.status === 'Inactive' ? 'Activate' : 'Deactivate'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="screen-pay-emp-list">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Employees' },
        ]}
      />

      <div className="screen-pay-emp-list__header">
        <div>
          <h1>Employee Master Directory</h1>
          <p>
            Single shared workforce registry used across Order Forms, Release Orders, Recovery
            Follow-ups, Attendance, and Leave Management.
          </p>
        </div>
        <div className="screen-pay-emp-list__header-actions">
          <Button
            variant="outline"
            icon={Download}
            onClick={() => employeeService.exportEmployeesCsv(employees)}
          >
            Export CSV
          </Button>
          <Button
            variant="primary"
            icon={UserPlus}
            onClick={() => navigate('/payroll/employees/new')}
          >
            Add Employee
          </Button>
        </div>
      </div>

      <PayrollSummaryCards
        columns={3}
        cards={[
          {
            key: 'total',
            label: 'Matching Profiles',
            value: employees.length,
            subtext: loadedKey === requestKey ? 'Live registry count' : 'Loading...',
            icon: 'users',
            tone: 'info',
          },
          {
            key: 'active',
            label: 'Active / On Notice',
            value: activeCount,
            subtext: `${noticeCount} currently on notice period`,
            icon: 'present',
            tone: 'success',
          },
          {
            key: 'leave-elig',
            label: 'Leave Eligible',
            value: employees.filter((e) => e.leaveEligible !== false && e.status !== 'Inactive').length,
            subtext: 'Participating in Leave & Holiday policies',
            icon: 'holiday',
            tone: 'neutral',
          },
        ]}
      />

      <div className="screen-pay-emp-list__filters">
        <InputField
          label="Search Employee"
          icon={Search}
          placeholder="Name, code, designation or phone..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <SearchableDropdown
          label="Branch"
          clearable={false}
          options={[
            { value: 'ALL', label: 'All Branches' },
            ...(masters.branches || []).map((b) => ({ value: b.id, label: b.name })),
          ]}
          value={branchId}
          onChange={(val) => {
            setBranchId(val || 'ALL');
            setPage(1);
          }}
        />
        <SearchableDropdown
          label="Department"
          clearable={false}
          options={[
            { value: '', label: 'All Departments' },
            ...(masters.departments || []).map((d) => ({ value: d.id, label: d.name })),
          ]}
          value={departmentId}
          onChange={(val) => {
            setDepartmentId(val || '');
            setPage(1);
          }}
        />
        <SearchableDropdown
          label="Employment Type"
          clearable={false}
          options={[
            { value: 'all', label: 'All Types' },
            ...EMPLOYMENT_TYPES.map((t) => ({ value: t, label: t })),
          ]}
          value={employmentType}
          onChange={(val) => {
            setEmploymentType(val || 'all');
            setPage(1);
          }}
        />
        <SearchableDropdown
          label="Status"
          clearable={false}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'Active', label: 'Active' },
            { value: 'On Notice', label: 'On Notice' },
            { value: 'Inactive', label: 'Inactive' },
          ]}
          value={status}
          onChange={(val) => {
            setStatus(val || 'all');
            setPage(1);
          }}
        />
      </div>

      <DataTable
        columns={columns}
        data={pagedRows}
        rowKey="id"
        onRowClick={(row) => navigate(`/payroll/employees/${row.id}`)}
        emptyTitle="No employees match filters"
        emptyDescription="Clear filters or add a new employee record."
      />

      <Pagination
        currentPage={page}
        totalItems={employees.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmToggle)}
        title={confirmToggle?.status === 'Inactive' ? 'Activate Employee?' : 'Deactivate Employee?'}
        message={`Change status of ${confirmToggle?.name || ''} (${confirmToggle?.code || ''})? Attendance history and past leave ledgers remain intact.`}
        confirmLabel="Confirm Status Change"
        onConfirm={handleToggleConfirm}
        onCancel={() => setConfirmToggle(null)}
      />
    </div>
  );
}

export default EmployeeList;
