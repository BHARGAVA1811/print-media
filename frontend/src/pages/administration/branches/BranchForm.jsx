import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Edit3,
  RotateCcw,
  Save,
  Star,
} from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  DatePicker,
  FormSection,
  InputField,
  SearchableDropdown,
  StatusBadge,
} from '../../../components';
import {
  BRANCH_GST_STATUSES,
  BRANCH_TYPES,
  createEmptyBranch,
  getBranchOperationalKey,
} from '../../../models/branchModel';
import { branchService } from '../../../services/branchService';
import { locationService } from '../../../services/locationService';
import { useCompany } from '../../../hooks/useCompany';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { canPerformAction } from '../../../services/permissionService';
import {
  isRequired,
  isValidEmail,
  isValidGSTIN,
  isValidGSTStateCode,
  isValidIndianMobile,
  isValidIndianPin,
  isValidPAN,
  normalizeCompanyCode,
  normalizeWhitespace,
} from '../../../utils/validators';
import './BranchForm.css';

export function BranchForm({
  mode = 'create',
  scopedCompany = null,
  basePath = '/admin/branches',
}) {
  const { id } = useParams();
  const isEdit = mode === 'edit';
  const isView = mode === 'view';

  const {
    selectedCompany,
    companyBranches: ctxCompanyBranches,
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

  const [scopedBranches, setScopedBranches] = useState([]);
  const companyBranches = scopedCompany ? scopedBranches : ctxCompanyBranches;

  const [form, setForm] = useState(() => createEmptyBranch(effectiveCompany));
  const [loadedRecord, setLoadedRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingMode, setSavingMode] = useState(''); // '' | 'save' | 'save_switch'
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState({});

  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cities, setCities] = useState([]);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  const submittingRef = useRef(false);
  const fieldContainerRefs = useRef({});

  useEffect(() => {
    let active = true;
    const locStatus = isView ? 'all' : 'Active';

    Promise.all([
      locationService.getCountries({ status: locStatus }),
      locationService.getStates({ status: locStatus }),
      locationService.getDistricts({ status: locStatus }),
      locationService.getCities({ status: locStatus }),
      id && companyId ? branchService.getBranchById(id, companyId) : Promise.resolve(null),
      scopedCompany && companyId ? branchService.getBranches(companyId) : Promise.resolve(null),
    ])
      .then(([ctrList, stList, dstList, ctyList, branchRec, allScopedBranches]) => {
        if (!active) return;
        setCountries(ctrList || []);
        setStates(stList || []);
        setDistricts(dstList || []);
        setCities(ctyList || []);
        if (Array.isArray(allScopedBranches)) {
          setScopedBranches(allScopedBranches);
        }

        if (id) {
          if (!branchRec) {
            addToast({
              type: 'error',
              title: 'Branch Not Found',
              message: 'Requested branch does not exist under this company.',
            });
            navigate(basePath, { replace: true });
            return;
          }
          setLoadedRecord(branchRec);
          setForm({
            ...createEmptyBranch(effectiveCompany),
            ...branchRec,
            gstin:
              branchRec.gstRegistrationStatus === 'Same as Company'
                ? effectiveCompany?.gstin || branchRec.gstin || ''
                : branchRec.gstin || '',
            pan: branchRec.pan || effectiveCompany?.pan || '',
          });
        } else {
          setLoadedRecord(null);
          setForm(createEmptyBranch(effectiveCompany));
        }
        setDirty(false);
        setErrors({});
      })
      .catch((err) => {
        if (!active) return;
        addToast({
          type: 'error',
          title: 'Load Failed',
          message: err.message || 'Unable to load branch details.',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, companyId, effectiveCompany, scopedCompany, basePath, isView, navigate, addToast]);

  const filteredStates = useMemo(
    () => states.filter((s) => !form.countryId || s.countryId === form.countryId),
    [states, form.countryId]
  );

  const filteredDistricts = useMemo(
    () =>
      districts.filter(
        (d) =>
          (!form.countryId || d.countryId === form.countryId) &&
          (!form.stateId || d.stateId === form.stateId)
      ),
    [districts, form.countryId, form.stateId]
  );

  const filteredCities = useMemo(
    () =>
      cities.filter(
        (c) =>
          (!form.countryId || c.countryId === form.countryId) &&
          (!form.stateId || c.stateId === form.stateId) &&
          (!form.districtId || c.districtId === form.districtId)
      ),
    [cities, form.countryId, form.stateId, form.districtId]
  );

  const selectedCountry = useMemo(
    () => countries.find((c) => c.id === form.countryId) || null,
    [countries, form.countryId]
  );
  const selectedState = useMemo(
    () => states.find((s) => s.id === form.stateId) || null,
    [states, form.stateId]
  );
  const selectedDistrict = useMemo(
    () => districts.find((d) => d.id === form.districtId) || null,
    [districts, form.districtId]
  );
  const selectedCity = useMemo(
    () => cities.find((c) => c.id === form.cityId) || null,
    [cities, form.cityId]
  );

  const displayLocation = useMemo(() => {
    const cityName = selectedCity?.name || form.city || '';
    const stateName = selectedState?.name || form.state || '';
    if (cityName && stateName) return `${cityName}, ${stateName}`;
    if (cityName) return cityName;
    if (stateName) return stateName;
    return selectedCountry?.name || form.country || '';
  }, [selectedCity, selectedState, selectedCountry, form.city, form.state, form.country]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleBranchTypeChange = (nextType) => {
    setForm((prev) => ({
      ...prev,
      branchType: nextType,
      isHeadOffice: nextType === 'Head Office',
    }));
    setDirty(true);
    setErrors((prev) => ({ ...prev, branchType: '', isHeadOffice: '' }));
  };

  const handleHeadOfficeToggle = (checked) => {
    setForm((prev) => ({
      ...prev,
      isHeadOffice: checked,
      branchType: checked
        ? 'Head Office'
        : prev.branchType === 'Head Office'
          ? 'Branch Office'
          : prev.branchType,
    }));
    setDirty(true);
    setErrors((prev) => ({ ...prev, branchType: '', isHeadOffice: '' }));
  };

  const handleCountryChange = (val) => {
    const ctr = countries.find((c) => c.id === val);
    setForm((prev) => ({
      ...prev,
      countryId: val,
      country: ctr?.name || '',
      stateId: '',
      state: '',
      districtId: '',
      district: '',
      cityId: '',
      city: '',
    }));
    setDirty(true);
  };

  const handleStateChange = (val) => {
    const st = states.find((s) => s.id === val);
    const nextStateCode = st?.gstStateCode ? String(st.gstStateCode).padStart(2, '0') : '';
    setForm((prev) => ({
      ...prev,
      stateId: val,
      state: st?.name || '',
      stateCode: nextStateCode || prev.stateCode,
      districtId: '',
      district: '',
      cityId: '',
      city: '',
    }));
    setDirty(true);
    if (errors.stateCode) {
      setErrors((prev) => ({ ...prev, stateCode: '' }));
    }
  };

  const handleDistrictChange = (val) => {
    const dst = districts.find((d) => d.id === val);
    setForm((prev) => ({
      ...prev,
      districtId: val,
      district: dst?.name || '',
      cityId: '',
      city: '',
    }));
    setDirty(true);
  };

  const handleCityChange = (val) => {
    const cty = cities.find((c) => c.id === val);
    setForm((prev) => ({
      ...prev,
      cityId: val,
      city: cty?.name || '',
      pinCode: prev.pinCode || cty?.pinCode || '',
    }));
    setDirty(true);
    if (errors.pinCode) {
      setErrors((prev) => ({ ...prev, pinCode: '' }));
    }
  };

  const handleGstStatusChange = (statusVal) => {
    setForm((prev) => ({
      ...prev,
      gstRegistrationStatus: statusVal,
      gstin:
        statusVal === 'Same as Company'
          ? effectiveCompany?.gstin || ''
          : statusVal === 'Unregistered'
            ? ''
            : prev.gstin,
    }));
    setDirty(true);
    setErrors((prev) => ({ ...prev, gstin: '' }));
  };

  const focusFirstError = (nextErrors) => {
    const order = [
      'name',
      'code',
      'branchType',
      'isHeadOffice',
      'mobile',
      'alternateMobile',
      'email',
      'pinCode',
      'gstin',
      'pan',
      'stateCode',
      'openingDate',
      'isDefault',
    ];
    const firstKey = order.find((k) => nextErrors[k]);
    if (!firstKey) return;
    const wrapper = fieldContainerRefs.current[firstKey];
    if (!wrapper) return;
    wrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const target = wrapper.querySelector('input, select, textarea, button');
    target?.focus?.();
  };

  const validateForm = () => {
    const next = {};
    const cleanName = normalizeWhitespace(form.name);
    const cleanCode = normalizeCompanyCode(form.code);
    const cleanEmail = String(form.email || '').trim();
    const cleanMobile = String(form.mobile || '').trim();
    const cleanAltMobile = String(form.alternateMobile || '').trim();
    const cleanPin = String(form.pinCode || '').trim();
    const cleanGstin =
      form.gstRegistrationStatus === 'Unregistered'
        ? ''
        : form.gstRegistrationStatus === 'Same as Company'
          ? String(effectiveCompany?.gstin || form.gstin || '').trim().toUpperCase()
          : String(form.gstin || '').trim().toUpperCase();
    const cleanPan = String(form.pan || '').trim().toUpperCase();
    const cleanStateCode = String(form.stateCode || '').trim();
    const isIndia = !form.countryId || form.countryId === 'CTR-IN';
    const currentId = loadedRecord?.id || null;

    if (!companyId) {
      next.name = 'Select an operating company first.';
    }
    if (!isRequired(cleanName)) {
      next.name = 'Branch Name is required.';
    }
    if (!isRequired(cleanCode)) {
      next.code = 'Branch Code is required.';
    } else if (
      companyBranches.some(
        (b) => b.id !== currentId && normalizeCompanyCode(b.code) === cleanCode
      )
    ) {
      next.code = `Branch Code "${cleanCode}" already exists for ${effectiveCompany?.shortName || 'this company'}.`;
    }

    if (!BRANCH_TYPES.includes(form.branchType)) {
      next.branchType = 'Please select a valid Branch Type.';
    }

    const isHoSelected = Boolean(form.isHeadOffice || form.branchType === 'Head Office');
    if (isHoSelected) {
      const otherHo = companyBranches.find(
        (b) => b.id !== currentId && (b.isHeadOffice || b.branchType === 'Head Office')
      );
      if (otherHo) {
        next.isHeadOffice = `"${otherHo.name}" (${otherHo.code}) is already designated as Head Office for this company. Only one Head Office is allowed per company.`;
      }
    }

    if (form.status === 'Inactive' && form.isDefault) {
      next.isDefault = 'An Inactive branch cannot be designated as the Default Branch.';
    }

    if (cleanEmail && !isValidEmail(cleanEmail)) {
      next.email = 'Please enter a valid Email Address.';
    }
    if (cleanMobile && (isIndia || cleanMobile.startsWith('+91')) && !isValidIndianMobile(cleanMobile)) {
      next.mobile = 'Mobile Number must be a valid 10-digit Indian mobile number.';
    }
    if (
      cleanAltMobile &&
      (isIndia || cleanAltMobile.startsWith('+91')) &&
      !isValidIndianMobile(cleanAltMobile)
    ) {
      next.alternateMobile = 'Alternate Mobile Number must be a valid 10-digit Indian mobile number.';
    }
    if (cleanPin && isIndia && !isValidIndianPin(cleanPin)) {
      next.pinCode = 'Indian PIN Code must be 6 digits and cannot start with 0.';
    }

    if (form.gstRegistrationStatus === 'Same as Company' && !cleanGstin) {
      next.gstin = 'Parent company does not have a GSTIN. Choose Separate Registration or Unregistered.';
    } else if (form.gstRegistrationStatus === 'Separate Registration' && !cleanGstin) {
      next.gstin = 'Applicable GSTIN is mandatory for Separate Registration.';
    } else if (cleanGstin && !isValidGSTIN(cleanGstin)) {
      next.gstin = 'Enter a valid 15-character GSTIN (e.g., 37AABCK1234F1Z5).';
    }

    if (cleanStateCode && !isValidGSTStateCode(cleanStateCode)) {
      next.stateCode = 'State Code must be a 2-digit GST state code (01–38).';
    }
    if (
      cleanGstin &&
      cleanStateCode &&
      isValidGSTIN(cleanGstin) &&
      cleanGstin.slice(0, 2) !== cleanStateCode.padStart(2, '0')
    ) {
      next.gstin = `GSTIN prefix "${cleanGstin.slice(0, 2)}" must match State Code "${cleanStateCode.padStart(2, '0')}".`;
    }

    if (cleanPan && !isValidPAN(cleanPan)) {
      next.pan = 'PAN must be 10 characters in valid format (e.g., AABCK1234F).';
    }
    if (cleanPan && cleanGstin && isValidGSTIN(cleanGstin) && cleanGstin.slice(2, 12) !== cleanPan) {
      next.pan = `PAN must match characters 3–12 (${cleanGstin.slice(2, 12)}) of the GSTIN.`;
    }

    if (form.openingDate && !/^\d{4}-\d{2}-\d{2}$/.test(form.openingDate)) {
      next.openingDate = 'Branch Opening Date must be a valid YYYY-MM-DD date.';
    }

    setErrors(next);
    if (Object.keys(next).length > 0) {
      focusFirstError(next);
      return false;
    }
    return true;
  };

  const handleSave = async (switchAfterSave = false) => {
    if (submittingRef.current || isView) return;

    if (switchAfterSave && form.status === 'Inactive') {
      addToast({
        type: 'error',
        title: 'Inactive Branch',
        message: 'Inactive branches cannot be selected as the active branch.',
      });
      return;
    }

    if (!validateForm()) {
      addToast({
        type: 'error',
        title: 'Validation Failed',
        message: 'Please correct the highlighted fields before saving.',
      });
      return;
    }

    submittingRef.current = true;
    setSavingMode(switchAfterSave ? 'save_switch' : 'save');
    try {
      const payload = {
        ...form,
        companyId,
        name: normalizeWhitespace(form.name),
        shortName: normalizeWhitespace(form.shortName),
        code: normalizeCompanyCode(form.code),
        country: selectedCountry?.name || form.country || 'India',
        state: selectedState?.name || form.state || '',
        district: selectedDistrict?.name || form.district || '',
        city: selectedCity?.name || form.city || '',
        location: displayLocation,
        gstin:
          form.gstRegistrationStatus === 'Same as Company'
            ? effectiveCompany?.gstin || form.gstin
            : form.gstRegistrationStatus === 'Unregistered'
              ? ''
              : form.gstin,
      };

      const saved = isEdit
        ? await branchService.updateBranch(loadedRecord.id, payload)
        : await branchService.createBranch(payload);

      const savedOpKey = getBranchOperationalKey(saved);
      if (isScopedToActiveWorkspace) {
        await refreshBranches(companyId, {
          preferredBranch: switchAfterSave ? savedOpKey : activeBranch,
        });

        if (switchAfterSave) {
          setActiveBranch(savedOpKey);
        }
      }

      addToast({
        type: 'success',
        title: isEdit ? 'Branch Updated' : 'Branch Created',
        message: switchAfterSave && isScopedToActiveWorkspace
          ? `${saved.name} (${saved.code}) saved and set as active branch.`
          : `${saved.name} (${saved.code}) has been saved.`,
      });

      navigate(basePath, { replace: true });
    } catch (err) {
      const msg = err.message || 'Unable to save branch.';
      if (/code/i.test(msg)) setErrors((prev) => ({ ...prev, code: msg }));
      else if (/head office/i.test(msg)) setErrors((prev) => ({ ...prev, isHeadOffice: msg }));
      else if (/gstin/i.test(msg)) setErrors((prev) => ({ ...prev, gstin: msg }));
      else if (/pan/i.test(msg)) setErrors((prev) => ({ ...prev, pan: msg }));
      addToast({ type: 'error', title: 'Unable to Save Branch', message: msg });
    } finally {
      submittingRef.current = false;
      setSavingMode('');
    }
  };

  const handleConfirmReset = () => {
    if (isEdit && loadedRecord) {
      setForm({ ...createEmptyBranch(effectiveCompany), ...loadedRecord });
    } else {
      setForm(createEmptyBranch(effectiveCompany));
    }
    setErrors({});
    setDirty(false);
    setResetConfirmOpen(false);
    addToast({ type: 'info', title: 'Form Reset', message: 'Unsaved branch changes cleared.' });
  };

  const handleAttemptCancel = () => {
    if (!isView && dirty) {
      setCancelConfirmOpen(true);
      return;
    }
    navigate(basePath);
  };

  const handleSetDefaultFromView = async () => {
    if (!loadedRecord || !canManage) return;
    try {
      const updated = await branchService.setDefaultBranch(loadedRecord.id, companyId);
      setLoadedRecord(updated);
      setForm((prev) => ({ ...prev, isDefault: true }));
      if (isScopedToActiveWorkspace) {
        await refreshBranches(companyId);
      }
      addToast({
        type: 'success',
        title: 'Default Branch Updated',
        message: `${updated.name} is now the default branch for ${effectiveCompany?.shortName}.`,
      });
    } catch (err) {
      addToast({ type: 'error', title: 'Action Failed', message: err.message });
    }
  };

  const isSaving = Boolean(savingMode);
  const pageTitle = isView
    ? `Branch Details — ${loadedRecord?.name || ''}`
    : isEdit
      ? `Edit Branch — ${loadedRecord?.name || ''}`
      : 'Add New Branch';

  const countryOptions = useMemo(
    () => countries.map((c) => ({ value: c.id, label: c.name, meta: c.code })),
    [countries]
  );
  const stateOptions = useMemo(
    () => filteredStates.map((s) => ({ value: s.id, label: s.name, meta: s.gstStateCode })),
    [filteredStates]
  );
  const districtOptions = useMemo(
    () => filteredDistricts.map((d) => ({ value: d.id, label: d.name })),
    [filteredDistricts]
  );
  const cityOptions = useMemo(
    () => filteredCities.map((c) => ({ value: c.id, label: c.name, meta: c.pinCode })),
    [filteredCities]
  );

  return (
    <div className="screen-branch-form">
      <div className="pm-card screen-branch-form__header">
        <div className="screen-branch-form__header-left">
          <div className="screen-branch-form__title-row">
            <h1>{pageTitle}</h1>
            {effectiveCompany && (
              <span className="screen-branch-form__company-pill">
                <Building2 size={13} />
                <span>
                  {effectiveCompany.name} ({effectiveCompany.code})
                </span>
              </span>
            )}
            {isView && loadedRecord && <StatusBadge status={loadedRecord.status} />}
          </div>
          <p className="screen-branch-form__subtitle">
            {isView
              ? 'Read-only branch profile, address, tax registration, and company configuration.'
              : 'Configure company-scoped branch identity, location, tax applicability, and defaults.'}
          </p>
        </div>

        <div className="screen-branch-form__header-actions">
          <Button
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={handleAttemptCancel}
          >
            Back to Branches
          </Button>
          {isView && loadedRecord && loadedRecord.status === 'Active' && (
            <>
              {isScopedToActiveWorkspace && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={CheckCircle2}
                  onClick={() => {
                    const opKey = getBranchOperationalKey(loadedRecord);
                    setActiveBranch(opKey);
                    addToast({
                      type: 'success',
                      title: 'Branch Switched',
                      message: `Active branch is now ${loadedRecord.name}.`,
                    });
                  }}
                >
                  Switch to Branch
                </Button>
              )}
              {canManage && !loadedRecord.isDefault && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={Star}
                  onClick={handleSetDefaultFromView}
                >
                  Set as Default
                </Button>
              )}
            </>
          )}
          {isView && canManage && loadedRecord && (
            <Button
              variant="primary"
              size="sm"
              icon={Edit3}
              onClick={() => navigate(`${basePath}/${encodeURIComponent(loadedRecord.id)}/edit`)}
            >
              Edit Branch
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="pm-card" style={{ padding: 'var(--space-6)' }}>
          Loading branch masters...
        </div>
      ) : (
        <form
          className="screen-branch-form__form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSave(false);
          }}
          noValidate
        >
          {/* Section A: Basic Branch Information */}
          <FormSection
            title="Basic Branch Information"
            subtitle="Company ownership, unique branch code, office classification, and active status"
            badge="Section A"
          >
            <div className="screen-branch-form__grid">
              <InputField
                label="Owning Company"
                value={
                  effectiveCompany
                    ? `${effectiveCompany.name} (${effectiveCompany.code})`
                    : ''
                }
                disabled
                helperText="Branches belong permanently to the selected company"
              />

              <div ref={(el) => { fieldContainerRefs.current.code = el; }}>
                <InputField
                  label="Branch Code"
                  required
                  value={form.code}
                  onChange={(e) => setField('code', e.target.value.toUpperCase())}
                  placeholder="e.g. HYD, VJA, BHM"
                  helperText="Unique within this company (case-insensitive)"
                  error={errors.code}
                  disabled={isView || isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.name = el; }}>
                <InputField
                  label="Branch Name"
                  required
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="e.g. Hyderabad Head Office"
                  error={errors.name}
                  disabled={isView || isSaving}
                />
              </div>

              <InputField
                label="Branch Short Name"
                value={form.shortName}
                onChange={(e) => setField('shortName', e.target.value)}
                placeholder="e.g. Hyderabad HO"
                disabled={isView || isSaving}
              />

              <div
                className="ui-field"
                ref={(el) => { fieldContainerRefs.current.branchType = el; }}
              >
                <label className="ui-field__label" htmlFor="branch-type-select">
                  <span>Branch Type</span>
                  <span className="ui-field__required" aria-hidden="true">*</span>
                </label>
                <select
                  id="branch-type-select"
                  className="screen-branch-form__select"
                  value={form.branchType}
                  onChange={(e) => handleBranchTypeChange(e.target.value)}
                  disabled={isView || isSaving}
                >
                  {BRANCH_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {errors.branchType && <p className="ui-field__error">{errors.branchType}</p>}
              </div>

              <div className="ui-field">
                <label className="ui-field__label" htmlFor="branch-status-select">
                  <span>Branch Status</span>
                  <span className="ui-field__required" aria-hidden="true">*</span>
                </label>
                <select
                  id="branch-status-select"
                  className="screen-branch-form__select"
                  value={form.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      status: nextStatus,
                      isDefault: nextStatus === 'Inactive' ? false : prev.isDefault,
                    }));
                    setDirty(true);
                  }}
                  disabled={isView || isSaving}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
                {form.status === 'Inactive' && (
                  <p className="ui-field__helper screen-branch-form__warn-hint">
                    Inactive branches cannot be selected for new transactions.
                  </p>
                )}
              </div>

              <div
                className="screen-branch-form__full-span"
                ref={(el) => { fieldContainerRefs.current.isHeadOffice = el; }}
              >
                <label
                  className={`screen-branch-form__check-card${
                    isView || isSaving ? ' screen-branch-form__check-card--disabled' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form.isHeadOffice || form.branchType === 'Head Office')}
                    onChange={(e) => handleHeadOfficeToggle(e.target.checked)}
                    disabled={isView || isSaving}
                  />
                  <span className="screen-branch-form__check-meta">
                    <strong>Designate as Company Head Office</strong>
                    <small>Only one branch per company can be designated as Head Office.</small>
                  </span>
                </label>
                {errors.isHeadOffice && <p className="ui-field__error">{errors.isHeadOffice}</p>}
              </div>
            </div>
          </FormSection>

          {/* Section B: Contact Information */}
          <FormSection
            title="Contact Information"
            subtitle="Branch leadership, contact numbers, and official email"
            badge="Section B"
          >
            <div className="screen-branch-form__grid">
              <InputField
                label="Branch Manager Name"
                value={form.managerName}
                onChange={(e) => setField('managerName', e.target.value)}
                placeholder="e.g. Srinivas Rao"
                disabled={isView || isSaving}
              />

              <InputField
                label="Contact Person"
                value={form.contactPerson}
                onChange={(e) => setField('contactPerson', e.target.value)}
                placeholder="Operations / accounts contact"
                disabled={isView || isSaving}
              />

              <div ref={(el) => { fieldContainerRefs.current.mobile = el; }}>
                <InputField
                  label="Mobile Number"
                  value={form.mobile}
                  onChange={(e) => setField('mobile', e.target.value)}
                  placeholder="10-digit mobile number"
                  error={errors.mobile}
                  disabled={isView || isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.alternateMobile = el; }}>
                <InputField
                  label="Alternate Mobile Number"
                  value={form.alternateMobile}
                  onChange={(e) => setField('alternateMobile', e.target.value)}
                  placeholder="Optional secondary number"
                  error={errors.alternateMobile}
                  disabled={isView || isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.email = el; }}>
                <InputField
                  label="Email Address"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  placeholder="branch@company.in"
                  error={errors.email}
                  disabled={isView || isSaving}
                />
              </div>

              <InputField
                label="Landline Number"
                value={form.landline}
                onChange={(e) => setField('landline', e.target.value)}
                placeholder="e.g. 08816-234567"
                disabled={isView || isSaving}
              />
            </div>
          </FormSection>

          {/* Section C: Branch Address */}
          <FormSection
            title="Branch Address"
            subtitle="Reuses centralized location masters with automatic display location generation"
            badge="Section C"
          >
            <div className="screen-branch-form__grid">
              <div className="screen-branch-form__full-span">
                <InputField
                  label="Address Line 1"
                  value={form.addressLine1}
                  onChange={(e) => setField('addressLine1', e.target.value)}
                  placeholder="Door No, Building, Street"
                  disabled={isView || isSaving}
                />
              </div>

              <div className="screen-branch-form__full-span">
                <InputField
                  label="Address Line 2"
                  value={form.addressLine2}
                  onChange={(e) => setField('addressLine2', e.target.value)}
                  placeholder="Locality, Landmark"
                  disabled={isView || isSaving}
                />
              </div>

              <SearchableDropdown
                label="Country"
                options={countryOptions}
                value={form.countryId}
                onChange={handleCountryChange}
                placeholder="Select country..."
                disabled={isView || isSaving}
              />

              <SearchableDropdown
                label="State"
                options={stateOptions}
                value={form.stateId}
                onChange={handleStateChange}
                placeholder="Select state..."
                disabled={isView || isSaving}
              />

              <SearchableDropdown
                label="District"
                options={districtOptions}
                value={form.districtId}
                onChange={handleDistrictChange}
                placeholder="Select district..."
                disabled={isView || isSaving || !form.stateId}
              />

              <SearchableDropdown
                label="City"
                options={cityOptions}
                value={form.cityId}
                onChange={handleCityChange}
                placeholder="Select city..."
                disabled={isView || isSaving || !form.stateId}
              />

              <div ref={(el) => { fieldContainerRefs.current.pinCode = el; }}>
                <InputField
                  label="PIN Code"
                  value={form.pinCode}
                  onChange={(e) => setField('pinCode', e.target.value)}
                  placeholder="6-digit PIN code"
                  maxLength={10}
                  error={errors.pinCode}
                  disabled={isView || isSaving}
                />
              </div>

              <InputField
                label="Display Location (Auto-Generated)"
                value={displayLocation}
                disabled
                helperText="Generated automatically from City and State"
              />
            </div>
          </FormSection>

          {/* Section D: Tax Information */}
          <FormSection
            title="Tax Information"
            subtitle="Supports inheriting the parent company GSTIN or assigning a state-specific branch GSTIN"
            badge="Section D"
          >
            <div className="screen-branch-form__grid">
              <div className="ui-field">
                <label className="ui-field__label" htmlFor="branch-gst-status">
                  <span>GST Registration Status</span>
                </label>
                <select
                  id="branch-gst-status"
                  className="screen-branch-form__select"
                  value={form.gstRegistrationStatus}
                  onChange={(e) => handleGstStatusChange(e.target.value)}
                  disabled={isView || isSaving}
                >
                  {BRANCH_GST_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div ref={(el) => { fieldContainerRefs.current.gstin = el; }}>
                <InputField
                  label="Applicable GSTIN"
                  required={form.gstRegistrationStatus === 'Separate Registration'}
                  value={
                    form.gstRegistrationStatus === 'Same as Company'
                      ? effectiveCompany?.gstin || form.gstin || ''
                      : form.gstRegistrationStatus === 'Unregistered'
                        ? ''
                        : form.gstin
                  }
                  onChange={(e) => setField('gstin', e.target.value.toUpperCase())}
                  placeholder={
                    form.gstRegistrationStatus === 'Unregistered'
                      ? 'Not applicable (Unregistered)'
                      : 'e.g. 37AABCK1234F1Z5'
                  }
                  maxLength={15}
                  error={errors.gstin}
                  disabled={
                    isView ||
                    isSaving ||
                    form.gstRegistrationStatus !== 'Separate Registration'
                  }
                  helperText={
                    form.gstRegistrationStatus === 'Same as Company'
                      ? 'Shared with parent company registration'
                      : 'Multiple branches in the same state can share a GSTIN'
                  }
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.pan = el; }}>
                <InputField
                  label="PAN Number"
                  value={form.pan}
                  onChange={(e) => setField('pan', e.target.value.toUpperCase())}
                  placeholder="Inherited from company"
                  maxLength={10}
                  error={errors.pan}
                  disabled={isView || isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.stateCode = el; }}>
                <InputField
                  label="GST State Code"
                  value={form.stateCode}
                  onChange={(e) => setField('stateCode', e.target.value)}
                  placeholder="e.g. 37"
                  maxLength={2}
                  error={errors.stateCode}
                  disabled={isView || isSaving}
                />
              </div>
            </div>
          </FormSection>

          {/* Section E: Configuration */}
          <FormSection
            title="Configuration"
            subtitle="Default active branch selection, opening date, and operational notes"
            badge="Section E"
          >
            <div className="screen-branch-form__grid">
              <div
                className="screen-branch-form__full-span"
                ref={(el) => { fieldContainerRefs.current.isDefault = el; }}
              >
                <label
                  className={`screen-branch-form__check-card${
                    isView || isSaving || form.status === 'Inactive'
                      ? ' screen-branch-form__check-card--disabled'
                      : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form.isDefault)}
                    onChange={(e) => setField('isDefault', e.target.checked)}
                    disabled={isView || isSaving || form.status === 'Inactive'}
                  />
                  <span className="screen-branch-form__check-meta">
                    <strong>Set as Default Active Branch for {effectiveCompany?.shortName || 'Company'}</strong>
                    <small>
                      Automatically selected when users sign in or switch to this company (limited to one active branch per company).
                    </small>
                  </span>
                </label>
                {errors.isDefault && <p className="ui-field__error">{errors.isDefault}</p>}
              </div>

              <div ref={(el) => { fieldContainerRefs.current.openingDate = el; }}>
                <DatePicker
                  label="Branch Opening Date"
                  value={form.openingDate}
                  onChange={(e) => setField('openingDate', e.target.value)}
                  error={errors.openingDate}
                  disabled={isView || isSaving}
                />
              </div>

              <div className="screen-branch-form__full-span">
                <InputField
                  label="Remarks"
                  multiline
                  rows={2}
                  value={form.remarks}
                  onChange={(e) => setField('remarks', e.target.value)}
                  placeholder="Jurisdiction notes, printing preferences, or setup details..."
                  disabled={isView || isSaving}
                />
              </div>
            </div>
          </FormSection>

          {!isView && (
            <div className="pm-card screen-branch-form__actions">
              <div className="screen-branch-form__actions-left">
                <Button
                  type="button"
                  variant="outline"
                  icon={RotateCcw}
                  onClick={() => setResetConfirmOpen(true)}
                  disabled={isSaving}
                >
                  Reset
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleAttemptCancel}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
              </div>

              <div className="screen-branch-form__actions-right">
                {isScopedToActiveWorkspace && (
                  <Button
                    type="button"
                    variant="outline"
                    icon={CheckCircle2}
                    onClick={() => handleSave(true)}
                    loading={savingMode === 'save_switch'}
                    disabled={isSaving || form.status === 'Inactive'}
                  >
                    Save & Switch to Branch
                  </Button>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  icon={Save}
                  loading={savingMode === 'save'}
                  disabled={isSaving}
                >
                  Save Branch
                </Button>
              </div>
            </div>
          )}
        </form>
      )}

      <ConfirmDialog
        isOpen={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleConfirmReset}
        title="Reset Branch Form"
        message="Reset all unsaved changes in this branch form?"
        confirmLabel="Reset Form"
        tone="warning"
      />

      <ConfirmDialog
        isOpen={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={() => {
          setCancelConfirmOpen(false);
          navigate(basePath);
        }}
        title="Discard Unsaved Changes"
        message="You have unsaved changes in this branch form. Leave without saving?"
        confirmLabel="Discard Changes"
        tone="warning"
      />
    </div>
  );
}

export default BranchForm;
