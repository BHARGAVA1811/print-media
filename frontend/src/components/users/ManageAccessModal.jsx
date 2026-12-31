import { useEffect, useMemo, useState } from 'react';
import { Building2, MapPin, ShieldCheck } from 'lucide-react';
import { Button, Checkbox, Modal, SearchableDropdown } from '../index';
import { ROLE_IDS } from '../../models/userModel';
import { companyService } from '../../services/companyService';
import { branchService } from '../../services/branchService';
import { userService } from '../../services/userService';
import { isSuperAdminUser } from '../../services/permissionService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import './ManageAccessModal.css';

export function ManageAccessModal({ isOpen, user, onClose, onSaved }) {
  const { user: actor } = useAuth();
  const { addToast } = useToast();

  const [companies, setCompanies] = useState([]);
  const [branchesByCompany, setBranchesByCompany] = useState({});
  const [roleDef, setRoleDef] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [hasAllCompanies, setHasAllCompanies] = useState(false);
  const [selectedCompanies, setSelectedCompanies] = useState([]); // [{ companyId, allBranches }]
  const [selectedBranches, setSelectedBranches] = useState([]); // [{ companyId, branchId }]
  const [defaultCompanyId, setDefaultCompanyId] = useState('');
  const [defaultBranchId, setDefaultBranchId] = useState('');

  const actorIsSuper = isSuperAdminUser(actor);
  const canMultiCompany = Boolean(roleDef?.allowMultiCompany);
  const isTargetSuperAdmin = user?.roleId === ROLE_IDS.SUPER_ADMIN;

  useEffect(() => {
    if (!isOpen || !user) return;
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([companyService.getCompanies(), userService.getRoleById(user.roleId)])
      .then(async ([compList, rDef]) => {
        if (!active) return;
        const safeComps = Array.isArray(compList) ? compList : [];
        setCompanies(safeComps);
        setRoleDef(rDef);

        const branchEntries = await Promise.all(
          safeComps.map(async (c) => [c.id, await branchService.getBranches(c.id)])
        );
        if (!active) return;
        setBranchesByCompany(Object.fromEntries(branchEntries));

        setHasAllCompanies(Boolean(user.hasAllCompanies));
        setSelectedCompanies(
          Array.isArray(user.companyAssignments)
            ? user.companyAssignments.map((a) => ({
                companyId: a.companyId,
                allBranches: Boolean(a.allBranches),
              }))
            : []
        );
        setSelectedBranches(
          Array.isArray(user.branchAssignments)
            ? user.branchAssignments.map((b) => ({ companyId: b.companyId, branchId: b.branchId }))
            : []
        );
        setDefaultCompanyId(user.defaultCompanyId || '');
        setDefaultBranchId(user.defaultBranchId || '');
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load companies and branches.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, user]);

  const defaultCompanyOptions = useMemo(() => {
    const pool = hasAllCompanies
      ? companies
      : companies.filter((c) => selectedCompanies.some((sc) => sc.companyId === c.id));
    return pool.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }));
  }, [companies, hasAllCompanies, selectedCompanies]);

  const defaultBranchOptions = useMemo(() => {
    if (!defaultCompanyId) return [];
    const compBranches = (branchesByCompany[defaultCompanyId] || []).filter(
      (b) => b.status === 'Active'
    );
    if (hasAllCompanies) {
      return compBranches.map((b) => ({ value: b.id, label: `${b.name} (${b.code})` }));
    }
    const compEntry = selectedCompanies.find((sc) => sc.companyId === defaultCompanyId);
    if (!compEntry) return [];
    const allowed = compEntry.allBranches
      ? compBranches
      : compBranches.filter((b) =>
          selectedBranches.some((sb) => sb.companyId === defaultCompanyId && sb.branchId === b.id)
        );
    return allowed.map((b) => ({ value: b.id, label: `${b.name} (${b.code})` }));
  }, [defaultCompanyId, branchesByCompany, hasAllCompanies, selectedCompanies, selectedBranches]);

  const toggleCompany = (compId, checked) => {
    setError('');
    if (checked) {
      setSelectedCompanies((prev) => {
        if (!canMultiCompany) return [{ companyId: compId, allBranches: true }];
        if (prev.some((c) => c.companyId === compId)) return prev;
        return [...prev, { companyId: compId, allBranches: true }];
      });
      if (!canMultiCompany) {
        setSelectedBranches((prev) => prev.filter((b) => b.companyId === compId));
        setDefaultCompanyId(compId);
      } else if (!defaultCompanyId) {
        setDefaultCompanyId(compId);
      }
    } else {
      setSelectedCompanies((prev) => prev.filter((c) => c.companyId !== compId));
      setSelectedBranches((prev) => prev.filter((b) => b.companyId !== compId));
      if (defaultCompanyId === compId) {
        setDefaultCompanyId('');
        setDefaultBranchId('');
      }
    }
  };

  const toggleAllBranchesForCompany = (compId, checked) => {
    setError('');
    setSelectedCompanies((prev) =>
      prev.map((c) => (c.companyId === compId ? { ...c, allBranches: checked } : c))
    );
    if (checked) {
      setSelectedBranches((prev) => prev.filter((b) => b.companyId !== compId));
    }
  };

  const toggleBranch = (compId, branchId, checked) => {
    setError('');
    if (checked) {
      setSelectedBranches((prev) => {
        if (prev.some((b) => b.companyId === compId && b.branchId === branchId)) return prev;
        return [...prev, { companyId: compId, branchId }];
      });
    } else {
      setSelectedBranches((prev) =>
        prev.filter((b) => !(b.companyId === compId && b.branchId === branchId))
      );
      if (defaultBranchId === branchId) setDefaultBranchId('');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user || saving) return;
    setError('');
    setSaving(true);
    try {
      const updated = await userService.assignCompanyAccess(user.id, {
        hasAllCompanies: isTargetSuperAdmin && hasAllCompanies,
        companyAssignments: hasAllCompanies ? [] : selectedCompanies,
        branchAssignments: hasAllCompanies ? [] : selectedBranches,
        defaultCompanyId,
        defaultBranchId,
      });
      addToast({
        type: 'success',
        title: 'Access Updated',
        message: `Company & branch access saved for ${user.fullName}.`,
      });
      onSaved?.(updated);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Unable to update company and branch access.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !saving && onClose?.()}
      title="Manage Company & Branch Access"
      subtitle={user ? `${user.fullName} (@${user.username}) · ${user.role}` : ''}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="pm-manage-access-form"
            icon={ShieldCheck}
            loading={saving}
            disabled={loading || saving}
          >
            {saving ? 'Saving Access...' : 'Save Access'}
          </Button>
        </>
      }
    >
      <form id="pm-manage-access-form" className="pm-access-modal" onSubmit={handleSave}>
        {loading ? (
          <p className="pm-access-modal__loading">Loading authorized companies and branches...</p>
        ) : (
          <>
            {isTargetSuperAdmin && actorIsSuper && (
              <div className="pm-access-modal__global-box">
                <Checkbox
                  label="System-Wide All Companies & Branches Access (Super Admin)"
                  checked={hasAllCompanies}
                  onChange={(e) => setHasAllCompanies(e.target.checked)}
                />
                <p>
                  Grants access to all authorized active companies and all branches inside each
                  company.
                </p>
              </div>
            )}

            {!hasAllCompanies && (
              <div className="pm-access-modal__list">
                {!canMultiCompany && (
                  <p className="pm-access-modal__hint">
                    The <strong>{roleDef?.name || user?.role}</strong> role permits assignment to{' '}
                    <strong>one company</strong>.
                  </p>
                )}
                {companies.map((comp) => {
                  const assignment = selectedCompanies.find((c) => c.companyId === comp.id);
                  const isAssigned = Boolean(assignment);
                  const compBranches = (branchesByCompany[comp.id] || []).filter(
                    (b) => b.status === 'Active'
                  );
                  return (
                    <div
                      key={comp.id}
                      className={`pm-access-modal__comp-card ${
                        isAssigned ? 'pm-access-modal__comp-card--active' : ''
                      }`}
                    >
                      <div className="pm-access-modal__comp-head">
                        <Checkbox
                          label={`${comp.name} (${comp.code})`}
                          checked={isAssigned}
                          onChange={(e) => toggleCompany(comp.id, e.target.checked)}
                        />
                        {isAssigned && (
                          <span className="pm-access-modal__badge">
                            <Building2 size={12} />
                            Assigned
                          </span>
                        )}
                      </div>

                      {isAssigned && (
                        <div className="pm-access-modal__branches">
                          <Checkbox
                            label="All authorized branches within this company"
                            checked={Boolean(assignment.allBranches)}
                            onChange={(e) => toggleAllBranchesForCompany(comp.id, e.target.checked)}
                          />
                          {!assignment.allBranches && (
                            <div className="pm-access-modal__branch-grid">
                              {compBranches.length === 0 ? (
                                <span className="pm-access-modal__no-branches">
                                  No active branches configured for this company.
                                </span>
                              ) : (
                                compBranches.map((br) => {
                                  const brChecked = selectedBranches.some(
                                    (b) => b.companyId === comp.id && b.branchId === br.id
                                  );
                                  return (
                                    <label
                                      key={br.id}
                                      className={`pm-access-modal__branch-chip ${
                                        brChecked ? 'pm-access-modal__branch-chip--checked' : ''
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={brChecked}
                                        onChange={(e) =>
                                          toggleBranch(comp.id, br.id, e.target.checked)
                                        }
                                      />
                                      <MapPin size={13} />
                                      <span>
                                        {br.name} ({br.code})
                                      </span>
                                    </label>
                                  );
                                })
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pm-access-modal__defaults">
              <SearchableDropdown
                label="Default Company"
                options={defaultCompanyOptions}
                value={defaultCompanyId}
                onChange={(val) => {
                  setDefaultCompanyId(val);
                  setDefaultBranchId('');
                }}
                placeholder="Select default company..."
                clearable
              />
              <SearchableDropdown
                label="Default Branch"
                options={defaultBranchOptions}
                value={defaultBranchId}
                onChange={setDefaultBranchId}
                placeholder="Select default branch..."
                disabled={!defaultCompanyId}
                clearable
              />
            </div>

            {error && (
              <div className="pm-access-modal__error" role="alert">
                {error}
              </div>
            )}
          </>
        )}
      </form>
    </Modal>
  );
}

export default ManageAccessModal;
