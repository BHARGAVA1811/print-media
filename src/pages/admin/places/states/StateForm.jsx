import { useEffect, useState } from 'react';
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
import './StateForm.css';

export function StateForm({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit';
  const isView = mode === 'view';

  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    code: '',
    countryId: 'CTR-IN',
    name: '',
    gstStateCode: '',
    status: 'Active',
  });
  const [countries, setCountries] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    locationService.getCountries({ status: isView ? 'all' : 'Active' }).then((list) => {
      if (active) setCountries(list);
    });

    if (id) {
      locationService.getStateById(id).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          countryId: rec.countryId || '',
          name: rec.name || '',
          gstStateCode: rec.gstStateCode || '',
          status: rec.status || 'Active',
        });
      });
    } else {
      locationService.getNextStateCode().then((code) => {
        if (active) setForm((prev) => ({ ...prev, code }));
      });
    }
    return () => {
      active = false;
    };
  }, [id, isView]);

  const validate = () => {
    const next = {};
    if (!form.countryId) next.countryId = 'Country is required.';
    if (!form.name.trim()) next.name = 'State Name is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      await locationService.saveState(form, isEdit ? id : null);
      addToast({
        type: 'success',
        title: isEdit ? 'Updated' : 'Saved',
        message: `${form.name} ${isEdit ? 'updated' : 'created'}.`,
      });
      if (!isEdit && stayAndReset) {
        const nextCode = await locationService.getNextStateCode();
        setForm((p) => ({ ...p, code: nextCode, name: '', gstStateCode: '' }));
        setDirty(false);
      } else {
        navigate('/admin/places/states');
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
      className="screen-st-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      <FormSection
        title={isView ? 'View State' : isEdit ? 'Edit State' : 'New State'}
        subtitle="Select Country and define State Name & optional GST State Code (Doc p.33–34)"
      >
        <div className="screen-st-form__grid">
          <InputField
            label="State Code"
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
              setForm((p) => ({ ...p, countryId: val }));
              setDirty(true);
              if (errors.countryId) setErrors((p) => ({ ...p, countryId: '' }));
            }}
            error={errors.countryId}
            disabled={isView}
            onAddNew={!isView ? () => attemptNav('/admin/places/countries/new') : null}
            addNewLabel="Add Country"
            required
          />

          <InputField
            label="State Name"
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
            label="GST State Code (Optional)"
            value={form.gstStateCode}
            onChange={(e) => {
              setForm((p) => ({ ...p, gstStateCode: e.target.value }));
              setDirty(true);
            }}
            placeholder="e.g., 37 for AP, 36 for TS"
            helperText="Optional for international / non-GST states."
            disabled={isView}
          />

          <div className="ui-field">
            <label className="ui-field__label">Status</label>
            <select
              className="screen-st-form__select"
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
        onGoToList={() => attemptNav('/admin/places/states')}
        onCancel={() => attemptNav('/admin/places/states')}
        onEditFromView={() => navigate(`/admin/places/states/${id}/edit`)}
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

export default StateForm;
