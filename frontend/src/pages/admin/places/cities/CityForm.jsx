import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ConfirmDialog,
  FormActions,
  FormSection,
  InputField,
  SearchableDropdown,
} from '../../../../components';
import { locationService } from '../../../../services/locationService';
import { useToast } from '../../../../hooks/useToast';
import { isValidIndianPin } from '../../../../utils/validators';
import './CityForm.css';

export function CityForm({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit';
  const isView = mode === 'view';

  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    code: '',
    countryId: 'CTR-IN',
    stateId: '',
    districtId: '',
    name: '',
    pinCode: '',
    status: 'Active',
  });
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    const statusFilter = isView ? 'all' : 'Active';
    Promise.all([
      locationService.getCountries({ status: statusFilter }),
      locationService.getStates({ status: statusFilter }),
      locationService.getDistricts({ status: statusFilter }),
    ]).then(([ctrList, stList, dstList]) => {
      if (!active) return;
      setCountries(ctrList);
      setStates(stList);
      setDistricts(dstList);
    });

    if (id) {
      locationService.getCityById(id).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          countryId: rec.countryId || '',
          stateId: rec.stateId || '',
          districtId: rec.districtId || '',
          name: rec.name || '',
          pinCode: rec.pinCode || '',
          status: rec.status || 'Active',
        });
      });
    } else {
      locationService.getNextCityCode().then((code) => {
        if (active) setForm((prev) => ({ ...prev, code }));
      });
    }
    return () => {
      active = false;
    };
  }, [id, isView]);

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

  const validate = () => {
    const next = {};
    if (!form.countryId) next.countryId = 'Country is required.';
    if (!form.stateId) next.stateId = 'State is required.';
    if (!form.districtId) next.districtId = 'District is required.';
    if (!form.name.trim()) next.name = 'City Name is required.';
    if (form.countryId === 'CTR-IN' && form.pinCode && !isValidIndianPin(form.pinCode)) {
      next.pinCode = 'Indian PIN Code must be 6 numeric digits.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      await locationService.saveCity(form, isEdit ? id : null);
      addToast({
        type: 'success',
        title: isEdit ? 'Updated' : 'Saved',
        message: `${form.name} ${isEdit ? 'updated' : 'created'}.`,
      });
      if (!isEdit && stayAndReset) {
        const nextCode = await locationService.getNextCityCode();
        setForm((p) => ({ ...p, code: nextCode, name: '', pinCode: '' }));
        setDirty(false);
      } else {
        navigate('/admin/places/cities');
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Validation Error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const attemptNav = (target) => {
    if (dirty && !isView) {
      setPendingNav(target);
      setConfirmLeaveOpen(true);
      return;
    }
    navigate(target);
  };

  return (
    <form
      className="screen-cty-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      <FormSection
        title={isView ? 'View City' : isEdit ? 'Edit City' : 'New City'}
        subtitle="Cascading hierarchy: Country → State → District → City (Doc p.34–35)"
      >
        <div className="screen-cty-form__grid">
          <InputField
            label="City Code"
            value={form.code}
            onChange={(e) => {
              setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }));
              setDirty(true);
            }}
            disabled={isView}
          />

          <SearchableDropdown
            label="Country"
            options={countries.map((c) => ({ value: c.id, label: c.name, meta: c.code }))}
            value={form.countryId}
            onChange={(val) => {
              setForm((p) => ({ ...p, countryId: val, stateId: '', districtId: '' }));
              setDirty(true);
              if (errors.countryId) setErrors((p) => ({ ...p, countryId: '' }));
            }}
            error={errors.countryId}
            disabled={isView}
            required
          />

          <SearchableDropdown
            label="State"
            options={filteredStates.map((s) => ({ value: s.id, label: s.name, meta: s.code }))}
            value={form.stateId}
            onChange={(val) => {
              setForm((p) => ({ ...p, stateId: val, districtId: '' }));
              setDirty(true);
              if (errors.stateId) setErrors((p) => ({ ...p, stateId: '' }));
            }}
            placeholder={form.countryId ? 'Select State...' : 'Select Country first'}
            error={errors.stateId}
            disabled={isView || !form.countryId}
            required
          />

          <SearchableDropdown
            label="District"
            options={filteredDistricts.map((d) => ({ value: d.id, label: d.name, meta: d.code }))}
            value={form.districtId}
            onChange={(val) => {
              setForm((p) => ({ ...p, districtId: val }));
              setDirty(true);
              if (errors.districtId) setErrors((p) => ({ ...p, districtId: '' }));
            }}
            placeholder={form.stateId ? 'Select District...' : 'Select State first'}
            error={errors.districtId}
            disabled={isView || !form.stateId}
            onAddNew={!isView ? () => attemptNav('/admin/places/districts/new') : null}
            addNewLabel="Add District"
            required
          />

          <InputField
            label="City Name"
            value={form.name}
            onChange={(e) => {
              setForm((p) => ({ ...p, name: e.target.value }));
              setDirty(true);
              if (errors.name) setErrors((p) => ({ ...p, name: '' }));
            }}
            error={errors.name}
            disabled={isView}
            required
          />

          <InputField
            label="Default PIN / Postal Code"
            value={form.pinCode}
            onChange={(e) => {
              setForm((p) => ({ ...p, pinCode: e.target.value }));
              setDirty(true);
              if (errors.pinCode) setErrors((p) => ({ ...p, pinCode: '' }));
            }}
            placeholder="e.g., 520010"
            error={errors.pinCode}
            disabled={isView}
          />

          <div className="ui-field">
            <label className="ui-field__label">Status</label>
            <select
              className="screen-cty-form__select"
              value={form.status}
              onChange={(e) => {
                setForm((p) => ({ ...p, status: e.target.value }));
                setDirty(true);
              }}
              disabled={isView}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </FormSection>

      <FormActions
        isEdit={isEdit}
        isView={isView}
        saving={saving}
        onSaveAndNew={() => persist(true)}
        onGoToList={() => attemptNav('/admin/places/cities')}
        onCancel={() => attemptNav('/admin/places/cities')}
        onEditFromView={() => navigate(`/admin/places/cities/${id}/edit`)}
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

export default CityForm;
