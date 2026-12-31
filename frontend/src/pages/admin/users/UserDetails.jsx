import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { Breadcrumbs, Button, ConfirmDialog, StatusBadge } from '../../../components';
import { UserAvatar } from '../../../components/users/UserAvatar';
import { ResetPasswordModal } from '../../../components/users/ResetPasswordModal';
import { ManageAccessModal } from '../../../components/users/ManageAccessModal';
import { userService } from '../../../services/userService';
import { companyService } from '../../../services/companyService';
import { branchService } from '../../../services/branchService';
import { employeeService } from '../../../services/employeeService';
import { canPerformAction, getRolePermissionSet } from '../../../services/permissionService';
import { isUserAdminRoleId } from '../../../models/userModel';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import './UserDetails.css';

function fmtDate(iso) {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not available';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function UserDetails() {
  const { userId } = useParams();
  const { user: actor } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const canEdit = canPerformAction(actor, 'editUser') || canPerformAction(actor, 'manageUsers');
  const canManageAccess = canPerformAction(actor, 'manageAccess') || canPerformAction(actor, 'manageUsers');
  const canResetPwd = canPerformAction(actor, 'resetPasswords');

  const [target, setTarget] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [branchesByCompany, setBranchesByCompany] = useState({});
  const [linkedEmployee, setLinkedEmployee] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [resetOpen, setResetOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [u, compList] = await Promise.all([
        userService.getUserById(userId),
        companyService.getCompanies(),
      ]);
      if (!u) {
        setTarget(null);
        setError('User account not found.');
        return;
      }
      setTarget(u);
      const safeComps = Array.isArray(compList) ? compList : [];
      setCompanies(safeComps);

      const branchPairs = await Promise.all(
        safeComps.map(async (c) => [c.id, await branchService.getBranches(c.id)])
      );
      setBranchesByCompany(Object.fromEntries(branchPairs));

      if (u.employeeId) {
        const emp = await employeeService.getEmployeeById(u.employeeId);
        setLinkedEmployee(emp || null);
      } else {
        setLinkedEmployee(null);
      }

      try {
        const logs = await userService.getUserAuditLogs(u.id);
        setAuditLogs(logs || []);
      } catch {
        setAuditLogs([]);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load user details.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);
  const branchMap = useMemo(() => {
    const m = new Map();
    for (const [compId, list] of Object.entries(branchesByCompany)) {
      for (const b of list || []) {
        m.set(b.id, b);
        if (b.legacyBranchKey) m.set(`${compId}::${b.legacyBranchKey}`, b);
      }
    }
    return m;
  }, [branchesByCompany]);

  const permissionSummary = useMemo(() => {
    if (!target) return [];
    const perms = getRolePermissionSet(target);
    const catalog = userService.getPermissionsCatalog();
    return catalog.map((group) => ({
      ...group,
      granted: group.items.filter((item) => Boolean(perms[item.key])),
    }));
  }, [target]);

  const isSelf = actor?.id === target?.id;

  const handleToggleStatus = async () => {
    if (!target) return;
    setStatusBusy(true);
    try {
      if (target.status === 'Active') {
        await userService.deactivateUser(target.id);
        addToast({ type: 'success', title: 'User Deactivated', message: `${target.username} is now Inactive.` });
      } else {
        await userService.activateUser(target.id);
        addToast({ type: 'success', title: 'User Activated', message: `${target.username} is now Active.` });
      }
      setStatusConfirmOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Action Failed', message: err?.message || 'Unable to update status.' });
    } finally {
      setStatusBusy(false);
    }
  };

  if (loading) {
    return <div className="pm-user-details__state">Loading user details...</div>;
  }

  if (error || !target) {
    return (
      <div className="pm-user-details">
        <Breadcrumbs
          items={[
            { label: 'Administration', to: '/admin/users' },
            { label: 'Users List', to: '/admin/users' },
            { label: 'User Details' },
          ]}
        />
        <div className="pm-user-details__error" role="alert">
          {error || 'User account not found.'}
        </div>
        <div>
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/admin/users')}>
            Back to Users List
          </Button>
        </div>
      </div>
    );
  }

  const defaultComp = companyMap.get(target.defaultCompanyId);
  const defaultBr =
    branchMap.get(target.defaultBranchId) ||
    branchMap.get(`${target.defaultCompanyId}::${target.defaultBranchId}`);

  return (
    <div className="pm-user-details">
      <Breadcrumbs
        items={[
          { label: 'Administration', to: '/admin/users' },
          { label: 'Users List', to: '/admin/users' },
          { label: target.fullName },
        ]}
      />

      <header className="pm-card pm-user-details__hero">
        <div className="pm-user-details__hero-left">
          <UserAvatar
            src={target.profilePhoto}
            initials={target.avatarInitials}
            name={target.fullName}
            size="lg"
          />
          <div>
            <div className="pm-user-details__name-row">
              <h1>{target.fullName}</h1>
              <StatusBadge
                status={target.status}
                tone={target.status === 'Active' ? 'success' : 'neutral'}
              />
              <StatusBadge
                status={target.role}
                tone={isUserAdminRoleId(target.roleId) ? 'primary' : 'info'}
              />
            </div>
            <p className="pm-user-details__hero-meta">
              <span>@{target.username}</span>
              <span>·</span>
              <span>{target.id}</span>
              {target.designation && (
                <>
                  <span>·</span>
                  <span>{target.designation}</span>
                </>
              )}
            </p>
            {target.mustChangePassword && (
              <span className="pm-user-details__pwd-banner">
                Password change required on next login
              </span>
            )}
          </div>
        </div>

        <div className="pm-user-details__hero-actions">
          <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/admin/users')}>
            Back
          </Button>
          {canEdit && (
            <Button
              variant="primary"
              size="sm"
              icon={Edit3}
              onClick={() => navigate(`/admin/users/${encodeURIComponent(target.id)}/edit`)}
            >
              Edit User
            </Button>
          )}
          {canManageAccess && (
            <Button variant="outline" size="sm" icon={Building2} onClick={() => setAccessOpen(true)}>
              Manage Access
            </Button>
          )}
          {canResetPwd && (
            <Button variant="outline" size="sm" icon={KeyRound} onClick={() => setResetOpen(true)}>
              Reset Password
            </Button>
          )}
          {canEdit && !isSelf && (
            <Button
              variant={target.status === 'Active' ? 'danger' : 'secondary'}
              size="sm"
              icon={target.status === 'Active' ? Ban : CheckCircle2}
              onClick={() => setStatusConfirmOpen(true)}
            >
              {target.status === 'Active' ? 'Deactivate' : 'Activate'}
            </Button>
          )}
        </div>
      </header>

      <div className="pm-user-details__grid">
        <section className="pm-card pm-user-details__section">
          <h2>
            <UserIcon size={16} /> Personal &amp; Professional Details
          </h2>
          <dl className="pm-user-details__dl">
            <div>
              <dt>Display Name</dt>
              <dd>{target.displayName || target.fullName}</dd>
            </div>
            <div>
              <dt>
                <Mail size={13} /> Email
              </dt>
              <dd>{target.email || 'Not provided'}</dd>
            </div>
            <div>
              <dt>
                <Phone size={13} /> Mobile
              </dt>
              <dd>{target.mobile || 'Not provided'}</dd>
            </div>
            <div>
              <dt>Alternate Mobile</dt>
              <dd>{target.alternateMobile || 'Not provided'}</dd>
            </div>
            <div>
              <dt>Designation</dt>
              <dd>{target.designation || 'Not specified'}</dd>
            </div>
            <div>
              <dt>Department</dt>
              <dd>{target.department || 'Not specified'}</dd>
            </div>
            <div>
              <dt>Linked Employee</dt>
              <dd>
                {linkedEmployee
                  ? `${linkedEmployee.name} (${linkedEmployee.code || linkedEmployee.id})`
                  : target.employeeId || 'Not linked'}
              </dd>
            </div>
            <div>
              <dt>Joining Date</dt>
              <dd>{target.joiningDate || 'Not recorded'}</dd>
            </div>
          </dl>
        </section>

        <section className="pm-card pm-user-details__section">
          <h2>
            <Building2 size={16} /> Company &amp; Branch Access
          </h2>
          <dl className="pm-user-details__dl">
            <div>
              <dt>Default Company</dt>
              <dd>{defaultComp ? `${defaultComp.name} (${defaultComp.code})` : 'Not set'}</dd>
            </div>
            <div>
              <dt>Default Branch</dt>
              <dd>{defaultBr ? `${defaultBr.name} (${defaultBr.code})` : target.defaultBranchId || 'Not set'}</dd>
            </div>
            <div>
              <dt>Default Financial Year</dt>
              <dd>{target.defaultFinancialYearId || 'Not set'}</dd>
            </div>
          </dl>

          <div className="pm-user-details__access-list">
            <h3>Assigned Scope</h3>
            {target.hasAllCompanies ? (
              <div className="pm-user-details__scope-pill">
                <ShieldCheck size={14} /> System-Wide Access: All Authorized Companies &amp; Branches
              </div>
            ) : (target.companyAssignments || []).length === 0 ? (
              <p className="pm-user-details__muted">No companies assigned.</p>
            ) : (
              (target.companyAssignments || []).map((ca) => {
                const comp = companyMap.get(ca.companyId);
                const brs = (target.branchAssignments || []).filter((b) => b.companyId === ca.companyId);
                return (
                  <div key={ca.companyId} className="pm-user-details__comp-block">
                    <strong>{comp ? `${comp.name} (${comp.code})` : ca.companyId}</strong>
                    <div className="pm-user-details__branch-tags">
                      {ca.allBranches ? (
                        <span className="pm-user-details__tag pm-user-details__tag--all">
                          All Authorized Branches
                        </span>
                      ) : brs.length === 0 ? (
                        <span className="pm-user-details__muted">No branches assigned</span>
                      ) : (
                        brs.map((ba) => {
                          const br = branchMap.get(ba.branchId);
                          return (
                            <span key={ba.branchId} className="pm-user-details__tag">
                              <MapPin size={11} />
                              {br ? `${br.name} (${br.code})` : ba.branchId}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="pm-card pm-user-details__section">
          <h2>
            <Clock size={16} /> Account Metadata
          </h2>
          <dl className="pm-user-details__dl">
            <div>
              <dt>Account Status</dt>
              <dd>{target.status}</dd>
            </div>
            <div>
              <dt>
                <Calendar size={13} /> Created At
              </dt>
              <dd>{fmtDate(target.createdAt)}</dd>
            </div>
            <div>
              <dt>Created By</dt>
              <dd>{target.createdBy || 'Not available'}</dd>
            </div>
            <div>
              <dt>Last Updated</dt>
              <dd>{fmtDate(target.updatedAt)}</dd>
            </div>
            <div>
              <dt>Updated By</dt>
              <dd>{target.updatedBy || 'Not available'}</dd>
            </div>
            <div>
              <dt>Last Login</dt>
              <dd>{fmtDate(target.lastLoginAt)}</dd>
            </div>
            <div>
              <dt>Remarks</dt>
              <dd>{target.remarks || '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="pm-card pm-user-details__section">
          <h2>
            <ShieldCheck size={16} /> Effective Permission Summary
          </h2>
          <div className="pm-user-details__perm-groups">
            {permissionSummary.map((grp) => (
              <div key={grp.id} className="pm-user-details__perm-group">
                <h3>{grp.label}</h3>
                {grp.granted.length === 0 ? (
                  <p className="pm-user-details__muted">No permissions in this category.</p>
                ) : (
                  <div className="pm-user-details__perm-chips">
                    {grp.granted.map((p) => (
                      <span key={p.key} className="pm-user-details__perm-chip">
                        {p.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {auditLogs.length > 0 && (
        <section className="pm-card pm-user-details__section">
          <h2>Recent Account Activity</h2>
          <ul className="pm-user-details__audit">
            {auditLogs.slice(0, 10).map((log) => (
              <li key={log.id}>
                <div>
                  <strong>{log.summary}</strong>
                  <span>
                    Action: {log.action} · By {log.actorUsername}
                  </span>
                </div>
                <time>{fmtDate(log.timestamp)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ResetPasswordModal
        isOpen={resetOpen}
        user={target}
        onClose={() => setResetOpen(false)}
        onResetComplete={() => load()}
      />
      <ManageAccessModal
        isOpen={accessOpen}
        user={target}
        onClose={() => setAccessOpen(false)}
        onSaved={() => load()}
      />
      <ConfirmDialog
        isOpen={statusConfirmOpen}
        onClose={() => !statusBusy && setStatusConfirmOpen(false)}
        onConfirm={handleToggleStatus}
        title={target.status === 'Active' ? 'Deactivate User Account' : 'Activate User Account'}
        message={
          target.status === 'Active'
            ? `Deactivate ${target.fullName}? Future login will be blocked and active demo sessions will be invalidated.`
            : `Reactivate ${target.fullName} and restore authorized access?`
        }
        confirmLabel={statusBusy ? 'Updating...' : target.status === 'Active' ? 'Deactivate' : 'Activate'}
        tone={target.status === 'Active' ? 'danger' : 'primary'}
      />
    </div>
  );
}

export default UserDetails;
