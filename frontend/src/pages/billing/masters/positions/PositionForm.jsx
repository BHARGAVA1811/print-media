import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ConfirmDialog,
  FormActions,
  FormSection,
  InputField,
  SearchableDropdown,
} from '../../../../components';
import { billingMasterGatewayService } from '../../../../services/billingMasterGatewayService';
import { useCompany } from '../../../../hooks/useCompany';
import { useToast } from '../../../../hooks/useToast';
import './PositionForm.css';

export function PositionForm({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit';
  const isView = mode === 'view';

  const { selectedCompany } = useCompany();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const companyId = selectedCompany?.id || '';

  const [form, setForm] = useState({
    code: '',
    mediaType: 'Print Media',
    supplierId: '',
    publicationId: '',
    name: '',
    description: '',
    status: 'Active',
  });
  const [suppliers, setSuppliers] = useState([]);
  const [publications, setPublications] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      billingMasterGatewayService.getSupplierAccounts({ companyId, includeInactive: isView }),
      billingMasterGatewayService.publications.getAll({ companyId, status: isView ? 'all' : 'Active' }),
    ]).then(([sups, pubs]) => {
      if (!active) return;
      setSuppliers(sups);
      setPublications(pubs);
    });

    if (id) {
      billingMasterGatewayService.positions.getById(id, companyId).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          mediaType: rec.mediaType || 'Print Media',
          supplierId: rec.supplierId || '',
          publicationId: rec.publicationId || '',
          name: rec.name || '',
          description: rec.description || '',
          status: rec.status || 'Active',
        });
      });
    } else {
      billingMasterGatewayService.positions.getNextCode(companyId, 'Print Media').then((code) => {
        if (active) setForm((prev) => ({ ...prev, code }));
      });
    }

    return () => {
      active = false;
    };
  }, [id, companyId, isView]);

  const supplierOptions = useMemo(() => {
    const cat = form.mediaType === 'Electronic Media' ? 'Media Company' : 'Publisher';
    return suppliers
      .filter((s) => s.accountCategory === cat)
      .map((s) => ({ value: s.id, label: s.name, meta: s.code }));
  }, [suppliers, form.mediaType]);

  const publicationOptions = useMemo(() => {
    if (!form.supplierId) return [];
    return publications
      .filter((p) => p.mediaType === form.mediaType && p.supplierId === form.supplierId)
      .map((p) => ({ value: p.id, label: p.name, meta: p.code }));
  }, [publications, form.mediaType, form.supplierId]);

  const handleMediaChange = async (nextType) => {
    const nextCode = !isEdit && !isView ? await billingMasterGatewayService.positions.getNextCode(companyId, nextType) : form.code;
    setForm((prev) => ({
      ...prev,
      mediaType: nextType,
      supplierId: '',
      publicationId: '',
      code: nextCode,
    }));
    setDirty(true);
  };

  const handleSupplierChange = (supplierId) => {
    setForm((prev) => ({
      ...prev,
      supplierId,
      publicationId: '',
    }));
    setDirty(true);
    if (errors.supplierId || errors.publicationId) {
      setErrors((prev) => ({ ...prev, supplierId: '', publicationId: '' }));
    }
  };

  const validate = () => {
    const next = {};
    if (!form.supplierId) next.supplierId = 'Publisher / Media Company is required.';
    if (!form.publicationId) next.publicationId = 'Publication / Channel is required.';
    if (!form.name.trim()) next.name = 'Position / Spot name is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      if (isEdit && id) {
        await billingMasterGatewayService.positions.update(id, { ...form, companyId });
        addToast({ type: 'success', title: 'Updated', message: `${form.name} updated.` });
        navigate('/billing/masters/positions');
      } else {
        await billingMasterGatewayService.positions.create({ ...form, companyId });
        addToast({ type: 'success', title: 'Saved', message: `${form.name} created.` });
        if (stayAndReset) {
          const nextCode = await billingMasterGatewayService.positions.getNextCode(companyId, form.mediaType);
          setForm((prev) => ({
            ...prev,
            code: nextCode,
            name: '',
            description: '',
          }));
          setDirty(false);
        } else {
          navigate('/billing/masters/positions');
        }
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
      className="screen-pos-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      <FormSection
        title={
          isView
            ? 'View Position / Spot'
            : isEdit
              ? 'Edit Position / Spot'
              : 'New Position / Spot'
        }
        subtitle="Cascading hierarchy: Media Type → Publisher / Media Company → Publication / Channel (Doc p.17)"
        badge={form.mediaType}
      >
        <div className="screen-pos-form__grid">
          <InputField
            label="Position / Spot Code"
            value={form.code}
            onChange={(e) => {
              setForm((p) => ({ ...p, code: e.target.value }));
              setDirty(true);
            }}
            disabled={isView}
          />

          <div className="ui-field">
            <label className="ui-field__label">
              <span>Media Type</span>
              <span className="ui-field__required">*</span>
            </label>
            <select
              className="screen-pos-form__select"
              value={form.mediaType}
              onChange={(e) => handleMediaChange(e.target.value)}
              disabled={isView}
            >
              <option value="Print Media">Print Media</option>
              <option value="Electronic Media">Electronic Media</option>
            </select>
          </div>

          <SearchableDropdown
            label="Publisher / Media Company"
            options={supplierOptions}
            value={form.supplierId}
            onChange={handleSupplierChange}
            placeholder="Select Publisher / Media Company..."
            error={errors.supplierId}
            disabled={isView}
            required
          />

          <SearchableDropdown
            label="Publication / Channel"
            options={publicationOptions}
            value={form.publicationId}
            onChange={(val) => {
              setForm((p) => ({ ...p, publicationId: val }));
              setDirty(true);
              if (errors.publicationId) setErrors((p) => ({ ...p, publicationId: '' }));
            }}
            placeholder={
              form.supplierId
                ? 'Select Publication / Channel...'
                : 'Select Publisher / Media Company first'
            }
            emptyMessage="No Publications / Channels found under this publisher."
            error={errors.publicationId}
            disabled={isView || !form.supplierId}
            onAddNew={
              !isView ? () => attemptNav('/billing/masters/publications/new') : null
            }
            addNewLabel="Add Pub/Channel"
            required
          />

          <InputField
            label="Position / Spot"
            value={form.name}
            onChange={(e) => {
              setForm((p) => ({ ...p, name: e.target.value }));
              setDirty(true);
              if (errors.name) setErrors((p) => ({ ...p, name: '' }));
            }}
            placeholder={
              form.mediaType === 'Electronic Media'
                ? 'e.g., Prime Time, News Break'
                : 'e.g., Front Page, Page 3'
            }
            error={errors.name}
            disabled={isView}
            required
          />

          <div className="ui-field">
            <label className="ui-field__label">Status</label>
            <select
              className="screen-pos-form__select"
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

          <div className="screen-pos-form__full">
            <InputField
              label="Description"
              multiline
              rows={3}
              value={form.description}
              onChange={(e) => {
                setForm((p) => ({ ...p, description: e.target.value }));
                setDirty(true);
              }}
              disabled={isView}
            />
          </div>
        </div>
      </FormSection>

      <FormActions
        isEdit={isEdit}
        isView={isView}
        saving={saving}
        onSaveAndNew={() => persist(true)}
        onGoToList={() => attemptNav('/billing/masters/positions')}
        onCancel={() => attemptNav('/billing/masters/positions')}
        onEditFromView={() => navigate(`/billing/masters/positions/${id}/edit`)}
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

export default PositionForm;
