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
import './DistrictForm.css';

export function DistrictForm({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit';
  const isView = mode === 'view';

  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    code: '',
    countryId: 'CTR-IN',
    stateId: '',
    name: '',
    status: 'Active',
  });
  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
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
    ]).then(([ctrList, stList]) => {
      if (!active) return;
      setCountries(ctrList);
      setStates(stList);
    });

    if (id) {
      locationService.getDistrictById(id).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          countryId: rec.countryId || '',
          stateId: rec.stateId || '',
          name: rec.name || '',
          status: rec.status || 'Active',
        });
      });
    } else {
      locationService.getNextDistrictCode().then((code) => {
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

  const validate = () => {
    const next = {};
    if (!form.countryId) next.countryId = 'Country is required.';
    if (!form.stateId) next.stateId = 'State is required.';
    if (!form.name.trim()) next.name = 'District Name is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      await locationService.saveDistrict(form, isEdit ? id : null);
      addToast({
        type: 'success',
        title: isEdit ? 'Updated' : 'Saved',
        message: `${form.name} ${isEdit ? 'updated' : 'created'}.`,
      });
      if (!isEdit && stayAndReset) {
        const nextCode = await locationService.getNextDistrictCode();
        setForm((p) => ({ ...p, code: nextCode, name: '' }));
        setDirty(false);
      } else {
        navigate('/admin/places/districts');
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
      className="screen-dst-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      <FormSection
        title={isView ? 'View District' : isEdit ? 'Edit District' : 'New District'}
        subtitle="Cascading hierarchy: Country → State → District (Doc p.32)"
      >
        <div className="screen-dst-form__grid">
          <InputField
            label="District Code"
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
              setForm((p) => ({ ...p, countryId: val, stateId: '' }));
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
              setForm((p) => ({ ...p, stateId: val }));
              setDirty(true);
              if (errors.stateId) setErrors((p) => ({ ...p, stateId: '' }));
            }}
            placeholder={form.countryId ? 'Select State...' : 'Select Country first'}
            error={errors.stateId}
            disabled={isView || !form.countryId}
            onAddNew={!isView ? () => attemptNav('/admin/places/states/new') : null}
            addNewLabel="Add State"
            required
          />

          <InputField
            label="District Name"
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

          <div className="ui-field">
            <label className="ui-field__label">Status</label>
            <select
              className="screen-dst-form__select"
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
        onGoToList={() => attemptNav('/admin/places/districts')}
        onCancel={() => attemptNav('/admin/places/districts')}
        onEditFromView={() => navigate(`/admin/places/districts/${id}/edit`)}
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

export default DistrictForm;
