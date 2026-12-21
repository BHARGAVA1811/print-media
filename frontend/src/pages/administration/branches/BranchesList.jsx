import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building,
  Building2,
  CheckCircle2,
  Download,
  MapPin,
  Plus,
  PowerOff,
  RotateCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  Button,
  EmptyState,
  MasterDataTable,
  Modal,
  StatusBadge,
} from '../../../components';
import { BRANCH_TYPES, getBranchOperationalKey } from '../../../models/branchModel';
import { branchService } from '../../../services/branchService';
import { useCompany } from '../../../hooks/useCompany';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { canPerformAction } from '../../../services/permissionService';
import { exportRowsToCsv } from '../../../utils/exportCsv';
import './BranchesList.css';

export function BranchesList({ scopedCompany = null, basePath = '/admin/branches' }) {
  const {
    selectedCompany,
    activeBranch,
    refreshBranches,
    setActiveBranch,
  } = useCompany();
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const effectiveCompany = scopedCompany || selectedCompany;
  const isScopedToActiveWorkspace = Boolean(
    effectiveCompany?.id && selectedCompany?.id === effectiveCompany.id
  );
  const canManage = canPerformAction(user, 'manageBranches');
  const companyId = effectiveCompany?.id || '';

  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [replacementBranchId, setReplacementBranchId] = useState('');
  const [toggling, setToggling] = useState(false);

  const loadBranches = useCallback(async () => {
    if (!companyId) return [];
    const list = await branchService.getBranches(companyId);
    setBranches(list || []);
    return list || [];
  }, [companyId]);

  useEffect(() => {
    let active = true;
    if (!companyId) {
      return () => {
        active = false;
      };
    }
    branchService
      .getBranches(companyId)
      .then((list) => {
        if (!active) return;
        setBranches(list || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load branches for the selected company.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId, reloadTick]);

  const summary = useMemo(() => {
    const total = branches.length;
    const active = branches.filter((b) => b.status === 'Active').length;
    const inactive = branches.filter((b) => b.status === 'Inactive').length;
    const headOffice =
      branches.find((b) => b.isHeadOffice || b.branchType === 'Head Office') || null;
    return { total, active, inactive, headOffice };
  }, [branches]);

  const stateOptions = useMemo(
    () =>
      [...new Set(branches.map((b) => b.state).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [branches]
  );

  const cityOptions = useMemo(
    () =>
      [
        ...new Set(
          branches
            .filter((b) => !stateFilter || b.state === stateFilter)
            .map((b) => b.city)
            .filter(Boolean)
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [branches, stateFilter]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return branches.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (typeFilter !== 'all' && b.branchType !== typeFilter) return false;
      if (stateFilter && b.state !== stateFilter) return false;
      if (cityFilter && b.city !== cityFilter) return false;
      if (!q) return true;
      return (
        String(b.name || '').toLowerCase().includes(q) ||
        String(b.code || '').toLowerCase().includes(q) ||
        String(b.city || '').toLowerCase().includes(q) ||
        String(b.state || '').toLowerCase().includes(q) ||
        String(b.managerName || '').toLowerCase().includes(q)
      );
    });
  }, [branches, searchQuery, statusFilter, typeFilter, stateFilter, cityFilter]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      cityFilter ||
      stateFilter ||
      typeFilter !== 'all' ||
      statusFilter !== 'all'
  );

  const clearFilters = () => {
    setSearchQuery('');
    setCityFilter('');
    setStateFilter('');
    setTypeFilter('all');
    setStatusFilter('all');
  };

  const replacementCandidates = useMemo(() => {
    if (!deactivateTarget) return [];
    return branches.filter(
      (b) => b.id !== deactivateTarget.id && b.status === 'Active'
    );
  }, [branches, deactivateTarget]);

  const handleToggleRequest = async (row) => {
    if (!canManage) return;
    if (row.status === 'Inactive') {
      setToggling(true);
      try {
        const updated = await branchService.activateBranch(row.id, companyId);
        if (isScopedToActiveWorkspace) {
          await refreshBranches(companyId);
        }
        await loadBranches();
        addToast({
          type: 'success',
          title: 'Branch Activated',
          message: `${updated.name} (${updated.code}) is now Active.`,
        });
      } catch (err) {
        addToast({ type: 'error', title: 'Activation Failed', message: err.message });
      } finally {
        setToggling(false);
      }
      return;
    }

    const candidates = branches.filter((b) => b.id !== row.id && b.status === 'Active');
    setReplacementBranchId(candidates[0]?.id || '');
    setDeactivateTarget(row);
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setToggling(true);
    try {
      const targetOpKey = getBranchOperationalKey(deactivateTarget);
      const wasActiveBranch =
        isScopedToActiveWorkspace &&
        activeBranch &&
        (activeBranch === targetOpKey || activeBranch === deactivateTarget.id);

      const updated = await branchService.deactivateBranch(deactivateTarget.id, companyId, {
        confirmReassignDefault: true,
        replacementBranchId,
      });

      if (isScopedToActiveWorkspace) {
        let preferred = '';
        if (wasActiveBranch && replacementBranchId) {
          const rep = branches.find((b) => b.id === replacementBranchId);
          if (rep) preferred = getBranchOperationalKey(rep);
        } else if (!wasActiveBranch) {
          preferred = activeBranch;
        }

        await refreshBranches(companyId, { preferredBranch: preferred });
        if (preferred) {
          setActiveBranch(preferred);
        }
      }
      await loadBranches();

      addToast({
        type: 'info',
        title: 'Branch Deactivated',
        message: `${updated.name} marked Inactive. Historical records remain preserved.`,
      });
      setDeactivateTarget(null);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Deactivation Blocked',
        message: err.message || 'Unable to deactivate branch.',
      });
    } finally {
      setToggling(false);
    }
  };

  const columns = [
    {
      key: 'code',
      header: 'Branch Code',
      sortable: true,
      render: (v) => <span className="screen-branches-list__code-pill">{v}</span>,
    },
    {
      key: 'name',
      header: 'Branch Name',
      sortable: true,
      render: (v, row) => {
        const isCurrentActive =
          isScopedToActiveWorkspace &&
          activeBranch &&
          (activeBranch === getBranchOperationalKey(row) || activeBranch === row.id);
        return (
          <div className="screen-branches-list__cell-main">
            <div className="screen-branches-list__name-row">
              <span className="screen-branches-list__name-text">{v}</span>
              {(row.isHeadOffice || row.branchType === 'Head Office') && (
                <span className="screen-branches-list__tag screen-branches-list__tag--ho">HO</span>
              )}
              {row.isDefault && (
                <span className="screen-branches-list__tag screen-branches-list__tag--default">
                  Default
                </span>
              )}
              {isCurrentActive && (
                <span className="screen-branches-list__tag screen-branches-list__tag--active">
                  Selected
                </span>
              )}
            </div>
            {row.shortName && (
              <span className="screen-branches-list__subtext">{row.shortName}</span>
            )}
          </div>
        );
      },
    },
    { key: 'branchType', header: 'Branch Type', sortable: true },
    {
      key: 'location',
      header: 'Location',
      sortable: true,
      render: (v, row) => v || [row.city, row.state].filter(Boolean).join(', ') || '—',
    },
    {
      key: 'managerName',
      header: 'Branch Manager',
      sortable: true,
      render: (v) => v || '—',
    },
    {
      key: 'mobile',
      header: 'Contact Number',
      render: (v, row) => v || row.landline || '—',
    },
    {
      key: 'gstin',
      header: 'GSTIN',
      render: (v, row) =>
        v || (row.gstRegistrationStatus === 'Unregistered' ? 'Unregistered' : '—'),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (v) => <StatusBadge status={v} />,
    },
  ];

  return (
    <div className="screen-branches-list">
      <div className="pm-card screen-branches-list__header">
        <div className="screen-branches-list__header-left">
          <div className="screen-branches-list__title-row">
            <h1>Branch Management</h1>
            {effectiveCompany && (
              <span className="screen-branches-list__company-pill">
                <Building2 size={13} />
                <span>
                  {effectiveCompany.name} ({effectiveCompany.code})
                </span>
              </span>
            )}
          </div>
          <p className="screen-branches-list__subtitle">
            Manage operating branches, Head Office designation, default branch preference, and branch tax registrations for the selected company.
          </p>
        </div>

        <div className="screen-branches-list__header-actions">
          <Button
            variant="outline"
            size="sm"
            icon={RotateCw}
            onClick={() => {
              setLoading(true);
              setReloadTick((t) => t + 1);
            }}
            disabled={loading}
          >
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={Download}
            onClick={() =>
              exportRowsToCsv(
                `branches-${effectiveCompany?.id || 'company'}.csv`,
                columns,
                filtered
              )
            }
            disabled={filtered.length === 0}
          >
            Export CSV
          </Button>
          {canManage && (
            <Button
              variant="primary"
              icon={Plus}
              onClick={() => navigate(`${basePath}/new`)}
            >
              Add Branch
            </Button>
          )}
        </div>
      </div>

      <section className="screen-branches-list__summary" aria-label="Branch Summary">
        <div className="pm-card screen-branches-list__stat-card">
          <div className="screen-branches-list__stat-icon">
            <Building size={20} />
          </div>
          <div className="screen-branches-list__stat-meta">
            <span className="screen-branches-list__stat-label">Total Branches</span>
            <span className="screen-branches-list__stat-value">{summary.total}</span>
          </div>
        </div>

        <div className="pm-card screen-branches-list__stat-card">
          <div className="screen-branches-list__stat-icon screen-branches-list__stat-icon--ok">
            <CheckCircle2 size={20} />
          </div>
          <div className="screen-branches-list__stat-meta">
            <span className="screen-branches-list__stat-label">Active Branches</span>
            <span className="screen-branches-list__stat-value">{summary.active}</span>
          </div>
        </div>

        <div className="pm-card screen-branches-list__stat-card">
          <div className="screen-branches-list__stat-icon screen-branches-list__stat-icon--muted">
            <PowerOff size={20} />
          </div>
          <div className="screen-branches-list__stat-meta">
            <span className="screen-branches-list__stat-label">Inactive Branches</span>
            <span className="screen-branches-list__stat-value">{summary.inactive}</span>
          </div>
        </div>

        <div className="pm-card screen-branches-list__stat-card">
          <div className="screen-branches-list__stat-icon screen-branches-list__stat-icon--ho">
            <Star size={20} />
          </div>
          <div className="screen-branches-list__stat-meta">
            <span className="screen-branches-list__stat-label">Head Office</span>
            <span
              className="screen-branches-list__stat-value"
              title={summary.headOffice?.name || 'Not Designated'}
            >
              {summary.headOffice ? summary.headOffice.name : 'Not Set'}
            </span>
          </div>
        </div>
      </section>

      <section className="pm-card screen-branches-list__filters" aria-label="Branch Filters">
        <div className="screen-branches-list__filter-item">
          <label className="screen-branches-list__filter-label" htmlFor="branch-search-input">
            Branch Name / Code
          </label>
          <div className="screen-branches-list__search-wrap">
            <Search size={15} className="screen-branches-list__search-icon" />
            <input
              id="branch-search-input"
              type="search"
              className="screen-branches-list__input screen-branches-list__input--search"
              placeholder="Search name, code, city, manager..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="screen-branches-list__filter-item">
          <label className="screen-branches-list__filter-label" htmlFor="branch-state-filter">
            State
          </label>
          <select
            id="branch-state-filter"
            className="screen-branches-list__select"
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setCityFilter('');
            }}
          >
            <option value="">All States</option>
            {stateOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="screen-branches-list__filter-item">
          <label className="screen-branches-list__filter-label" htmlFor="branch-city-filter">
            City
          </label>
          <select
            id="branch-city-filter"
            className="screen-branches-list__select"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
          >
            <option value="">All Cities</option>
            {cityOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="screen-branches-list__filter-item">
          <label className="screen-branches-list__filter-label" htmlFor="branch-type-filter">
            Branch Type
          </label>
          <select
            id="branch-type-filter"
            className="screen-branches-list__select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Types</option>
            {BRANCH_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="screen-branches-list__filter-item">
          <label className="screen-branches-list__filter-label" htmlFor="branch-status-filter">
            Status
          </label>
          <select
            id="branch-status-filter"
            className="screen-branches-list__select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <div>
          <Button
            variant="outline"
            size="sm"
            icon={X}
            onClick={clearFilters}
            disabled={!hasActiveFilters}
          >
            Clear Filters
          </Button>
        </div>
      </section>

      {!loading && !error && branches.length === 0 ? (
        <div className="pm-card screen-branches-list__empty-card">
          <EmptyState
            icon={MapPin}
            title={`No branches configured for ${effectiveCompany?.shortName || 'this company'}`}
            description="Create the Head Office or first operating branch for this company to enable header branch selection and new transactions."
            actionLabel={canManage ? 'Add First Branch' : ''}
            onAction={canManage ? () => navigate(`${basePath}/new`) : undefined}
          />
        </div>
      ) : (
        <MasterDataTable
          columns={columns}
          data={filtered}
          loading={loading}
          error={error}
          onRetry={loadBranches}
          onView={(row) => navigate(`${basePath}/${encodeURIComponent(row.id)}`)}
          onEdit={
            canManage ? (row) => navigate(`${basePath}/${encodeURIComponent(row.id)}/edit`) : undefined
          }
          onToggleStatus={canManage ? handleToggleRequest : undefined}
          emptyTitle="No matching branches found"
          emptyDescription="Adjust your search or filter selections, or add a new branch."
        />
      )}

      <Modal
        isOpen={Boolean(deactivateTarget)}
        onClose={() => !toggling && setDeactivateTarget(null)}
        title={`Deactivate "${deactivateTarget?.name || ''}"`}
        subtitle="Safe deactivation preserves all historical transactions and reports."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeactivateTarget(null)}
              disabled={toggling}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmDeactivate}
              loading={toggling}
            >
              Confirm Deactivate
            </Button>
          </>
        }
      >
        {deactivateTarget && (
          <div className="screen-branches-list__deactivate-body">
            <p>
              Deactivating <strong>{deactivateTarget.name}</strong> ({deactivateTarget.code}) will prevent it from being selected for new Orders, Release Orders, Bills, or Vouchers.
            </p>

            {(deactivateTarget.isDefault || deactivateTarget.isHeadOffice) && (
              <div className="screen-branches-list__deactivate-warn">
                <strong>
                  {deactivateTarget.isHeadOffice ? 'Head Office' : 'Default Branch'} Reassignment Notice:
                </strong>{' '}
                {replacementCandidates.length > 0
                  ? 'Select another active branch below to serve as the active/default branch.'
                  : 'This is the last active branch for this company. Deactivating it will place the company in Initial Branch Setup state until another branch is activated or added.'}
              </div>
            )}

            {replacementCandidates.length > 0 &&
              (deactivateTarget.isDefault ||
                (isScopedToActiveWorkspace &&
                  (activeBranch === getBranchOperationalKey(deactivateTarget) ||
                    activeBranch === deactivateTarget.id))) && (
                <div className="screen-branches-list__filter-item">
                  <label
                    className="screen-branches-list__filter-label"
                    htmlFor="replacement-branch-select"
                  >
                    Switch / Reassign Active Default Branch To
                  </label>
                  <select
                    id="replacement-branch-select"
                    className="screen-branches-list__select"
                    value={replacementBranchId}
                    onChange={(e) => setReplacementBranchId(e.target.value)}
                  >
                    {replacementCandidates.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default BranchesList;
