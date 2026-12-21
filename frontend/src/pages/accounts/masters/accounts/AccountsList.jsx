import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ConfirmDialog,
  MasterDataTable,
  MasterFilters,
  MasterPageHeader,
  SearchableDropdown,
  StatusBadge,
} from '../../../../components';
import { ACCOUNT_CATEGORIES, accountService } from '../../../../services/accountService';
import { accountGroupService } from '../../../../services/accountGroupService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import { exportRowsToCsv } from '../../../../utils/exportCsv';
import './AccountsList.css';

export function AccountsList() {
  const { selectedCompany, companyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const [records, setRecords] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [mediaFilter, setMediaFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      accountService.getAll({ companyId }),
      accountGroupService.getAll({ companyId }),
    ])
      .then(([accList, grpList]) => {
        if (!active) return;
        setRecords(accList);
        setGroups(grpList);
        setError('');
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load Accounts.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId, reloadTick]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (groupFilter && r.accountGroupId !== groupFilter) return false;
      if (categoryFilter && r.accountCategory !== categoryFilter) return false;
      if (mediaFilter && r.mediaType !== mediaFilter) return false;
      if (branchFilter) {
        if (r.permissionMode !== 'All' && !(r.allowedBranches || []).includes(branchFilter)) {
          return false;
        }
      }
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.accountGroupName.toLowerCase().includes(q) ||
        (r.gstin || '').toLowerCase().includes(q) ||
        (r.personName || '').toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, groupFilter, categoryFilter, branchFilter, mediaFilter, statusFilter]);

  const summary = useMemo(() => {
    const total = records.length;
    const clients = records.filter((r) => r.accountCategory === 'Client').length;
    const suppliers = records.filter(
      (r) => r.accountCategory === 'Publisher' || r.accountCategory === 'Media Company'
    ).length;
    const activeCount = records.filter((r) => r.status === 'Active').length;
    return { total, clients, suppliers, activeCount };
  }, [records]);

  const columns = [
    { key: 'code', header: 'Code', sortable: true },
    { key: 'name', header: 'Account Name', sortable: true },
    { key: 'accountGroupName', header: 'Account Group', sortable: true },
    { key: 'accountCategory', header: 'Category', sortable: true },
    {
      key: 'gstin',
      header: 'GSTIN',
      sortable: true,
      render: (v) => v || '—',
    },
    { key: 'branchAccessLabel', header: 'Branches', sortable: true },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  const handleToggleStatus = async (row) => {
    const updated = await accountService.toggleStatus(row.id);
    if (updated) {
      addToast({ type: 'info', title: `Account ${updated.status}`, message: updated.name });
      setReloadTick((t) => t + 1);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await accountService.remove(deleteTarget.id);
      addToast({ type: 'success', title: 'Deleted', message: `${deleteTarget.name} removed.` });
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      addToast({ type: 'error', title: 'Delete Blocked', message: err.message });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="screen-acc-list">
      <MasterPageHeader
        title="Accounts Master"
        description="Manage ledger accounts, clients, publishers, media companies, branch permissions, and FY opening balances."
        docRef="Doc p.30–31"
        addLabel="Create Account"
        onAddNew={() => navigate('/accounts/masters/accounts/new')}
        onRefresh={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onExportCsv={() => exportRowsToCsv('accounts-master.csv', columns, filtered)}
        exportDisabled={filtered.length === 0}
        loading={loading}
        summaryCards={
          <>
            <div className="screen-acc-list__stat">
              <span className="screen-acc-list__stat-label">Total Accounts</span>
              <strong className="screen-acc-list__stat-val">{summary.total}</strong>
            </div>
            <div className="screen-acc-list__stat">
              <span className="screen-acc-list__stat-label">Clients</span>
              <strong className="screen-acc-list__stat-val">{summary.clients}</strong>
            </div>
            <div className="screen-acc-list__stat">
              <span className="screen-acc-list__stat-label">Publishers & Media Cos.</span>
              <strong className="screen-acc-list__stat-val">{summary.suppliers}</strong>
            </div>
            <div className="screen-acc-list__stat">
              <span className="screen-acc-list__stat-label">Active Ledgers</span>
              <strong className="screen-acc-list__stat-val">{summary.activeCount}</strong>
            </div>
          </>
        }
      />

      <MasterFilters
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search code, account name, group, or GSTIN..."
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        onReset={() => {
          setSearchQuery('');
          setGroupFilter('');
          setCategoryFilter('');
          setBranchFilter('');
          setMediaFilter('');
          setStatusFilter('all');
        }}
      >
        <div className="screen-acc-list__group-filter">
          <SearchableDropdown
            label="Account Group"
            options={groups.map((g) => ({ value: g.id, label: g.name, meta: g.code }))}
            value={groupFilter}
            onChange={setGroupFilter}
            placeholder="All Groups..."
          />
        </div>

        <label className="ui-master-filters__select-wrap">
          <span className="ui-master-filters__label">Category</span>
          <select
            className="ui-master-filters__select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {ACCOUNT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="ui-master-filters__select-wrap">
          <span className="ui-master-filters__label">Branch</span>
          <select
            className="ui-master-filters__select"
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
          >
            <option value="">All Branches</option>
            {companyBranches.map((b) => (
              <option key={b.id} value={getBranchOperationalKey(b)}>
                {b.name}{b.status === 'Inactive' ? ' (Inactive)' : ''}
              </option>
            ))}
          </select>
        </label>

        <label className="ui-master-filters__select-wrap">
          <span className="ui-master-filters__label">Media Type</span>
          <select
            className="ui-master-filters__select"
            value={mediaFilter}
            onChange={(e) => setMediaFilter(e.target.value)}
          >
            <option value="">All Media</option>
            <option value="Print Media">Print Media</option>
            <option value="Electronic Media">Electronic Media</option>
          </select>
        </label>
      </MasterFilters>

      <MasterDataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        onRetry={() => {
          setLoading(true);
          setReloadTick((t) => t + 1);
        }}
        onView={(row) => navigate(`/accounts/masters/accounts/${row.id}`)}
        onEdit={(row) => navigate(`/accounts/masters/accounts/${row.id}/edit`)}
        onToggleStatus={handleToggleStatus}
        onDelete={setDeleteTarget}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Account"
        message={`Delete account "${deleteTarget?.name}"? Deletion is blocked if referenced by publications, bills, or vouchers.`}
        confirmLabel="Delete"
        tone="danger"
      />
    </div>
  );
}

export default AccountsList;
