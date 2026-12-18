import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ImagePlus,
  LogOut,
  MapPin,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import brandLogo from '../../assets/brand-logo.svg';
import {
  Button,
  ConfirmDialog,
  FormSection,
  InputField,
  SearchableDropdown,
  StatusBadge,
} from '../../components';
import { deriveCompanyInitials } from '../../adapters/companyAdapter';
import { COMPANY_TYPES, GST_REGISTRATION_STATUSES } from '../../mock/companies';
import { companyService } from '../../services/companyService';
import { locationService } from '../../services/locationService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import {
  validateBrandingImageFile,
  validateSafeImageDataUrl,
} from '../../utils/documents/documentValidationUtils';
import {
  isRequired,
  isValidCIN,
  isValidEmail,
  isValidGSTIN,
  isValidGSTStateCode,
  isValidIndianMobile,
  isValidIndianPin,
  isValidPAN,
  isValidWebsiteUrl,
  normalizeCompanyCode,
  normalizeWhitespace,
} from '../../utils/validators';
import './AddCompany.css';

function createInitialFormState(defaultFyId = '2026-2027') {
  return {
    name: '',
    shortName: '',
    code: '',
    initials: '',
    companyType: 'Private Limited',
    logoDataUrl: '',
    logoFileName: '',
    contactPerson: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    website: '',
    addressLine1: '',
    addressLine2: '',
    countryId: 'CTR-IN',
    stateId: '',
    districtId: '',
    cityId: '',
    pinCode: '',
    gstRegistrationStatus: 'Registered',
    gstin: '',
    pan: '',
    cin: '',
    stateCode: '',
    defaultFinancialYearId: defaultFyId,
    createInitialHeadOffice: true,
    headOfficeName: '',
    headOfficeCode: 'HO',
    status: 'Active',
    remarks: '',
  };
}

