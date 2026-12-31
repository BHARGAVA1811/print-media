import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  MapPin,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  Checkbox,
  FormSection,
  InputField,
  SearchableDropdown,
} from '../../../components';
import { UserAvatar } from '../../../components/users/UserAvatar';
import { formatFinancialYearDropdownOption } from '../../../models/financialYearModel';
import { financialYearService } from '../../../services/financialYearService';
import {
  ROLE_IDS,
  validatePasswordPolicy,
  validateUsernameFormat,
} from '../../../models/userModel';
import { generateTemporaryPassword } from '../../../utils/demoCrypto';
import { validateBrandingImageFile } from '../../../utils/documents/documentValidationUtils';
import { userService } from '../../../services/userService';
import { companyService } from '../../../services/companyService';
import { branchService } from '../../../services/branchService';
import { employeeService } from '../../../services/employeeService';
import { canPerformAction, isSuperAdminUser } from '../../../services/permissionService';
import { useAuth } from '../../../hooks/useAuth';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './UserForm.css';

function createEmptyForm() {
  return {
    profilePhoto: '',
    fullName: '',
    displayName: '',
    email: '',
    mobile: '',
    alternateMobile: '',
    employeeId: '',
    designation: '',
    department: '',
    joiningDate: '',
    username: '',
    temporaryPassword: '',
    confirmPassword: '',
    mustChangePassword: true,
    roleId: '',
    hasAllCompanies: false,
    companyAssignments: [], // [{ companyId, allBranches }]
    branchAssignments: [], // [{ companyId, branchId }]
    defaultCompanyId: '',
    defaultBranchId: '',
    defaultFinancialYearId: '',
    status: 'Active',
    remarks: '',
  };
}

