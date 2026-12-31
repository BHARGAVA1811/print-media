import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ban,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  KeyRound,
  Plus,
  RotateCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  ConfirmDialog,
  EmptyState,
  Modal,
  Pagination,
  StatusBadge,
} from '../../../components';
import { UserAvatar } from '../../../components/users/UserAvatar';
import { ResetPasswordModal } from '../../../components/users/ResetPasswordModal';
import { ManageAccessModal } from '../../../components/users/ManageAccessModal';
import { userService } from '../../../services/userService';
import { companyService } from '../../../services/companyService';
import { branchService } from '../../../services/branchService';
import { canPerformAction } from '../../../services/permissionService';
import { isUserAdminRoleId } from '../../../models/userModel';
import { useAuth } from '../../../hooks/useAuth';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import { exportRowsToCsv } from '../../../utils/exportCsv';
import './UsersList.css';

function formatDateTime(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function UsersList() {
  const { user: actor } = useAuth();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const canCreate = canPerformAction(actor, 'createUser') || canPerformAction(actor, 'manageUsers');
  const canEdit = canPerformAction(actor, 'editUser') || canPerformAction(actor, 'manageUsers');
  const canDelete = canPerformAction(actor, 'deleteUser') || canPerformAction(actor, 'manageUsers');
  const canResetPwd = canPerformAction(actor, 'resetPasswords');
  const canManageAccess = canPerformAction(actor, 'manageAccess') || canPerformAction(actor, 'manageUsers');
  const canManageRoles = canPerformAction(actor, 'manageRoles');

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [branchesByCompany, setBranchesByCompany] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [statusModal, setStatusModal] = useState({ open: false, user: null, action: 'deactivate' });
  const [statusBusy, setStatusBusy] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [accessTarget, setAccessTarget] = useState(null);

  const [deleteModal, setDeleteModal] = useState({
    open: false,
    user: null,
    report: null,
    loadingReport: false,
    deleting: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [userList, roleList, compList] = await Promise.all([
        userService.getUsers(),
        userService.getRoles(),
        companyService.getCompanies(),
      ]);
      const safeComps = Array.isArray(compList) ? compList : [];
      setUsers(Array.isArray(userList) ? userList : []);
      setRoles(Array.isArray(roleList) ? roleList : []);
      setCompanies(safeComps);

      const branchPairs = await Promise.all(
        safeComps.map(async (c) => [c.id, await branchService.getBranches(c.id)])
      );
      setBranchesByCompany(Object.fromEntries(branchPairs));
    } catch (err) {
      setError(err?.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const onChanged = () => loadData();
    window.addEventListener('app-users-changed', onChanged);
    window.addEventListener('app-roles-changed', onChanged);
    return () => {
      window.removeEventListener('app-users-changed', onChanged);
      window.removeEventListener('app-roles-changed', onChanged);
    };
  }, [loadData]);

  const companyMap = useMemo(
    () => new Map(companies.map((c) => [c.id, c])),
    [companies]
  );

  const branchNameMap = useMemo(() => {
    const map = new Map();
    for (const [compId, list] of Object.entries(branchesByCompany)) {
      for (const b of list || []) {
        map.set(b.id, b.name);
        if (b.legacyBranchKey) map.set(`${compId}::${b.legacyBranchKey}`, b.name);
      }
    }
    return map;
  }, [branchesByCompany]);

  const branchFilterOptions = useMemo(() => {
    if (companyFilter && companyFilter !== 'all') {
      return branchesByCompany[companyFilter] || [];
    }
    return Object.values(branchesByCompany).flat();
  }, [branchesByCompany, companyFilter]);

  const summary = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.status === 'Active').length;
    const inactive = users.filter((u) => u.status === 'Inactive').length;
    const admins = users.filter((u) => isUserAdminRoleId(u.roleId)).length;
    return { total, active, inactive, admins };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.roleId !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (companyFilter !== 'all' && !u.hasAllCompanies) {
        if (!(u.companyAssignments || []).some((a) => a.companyId === companyFilter)) return false;
      }
      if (branchFilter !== 'all' && !u.hasAllCompanies) {
        const compEntry = (u.companyAssignments || []).find(
          (a) => companyFilter === 'all' || a.companyId === companyFilter
        );
        const hasAllBr =
          companyFilter !== 'all'
            ? Boolean(compEntry?.allBranches)
            : (u.companyAssignments || []).some((a) => a.allBranches);
        const hasBr = (u.branchAssignments || []).some((b) => b.branchId === branchFilter);
        if (!hasAllBr && !hasBr) return false;
      }
      if (!q) return true;
      return (
        String(u.fullName || '').toLowerCase().includes(q) ||
        String(u.username || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.mobile || '').toLowerCase().includes(q) ||
        String(u.id || '').toLowerCase().includes(q) ||
        String(u.role || '').toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter, companyFilter, branchFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, safePage]);

  const hasFilters = Boolean(
    searchQuery.trim() ||
      roleFilter !== 'all' ||
      companyFilter !== 'all' ||
      branchFilter !== 'all' ||
      statusFilter !== 'all'
  );

  const clearFilters = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setCompanyFilter('all');
    setBranchFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const formatAssignedCompanies = (u) => {
    if (u.hasAllCompanies) return 'All Authorized Companies';
    const list = (u.companyAssignments || [])
      .map((a) => companyMap.get(a.companyId)?.shortName || companyMap.get(a.companyId)?.code || a.companyId)
      .filter(Boolean);
    return list.length > 0 ? list.join(', ') : 'None';
  };

  const formatAssignedBranches = (u) => {
    if (u.hasAllCompanies) return 'All Branches (per Company)';
    const allBrComps = (u.companyAssignments || []).filter((a) => a.allBranches);
    if (allBrComps.length > 0 && (u.branchAssignments || []).length === 0) {
      return 'All Branches';
    }
    const labels = (u.branchAssignments || []).map(
      (ba) => branchNameMap.get(ba.branchId) || branchNameMap.get(`${ba.companyId}::${ba.branchId}`) || ba.branchId
    );
    if (allBrComps.length > 0) labels.unshift('All (scoped)');
    return labels.length > 0 ? labels.join(', ') : 'None';
  };

  const handleConfirmStatus = async () => {
    const { user: target, action } = statusModal;
    if (!target) return;
    setStatusBusy(true);
    try {
      if (action === 'activate') {
        await userService.activateUser(target.id);
        addToast({
          type: 'success',
          title: 'User Activated',
          message: `${target.fullName} (@${target.username}) is now Active.`,
        });
      } else {
        await userService.deactivateUser(target.id);
        addToast({
          type: 'success',
          title: 'User Deactivated',
          message: `${target.fullName} (@${target.username}) has been deactivated and active sessions revoked.`,
        });
      }
      setStatusModal({ open: false, user: null, action: 'deactivate' });
      loadData();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Status Update Failed',
        message: err?.message || 'Unable to change user status.',
      });
    } finally {
      setStatusBusy(false);
    }
  };

  const handleOpenDelete = async (target) => {
    setDeleteModal({ open: true, user: target, report: null, loadingReport: true, deleting: false });
    try {
      const report = await userService.getUserDependencies(target.id);
      setDeleteModal((prev) => ({ ...prev, report, loadingReport: false }));
    } catch (err) {
      setDeleteModal((prev) => ({ ...prev, loadingReport: false }));
      addToast({
        type: 'error',
        title: 'Dependency Check Failed',
        message: err?.message || 'Unable to verify account dependencies.',
      });
    }
  };

  const handleConfirmDelete = async () => {
    const target = deleteModal.user;
    if (!target) return;
    setDeleteModal((prev) => ({ ...prev, deleting: true }));
    try {
      await userService.deleteUser(target.id);
      setDeleteModal({ open: false, user: null, report: null, loadingReport: false, deleting: false });
      addToast({
        type: 'success',
        title: 'User Deleted',
        message: `Account ${target.username} (${target.id}) was permanently deleted.`,
      });
      loadData();
    } catch (err) {
      setDeleteModal((prev) => ({ ...prev, deleting: false }));
      addToast({
        type: 'error',
        title: 'Deletion Blocked',
        message: err?.message || 'Unable to delete user.',
      });
    }
  };

  const handleExport = () => {
    const rows = filteredUsers.map((u) => ({
      UserID: u.id,
      FullName: u.fullName,
      Username: u.username,
      Role: u.role,
      AssignedCompanies: formatAssignedCompanies(u),
      AssignedBranches: formatAssignedBranches(u),
      Email: u.email,
      Mobile: u.mobile,
      Status: u.status,
      LastLogin: formatDateTime(u.lastLoginAt),
    }));
    exportRowsToCsv('users-list.csv', rows);
    addToast({ type: 'info', title: 'CSV Exported', message: `Exported ${rows.length} user record(s).` });
  };

  return (
    <div className="pm-users-page">
      <Breadcrumbs
        items={[
          { label: 'Administration', to: '/admin/users' },
          { label: 'User Management', to: '/admin/users' },
          { label: 'Users List' },
        ]}
      />

      <header className="pm-users-page__header">
        <div>
          <h1 className="pm-users-page__title">User Management</h1>
          <p className="pm-users-page__subtitle">
            Manage authorized login accounts, role assignments, company &amp; branch access, and
            password resets.
            {selectedCompany?.name && (
              <span className="pm-users-page__context">
                <Building2 size={13} />
                Workspace: {selectedCompany.shortName || selectedCompany.name}
              </span>
            )}
          </p>
        </div>
        <div className="pm-users-page__header-actions">
          {canManageRoles && (
            <Button
              variant="outline"
              size="sm"
              icon={ShieldCheck}
              onClick={() => navigate('/admin/roles')}
            >
              Roles &amp; Permissions
            </Button>
          )}
          <Button variant="outline" size="sm" icon={Download} onClick={handleExport} disabled={filteredUsers.length === 0}>
            Export
          </Button>
          {canCreate && (
            <Button variant="primary" size="sm" icon={Plus} onClick={() => navigate('/admin/users/new')}>
              Add User
            </Button>
          )}
        </div>
      </header>

      <section className="pm-users-page__summary" aria-label="User summary metrics">
        <div className="pm-users-kpi">
          <div className="pm-users-kpi__icon pm-users-kpi__icon--primary">
            <Users size={20} />
          </div>
          <div>
            <span className="pm-users-kpi__label">Total Users</span>
            <strong className="pm-users-kpi__value">{summary.total}</strong>
          </div>
        </div>
        <div className="pm-users-kpi">
          <div className="pm-users-kpi__icon pm-users-kpi__icon--success">
            <UserCheck size={20} />
          </div>
          <div>
            <span className="pm-users-kpi__label">Active Users</span>
            <strong className="pm-users-kpi__value">{summary.active}</strong>
          </div>
        </div>
        <div className="pm-users-kpi">
          <div className="pm-users-kpi__icon pm-users-kpi__icon--muted">
            <UserX size={20} />
          </div>
          <div>
            <span className="pm-users-kpi__label">Inactive Users</span>
            <strong className="pm-users-kpi__value">{summary.inactive}</strong>
          </div>
        </div>
        <div className="pm-users-kpi">
          <div className="pm-users-kpi__icon pm-users-kpi__icon--accent">
            <Shield size={20} />
          </div>
          <div>
            <span className="pm-users-kpi__label">Administrators</span>
            <strong className="pm-users-kpi__value">{summary.admins}</strong>
          </div>
        </div>
      </section>

      <section className="pm-card pm-users-page__card">
        <div className="pm-users-filters">
          <div className="pm-users-filters__search">
            <Search size={15} className="pm-users-filters__search-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, username, email, mobile, user ID..."
              aria-label="Search users"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by role"
          >
            <option value="all">All Roles</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setBranchFilter('all');
              setPage(1);
            }}
            aria-label="Filter by company"
          >
            <option value="all">All Companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName || c.name}
              </option>
            ))}
          </select>

          <select
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by branch"
          >
            <option value="all">All Branches</option>
            {branchFilterOptions.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          {hasFilters && (
            <Button variant="ghost" size="sm" icon={X} onClick={clearFilters}>
              Clear
            </Button>
          )}
          <Button variant="ghost" size="sm" icon={RotateCw} onClick={loadData} title="Refresh users" />
        </div>

        {loading ? (
          <div className="pm-users-page__state">Loading authorized users...</div>
        ) : error ? (
          <div className="pm-users-page__error" role="alert">
            {error}
          </div>
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title={hasFilters ? 'No matching users found' : 'No users available in your scope'}
            description={
              hasFilters
                ? 'Try clearing or adjusting your search and filter criteria.'
                : 'Create a new user account to grant access to authorized companies and branches.'
            }
            actionLabel={hasFilters ? 'Clear Filters' : canCreate ? 'Add User' : ''}
            onAction={hasFilters ? clearFilters : canCreate ? () => navigate('/admin/users/new') : undefined}
          />
        ) : (
          <>
            <div className="pm-users-table-wrap">
              <table className="pm-users-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>User ID</th>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Assigned Company</th>
                    <th>Assigned Branches</th>
                    <th>Contact</th>
                    <th>Status</th>
                    <th>Last Login</th>
                    <th className="pm-users-table__actions-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((u) => {
                    const isSelf = actor?.id === u.id;
                    return (
                      <tr key={u.id}>
                        <td>
                          <div className="pm-users-cell-user">
                            <UserAvatar
                              src={u.profilePhoto}
                              initials={u.avatarInitials}
                              name={u.fullName}
                              size="sm"
                            />
                            <div>
                              <strong>{u.fullName}</strong>
                              {isSelf && <span className="pm-users-self-tag">You</span>}
                              {u.mustChangePassword && (
                                <span className="pm-users-pwd-tag">Pwd Change Req.</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="pm-users-mono">{u.id}</td>
                        <td className="pm-users-mono">@{u.username}</td>
                        <td>
                          <StatusBadge status={u.role} tone={isUserAdminRoleId(u.roleId) ? 'primary' : 'info'} />
                        </td>
                        <td>{formatAssignedCompanies(u)}</td>
                        <td>{formatAssignedBranches(u)}</td>
                        <td>
                          <div className="pm-users-contact">
                            <span>{u.email || '—'}</span>
                            <span className="pm-users-contact__sub">{u.mobile || '—'}</span>
                          </div>
                        </td>
                        <td>
                          <StatusBadge status={u.status} tone={u.status === 'Active' ? 'success' : 'neutral'} />
                        </td>
                        <td className="pm-users-date">{formatDateTime(u.lastLoginAt)}</td>
                        <td>
                          <div className="pm-users-actions">
                            <button
                              type="button"
                              className="pm-users-act-btn"
                              title="View User"
                              onClick={() => navigate(`/admin/users/${encodeURIComponent(u.id)}`)}
                            >
                              <Eye size={15} />
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                className="pm-users-act-btn"
                                title="Edit User"
                                onClick={() => navigate(`/admin/users/${encodeURIComponent(u.id)}/edit`)}
                              >
                                <Edit3 size={15} />
                              </button>
                            )}
                            {canManageAccess && (
                              <button
                                type="button"
                                className="pm-users-act-btn"
                                title="Manage Company & Branch Access"
                                onClick={() => setAccessTarget(u)}
                              >
                                <Building2 size={15} />
                              </button>
                            )}
                            {canResetPwd && (
                              <button
                                type="button"
                                className="pm-users-act-btn"
                                title="Reset Password"
                                onClick={() => setResetTarget(u)}
                              >
                                <KeyRound size={15} />
                              </button>
                            )}
                            {canEdit && !isSelf && (
                              <button
                                type="button"
                                className={`pm-users-act-btn ${
                                  u.status === 'Active' ? 'pm-users-act-btn--warn' : 'pm-users-act-btn--ok'
                                }`}
                                title={u.status === 'Active' ? 'Deactivate User' : 'Activate User'}
                                onClick={() =>
                                  setStatusModal({
                                    open: true,
                                    user: u,
                                    action: u.status === 'Active' ? 'deactivate' : 'activate',
                                  })
                                }
                              >
                                {u.status === 'Active' ? <Ban size={15} /> : <CheckCircle2 size={15} />}
                              </button>
                            )}
                            {canDelete && !isSelf && (
                              <button
                                type="button"
                                className="pm-users-act-btn pm-users-act-btn--danger"
                                title="Delete User"
                                onClick={() => handleOpenDelete(u)}
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredUsers.length > pageSize && (
              <div className="pm-users-page__pagination">
                <Pagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  totalItems={filteredUsers.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                />
              </div>
            )}
          </>
        )}
      </section>

      <ConfirmDialog
        isOpen={statusModal.open}
        onClose={() => !statusBusy && setStatusModal({ open: false, user: null, action: 'deactivate' })}
        onConfirm={handleConfirmStatus}
        title={statusModal.action === 'activate' ? 'Activate User Account' : 'Deactivate User Account'}
        message={
          statusModal.action === 'activate'
            ? `Restore active login access for ${statusModal.user?.fullName || ''} (@${statusModal.user?.username || ''})? Existing assignments and history will be preserved.`
            : `Deactivate ${statusModal.user?.fullName || ''} (@${statusModal.user?.username || ''})? Future logins will be blocked and active demo sessions will be invalidated while preserving historical records.`
        }
        confirmLabel={statusBusy ? 'Updating...' : statusModal.action === 'activate' ? 'Activate' : 'Deactivate'}
        tone={statusModal.action === 'activate' ? 'primary' : 'danger'}
      />

      <ResetPasswordModal
        isOpen={Boolean(resetTarget)}
        user={resetTarget}
        onClose={() => setResetTarget(null)}
        onResetComplete={() => loadData()}
      />

      <ManageAccessModal
        isOpen={Boolean(accessTarget)}
        user={accessTarget}
        onClose={() => setAccessTarget(null)}
        onSaved={() => loadData()}
      />

      <Modal
        isOpen={deleteModal.open}
        onClose={() =>
          !deleteModal.deleting &&
          setDeleteModal({ open: false, user: null, report: null, loadingReport: false, deleting: false })
        }
        title="Delete User Account"
        subtitle={
          deleteModal.user ? `${deleteModal.user.fullName} (@${deleteModal.user.username})` : ''
        }
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() =>
                setDeleteModal({ open: false, user: null, report: null, loadingReport: false, deleting: false })
              }
              disabled={deleteModal.deleting}
            >
              Cancel
            </Button>
            {deleteModal.report?.canDelete ? (
              <Button
                variant="danger"
                icon={Trash2}
                loading={deleteModal.deleting}
                onClick={handleConfirmDelete}
              >
                Permanently Delete
              </Button>
            ) : (
              deleteModal.user?.status === 'Active' && (
                <Button
                  variant="primary"
                  icon={Ban}
                  onClick={() => {
                    const target = deleteModal.user;
                    setDeleteModal({
                      open: false,
                      user: null,
                      report: null,
                      loadingReport: false,
                      deleting: false,
                    });
                    setStatusModal({ open: true, user: target, action: 'deactivate' });
                  }}
                >
                  Deactivate Instead
                </Button>
              )
            )}
          </>
        }
      >
        {deleteModal.loadingReport ? (
          <p className="pm-users-del-msg">Checking historical &amp; audit record dependencies...</p>
        ) : deleteModal.report?.canDelete ? (
          <p className="pm-users-del-msg">
            No historical business or audit references were found for{' '}
            <strong>@{deleteModal.user?.username}</strong>. Permanent deletion will remove the
            account and its demonstration credential verifier. This action cannot be undone.
          </p>
        ) : (
          <div className="pm-users-del-blocked">
            <p className="pm-users-del-blocked__reason">{deleteModal.report?.reason}</p>
            {(deleteModal.report?.dependencies || []).length > 0 && (
              <ul className="pm-users-del-blocked__list">
                {deleteModal.report.dependencies.map((d) => (
                  <li key={d.key}>
                    <span>{d.label}</span>
                    <strong>{d.count}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default UsersList;
