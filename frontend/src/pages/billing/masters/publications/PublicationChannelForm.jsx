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
import './PublicationChannelForm.css';

export function PublicationChannelForm({ mode = 'create' }) {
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
    name: '',
    supplierId: '',
    description: '',
    status: 'Active',
  });
  const [suppliers, setSuppliers] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pendingNav, setPendingNav] = useState('');

  useEffect(() => {
    let active = true;
    billingMasterGatewayService
      .getSupplierAccounts({ companyId, includeInactive: isView })
      .then((list) => {
        if (active) setSuppliers(list);
      });

    if (id) {
      billingMasterGatewayService.publications.getById(id, companyId).then((rec) => {
        if (!active || !rec) return;
        setForm({
          code: rec.code || '',
          mediaType: rec.mediaType || 'Print Media',
          name: rec.name || '',
          supplierId: rec.supplierId || '',
          description: rec.description || '',
          status: rec.status || 'Active',
        });
      });
    } else {
      billingMasterGatewayService.publications.getNextCode(companyId, 'Print Media').then((code) => {
        if (active) setForm((prev) => ({ ...prev, code }));
      });
    }

    return () => {
      active = false;
    };
  }, [id, companyId, isView]);

  const filteredSuppliers = useMemo(() => {
    const requiredCat = form.mediaType === 'Electronic Media' ? 'Media Company' : 'Publisher';
    return suppliers
      .filter((s) => s.accountCategory === requiredCat)
      .map((s) => ({ value: s.id, label: s.name, meta: s.code }));
  }, [suppliers, form.mediaType]);

  const nameLabel =
    form.mediaType === 'Electronic Media' ? 'Channel Name' : 'Publication Name';

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const handleMediaTypeChange = async (nextType) => {
    const nextCode = !isEdit && !isView ? await billingMasterGatewayService.publications.getNextCode(companyId, nextType) : form.code;
    setForm((prev) => ({
      ...prev,
      mediaType: nextType,
      supplierId: '',
      code: nextCode,
    }));
    setDirty(true);
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = `${nameLabel} is required.`;
    if (!form.supplierId) next.supplierId = 'Publisher / Media Company is required.';
    if (!form.mediaType) next.mediaType = 'Media Type is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (stayAndReset = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      if (isEdit && id) {
        await billingMasterGatewayService.publications.update(id, { ...form, companyId });
        addToast({ type: 'success', title: 'Updated', message: `${form.name} updated.` });
        navigate('/billing/masters/publications');
      } else {
        await billingMasterGatewayService.publications.create({ ...form, companyId });
        addToast({ type: 'success', title: 'Saved', message: `${form.name} created.` });
        if (stayAndReset) {
          const nextCode = await billingMasterGatewayService.publications.getNextCode(companyId, form.mediaType);
          setForm({
            code: nextCode,
            mediaType: form.mediaType,
            name: '',
            supplierId: '',
            description: '',
            status: 'Active',
          });
          setDirty(false);
        } else {
          navigate('/billing/masters/publications');
        }
      }
    } catch (err) {
      addToast({ type: 'error', title: 'Validation Error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const attemptNavigate = (target) => {
    if (dirty && !isView) {
      setPendingNav(target);
      setConfirmLeaveOpen(true);
      return;
    }
    navigate(target);
  };

  return (
    <form
      className="screen-pub-form"
      onSubmit={(e) => {
        e.preventDefault();
        persist(false);
      }}
      noValidate
    >
      <FormSection
        title={
          isView
            ? 'View Publication / Channel'
            : isEdit
              ? 'Edit Publication / Channel'
              : 'New Publication / Channel'
        }
        subtitle="Legacy fields: Magazine/Publication & Publisher/Media Company (Doc p.16–17)"
        badge={form.mediaType}
      >
        <div className="screen-pub-form__grid">
          <InputField
            label="Publication / Channel Code"
            value={form.code}
            onChange={(e) => updateField('code', e.target.value)}
            disabled={isView}
            helperText="Auto-generated demonstration code"
          />

          <div className="ui-field">
            <label className="ui-field__label">
              <span>Media Type</span>
              <span className="ui-field__required">*</span>
            </label>
            <select
              className="screen-pub-form__select"
              value={form.mediaType}
              onChange={(e) => handleMediaTypeChange(e.target.value)}
              disabled={isView}
            >
              <option value="Print Media">Print Media</option>
              <option value="Electronic Media">Electronic Media</option>
            </select>
          </div>

          <InputField
            label={nameLabel}
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder={
              form.mediaType === 'Electronic Media'
                ? 'e.g., ETV Telugu'
                : 'e.g., Eenadu Daily'
            }
            error={errors.name}
            disabled={isView}
            required
          />

          <SearchableDropdown
            label="Publisher / Media Company"
            options={filteredSuppliers}
            value={form.supplierId}
            onChange={(val) => updateField('supplierId', val)}
            placeholder={`Select ${
              form.mediaType === 'Electronic Media' ? 'Media Company' : 'Publisher'
            } account...`}
            emptyMessage={`No active ${
              form.mediaType === 'Electronic Media' ? 'Media Company' : 'Publisher'
            } accounts found.`}
            error={errors.supplierId}
            disabled={isView}
            onAddNew={
              !isView ? () => attemptNavigate('/accounts/masters/accounts/new') : null
            }
            addNewLabel="Add Account"
            required
          />

          <div className="ui-field">
            <label className="ui-field__label">Status</label>
            <select
              className="screen-pub-form__select"
              value={form.status}
              onChange={(e) => updateField('status', e.target.value)}
              disabled={isView}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div className="screen-pub-form__full">
            <InputField
              label="Description"
              multiline
              rows={3}
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Optional publication or channel remarks..."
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
        onGoToList={() => attemptNavigate('/billing/masters/publications')}
        onCancel={() => attemptNavigate('/billing/masters/publications')}
        onEditFromView={() => navigate(`/billing/masters/publications/${id}/edit`)}
      />

      <ConfirmDialog
        isOpen={confirmLeaveOpen}
        onClose={() => setConfirmLeaveOpen(false)}
        onConfirm={() => {
          setConfirmLeaveOpen(false);
          navigate(pendingNav);
        }}
        title="Unsaved Changes"
        message="You have unsaved changes. Leave this form without saving?"
        confirmLabel="Discard Changes"
        tone="warning"
      />
    </form>
  );
}

export default PublicationChannelForm;
