import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';
import {
  Button,
  ConfirmDialog,
  FormActions,
  FormSection,
  InputField,
  SearchableDropdown,
} from '../../../../components';
import {
  ACCOUNT_CATEGORIES,
  TAX_TYPES,
  accountService,
} from '../../../../services/accountService';
import { accountGroupService } from '../../../../services/accountGroupService';
import { locationService } from '../../../../services/locationService';
import { branchService } from '../../../../services/branchService';
import { getBranchOperationalKey } from '../../../../models/branchModel';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import {
  isNonNegativeNumber,
  isValidEmail,
  isValidGSTIN,
  isValidIndianPin,
  isValidPAN,
} from '../../../../utils/validators';
import './AccountForm.css';

const createDefaultBranchRows = (branches = []) =>
  branches.map((b) => ({
    branchId: getBranchOperationalKey(b),
    branchName: b.name,
    branchCode: b.code,
    selected: true,
    openingBalance: '0',
    drCr: 'Dr',
  }));

export function AccountForm({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit';

  const { selectedCompany, selectedFY, activeCompanyBranches } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [form, setForm] = useState({
    code: '',
    name: '',
    accountGroupId: '',
    accountCategory: 'Client',
    mediaType: '',
    taxType: 'GST',
    permissionMode: 'All',
    personName: '',
    address1: '',
    address2: '',
    address3: '',
    countryId: 'CTR-IN',
    stateId: '',
    districtId: '',
    cityId: '',
    areaId: '',
    pinCode: '',
    phone: '',
    mobile: '',
    email: '',
    gstin: '',
    panNo: '',
    hsnSac: '',
    cstNo: '',
    tinNo: '',
    mflNo: '',
    serviceTaxNo: '',
    billToBillAdjustment: true,
    costCentreAnalysis: false,
    remarks: '',
    status: 'Active',
  });

  const [branchRows, setBranchRows] = useState(() => {
    const initialList =
      activeCompanyBranches.length > 0
        ? activeCompanyBranches
        : branchService.getBranchesSync(companyId, { activeOnly: true });
    return createDefaultBranchRows(initialList);
  });
  const [branchSearch, setBranchSearch] = useState('');
  const [showLegacyTax, setShowLegacyTax] = useState(false);

  const [groups, setGroups] = useState([]);
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cities, setCities] = useState([]);
  const [areas, setAreas] = useState([]);

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      accountGroupService.getAll({ companyId, status: 'Active' }),
      locationService.getCountries({ status: 'Active' }),
      locationService.getStates({ status: 'Active' }),
      locationService.getDistricts({ status: 'Active' }),
      locationService.getCities({ status: 'Active' }),
      locationService.getAreas({ status: 'Active' }),
    ]).then(([grpList, ctrList, stList, dstList, ctyList, areList]) => {
      if (!active) return;
      setGroups(grpList);
      setCountries(ctrList);
      setStates(stList);
      setDistricts(dstList);
      setCities(ctyList);
      setAreas(areList);
    });

    if (id) {
      accountService.getById(id, companyId, financialYearId).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          name: rec.name || '',
          accountGroupId: rec.accountGroupId || '',
          accountCategory: rec.accountCategory || 'Client',
          mediaType: rec.mediaType || '',
          taxType: rec.taxType || 'GST',
          permissionMode: rec.permissionMode || 'All',
          personName: rec.personName || '',
          address1: rec.address1 || '',
          address2: rec.address2 || '',
          address3: rec.address3 || '',
          countryId: rec.countryId || '',
          stateId: rec.stateId || '',
          districtId: rec.districtId || '',
          cityId: rec.cityId || '',
          areaId: rec.areaId || '',
          pinCode: rec.pinCode || '',
          phone: rec.phone || '',
          mobile: rec.mobile || '',
          email: rec.email || '',
          gstin: rec.gstin || '',
          panNo: rec.panNo || '',
          hsnSac: rec.hsnSac || '',
          cstNo: rec.cstNo || '',
          tinNo: rec.tinNo || '',
          mflNo: rec.mflNo || '',
          serviceTaxNo: rec.serviceTaxNo || '',
          billToBillAdjustment: Boolean(rec.billToBillAdjustment),
          costCentreAnalysis: Boolean(rec.costCentreAnalysis),
          remarks: rec.remarks || '',
          status: rec.status || 'Active',
        });
        if (rec.branchRows && rec.branchRows.length > 0) {
          setBranchRows(rec.branchRows);
        }
        if (rec.cstNo || rec.tinNo || rec.mflNo || rec.serviceTaxNo) {
          setShowLegacyTax(true);
        }
      });
    } else {
      accountService.getNextCode(companyId, 'Client').then((code) => {
        if (active) setForm((prev) => ({ ...prev, code }));
      });
    }

    return () => {
      active = false;
    };
  }, [id, companyId, financialYearId]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const handleCategoryChange = async (nextCategory) => {
    let nextCode = form.code;
    if (!isEdit) {
      nextCode = await accountService.getNextCode(companyId, nextCategory);
    }
    const defaultMedia =
      nextCategory === 'Publisher'
        ? 'Print Media'
        : nextCategory === 'Media Company'
          ? 'Electronic Media'
          : '';
    setForm((prev) => ({
      ...prev,
      accountCategory: nextCategory,
      code: nextCode,
      mediaType: defaultMedia || prev.mediaType,
    }));
    setDirty(true);
  };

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

  const filteredAreas = useMemo(
    () => areas.filter((a) => !form.cityId || a.cityId === form.cityId),
    [areas, form.cityId]
  );

  const visibleBranches = useMemo(() => {
    const q = branchSearch.trim().toLowerCase();
    if (!q) return branchRows;
    return branchRows.filter(
      (r) =>
        String(r.branchName || r.branchId || '').toLowerCase().includes(q) ||
        String(r.branchCode || '').toLowerCase().includes(q)
    );
  }, [branchRows, branchSearch]);

  const updateBranchRow = (branchId, patch) => {
    setBranchRows((prev) =>
      prev.map((row) => (row.branchId === branchId ? { ...row, ...patch } : row))
    );
    setDirty(true);
    if (errors.branches) setErrors((prev) => ({ ...prev, branches: '' }));
  };

  const toggleAllBranches = (checked) => {
    setBranchRows((prev) => prev.map((row) => ({ ...row, selected: checked })));
    setDirty(true);
    if (errors.branches) setErrors((prev) => ({ ...prev, branches: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Account Name is required.';
    if (!form.accountGroupId) next.accountGroupId = 'Account Group is required.';
    if (!form.accountCategory) next.accountCategory = 'Account Category is required.';
    if (form.gstin && !isValidGSTIN(form.gstin)) {
      next.gstin = 'GSTIN must be 15 valid alphanumeric characters (e.g., 37AABCS1122D1Z1).';
    }
    if (form.panNo && !isValidPAN(form.panNo)) {
      next.panNo = 'PAN must be 10 characters (e.g., AABCS1122D).';
    }
    if (form.email && !isValidEmail(form.email)) {
      next.email = 'Please enter a valid email address.';
    }
    if (form.countryId === 'CTR-IN' && form.pinCode && !isValidIndianPin(form.pinCode)) {
      next.pinCode = 'Indian PIN Code must be 6 digits.';
    }
    if (form.permissionMode === 'Limited' && !branchRows.some((r) => r.selected)) {
      next.branches = 'Select at least one branch when Limited Access is enabled.';
    }
    for (const row of branchRows) {
      if (!isNonNegativeNumber(row.openingBalance)) {
        next.branches = `Opening balance for ${row.branchId} must be a non-negative number.`;
        break;
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) {
      addToast({
        type: 'error',
        title: 'Check Form Fields',
        message: 'Please correct the highlighted validation errors.',
      });
      return;
    }
    setSaving(true);
    try {
      if (isEdit && id) {
        await accountService.update(id, { ...form, companyId }, branchRows, financialYearId);
        addToast({ type: 'success', title: 'Account Updated', message: `${form.name} updated.` });
        navigate(`/accounts/masters/accounts/${id}`);
      } else {
        const created = await accountService.create(
          { ...form, companyId },
          branchRows,
          financialYearId
        );
        addToast({ type: 'success', title: 'Account Created', message: `${form.name} saved.` });
        if (stayAndReset) {
          const nextCode = await accountService.getNextCode(companyId, form.accountCategory);
          setForm((prev) => ({
            ...prev,
            code: nextCode,
            name: '',
            personName: '',
            address1: '',
            address2: '',
            address3: '',
            pinCode: '',
            phone: '',
            mobile: '',
            email: '',
            gstin: '',
            panNo: '',
            hsnSac: '',
            cstNo: '',
            tinNo: '',
            mflNo: '',
            serviceTaxNo: '',
            remarks: '',
          }));
          setBranchRows(createDefaultBranchRows(activeCompanyBranches));
          setDirty(false);
        } else {
          navigate(`/accounts/masters/accounts/${created.id}`);
        }
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Validation Error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const attemptNav = (target) => {
    if (dirty) {
      setPendingNav(target);
      setConfirmLeaveOpen(true);
      return;
    }
    navigate(target);
  };

  const selectedBranchCount = branchRows.filter((r) => r.selected).length;

  return (
    <form
      className="screen-acc-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      {/* SECTION A: Account Information */}
      <FormSection
        title={isEdit ? 'Edit Account — Account Information' : 'New Account — Account Information'}
        subtitle="Core chart-of-accounts classification and ledger settings (Doc p.30–31)"
        badge={selectedCompany?.shortName || companyId}
      >
        <div className="screen-acc-form__grid">
          <InputField
            label="Account Code"
            value={form.code}
            onChange={(e) => setField('code', e.target.value.toUpperCase())}
            placeholder="Auto-generated if left blank"
          />

          <InputField
            label="Account Name"
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            placeholder="e.g., Ushodaya Enterprises Ltd., Amaravathi Infra"
            error={errors.name}
            required
          />

          <SearchableDropdown
            label="Account Group"
            options={groups.map((g) => ({
              value: g.id,
              label: g.name,
              meta: `${g.code} · ${g.category}`,
            }))}
            value={form.accountGroupId}
            onChange={(val) => setField('accountGroupId', val)}
            placeholder="Select Account Group..."
            error={errors.accountGroupId}
            onAddNew={() => attemptNav('/accounts/masters/account-groups/new')}
            addNewLabel="Add Group"
            required
          />

          <div className="ui-field">
            <label className="ui-field__label">
              <span>Account Category</span>
              <span className="ui-field__required">*</span>
            </label>
            <select
              className="screen-acc-form__select"
              value={form.accountCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {ACCOUNT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.accountCategory ? (
              <span className="ui-field__error">{errors.accountCategory}</span>
            ) : null}
          </div>

          <div className="ui-field">
            <label className="ui-field__label">Media Type</label>
            <select
              className="screen-acc-form__select"
              value={form.mediaType}
              onChange={(e) => setField('mediaType', e.target.value)}
            >
              <option value="">General / Not Applicable</option>
              <option value="Print Media">Print Media</option>
              <option value="Electronic Media">Electronic Media</option>
            </select>
          </div>

          <div className="ui-field">
            <label className="ui-field__label">Tax Type</label>
            <select
              className="screen-acc-form__select"
              value={form.taxType}
              onChange={(e) => setField('taxType', e.target.value)}
            >
              {TAX_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="ui-field">
            <label className="ui-field__label">Status</label>
            <select
              className="screen-acc-form__select"
              value={form.status}
              onChange={(e) => setField('status', e.target.value)}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </FormSection>

      {/* SECTION B: Branch Permissions & FY Opening Balances */}
      <FormSection
        title="Branch Permissions & Opening Balances"
        subtitle={`Opening balances entered here apply strictly to ${selectedFY?.shortLabel || financialYearId}.`}
        badge={
          form.permissionMode === 'All'
            ? 'All Branches'
            : `${selectedBranchCount} / ${branchRows.length} Branches`
        }
      >
        <div className="screen-acc-form__branch-toolbar">
          <div className="screen-acc-form__perm-radios">
            <label className="screen-acc-form__radio-pill">
              <input
                type="radio"
                name="permissionMode"
                value="All"
                checked={form.permissionMode === 'All'}
                onChange={() => setField('permissionMode', 'All')}
              />
              <span>All Branches Access</span>
            </label>
            <label className="screen-acc-form__radio-pill">
              <input
                type="radio"
                name="permissionMode"
                value="Limited"
                checked={form.permissionMode === 'Limited'}
                onChange={() => setField('permissionMode', 'Limited')}
              />
              <span>Limited Branch Access</span>
            </label>
          </div>

          <div className="screen-acc-form__branch-controls">
            <input
              type="text"
              className="screen-acc-form__branch-search"
              placeholder="Filter branches..."
              value={branchSearch}
              onChange={(e) => setBranchSearch(e.target.value)}
            />
            {form.permissionMode === 'Limited' ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => toggleAllBranches(true)}
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => toggleAllBranches(false)}
                >
                  Deselect All
                </Button>
              </>
            ) : null}
          </div>
        </div>

        {errors.branches ? (
          <div className="screen-acc-form__inline-error">{errors.branches}</div>
        ) : null}

        <div className="screen-acc-form__branch-table-wrap">
          <table className="screen-acc-form__branch-table">
            <thead>
              <tr>
                <th style={{ width: '64px' }}>Allow</th>
                <th>Branch</th>
                <th style={{ width: '210px' }}>
                  Opening Balance ({selectedFY?.code || financialYearId})
                </th>
                <th style={{ width: '110px' }}>Dr / Cr</th>
              </tr>
            </thead>
            <tbody>
              {visibleBranches.map((row) => {
                const isRowEditable = form.permissionMode === 'All' || row.selected;
                return (
                  <tr
                    key={row.branchId}
                    className={!isRowEditable ? 'is-muted' : undefined}
                  >
                    <td>
                      <input
                        type="checkbox"
                        checked={form.permissionMode === 'All' ? true : row.selected}
                        disabled={form.permissionMode === 'All'}
                        onChange={(e) =>
                          updateBranchRow(row.branchId, { selected: e.target.checked })
                        }
                        aria-label={`Allow ${row.branchId}`}
                      />
                    </td>
                    <td className="screen-acc-form__branch-name">
                      {row.branchName ? `${row.branchName} (${row.branchCode || ''})` : row.branchId}
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="screen-acc-form__amt-input"
                        value={row.openingBalance}
                        disabled={!isRowEditable}
                        onChange={(e) =>
                          updateBranchRow(row.branchId, { openingBalance: e.target.value })
                        }
                      />
                    </td>
                    <td>
                      <select
                        className="screen-acc-form__drcr-select"
                        value={row.drCr}
                        disabled={!isRowEditable}
                        onChange={(e) => updateBranchRow(row.branchId, { drCr: e.target.value })}
                      >
                        <option value="Dr">Dr</option>
                        <option value="Cr">Cr</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </FormSection>

      {/* SECTION C: Contact & Address Details */}
      <FormSection
        title="Contact & Address Details"
        subtitle="Cascading geographic hierarchy: Country → State → District → City → Area"
      >
        <div className="screen-acc-form__grid">
          <InputField
            label="Contact Person"
            value={form.personName}
            onChange={(e) => setField('personName', e.target.value)}
            placeholder="Primary authorized contact"
          />

          <InputField
            label="Address Line 1"
            value={form.address1}
            onChange={(e) => setField('address1', e.target.value)}
            placeholder="Building / Plot / Door No."
          />

          <InputField
            label="Address Line 2"
            value={form.address2}
            onChange={(e) => setField('address2', e.target.value)}
            placeholder="Street / Landmark"
          />

          <InputField
            label="Address Line 3"
            value={form.address3}
            onChange={(e) => setField('address3', e.target.value)}
            placeholder="Additional locality details"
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
                areaId: '',
              }));
              setDirty(true);
            }}
            placeholder="Select Country..."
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
              setForm((prev) => ({
                ...prev,
                stateId: val,
                districtId: '',
                cityId: '',
                areaId: '',
              }));
              setDirty(true);
            }}
            placeholder={form.countryId ? 'Select State...' : 'Select Country first'}
            disabled={!form.countryId}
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
                areaId: '',
              }));
              setDirty(true);
            }}
            placeholder={form.stateId ? 'Select District...' : 'Select State first'}
            disabled={!form.stateId}
          />

          <SearchableDropdown
            label="City / Town"
            options={filteredCities.map((c) => ({
              value: c.id,
              label: c.name,
              meta: c.pinCode || c.code,
            }))}
            value={form.cityId}
            onChange={(val) => {
              const matched = cities.find((c) => c.id === val);
              setForm((prev) => ({
                ...prev,
                cityId: val,
                areaId: '',
                pinCode: prev.pinCode || matched?.pinCode || '',
              }));
              setDirty(true);
            }}
            placeholder={form.districtId ? 'Select City...' : 'Select District first'}
            disabled={!form.districtId}
          />

          <SearchableDropdown
            label="Area / Locality"
            options={filteredAreas.map((a) => ({
              value: a.id,
              label: a.name,
              meta: a.pinCode || a.code,
            }))}
            value={form.areaId}
            onChange={(val) => {
              const matched = areas.find((a) => a.id === val);
              setForm((prev) => ({
                ...prev,
                areaId: val,
                pinCode: matched?.pinCode || prev.pinCode,
              }));
              setDirty(true);
            }}
            placeholder={form.cityId ? 'Select Area...' : 'Select City first'}
            disabled={!form.cityId}
          />

          <InputField
            label="PIN / Postal Code"
            value={form.pinCode}
            onChange={(e) => setField('pinCode', e.target.value)}
            placeholder="e.g., 520010"
            error={errors.pinCode}
          />

          <InputField
            label="Phone"
            value={form.phone}
            onChange={(e) => setField('phone', e.target.value)}
            placeholder="Landline with STD code"
          />

          <InputField
            label="Mobile"
            value={form.mobile}
            onChange={(e) => setField('mobile', e.target.value)}
            placeholder="10-digit mobile number"
          />

          <InputField
            label="Email Address"
            type="email"
            value={form.email}
            onChange={(e) => setField('email', e.target.value)}
            placeholder="accounts@company.com"
            error={errors.email}
          />
        </div>
      </FormSection>

      {/* SECTION D: Tax & Registration */}
      <FormSection
        title="Tax & Registration Details"
        subtitle="GSTIN, PAN, HSN/SAC (unified from legacy repeated label), and optional legacy registrations"
      >
        <div className="screen-acc-form__grid">
          <InputField
            label="GSTIN"
            value={form.gstin}
            onChange={(e) => setField('gstin', e.target.value.toUpperCase())}
            placeholder="15-character GSTIN (e.g., 37AABCS1122D1Z1)"
            error={errors.gstin}
          />

          <InputField
            label="PAN No"
            value={form.panNo}
            onChange={(e) => setField('panNo', e.target.value.toUpperCase())}
            placeholder="10-character PAN (e.g., AABCS1122D)"
            error={errors.panNo}
          />

          <InputField
            label="HSN / SAC Code"
            value={form.hsnSac}
            onChange={(e) => setField('hsnSac', e.target.value)}
            placeholder="e.g., 998361 (Advertising Services)"
            helperText="Doc p.30 image66.png showed duplicate 'HSN/SAC' label; consolidated into a single field."
          />
        </div>

        <div className="screen-acc-form__legacy-wrap">
          <button
            type="button"
            className="screen-acc-form__legacy-toggle"
            onClick={() => setShowLegacyTax((s) => !s)}
          >
            {showLegacyTax ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <span>Legacy Tax Information (CST, TIN, MFL No, Service Tax)</span>
          </button>

          {showLegacyTax ? (
            <div className="screen-acc-form__legacy-body">
              <div className="screen-acc-form__legacy-note">
                <Info size={14} />
                <span>
                  Retained for historical records migrated from the legacy desktop ERP (Doc p.31 image68.png).
                </span>
              </div>
              <div className="screen-acc-form__grid">
                <InputField
                  label="CST No"
                  value={form.cstNo}
                  onChange={(e) => setField('cstNo', e.target.value)}
                />
                <InputField
                  label="TIN No"
                  value={form.tinNo}
                  onChange={(e) => setField('tinNo', e.target.value)}
                />
                <InputField
                  label="MFL No (Legacy)"
                  value={form.mflNo}
                  onChange={(e) => setField('mflNo', e.target.value)}
                  helperText="Legacy field captured on p.31 (exact business expansion unconfirmed)."
                />
                <InputField
                  label="Service Tax No"
                  value={form.serviceTaxNo}
                  onChange={(e) => setField('serviceTaxNo', e.target.value)}
                />
              </div>
            </div>
          ) : null}
        </div>
      </FormSection>

      {/* SECTION E: Additional Settings */}
      <FormSection
        title="Additional Settings & Remarks"
        subtitle="Ledger reconciliation flags and administrative notes"
      >
        <div className="screen-acc-form__checks">
          <label className="screen-acc-form__check-item">
            <input
              type="checkbox"
              checked={form.billToBillAdjustment}
              onChange={(e) => setField('billToBillAdjustment', e.target.checked)}
            />
            <div>
              <strong>Bill-to-Bill Adjustment</strong>
              <p>Track invoice-wise settlements during receipts and payments.</p>
            </div>
          </label>

          <label className="screen-acc-form__check-item">
            <input
              type="checkbox"
              checked={form.costCentreAnalysis}
              onChange={(e) => setField('costCentreAnalysis', e.target.checked)}
            />
            <div>
              <strong>Cost Centre Analysis</strong>
              <p>Allocate vouchers to department or campaign cost centres.</p>
            </div>
          </label>
        </div>

        <InputField
          label="Remarks"
          multiline
          rows={3}
          value={form.remarks}
          onChange={(e) => setField('remarks', e.target.value)}
          placeholder="Optional credit terms, agency commission notes, or special instructions"
        />
      </FormSection>

      <FormActions
        isEdit={isEdit}
        saving={saving}
        onSaveAndNew={() => persist(true)}
        onGoToList={() => attemptNav('/accounts/masters/accounts')}
        onCancel={() => attemptNav('/accounts/masters/accounts')}
      />

      <ConfirmDialog
        isOpen={confirmLeaveOpen}
        onClose={() => setConfirmLeaveOpen(false)}
        onConfirm={() => {
          setConfirmLeaveOpen(false);
          navigate(pendingNav);
        }}
        title="Unsaved Changes"
        message="You have unsaved changes. Leave without saving?"
        confirmLabel="Discard"
        tone="warning"
      />
    </form>
  );
}

export default AccountForm;
