import { useCallback, useEffect, useState } from 'react';
import { Lock, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { Breadcrumbs, Button, StatusBadge } from '../../../components';
import {
  PROTECTED_SUPER_ADMIN_PERMISSIONS,
  ROLE_IDS,
} from '../../../models/userModel';
import { userService } from '../../../services/userService';
import {
  canGrantPermission,
  canPerformAction,
  isSuperAdminUser,
  resolveRoleDefinition,
} from '../../../services/permissionService';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import './RolesPermissions.css';

export function RolesPermissions() {
  const { user: actor } = useAuth();
  const { addToast } = useToast();

  const canManageRoles = canPerformAction(actor, 'manageRoles');
  const actorIsSuper = isSuperAdminUser(actor);
  const actorRole = resolveRoleDefinition(actor);
  const catalog = userService.getPermissionsCatalog();

  const [roles, setRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [draftPerms, setDraftPerms] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await userService.getRoles();
      const safe = Array.isArray(list) ? list : [];
      setRoles(safe);
      setSelectedRoleId((prev) => {
        const nextId = prev && safe.some((r) => r.id === prev) ? prev : safe[0]?.id || '';
        const found = safe.find((r) => r.id === nextId);
        setDraftPerms(new Set(found?.permissions || []));
        return nextId;
      });
    } catch (err) {
      setError(err?.message || 'Unable to load roles and permissions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || null;
  const isTargetSuper = selectedRole?.id === ROLE_IDS.SUPER_ADMIN;
  const canEditSelectedRole =
    canManageRoles &&
    selectedRole &&
    (actorIsSuper ||
      (!isTargetSuper && Number(selectedRole.rank || 0) < Number(actorRole?.rank || 0)));

  const handleSelectRole = (role) => {
    setSelectedRoleId(role.id);
    setDraftPerms(new Set(role.permissions || []));
    setError('');
  };

  const togglePermission = (permKey) => {
    if (!canEditSelectedRole) return;
    if (isTargetSuper && PROTECTED_SUPER_ADMIN_PERMISSIONS.includes(permKey)) {
      addToast({
        type: 'warning',
        title: 'Protected Permission',
        message: 'Essential Super Admin permissions cannot be removed.',
      });
      return;
    }
    const isCurrentlyOn = draftPerms.has(permKey);
    if (!isCurrentlyOn && !canGrantPermission(actor, permKey)) {
      addToast({
        type: 'error',
        title: 'Privilege Escalation Blocked',
        message: 'You cannot grant a permission outside your own grantable scope.',
      });
      return;
    }
    setDraftPerms((prev) => {
      const next = new Set(prev);
      if (next.has(permKey)) next.delete(permKey);
      else next.add(permKey);
      return next;
    });
  };

  const handleReset = () => {
    if (!selectedRole) return;
    setDraftPerms(new Set(selectedRole.permissions || []));
    setError('');
  };

  const handleSave = async () => {
    if (!selectedRole || !canEditSelectedRole || saving) return;
    setSaving(true);
    setError('');
    try {
      const updated = await userService.updateRolePermissions(selectedRole.id, [...draftPerms]);
      setRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setDraftPerms(new Set(updated.permissions || []));
      addToast({
        type: 'success',
        title: 'Permissions Saved',
        message: `Updated permission matrix for ${updated.name}. Changes apply immediately.`,
      });
    } catch (err) {
      setError(err?.message || 'Unable to save role permissions.');
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = (() => {
    if (!selectedRole) return false;
    const orig = new Set(selectedRole.permissions || []);
    if (orig.size !== draftPerms.size) return true;
    for (const p of draftPerms) {
      if (!orig.has(p)) return true;
    }
    return false;
  })();

  return (
    <div className="pm-roles-page">
      <Breadcrumbs
        items={[
          { label: 'Administration', to: '/admin/users' },
          { label: 'User Management', to: '/admin/users' },
          { label: 'Roles & Permissions' },
        ]}
      />

      <header className="pm-roles-page__header">
        <div>
          <h1>Roles &amp; Permissions</h1>
          <p>
            Configure centralized role-based access control across ERP modules. Anti-escalation
            safeguards prevent granting permissions outside your own scope.
          </p>
        </div>
        {canEditSelectedRole && (
          <div className="pm-roles-page__header-actions">
            <Button
              variant="outline"
              size="sm"
              icon={RotateCcw}
              onClick={handleReset}
              disabled={!hasChanges || saving}
            >
              Revert
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Save}
              loading={saving}
              disabled={!hasChanges || saving}
              onClick={handleSave}
            >
              {saving ? 'Saving...' : 'Save Permissions'}
            </Button>
          </div>
        )}
      </header>

      {error && (
        <div className="pm-roles-page__error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="pm-roles-page__state">Loading role permission matrix...</div>
      ) : (
        <div className="pm-roles-layout">
          <aside className="pm-card pm-roles-list">
            <h2>System Roles</h2>
            <ul>
              {roles.map((role) => {
                const active = role.id === selectedRoleId;
                return (
                  <li key={role.id}>
                    <button
                      type="button"
                      className={`pm-roles-list__item ${active ? 'pm-roles-list__item--active' : ''}`}
                      onClick={() => handleSelectRole(role)}
                    >
                      <div className="pm-roles-list__top">
                        <strong>{role.name}</strong>
                        <span className="pm-roles-list__count">
                          {(role.permissions || []).length}
                        </span>
                      </div>
                      <p>{role.description}</p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <section className="pm-card pm-roles-matrix">
            {selectedRole && (
              <>
                <div className="pm-roles-matrix__head">
                  <div>
                    <div className="pm-roles-matrix__title-row">
                      <ShieldCheck size={18} />
                      <h2>{selectedRole.name}</h2>
                      <StatusBadge
                        status={selectedRole.isAdminRole ? 'Administrative' : 'Standard'}
                        tone={selectedRole.isAdminRole ? 'primary' : 'info'}
                      />
                    </div>
                    <p>{selectedRole.description}</p>
                  </div>
                  {!canEditSelectedRole && (
                    <span className="pm-roles-matrix__readonly">
                      <Lock size={13} /> Read-Only View
                    </span>
                  )}
                </div>

                <div className="pm-roles-matrix__meta">
                  <span>
                    Multi-Company:{' '}
                    <strong>{selectedRole.allowMultiCompany ? 'Allowed' : 'Single Company'}</strong>
                  </span>
                  <span>
                    Multi-Branch:{' '}
                    <strong>{selectedRole.allowMultiBranch ? 'Allowed' : 'Single Branch'}</strong>
                  </span>
                  <span>
                    Rank: <strong>{selectedRole.rank}</strong>
                  </span>
                </div>

                <div className="pm-roles-groups">
                  {catalog.map((group) => (
                    <div key={group.id} className="pm-roles-group">
                      <div className="pm-roles-group__head">
                        <h3>{group.label}</h3>
                        <p>{group.description}</p>
                      </div>
                      <div className="pm-roles-group__grid">
                        {group.items.map((item) => {
                          const checked = draftPerms.has(item.key);
                          const isLocked =
                            isTargetSuper && PROTECTED_SUPER_ADMIN_PERMISSIONS.includes(item.key);
                          const cantGrant = !checked && !canGrantPermission(actor, item.key);
                          const disabled = !canEditSelectedRole || isLocked || cantGrant;
                          return (
                            <label
                              key={item.key}
                              className={`pm-roles-perm-tile ${
                                checked ? 'pm-roles-perm-tile--checked' : ''
                              } ${disabled ? 'pm-roles-perm-tile--disabled' : ''}`}
                              title={
                                isLocked
                                  ? 'Protected essential Super Admin permission'
                                  : cantGrant
                                    ? 'Outside your grantable permission scope'
                                    : undefined
                              }
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={disabled}
                                onChange={() => togglePermission(item.key)}
                              />
                              <span>{item.label}</span>
                              {isLocked && <Lock size={12} className="pm-roles-perm-tile__lock" />}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default RolesPermissions;