export function AddCompany() {
  const { logout } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState(() => createInitialFormState());
  const [initialsManual, setInitialsManual] = useState(false);
  const [headOfficeManual, setHeadOfficeManual] = useState(false);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [savingMode, setSavingMode] = useState(''); // '' | 'save' | 'save_select'
  const [loadingMasters, setLoadingMasters] = useState(true);

  const [existingCompanies, setExistingCompanies] = useState([]);
  const [financialYears, setFinancialYears] = useState([]);
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cities, setCities] = useState([]);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  const submittingRef = useRef(false);
  const logoInputRef = useRef(null);
  const fieldContainerRefs = useRef({});

  useEffect(() => {
    let active = true;
    Promise.all([
      companyService.getCompanies(),
      companyService.getFinancialYears(),
      locationService.getCountries({ status: 'Active' }),
      locationService.getStates({ status: 'Active' }),
      locationService.getDistricts({ status: 'Active' }),
      locationService.getCities({ status: 'Active' }),
    ])
      .then(([compList, fyList, ctrList, stList, dstList, ctyList]) => {
        if (!active) return;
        setExistingCompanies(compList || []);
        setFinancialYears(fyList || []);
        setCountries(ctrList || []);
        setStates(stList || []);
        setDistricts(dstList || []);
        setCities(ctyList || []);

        const preferredFy =
          (fyList || []).find((f) => f.id === '2026-2027')?.id || fyList?.[0]?.id || '';
        const indiaId = (ctrList || []).find((c) => c.id === 'CTR-IN')?.id || ctrList?.[0]?.id || '';

        setForm((prev) => ({
          ...prev,
          defaultFinancialYearId: prev.defaultFinancialYearId || preferredFy,
          countryId: prev.countryId || indiaId,
        }));
      })
      .catch((err) => {
        if (!active) return;
        addToast({
          type: 'error',
          title: 'Failed to Load Masters',
          message: err.message || 'Unable to load reference masters for company creation.',
        });
      })
      .finally(() => {
        if (active) setLoadingMasters(false);
      });

    return () => {
      active = false;
    };
  }, [addToast]);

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
    const cityName = selectedCity?.name || '';
    const stateName = selectedState?.name || '';
    if (cityName && stateName) return `${cityName}, ${stateName}`;
    if (cityName) return cityName;
    if (stateName) return stateName;
    if (selectedCountry?.name) return selectedCountry.name;
    return '';
  }, [selectedCity, selectedState, selectedCountry]);

  const isGstRegistered = form.gstRegistrationStatus !== 'Unregistered';

  const fyOptions = useMemo(
    () =>
      financialYears.map((fy) => ({
        value: fy.id,
        label: `${fy.yearRange} (${fy.label})`,
        meta: fy.shortLabel,
      })),
    [financialYears]
  );

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleNameChange = (value) => {
    setForm((prev) => {
      const next = { ...prev, name: value };
      if (!initialsManual) {
        next.initials = deriveCompanyInitials(value, prev.shortName);
      }
      return next;
    });
    setDirty(true);
    if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
  };

  const handleShortNameChange = (value) => {
    setForm((prev) => {
      const next = { ...prev, shortName: value };
      if (!initialsManual && !prev.name.trim()) {
        next.initials = deriveCompanyInitials('', value);
      }
      return next;
    });
    setDirty(true);
    if (errors.shortName) setErrors((prev) => ({ ...prev, shortName: '' }));
  };

  const handleInitialsChange = (value) => {
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    setInitialsManual(cleaned.length > 0);
    setForm((prev) => ({
      ...prev,
      initials: cleaned.length > 0 ? cleaned : deriveCompanyInitials(prev.name, prev.shortName),
    }));
    setDirty(true);
    if (errors.initials) setErrors((prev) => ({ ...prev, initials: '' }));
  };

  const handleResetInitialsAuto = () => {
    setInitialsManual(false);
    setForm((prev) => ({
      ...prev,
      initials: deriveCompanyInitials(prev.name, prev.shortName),
    }));
  };

  const handleLogoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const check = validateBrandingImageFile(file, {
      maxBytes: 512 * 1024,
      label: 'Company Logo',
    });
    if (!check.valid) {
      setErrors((prev) => ({ ...prev, logoDataUrl: check.error }));
      addToast({ type: 'error', title: 'Invalid Logo File', message: check.error });
      if (logoInputRef.current) logoInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const safeDataUrl = validateSafeImageDataUrl(reader.result);
      if (!safeDataUrl) {
        const msg = 'Unsupported or corrupted image file. Please select a PNG, JPEG, or WebP image.';
        setErrors((prev) => ({ ...prev, logoDataUrl: msg }));
        addToast({ type: 'error', title: 'Invalid Image', message: msg });
        return;
      }
      setForm((prev) => ({
        ...prev,
        logoDataUrl: safeDataUrl,
        logoFileName: file.name,
      }));
      setDirty(true);
      setErrors((prev) => ({ ...prev, logoDataUrl: '' }));
    };
    reader.onerror = () => {
      const msg = 'Failed to read the selected logo image.';
      setErrors((prev) => ({ ...prev, logoDataUrl: msg }));
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    if (logoInputRef.current) logoInputRef.current.value = '';
    setForm((prev) => ({ ...prev, logoDataUrl: '', logoFileName: '' }));
    setDirty(true);
    setErrors((prev) => ({ ...prev, logoDataUrl: '' }));
  };

  const focusFirstError = (nextErrors) => {
    const order = [
      'name',
      'shortName',
      'code',
      'initials',
      'companyType',
      'logoDataUrl',
      'mobile',
      'alternateMobile',
      'email',
      'website',
      'pinCode',
      'gstRegistrationStatus',
      'gstin',
      'pan',
      'cin',
      'stateCode',
      'defaultFinancialYearId',
      'headOfficeName',
      'headOfficeCode',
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
    const cleanShort = normalizeWhitespace(form.shortName);
    const cleanCode = normalizeCompanyCode(form.code);
    const cleanEmail = form.email.trim();
    const cleanMobile = form.mobile.trim();
    const cleanAltMobile = form.alternateMobile.trim();
    const cleanWebsite = form.website.trim();
    const cleanPin = form.pinCode.trim();
    const cleanGstin = form.gstin.trim().toUpperCase();
    const cleanPan = form.pan.trim().toUpperCase();
    const cleanCin = form.cin.trim().toUpperCase();
    const cleanStateCode = form.stateCode.trim();
    const isIndia = !form.countryId || form.countryId === 'CTR-IN';

    if (!isRequired(cleanName)) {
      next.name = 'Company Name is required.';
    } else if (
      existingCompanies.some(
        (c) => normalizeWhitespace(c.name).toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      next.name = `A company named "${cleanName}" already exists.`;
    }

    if (!isRequired(cleanShort)) {
      next.shortName = 'Company Short Name is required.';
    }

    if (!isRequired(cleanCode)) {
      next.code = 'Company Code is required.';
    } else if (existingCompanies.some((c) => normalizeCompanyCode(c.code) === cleanCode)) {
      next.code = `Company Code "${cleanCode}" already exists. Choose a unique code.`;
    }

    if (!COMPANY_TYPES.includes(form.companyType)) {
      next.companyType = 'Please select a valid Company Type.';
    }

    if (cleanEmail && !isValidEmail(cleanEmail)) {
      next.email = 'Please enter a valid Email Address.';
    }

    if (cleanMobile && (isIndia || cleanMobile.startsWith('+91')) && !isValidIndianMobile(cleanMobile)) {
      next.mobile = 'Enter a valid 10-digit Indian mobile number (e.g., 9876543210).';
    }

    if (
      cleanAltMobile &&
      (isIndia || cleanAltMobile.startsWith('+91')) &&
      !isValidIndianMobile(cleanAltMobile)
    ) {
      next.alternateMobile = 'Enter a valid 10-digit Indian mobile number.';
    }

    if (cleanWebsite && !isValidWebsiteUrl(cleanWebsite)) {
      next.website = 'Enter a valid Website URL (e.g., https://www.company.com).';
    }

    if (cleanPin && isIndia && !isValidIndianPin(cleanPin)) {
      next.pinCode = 'Indian PIN Code must be 6 digits and cannot start with 0.';
    }

    if (cleanStateCode && !isValidGSTStateCode(cleanStateCode)) {
      next.stateCode = 'State Code must be a valid 2-digit GST code (e.g., 37, 36).';
    }

    if (isGstRegistered && !cleanGstin) {
      next.gstin = 'GSTIN is required when the company is GST Registered.';
    } else if (cleanGstin) {
      if (!isValidGSTIN(cleanGstin)) {
        next.gstin = 'GSTIN must be 15 valid alphanumeric characters (e.g., 37AABCK1234F1Z5).';
      } else if (
        existingCompanies.some((c) => String(c.gstin || '').trim().toUpperCase() === cleanGstin)
      ) {
        next.gstin = `GSTIN "${cleanGstin}" is already registered to another company.`;
      } else if (cleanStateCode && cleanGstin.slice(0, 2) !== cleanStateCode.padStart(2, '0')) {
        next.gstin = `GSTIN state prefix (${cleanGstin.slice(0, 2)}) must match State Code (${cleanStateCode.padStart(2, '0')}).`;
      } else if (cleanPan && cleanGstin.slice(2, 12) !== cleanPan) {
        next.gstin = 'GSTIN characters 3–12 must match the entered PAN Number.';
      }
    }

    if (cleanPan) {
      if (!isValidPAN(cleanPan)) {
        next.pan = 'PAN must be 10 characters (e.g., AABCK1234F).';
      } else if (
        existingCompanies.some((c) => String(c.pan || '').trim().toUpperCase() === cleanPan)
      ) {
        next.pan = `PAN "${cleanPan}" is already associated with another company.`;
      }
    }

    if (cleanCin && !isValidCIN(cleanCin, form.companyType)) {
      next.cin =
        form.companyType === 'LLP'
          ? 'Enter a valid LLPIN (e.g., AAA-1234) or 21-character CIN.'
          : 'CIN must be a valid 21-character Corporate Identity Number.';
    }

    if (!form.defaultFinancialYearId || !financialYears.some((f) => f.id === form.defaultFinancialYearId)) {
      next.defaultFinancialYearId = 'Please select a valid Default Financial Year.';
    }

    if (form.createInitialHeadOffice) {
      const cleanHoName = normalizeWhitespace(form.headOfficeName || selectedCity?.name || '');
      const cleanHoCode = normalizeCompanyCode(form.headOfficeCode || '');
      if (!isRequired(cleanHoName)) {
        next.headOfficeName = 'Head Office Branch Name is required (or uncheck Initial Head Office Setup).';
      }
      if (!isRequired(cleanHoCode)) {
        next.headOfficeCode = 'Head Office Branch Code is required.';
      }
    }

    setErrors(next);
    if (Object.keys(next).length > 0) {
      focusFirstError(next);
      return false;
    }
    return true;
  };

  const handlePersist = async (selectAfterSave = false) => {
    if (submittingRef.current) return;

    if (selectAfterSave && form.status === 'Inactive') {
      addToast({
        type: 'error',
        title: 'Inactive Company',
        message: 'Inactive companies cannot be selected. Change status to Active or use Save Company.',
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
    setSavingMode(selectAfterSave ? 'save_select' : 'save');
    try {
      const hoName = normalizeWhitespace(
        form.headOfficeName ||
          (selectedCity?.name ? `${selectedCity.name} Head Office` : '') ||
          (form.shortName ? `${normalizeWhitespace(form.shortName)} Head Office` : '')
      );
      const hoCode = normalizeCompanyCode(form.headOfficeCode || 'HO');

      const payload = {
        ...form,
        name: normalizeWhitespace(form.name),
        shortName: normalizeWhitespace(form.shortName),
        code: normalizeCompanyCode(form.code),
        initials:
          form.initials.trim().toUpperCase() ||
          deriveCompanyInitials(form.name, form.shortName),
        countryName: selectedCountry?.name || '',
        stateName: selectedState?.name || '',
        districtName: selectedDistrict?.name || '',
        cityName: selectedCity?.name || '',
        location: displayLocation,
        gstin: form.gstin.trim().toUpperCase(),
        pan: form.pan.trim().toUpperCase(),
        cin: form.cin.trim().toUpperCase(),
        stateCode: form.stateCode.trim(),
        createInitialHeadOffice: Boolean(form.createInitialHeadOffice),
        initialHeadOffice: form.createInitialHeadOffice
          ? {
              name: hoName,
              code: hoCode,
              shortName: `${hoCode} HO`,
              branchType: 'Head Office',
              isHeadOffice: true,
              isDefault: true,
              status: 'Active',
            }
          : null,
      };

      const created = await companyService.createCompany(payload);
      addToast({
        type: 'success',
        title: 'Company Created',
        message: `${created.name} (${created.code}) has been created successfully.`,
      });

      if (selectAfterSave) {
        navigate('/company-selection', {
          replace: true,
          state: {
            preselectCompanyId: created.id,
            preselectFyId: created.defaultFinancialYearId || form.defaultFinancialYearId,
          },
        });
      } else {
        navigate('/company-selection', { replace: true });
      }
    } catch (err) {
      const msg = err.message || 'Failed to create company.';
      if (/code/i.test(msg)) setErrors((prev) => ({ ...prev, code: msg }));
      else if (/gstin/i.test(msg)) setErrors((prev) => ({ ...prev, gstin: msg }));
      else if (/pan/i.test(msg)) setErrors((prev) => ({ ...prev, pan: msg }));
      else if (/name/i.test(msg)) setErrors((prev) => ({ ...prev, name: msg }));
      addToast({ type: 'error', title: 'Unable to Create Company', message: msg });
    } finally {
      submittingRef.current = false;
      setSavingMode('');
    }
  };

  const handleConfirmReset = () => {
    const preferredFy =
      financialYears.find((f) => f.id === '2026-2027')?.id || financialYears[0]?.id || '2026-2027';
    const indiaId = countries.find((c) => c.id === 'CTR-IN')?.id || countries[0]?.id || 'CTR-IN';
    setForm({
      ...createInitialFormState(preferredFy),
      countryId: indiaId,
    });
    if (logoInputRef.current) logoInputRef.current.value = '';
    setInitialsManual(false);
    setHeadOfficeManual(false);
    setErrors({});
    setDirty(false);
    setResetConfirmOpen(false);
    addToast({ type: 'info', title: 'Form Reset', message: 'All unsaved company fields were cleared.' });
  };

  const handleAttemptCancel = () => {
    if (dirty) {
      setCancelConfirmOpen(true);
      return;
    }
    navigate('/company-selection');
  };

  const handleLogout = async () => {
    await logout();
    addToast({ type: 'info', title: 'Signed Out', message: 'Returned to login screen.' });
    navigate('/login');
  };

  const isSaving = savingMode !== '';
  const previewInitials =
    form.initials || deriveCompanyInitials(form.name, form.shortName) || 'CO';

  return (
    <div className="screen-add-company">
      <header className="screen-add-company__topbar">
        <div className="screen-add-company__brand">
          <img src={brandLogo} alt="Print Media Logo" className="screen-add-company__logo" />
          <div>
            <span className="screen-add-company__brand-title">
              Billing Software for Print Media
            </span>
            <span className="screen-add-company__brand-sub">
              Company Onboarding &amp; Configuration
            </span>
          </div>
        </div>
        <div className="screen-add-company__topbar-actions">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={handleAttemptCancel}
            disabled={isSaving}
          >
            Back to Selection
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={LogOut}
            onClick={handleLogout}
            disabled={isSaving}
          >
            Logout
          </Button>
        </div>
      </header>

      <main className="screen-add-company__container">
        <div className="screen-add-company__header">
          <div>
            <div className="screen-add-company__crumb">
              <span>Company Selection</span>
              <span>/</span>
              <span>Add Company</span>
            </div>
            <h1 className="screen-add-company__title">Create New Operating Company</h1>
            <p className="screen-add-company__subtitle">
              Set up company identity, registered address, GST compliance, and default workspace
              configuration. Fields marked with <span className="screen-add-company__req">*</span>{' '}
              are mandatory.
            </p>
          </div>

          <div className="pm-card screen-add-company__preview-card" aria-label="Company preview">
            <div className="screen-add-company__preview-avatar">
              {form.logoDataUrl ? (
                <img
                  src={form.logoDataUrl}
                  alt="Company logo preview"
                  className="screen-add-company__preview-img"
                />
              ) : (
                <span>{previewInitials}</span>
              )}
            </div>
            <div className="screen-add-company__preview-meta">
              <div className="screen-add-company__preview-top">
                <strong className="screen-add-company__preview-name">
                  {normalizeWhitespace(form.name) || 'New Operating Company'}
                </strong>
                <StatusBadge
                  status={form.status}
                  tone={form.status === 'Active' ? 'success' : 'neutral'}
                />
              </div>
              <div className="screen-add-company__preview-sub">
                <span className="screen-add-company__preview-code">
                  {normalizeCompanyCode(form.code) || 'CODE-PENDING'}
                </span>
                <span>
                  <MapPin size={12} /> {displayLocation || 'Location not set'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <form
          className="screen-add-company__form"
          onSubmit={(e) => {
            e.preventDefault();
            handlePersist(false);
          }}
          noValidate
        >
          {/* Section A: Basic Company Information */}
          <FormSection
            title="Basic Company Information"
            subtitle="Legal identity, unique company code, display initials, and optional brand logo"
            badge="Section A"
          >
            <div className="screen-add-company__grid">
              <div ref={(el) => { fieldContainerRefs.current.name = el; }}>
                <InputField
                  label="Company Name"
                  value={form.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g., Sri Padmavathi Media Solutions Pvt. Ltd."
                  error={errors.name}
                  required
                  autoFocus
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.shortName = el; }}>
                <InputField
                  label="Company Short Name"
                  value={form.shortName}
                  onChange={(e) => handleShortNameChange(e.target.value)}
                  placeholder="e.g., Padmavathi Media"
                  error={errors.shortName}
                  required
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.code = el; }}>
                <InputField
                  label="Company Code"
                  value={form.code}
                  onChange={(e) =>
                    setField('code', e.target.value.toUpperCase().replace(/\s+/g, ''))
                  }
                  placeholder="e.g., SPMS-05"
                  helperText="Unique company identifier (case-insensitive)."
                  error={errors.code}
                  required
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.initials = el; }}>
                <InputField
                  label="Company Initials"
                  value={form.initials}
                  onChange={(e) => handleInitialsChange(e.target.value)}
                  placeholder="Auto-generated (e.g., PM)"
                  helperText={
                    initialsManual
                      ? 'Manual override active.'
                      : 'Automatically generated from Company Name.'
                  }
                  rightAction={
                    initialsManual ? (
                      <button
                        type="button"
                        className="screen-add-company__inline-btn"
                        onClick={handleResetInitialsAuto}
                      >
                        Auto
                      </button>
                    ) : null
                  }
                  error={errors.initials}
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.companyType = el; }}>
                <SearchableDropdown
                  label="Company Type"
                  options={COMPANY_TYPES.map((t) => ({ value: t, label: t }))}
                  value={form.companyType}
                  onChange={(val) => setField('companyType', val)}
                  placeholder="Select company type..."
                  clearable={false}
                  error={errors.companyType}
                  required
                  disabled={isSaving}
                />
              </div>

              <div
                className="screen-add-company__logo-field"
                ref={(el) => { fieldContainerRefs.current.logoDataUrl = el; }}
              >
                <label className="ui-field__label" htmlFor="company-logo-input">
                  <span>Company Logo (Optional)</span>
                </label>
                <div className="screen-add-company__logo-upload">
                  <div className="screen-add-company__logo-thumb">
                    {form.logoDataUrl ? (
                      <img src={form.logoDataUrl} alt="Uploaded company logo" />
                    ) : (
                      <Building2 size={20} />
                    )}
                  </div>
                  <div className="screen-add-company__logo-controls">
                    <input
                      ref={logoInputRef}
                      id="company-logo-input"
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                      onChange={handleLogoFileChange}
                      className="sr-only"
                      disabled={isSaving}
                    />
                    <div className="screen-add-company__logo-btns">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={ImagePlus}
                        onClick={() => logoInputRef.current?.click()}
                        disabled={isSaving}
                      >
                        {form.logoDataUrl ? 'Change Logo' : 'Upload Logo'}
                      </Button>
                      {form.logoDataUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          onClick={handleRemoveLogo}
                          disabled={isSaving}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    <p className="ui-field__helper">
                      {form.logoFileName
                        ? `Selected: ${form.logoFileName}`
                        : 'PNG, JPEG, or WebP up to 512 KB.'}
                    </p>
                  </div>
                </div>
                {errors.logoDataUrl && <p className="ui-field__error">{errors.logoDataUrl}</p>}
              </div>
            </div>
          </FormSection>

          {/* Section B: Contact Information */}
          <FormSection
            title="Contact Information"
            subtitle="Primary contact person, phone numbers, official email, and corporate website"
            badge="Section B"
          >
            <div className="screen-add-company__grid">
              <InputField
                label="Contact Person"
                value={form.contactPerson}
                onChange={(e) => setField('contactPerson', e.target.value)}
                placeholder="Authorized signatory / director name"
                disabled={isSaving}
              />

              <div ref={(el) => { fieldContainerRefs.current.mobile = el; }}>
                <InputField
                  label="Mobile Number"
                  type="tel"
                  value={form.mobile}
                  onChange={(e) => setField('mobile', e.target.value)}
                  placeholder="e.g., 9876543210"
                  error={errors.mobile}
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.alternateMobile = el; }}>
                <InputField
                  label="Alternate Mobile Number"
                  type="tel"
                  value={form.alternateMobile}
                  onChange={(e) => setField('alternateMobile', e.target.value)}
                  placeholder="Optional secondary number"
                  error={errors.alternateMobile}
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.email = el; }}>
                <InputField
                  label="Email Address"
                  type="email"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  placeholder="accounts@company.com"
                  error={errors.email}
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.website = el; }}>
                <InputField
                  label="Website"
                  value={form.website}
                  onChange={(e) => setField('website', e.target.value)}
                  placeholder="https://www.company.com"
                  error={errors.website}
                  disabled={isSaving}
                />
              </div>
            </div>
          </FormSection>

          {/* Section C: Registered Address */}
          <FormSection
            title="Registered Address"
            subtitle="Cascading location masters (Country → State → District → City) with auto-generated display location"
            badge="Section C"
          >
            <div className="screen-add-company__grid">
              <InputField
                label="Address Line 1"
                value={form.addressLine1}
                onChange={(e) => setField('addressLine1', e.target.value)}
                placeholder="Door No., Building, Complex"
                disabled={isSaving}
              />

              <InputField
                label="Address Line 2"
                value={form.addressLine2}
                onChange={(e) => setField('addressLine2', e.target.value)}
                placeholder="Street, Road, Landmark"
                disabled={isSaving}
              />

              <SearchableDropdown
                label="Country"
                options={countries.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
                value={form.countryId}
                onChange={(val) => {
                  setForm((prev) => ({
                    ...prev,
                    countryId: val,
                    stateId: '',
                    districtId: '',
                    cityId: '',
                    stateCode: '',
                  }));
                  setDirty(true);
                }}
                placeholder={loadingMasters ? 'Loading countries...' : 'Select Country...'}
                disabled={isSaving || loadingMasters}
              />

              <SearchableDropdown
                label="State"
                options={filteredStates.map((s) => ({
                  value: s.id,
                  label: s.name,
                  meta: s.gstStateCode ? `GST ${s.gstStateCode}` : s.code,
                }))}
                value={form.stateId}
                onChange={(val) => {
                  const matchedState = states.find((s) => s.id === val);
                  setForm((prev) => ({
                    ...prev,
                    stateId: val,
                    districtId: '',
                    cityId: '',
                    stateCode: matchedState?.gstStateCode || '',
                  }));
                  setDirty(true);
                  if (errors.stateCode || errors.gstin) {
                    setErrors((prev) => ({ ...prev, stateCode: '', gstin: '' }));
                  }
                }}
                placeholder={form.countryId ? 'Select State...' : 'Select Country first'}
                disabled={isSaving || !form.countryId}
              />

              <SearchableDropdown
                label="District"
                options={filteredDistricts.map((d) => ({ value: d.id, label: d.name, meta: d.code }))}
                value={form.districtId}
                onChange={(val) => {
                  setForm((prev) => ({
                    ...prev,
                    districtId: val,
                    cityId: '',
                  }));
                  setDirty(true);
                }}
                placeholder={form.stateId ? 'Select District...' : 'Select State first'}
                disabled={isSaving || !form.stateId}
              />

              <SearchableDropdown
                label="City"
                options={filteredCities.map((c) => ({
                  value: c.id,
                  label: c.name,
                  meta: c.pinCode || c.code,
                }))}
                value={form.cityId}
                onChange={(val) => {
                  const matchedCity = cities.find((c) => c.id === val);
                  setForm((prev) => ({
                    ...prev,
                    cityId: val,
                    pinCode: prev.pinCode || matchedCity?.pinCode || '',
                  }));
                  setDirty(true);
                  if (errors.pinCode) setErrors((prev) => ({ ...prev, pinCode: '' }));
                }}
                placeholder={form.districtId ? 'Select City...' : 'Select District first'}
                disabled={isSaving || !form.districtId}
              />

              <div ref={(el) => { fieldContainerRefs.current.pinCode = el; }}>
                <InputField
                  label="PIN Code"
                  value={form.pinCode}
                  onChange={(e) => setField('pinCode', e.target.value)}
                  placeholder="6-digit PIN (e.g., 520001)"
                  error={errors.pinCode}
                  disabled={isSaving}
                />
              </div>

              <InputField
                label="Generated Display Location"
                value={displayLocation || 'Select City and State to generate'}
                readOnly
                icon={MapPin}
                helperText="Automatically generated from City and State for Company Selection."
              />
            </div>
          </FormSection>

          {/* Section D: Tax and Registration Details */}
          <FormSection
            title="Tax and Registration Details"
            subtitle="GST registration status, GSTIN consistency, PAN, CIN, and GST State Code"
            badge="Section D"
          >
            <div className="screen-add-company__grid">
              <div ref={(el) => { fieldContainerRefs.current.gstRegistrationStatus = el; }}>
                <SearchableDropdown
                  label="GST Registration Status"
                  options={GST_REGISTRATION_STATUSES.map((s) => ({
                    value: s,
                    label:
                      s === 'Registered'
                        ? 'Registered (Regular GST)'
                        : s === 'Composition'
                          ? 'Registered (Composition)'
                          : 'Unregistered / Not Applicable',
                  }))}
                  value={form.gstRegistrationStatus}
                  onChange={(val) => {
                    setForm((prev) => ({ ...prev, gstRegistrationStatus: val }));
                    setDirty(true);
                    if (val === 'Unregistered' && errors.gstin) {
                      setErrors((prev) => ({ ...prev, gstin: '' }));
                    }
                  }}
                  clearable={false}
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.gstin = el; }}>
                <InputField
                  label="GSTIN"
                  value={form.gstin}
                  onChange={(e) => {
                    const nextGstin = e.target.value.toUpperCase().replace(/\s+/g, '');
                    setForm((prev) => {
                      const next = { ...prev, gstin: nextGstin };
                      if (!prev.pan && nextGstin.length >= 12 && isValidPAN(nextGstin.slice(2, 12))) {
                        next.pan = nextGstin.slice(2, 12);
                      }
                      if (!prev.stateCode && nextGstin.length >= 2 && isValidGSTStateCode(nextGstin.slice(0, 2))) {
                        next.stateCode = nextGstin.slice(0, 2);
                      }
                      return next;
                    });
                    setDirty(true);
                    if (errors.gstin) setErrors((prev) => ({ ...prev, gstin: '' }));
                  }}
                  placeholder="15-character GSTIN (e.g., 37AABCK1234F1Z5)"
                  required={isGstRegistered}
                  helperText={
                    isGstRegistered
                      ? 'Mandatory for GST-registered entities. Prefix must match State Code.'
                      : 'Optional when marked Unregistered.'
                  }
                  error={errors.gstin}
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.pan = el; }}>
                <InputField
                  label="PAN Number"
                  value={form.pan}
                  onChange={(e) =>
                    setField('pan', e.target.value.toUpperCase().replace(/\s+/g, ''))
                  }
                  placeholder="10-character PAN (e.g., AABCK1234F)"
                  error={errors.pan}
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.cin = el; }}>
                <InputField
                  label="CIN / LLPIN (Where Applicable)"
                  value={form.cin}
                  onChange={(e) =>
                    setField('cin', e.target.value.toUpperCase().replace(/\s+/g, ''))
                  }
                  placeholder={
                    form.companyType === 'LLP'
                      ? 'e.g., AAA-1234'
                      : 'e.g., U74999AP2020PTC114201'
                  }
                  helperText="Applicable for Private/Public Limited companies and LLPs."
                  error={errors.cin}
                  disabled={isSaving}
                />
              </div>

              <div ref={(el) => { fieldContainerRefs.current.stateCode = el; }}>
                <InputField
                  label="State Code"
                  value={form.stateCode}
                  onChange={(e) =>
                    setField('stateCode', e.target.value.replace(/[^0-9]/g, '').slice(0, 2))
                  }
                  placeholder="2-digit GST State Code (e.g., 37)"
                  helperText="Auto-filled from selected State."
                  error={errors.stateCode}
                  disabled={isSaving}
                />
              </div>
            </div>
          </FormSection>

          {/* Section E: Company Configuration */}
          <FormSection
            title="Company Configuration"
            subtitle="Default fiscal year, head office branch, operating status, and remarks"
            badge="Section E"
          >
            <div className="screen-add-company__grid">
              <div ref={(el) => { fieldContainerRefs.current.defaultFinancialYearId = el; }}>
                <SearchableDropdown
                  label="Default Financial Year"
                  options={fyOptions}
                  value={form.defaultFinancialYearId}
                  onChange={(val) => setField('defaultFinancialYearId', val)}
                  placeholder="Select default financial year..."
                  clearable={false}
                  error={errors.defaultFinancialYearId}
                  required
                  disabled={isSaving}
                />
              </div>

              <div className="screen-add-company__full-span">
                <label className="screen-add-company__ho-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(form.createInitialHeadOffice)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setField('createInitialHeadOffice', checked);
                      if (!checked) {
                        setErrors((prev) => ({ ...prev, headOfficeName: '', headOfficeCode: '' }));
                      }
                    }}
                    disabled={isSaving}
                  />
                  <span>
                    Configure Initial Head Office Branch now{' '}
                    <small className="screen-add-company__ho-hint">
                      (Uncheck to configure branches later in Administration → Branch Master)
                    </small>
                  </span>
                </label>
              </div>

              {form.createInitialHeadOffice && (
                <>
                  <div ref={(el) => { fieldContainerRefs.current.headOfficeName = el; }}>
                    <InputField
                      label="Head Office Branch Name"
                      required
                      value={
                        headOfficeManual
                          ? form.headOfficeName
                          : form.headOfficeName ||
                            (selectedCity?.name
                              ? `${selectedCity.name} Head Office`
                              : form.shortName
                                ? `${normalizeWhitespace(form.shortName)} Head Office`
                                : '')
                      }
                      onChange={(e) => {
                        setHeadOfficeManual(true);
                        setField('headOfficeName', e.target.value);
                      }}
                      placeholder="e.g. Vijayawada Head Office"
                      helperText="Inherits company address & GST/PAN details"
                      error={errors.headOfficeName}
                      disabled={isSaving}
                    />
                  </div>

                  <div ref={(el) => { fieldContainerRefs.current.headOfficeCode = el; }}>
                    <InputField
                      label="Head Office Branch Code"
                      required
                      value={form.headOfficeCode}
                      onChange={(e) => setField('headOfficeCode', e.target.value.toUpperCase())}
                      placeholder="e.g. HO or VJA"
                      helperText="Unique within this company"
                      error={errors.headOfficeCode}
                      disabled={isSaving}
                    />
                  </div>
                </>
              )}

              <div className="ui-field">
                <label className="ui-field__label" htmlFor="company-status-select">
                  <span>Company Status</span>
                  <span className="ui-field__required" aria-hidden="true">*</span>
                </label>
                <select
                  id="company-status-select"
                  className="screen-add-company__select"
                  value={form.status}
                  onChange={(e) => setField('status', e.target.value)}
                  disabled={isSaving}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
                {form.status === 'Inactive' && (
                  <p className="ui-field__helper screen-add-company__warn-hint">
                    Inactive companies are listed but cannot be selected for billing operations.
                  </p>
                )}
              </div>

              <div className="screen-add-company__full-span">
                <InputField
                  label="Remarks (Optional)"
                  multiline
                  rows={2}
                  value={form.remarks}
                  onChange={(e) => setField('remarks', e.target.value)}
                  placeholder="Internal onboarding notes, billing instructions, or registration remarks..."
                  disabled={isSaving}
                />
              </div>
            </div>
          </FormSection>

          {/* Form Actions */}
          <div className="pm-card screen-add-company__actions">
            <div className="screen-add-company__actions-left">
              <Button
                type="button"
                variant="ghost"
                size="md"
                icon={X}
                onClick={handleAttemptCancel}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                icon={RotateCcw}
                onClick={() => setResetConfirmOpen(true)}
                disabled={isSaving}
              >
                Reset
              </Button>
            </div>

            <div className="screen-add-company__actions-right">
              <Button
                type="button"
                variant="outline"
                size="md"
                icon={CheckCircle2}
                loading={savingMode === 'save_select'}
                disabled={isSaving || form.status === 'Inactive'}
                title={
                  form.status === 'Inactive'
                    ? 'Inactive companies cannot be selected'
                    : 'Save and pre-select on Company Selection'
                }
                onClick={() => handlePersist(true)}
              >
                Save &amp; Select Company
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={Save}
                loading={savingMode === 'save'}
                disabled={isSaving}
              >
                Save Company
              </Button>
            </div>
          </div>
        </form>
      </main>

      <ConfirmDialog
        isOpen={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleConfirmReset}
        title="Reset Company Form"
        message="Are you sure you want to clear all entered fields and reset the form to defaults?"
        confirmLabel="Reset Fields"
        tone="warning"
      />

      <ConfirmDialog
        isOpen={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        onConfirm={() => {
          setCancelConfirmOpen(false);
          navigate('/company-selection');
        }}
        title="Unsaved Changes"
        message="You have unsaved company details. Leave without creating the company?"
        confirmLabel="Discard & Leave"
        tone="warning"
      />
    </div>
  );
}

export default AddCompany;
