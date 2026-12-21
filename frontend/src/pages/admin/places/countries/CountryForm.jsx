import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog, FormActions, FormSection, InputField } from '../../../../components';
import { locationService } from '../../../../services/locationService';
import { useToast } from '../../../../hooks/useToast';
import './CountryForm.css';

export function CountryForm({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit';
  const isView = mode === 'view';

  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ code: '', name: '', status: 'Active' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    if (id) {
      locationService.getCountryById(id).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          name: rec.name || '',
          status: rec.status || 'Active',
        });
      });
    } else {
      locationService.getNextCountryCode().then((code) => {
        if (active) setForm((prev) => ({ ...prev, code }));
      });
    }
    return () => {
      active = false;
    };
  }, [id]);

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Country Name is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      await locationService.saveCountry(form, isEdit ? id : null);
      addToast({
        type: 'success',
        title: isEdit ? 'Updated' : 'Saved',
        message: `${form.name} ${isEdit ? 'updated' : 'created'}.`,
      });
      if (!isEdit && stayAndReset) {
        const nextCode = await locationService.getNextCountryCode();
        setForm({ code: nextCode, name: '', status: 'Active' });
        setDirty(false);
      } else {
        navigate('/admin/places/countries');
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
      className="screen-ctr-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      <FormSection
        title={isView ? 'View Country' : isEdit ? 'Edit Country' : 'New Country'}
        subtitle="Top-level geography master for states and addresses (Doc p.31)"
      >
        <div className="screen-ctr-form__grid">
          <InputField
            label="Country Code"
            value={form.code}
            onChange={(e) => {
              setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }));
              setDirty(true);
            }}
            disabled={isView}
            placeholder="e.g., IND, USA"
          />
          <InputField
            label="Country Name"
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
              className="screen-ctr-form__select"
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
        onGoToList={() => attemptNav('/admin/places/countries')}
        onCancel={() => attemptNav('/admin/places/countries')}
        onEditFromView={() => navigate(`/admin/places/countries/${id}/edit`)}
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

export default CountryForm;