export function UserForm({ mode = 'create' }) {
  const { userId } = useParams();
  const isEdit = mode === 'edit' || Boolean(userId);
  const { user: actor } = useAuth();
  const {
    financialYears: contextFinancialYears,
    financialYearsLoading,
    financialYearsError,
    refreshFinancialYears,
  } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const actorIsSuper = isSuperAdminUser(actor);
  const canManageAccess =
    canPerformAction(actor, 'manageAccess') || canPerformAction(actor, 'manageUsers');

  const [form, setForm] = useState(createEmptyForm);
  const [originalSnapshot, setOriginalSnapshot] = useState(null);
  const [roles, setRoles] = useState([]);
  const [assignableRoles, setAssignableRoles] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [branchesByCompany, setBranchesByCompany] = useState({});
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState({ state: 'idle', message: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      userService.getRoles(),
      companyService.getCompanies(),
      employeeService.getEmployees({ status: 'all' }),
      isEdit && userId ? userService.getUserById(userId) : Promise.resolve(null),
    ])
      .then(async ([roleList, compList, empList, existingUser]) => {
        if (!active) return;
        const safeRoles = Array.isArray(roleList) ? roleList : [];
        const safeComps = Array.isArray(compList) ? compList : [];
        setRoles(safeRoles);
        setAssignableRoles(userService.getAssignableRoles(actor));
        setCompanies(safeComps);
        setEmployees(Array.isArray(empList) ? empList : []);

        const branchPairs = await Promise.all(
          safeComps.map(async (c) => [c.id, await branchService.getBranches(c.id)])
        );
        if (!active) return;
        setBranchesByCompany(Object.fromEntries(branchPairs));

        if (isEdit) {
          if (!existingUser) {
            setError('User account not found or outside your management scope.');
            return;
          }
          const loaded = {
            ...createEmptyForm(),
            profilePhoto: existingUser.profilePhoto || '',
            fullName: existingUser.fullName || '',
            displayName: existingUser.displayName || '',
            email: existingUser.email || '',
            mobile: existingUser.mobile || '',
            alternateMobile: existingUser.alternateMobile || '',
            employeeId: existingUser.employeeId || '',
            designation: existingUser.designation || '',
            department: existingUser.department || '',
            joiningDate: existingUser.joiningDate || '',
            username: existingUser.username || '',
            mustChangePassword: Boolean(existingUser.mustChangePassword),
            roleId: existingUser.roleId || '',
            hasAllCompanies: Boolean(existingUser.hasAllCompanies),
            companyAssignments: Array.isArray(existingUser.companyAssignments)
              ? existingUser.companyAssignments.map((a) => ({
                  companyId: a.companyId,
                  allBranches: Boolean(a.allBranches),
                }))
              : [],
            branchAssignments: Array.isArray(existingUser.branchAssignments)
              ? existingUser.branchAssignments.map((b) => ({
                  companyId: b.companyId,
                  branchId: b.branchId,
                }))
              : [],
            defaultCompanyId: existingUser.defaultCompanyId || '',
            defaultBranchId: existingUser.defaultBranchId || '',
            defaultFinancialYearId: existingUser.defaultFinancialYearId || '',
            status: existingUser.status || 'Active',
            remarks: existingUser.remarks || '',
          };
          setForm(loaded);
          setOriginalSnapshot(loaded);
        } else {
          const defaultRole =
            userService.getAssignableRoles(actor).find((r) => r.id === ROLE_IDS.BILLING_EXECUTIVE) ||
            userService.getAssignableRoles(actor)[0] ||
            null;
          const initialComp = safeComps[0]?.id || '';
          const defaultFy = financialYearService.getDefaultFinancialYear();
          const init = {
            ...createEmptyForm(),
            roleId: defaultRole?.id || '',
            defaultFinancialYearId: defaultFy?.id || '',
            companyAssignments: initialComp ? [{ companyId: initialComp, allBranches: true }] : [],
            defaultCompanyId: initialComp,
          };
          setForm(init);
          setOriginalSnapshot(init);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load form data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isEdit, userId, actor]);

  // Live username availability check
  useEffect(() => {
    const raw = String(form.username || '').trim();
    if (!raw) {
      setUsernameStatus({ state: 'idle', message: '' });
      return undefined;
    }
    const fmt = validateUsernameFormat(raw);
    if (!fmt.valid) {
      setUsernameStatus({ state: 'invalid', message: fmt.error });
      return undefined;
    }
    const timer = setTimeout(async () => {
      const check = await userService.isUsernameAvailable(raw, isEdit ? userId : '');
      setUsernameStatus(
        check.available
          ? { state: 'available', message: `Username "${check.normalized}" is available.` }
          : { state: 'taken', message: check.error }
      );
    }, 220);
    return () => clearTimeout(timer);
  }, [form.username, isEdit, userId]);

  const selectedRoleDef = useMemo(
    () => roles.find((r) => r.id === form.roleId) || null,
    [roles, form.roleId]
  );

  const canMultiCompany = Boolean(selectedRoleDef?.allowMultiCompany);
  const isTargetSuper = form.roleId === ROLE_IDS.SUPER_ADMIN;

  const roleOptions = useMemo(() => {
    const pool = [...assignableRoles];
    if (isEdit && selectedRoleDef && !pool.some((r) => r.id === selectedRoleDef.id)) {
      pool.unshift(selectedRoleDef);
    }
    return pool.map((r) => ({ value: r.id, label: r.name, meta: r.description }));
  }, [assignableRoles, isEdit, selectedRoleDef]);

  const employeeOptions = useMemo(() => {
    const allowedCompIds = new Set(form.companyAssignments.map((a) => a.companyId));
    return employees
      .filter((e) => form.hasAllCompanies || allowedCompIds.has(e.companyId))
      .map((e) => ({
        value: e.id,
        label: `${e.name} (${e.code || e.id})`,
        meta: `${e.companyId} · ${e.designation || 'Employee'}`,
      }));
  }, [employees, form.companyAssignments, form.hasAllCompanies]);

  const defaultCompanyOptions = useMemo(() => {
    const pool = form.hasAllCompanies
      ? companies
      : companies.filter((c) => form.companyAssignments.some((a) => a.companyId === c.id));
    return pool.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }));
  }, [companies, form.hasAllCompanies, form.companyAssignments]);

  const defaultBranchOptions = useMemo(() => {
    if (!form.defaultCompanyId) return [];
    const compBranches = (branchesByCompany[form.defaultCompanyId] || []).filter(
      (b) => b.status === 'Active'
    );
    if (form.hasAllCompanies) {
      return compBranches.map((b) => ({ value: b.id, label: `${b.name} (${b.code})` }));
    }
    const entry = form.companyAssignments.find((a) => a.companyId === form.defaultCompanyId);
    if (!entry) return [];
    const allowed = entry.allBranches
      ? compBranches
      : compBranches.filter((b) =>
          form.branchAssignments.some(
            (ba) => ba.companyId === form.defaultCompanyId && ba.branchId === b.id
          )
        );
    return allowed.map((b) => ({ value: b.id, label: `${b.name} (${b.code})` }));
  }, [
    form.defaultCompanyId,
    form.hasAllCompanies,
    form.companyAssignments,
    form.branchAssignments,
    branchesByCompany,
  ]);

  const fyOptions = useMemo(
    () =>
      (Array.isArray(contextFinancialYears) ? contextFinancialYears : [])
        .map((fy) => formatFinancialYearDropdownOption(fy))
        .filter(Boolean),
    [contextFinancialYears]
  );

  const pwdPolicy = useMemo(
    () => validatePasswordPolicy(form.temporaryPassword, { username: form.username }),
    [form.temporaryPassword, form.username]
  );

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateBrandingImageFile(file, { maxBytes: 512 * 1024, label: 'Profile Photo' });
    if (!check.valid) {
      addToast({ type: 'error', title: 'Invalid Image', message: check.error });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setField('profilePhoto', String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleRoleChange = (nextRoleId) => {
    const nextRole = roles.find((r) => r.id === nextRoleId);
    setForm((prev) => {
      let nextAll = prev.hasAllCompanies && nextRoleId === ROLE_IDS.SUPER_ADMIN;
      let nextComps = prev.companyAssignments;
      let nextBranches = prev.branchAssignments;
      if (nextRole && !nextRole.allowMultiCompany && nextComps.length > 1) {
        const keep = nextComps[0];
        nextComps = [keep];
        nextBranches = nextBranches.filter((b) => b.companyId === keep.companyId);
      }
      if (nextRoleId === ROLE_IDS.SUPER_ADMIN && actorIsSuper && nextComps.length === 0) {
        nextAll = true;
      }
      return {
        ...prev,
        roleId: nextRoleId,
        hasAllCompanies: nextAll,
        companyAssignments: nextComps,
        branchAssignments: nextBranches,
      };
    });
  };

  const toggleCompany = (compId, checked) => {
    setForm((prev) => {
      if (checked) {
        const nextComps = canMultiCompany
          ? prev.companyAssignments.some((a) => a.companyId === compId)
            ? prev.companyAssignments
            : [...prev.companyAssignments, { companyId: compId, allBranches: true }]
          : [{ companyId: compId, allBranches: true }];
        const nextBranches = canMultiCompany
          ? prev.branchAssignments
          : prev.branchAssignments.filter((b) => b.companyId === compId);
        return {
          ...prev,
          companyAssignments: nextComps,
          branchAssignments: nextBranches,
          defaultCompanyId: canMultiCompany ? prev.defaultCompanyId || compId : compId,
          defaultBranchId: canMultiCompany ? prev.defaultBranchId : '',
        };
      }
      return {
        ...prev,
        companyAssignments: prev.companyAssignments.filter((a) => a.companyId !== compId),
        branchAssignments: prev.branchAssignments.filter((b) => b.companyId !== compId),
        defaultCompanyId: prev.defaultCompanyId === compId ? '' : prev.defaultCompanyId,
        defaultBranchId: prev.defaultCompanyId === compId ? '' : prev.defaultBranchId,
      };
    });
  };

  const toggleAllBranches = (compId, checked) => {
    setForm((prev) => ({
      ...prev,
      companyAssignments: prev.companyAssignments.map((a) =>
        a.companyId === compId ? { ...a, allBranches: checked } : a
      ),
      branchAssignments: checked
        ? prev.branchAssignments.filter((b) => b.companyId !== compId)
        : prev.branchAssignments,
    }));
  };

  const toggleBranch = (compId, branchId, checked) => {
    setForm((prev) => ({
      ...prev,
      branchAssignments: checked
        ? prev.branchAssignments.some((b) => b.companyId === compId && b.branchId === branchId)
          ? prev.branchAssignments
          : [...prev.branchAssignments, { companyId: compId, branchId }]
        : prev.branchAssignments.filter(
            (b) => !(b.companyId === compId && b.branchId === branchId)
          ),
      defaultBranchId: !checked && prev.defaultBranchId === branchId ? '' : prev.defaultBranchId,
    }));
  };

  const handleGeneratePassword = () => {
    const pwd = generateTemporaryPassword(12);
    setForm((prev) => ({ ...prev, temporaryPassword: pwd, confirmPassword: pwd }));
    setShowPwd(true);
  };

  const handleReset = () => {
    if (originalSnapshot) setForm(originalSnapshot);
    setError('');
  };

  const handleSubmit = async (e, addAnother = false) => {
    e?.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      if (isEdit) {
        const payload = {
          profilePhoto: form.profilePhoto,
          fullName: form.fullName,
          displayName: form.displayName,
          email: form.email,
          mobile: form.mobile,
          alternateMobile: form.alternateMobile,
          employeeId: form.employeeId,
          designation: form.designation,
          department: form.department,
          joiningDate: form.joiningDate,
          username: form.username,
          roleId: form.roleId,
          mustChangePassword: form.mustChangePassword,
          defaultFinancialYearId: form.defaultFinancialYearId,
          remarks: form.remarks,
        };
        if (canManageAccess) {
          payload.hasAllCompanies = isTargetSuper && form.hasAllCompanies;
          payload.companyAssignments = form.hasAllCompanies ? [] : form.companyAssignments;
          payload.branchAssignments = form.hasAllCompanies ? [] : form.branchAssignments;
          payload.defaultCompanyId = form.defaultCompanyId;
          payload.defaultBranchId = form.defaultBranchId;
        }
        const updated = await userService.updateUser(userId, payload);
        addToast({
          type: 'success',
          title: 'User Updated',
          message: `Changes saved for ${updated.fullName} (@${updated.username}).`,
        });
        navigate(`/admin/users/${encodeURIComponent(updated.id)}`);
      } else {
        const created = await userService.createUser({
          ...form,
          hasAllCompanies: isTargetSuper && form.hasAllCompanies,
        });
        addToast({
          type: 'success',
          title: 'User Created',
          message: `${created.fullName} (@${created.username}) created with ID ${created.id}.`,
        });
        if (addAnother) {
          setForm({
            ...createEmptyForm(),
            roleId: form.roleId,
            companyAssignments: form.companyAssignments,
            defaultCompanyId: form.defaultCompanyId,
          });
          setUsernameStatus({ state: 'idle', message: '' });
        } else {
          navigate('/admin/users');
        }
      }
    } catch (err) {
      setError(err?.message || 'Unable to save user record.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="pm-user-form__state">Loading user form...</div>;
  }

  return (
    <div className="pm-user-form-page">
      <Breadcrumbs
        items={[
          { label: 'Administration', to: '/admin/users' },
          { label: 'Users List', to: '/admin/users' },
          { label: isEdit ? 'Edit User' : 'Add User' },
        ]}
      />

      <header className="pm-user-form-page__header">
        <div>
          <h1>{isEdit ? 'Edit User' : 'Add New User'}</h1>
          <p>
            {isEdit
              ? 'Update authorized account details. Passwords must be changed through Reset Password.'
              : 'Create a login account with role-based permissions and scoped company/branch access.'}
          </p>
        </div>
        <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/admin/users')}>
          Back to Users
        </Button>
      </header>

      <form className="pm-user-form" onSubmit={(e) => handleSubmit(e, false)} noValidate>
        {/* Section A: Personal Information */}
        <FormSection title="Section A: Personal Information" subtitle="Identity and contact details">
          <div className="pm-user-form__photo-row">
            <UserAvatar
              src={form.profilePhoto}
              name={form.fullName || form.username || 'User'}
              size="lg"
            />
            <div className="pm-user-form__photo-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="pm-user-form__hidden-file"
                onChange={handlePhotoSelect}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={ImagePlus}
                onClick={() => fileInputRef.current?.click()}
              >
                {form.profilePhoto ? 'Replace Photo' : 'Upload Photo'}
              </Button>
              {form.profilePhoto && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => setField('profilePhoto', '')}
                >
                  Remove
                </Button>
              )}
              <span className="pm-user-form__photo-hint">PNG, JPEG, or WebP · Max 512 KB</span>
            </div>
          </div>

          <div className="pm-user-form__grid">
            <InputField
              label="Full Name"
              value={form.fullName}
              onChange={(e) => setField('fullName', e.target.value)}
              placeholder="e.g., Ramesh Babu G."
              required
            />
            <InputField
              label="Display Name"
              value={form.displayName}
              onChange={(e) => setField('displayName', e.target.value)}
              placeholder="e.g., Ramesh G."
            />
            <InputField
              label="Email Address"
              type="email"
              value={form.email}
              onChange={(e) => setField('email', e.target.value)}
              placeholder="name@company.com"
            />
            <InputField
              label="Mobile Number"
              value={form.mobile}
              onChange={(e) => setField('mobile', e.target.value)}
              placeholder="10-digit Indian mobile"
            />
            <InputField
              label="Alternate Mobile Number"
              value={form.alternateMobile}
              onChange={(e) => setField('alternateMobile', e.target.value)}
              placeholder="Optional alternate number"
            />
          </div>
        </FormSection>

        {/* Section B: Professional Information */}
        <FormSection
          title="Section B: Professional Information"
          subtitle="Optional link to an existing Payroll employee (does not auto-create employee records)"
        >
          <div className="pm-user-form__grid">
            <SearchableDropdown
              label="Linked Employee (Optional)"
              options={employeeOptions}
              value={form.employeeId}
              onChange={(val) => setField('employeeId', val)}
              placeholder="Select existing employee..."
              clearable
            />
            <InputField
              label="Designation"
              value={form.designation}
              onChange={(e) => setField('designation', e.target.value)}
              placeholder="e.g., Senior Billing Executive"
            />
            <InputField
              label="Department"
              value={form.department}
              onChange={(e) => setField('department', e.target.value)}
              placeholder="e.g., Media Billing"
            />
            <InputField
              label="Joining Date (Optional)"
              type="date"
              value={form.joiningDate}
              onChange={(e) => setField('joiningDate', e.target.value)}
            />
          </div>
        </FormSection>

        {/* Section C: Login Information */}
        <FormSection
          title="Section C: Login Information"
          subtitle={
            isEdit
              ? 'Username uniqueness is validated. Passwords are managed exclusively via Reset Password.'
              : 'Set a unique username and initial temporary password.'
          }
        >
          <div className="pm-user-form__grid">
            <div>
              <InputField
                label="Username"
                value={form.username}
                onChange={(e) => setField('username', e.target.value)}
                placeholder="e.g., billing.gnt"
                autoComplete="off"
                required
              />
              {usernameStatus.state !== 'idle' && (
                <p
                  className={`pm-user-form__hint-status pm-user-form__hint-status--${usernameStatus.state}`}
                >
                  {usernameStatus.state === 'available' ? <Check size={12} /> : <X size={12} />}
                  {usernameStatus.message}
                </p>
              )}
            </div>

            {!isEdit && (
              <>
                <div className="pm-user-form__pwd-wrap">
                  <InputField
                    label="Temporary Password"
                    type={showPwd ? 'text' : 'password'}
                    value={form.temporaryPassword}
                    onChange={(e) => setField('temporaryPassword', e.target.value)}
                    placeholder="Strong temporary password"
                    autoComplete="new-password"
                    required
                    rightAction={
                      <button
                        type="button"
                        className="pm-user-form__eye"
                        onClick={() => setShowPwd((p) => !p)}
                        aria-label={showPwd ? 'Hide password' : 'Show password'}
                      >
                        {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    icon={RefreshCw}
                    onClick={handleGeneratePassword}
                  >
                    Generate
                  </Button>
                </div>

                <InputField
                  label="Confirm Temporary Password"
                  type={showPwd ? 'text' : 'password'}
                  value={form.confirmPassword}
                  onChange={(e) => setField('confirmPassword', e.target.value)}
                  placeholder="Re-enter temporary password"
                  autoComplete="new-password"
                  required
                />
              </>
            )}
          </div>

          {!isEdit && form.temporaryPassword && (
            <div className="pm-user-form__policy-note">
              <KeyRound size={13} />
              <span>
                {pwdPolicy.valid
                  ? 'Password meets all security policy requirements.'
                  : pwdPolicy.error}
              </span>
            </div>
          )}

          <div className="pm-user-form__check-row">
            <Checkbox
              label="Require password change on first login"
              checked={form.mustChangePassword}
              onChange={(e) => setField('mustChangePassword', e.target.checked)}
            />
          </div>
        </FormSection>

        {/* Section D: Role and Permissions */}
        <FormSection
          title="Section D: Role & Permissions"
          subtitle="Only roles within your authorized assignment scope are displayed"
        >
          <div className="pm-user-form__grid">
            <SearchableDropdown
              label="Assigned Role"
              options={roleOptions}
              value={form.roleId}
              onChange={handleRoleChange}
              placeholder="Select role..."
              clearable={false}
              required
            />
            {selectedRoleDef && (
              <div className="pm-user-form__role-desc">
                <ShieldCheck size={16} />
                <div>
                  <strong>{selectedRoleDef.name}</strong>
                  <p>{selectedRoleDef.description}</p>
                </div>
              </div>
            )}
          </div>
        </FormSection>

        {/* Section E: Company and Branch Access */}
        <FormSection
          title="Section E: Company & Branch Access"
          subtitle="Companies and branches are loaded dynamically from Company & Branch Management"
        >
          {isTargetSuper && actorIsSuper && (
            <div className="pm-user-form__global-toggle">
              <Checkbox
                label="Grant system-wide access across all authorized companies and branches"
                checked={form.hasAllCompanies}
                onChange={(e) => setField('hasAllCompanies', e.target.checked)}
              />
            </div>
          )}

          {!form.hasAllCompanies && (
            <div className="pm-user-form__access-list">
              {companies.map((comp) => {
                const entry = form.companyAssignments.find((a) => a.companyId === comp.id);
                const checked = Boolean(entry);
                const compBranches = (branchesByCompany[comp.id] || []).filter(
                  (b) => b.status === 'Active'
                );
                return (
                  <div
                    key={comp.id}
                    className={`pm-user-form__comp-card ${
                      checked ? 'pm-user-form__comp-card--selected' : ''
                    }`}
                  >
                    <div className="pm-user-form__comp-head">
                      <Checkbox
                        label={`${comp.name} (${comp.code})`}
                        checked={checked}
                        disabled={!canManageAccess}
                        onChange={(e) => toggleCompany(comp.id, e.target.checked)}
                      />
                      {checked && (
                        <span className="pm-user-form__comp-badge">
                          <Building2 size={12} /> Assigned
                        </span>
                      )}
                    </div>

                    {checked && (
                      <div className="pm-user-form__branch-section">
                        <Checkbox
                          label="All authorized branches within this company"
                          checked={Boolean(entry.allBranches)}
                          disabled={!canManageAccess}
                          onChange={(e) => toggleAllBranches(comp.id, e.target.checked)}
                        />
                        {!entry.allBranches && (
                          <div className="pm-user-form__branch-chips">
                            {compBranches.length === 0 ? (
                              <span className="pm-user-form__muted">
                                No active branches configured under this company.
                              </span>
                            ) : (
                              compBranches.map((br) => {
                                const brChecked = form.branchAssignments.some(
                                  (b) => b.companyId === comp.id && b.branchId === br.id
                                );
                                return (
                                  <label
                                    key={br.id}
                                    className={`pm-user-form__branch-chip ${
                                      brChecked ? 'pm-user-form__branch-chip--active' : ''
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={brChecked}
                                      disabled={!canManageAccess}
                                      onChange={(e) => toggleBranch(comp.id, br.id, e.target.checked)}
                                    />
                                    <MapPin size={12} />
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

          <div className="pm-user-form__grid">
            <SearchableDropdown
              label="Default Company"
              options={defaultCompanyOptions}
              value={form.defaultCompanyId}
              onChange={(val) => {
                setField('defaultCompanyId', val);
                setField('defaultBranchId', '');
              }}
              placeholder="Select default company..."
              clearable
            />
            <SearchableDropdown
              label="Default Branch"
              options={defaultBranchOptions}
              value={form.defaultBranchId}
              onChange={(val) => setField('defaultBranchId', val)}
              placeholder="Select default branch..."
              disabled={!form.defaultCompanyId}
              clearable
            />
            <SearchableDropdown
              label="Default Financial Year (Optional)"
              options={fyOptions}
              value={form.defaultFinancialYearId}
              onChange={(val) => setField('defaultFinancialYearId', val)}
              placeholder={
                financialYearsLoading
                  ? 'Loading financial years...'
                  : fyOptions.length === 0
                    ? 'No Financial Years Available'
                    : 'Select financial year...'
              }
              emptyMessage="No Financial Years Available"
              disabled={financialYearsLoading || fyOptions.length === 0}
              error={financialYearsError || ''}
              clearable
            />
            {financialYearsError ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refreshFinancialYears({ forceRefresh: true })}
              >
                Retry Financial Years
              </Button>
            ) : null}
          </div>
        </FormSection>

        {/* Section F: Account Configuration */}
        <FormSection title="Section F: Account Configuration" subtitle="Status and internal notes">
          <div className="pm-user-form__grid">
            {!isEdit && (
              <div className="pm-user-form__field">
                <label>Account Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setField('status', e.target.value)}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            )}
            <InputField
              label="Remarks"
              multiline
              rows={3}
              value={form.remarks}
              onChange={(e) => setField('remarks', e.target.value)}
              placeholder="Optional administrative notes..."
            />
          </div>
        </FormSection>

        {error && (
          <div className="pm-user-form__error" role="alert">
            {error}
          </div>
        )}

        <div className="pm-user-form__actions">
          <Button variant="outline" type="button" onClick={() => navigate('/admin/users')}>
            Cancel
          </Button>
          <Button variant="ghost" type="button" icon={RotateCcw} onClick={handleReset}>
            Reset
          </Button>
          {!isEdit && (
            <Button
              variant="secondary"
              type="button"
              icon={UserPlus}
              loading={saving}
              disabled={saving}
              onClick={(e) => handleSubmit(e, true)}
            >
              Save &amp; Add Another
            </Button>
          )}
          <Button variant="primary" type="submit" icon={Save} loading={saving} disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Save User'}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default UserForm;
