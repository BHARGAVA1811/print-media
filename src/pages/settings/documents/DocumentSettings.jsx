import { useState } from 'react';
import {
  Building2,
  Eye,
  FileCheck2,
  Landmark,
  LayoutTemplate,
  Printer,
  RotateCcw,
  Save,
  Settings2,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  Breadcrumbs,
  Button,
  ConfirmDialog,
  FormSection,
  InputField,
  SearchableDropdown,
} from '../../../components';
import { TemplatePreview } from '../../../components/documents';
import { documentService } from '../../../services/documents/documentService';
import { documentSettingsService } from '../../../services/documents/documentSettingsService';
import { TEMPLATE_CATALOG } from '../../../mock/documentSettingsData';
import { validateBrandingImageFile } from '../../../utils/documents/documentValidationUtils';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './DocumentSettings.css';

const TABS = [
  { id: 'branding', label: 'Company Branding', icon: Building2 },
  { id: 'templates', label: 'Document Templates', icon: LayoutTemplate },
  { id: 'page', label: 'Page Settings', icon: Settings2 },
  { id: 'headerFooter', label: 'Header & Footer', icon: FileCheck2 },
  { id: 'terms', label: 'Terms & Conditions', icon: ShieldAlert },
  { id: 'bank', label: 'Bank Details', icon: Landmark },
  { id: 'print', label: 'Print Settings', icon: Printer },
  { id: 'preview', label: 'Preview', icon: Eye },
];

const DOC_CATEGORIES = [
  { key: 'invoice', label: 'Client Invoices & Credit Notes' },
  { key: 'releaseOrder', label: 'Release Orders (Print & Electronic)' },
  { key: 'orderForm', label: 'Order Forms' },
  { key: 'supplierBill', label: 'Publisher & Channel Bills' },
  { key: 'receipt', label: 'Recovery Receipts' },
  { key: 'voucher', label: 'Accounting Vouchers' },
  { key: 'payroll', label: 'Payslips & HR Reports' },
  { key: 'report', label: 'Financial Books & GST Registers' },
];

export function DocumentSettings({ initialTab = 'branding' }) {
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();
  const companyId = selectedCompany?.id || 'KCPL';
  const perms = documentSettingsService.getDocumentPermissions();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [draft, setDraft] = useState(() => documentSettingsService.getDocumentSettingsSync(companyId));
  const [sampleType, setSampleType] = useState('invoice');
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const [trackedCompId, setTrackedCompId] = useState(companyId);
  if (trackedCompId !== companyId) {
    setTrackedCompId(companyId);
    setDraft(documentSettingsService.getDocumentSettingsSync(companyId));
  }

  if (!perms.canManageDocumentSettings) {
    return (
      <div className="screen-doc-settings">
        <Breadcrumbs items={[{ label: 'Administration', to: '/admin/places' }, { label: 'Document Settings' }]} />
        <div className="screen-doc-settings__denied">
          <ShieldAlert size={20} />
          <div>
            <h2>Access Restricted</h2>
            <p>Only authorized Administrators or Managers can modify company branding, templates, and signature assets.</p>
          </div>
        </div>
      </div>
    );
  }

  const updateSection = (section, patch) => {
    setDraft((prev) => ({
      ...prev,
      [section]: {
        ...(prev[section] || {}),
        ...patch,
      },
    }));
  };

  const handleImageUpload = (e, targetKey, label, maxBytes) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateBrandingImageFile(file, { maxBytes, label });
    if (!check.valid) {
      addToast({ title: 'Upload Rejected', message: check.error, type: 'error' });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      updateSection('branding', { [targetKey]: String(reader.result || '') });
      addToast({ title: `${label} Loaded`, message: `${file.name} staged. Click Save Settings to persist.`, type: 'info' });
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await documentService.updateDocumentSettings(companyId, draft);
      setDraft(saved);
      addToast({
        title: 'Document Settings Saved',
        message: `Updated document templates and branding for ${selectedCompany?.name || companyId}.`,
        type: 'success',
      });
    } catch (err) {
      addToast({ title: 'Save Failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const defaults = await documentService.resetDocumentSettings(companyId);
    setDraft(defaults);
    setResetOpen(false);
    addToast({ title: 'Reset Complete', message: 'Restored default company template preferences.', type: 'info' });
  };

  return (
    <div className="screen-doc-settings">
      <Breadcrumbs items={[{ label: 'Administration', to: '/admin/places' }, { label: 'Document Settings' }]} />

      <div className="screen-doc-settings__head">
        <div>
          <h1>Document Templates &amp; Print Settings</h1>
          <p>
            Configure branding, layout templates, paper geometry, bank remittance details, and legal terms for{' '}
            <strong>{selectedCompany?.name || companyId}</strong>.
          </p>
        </div>
        <div className="screen-doc-settings__head-actions">
          <Button variant="outline" icon={RotateCcw} onClick={() => setResetOpen(true)}>
            Reset to Default
          </Button>
          <Button variant="outline" icon={Eye} onClick={() => setActiveTab('preview')}>
            Preview Template
          </Button>
          <Button icon={Save} loading={saving} onClick={handleSave}>
            Save Settings
          </Button>
        </div>
      </div>

      <div className="screen-doc-settings__tabs" role="tablist">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={`screen-doc-settings__tab ${activeTab === t.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(t.id)}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'branding' && (
        <FormSection title="Company Identity & Branding Assets" subtitle="Synced with active Company Master. Optional logo (PNG/JPEG/WebP <= 512KB) & signature (<= 256KB).">
          <div className="screen-doc-settings__grid">
            <InputField
              label="Company Display Name *"
              value={draft.branding?.displayName || ''}
              onChange={(e) => updateSection('branding', { displayName: e.target.value })}
            />
            <InputField
              label="Trading Name (Optional)"
              value={draft.branding?.tradingName || ''}
              onChange={(e) => updateSection('branding', { tradingName: e.target.value })}
            />
            <InputField
              label="Registered Office Address"
              value={draft.branding?.registeredAddress || ''}
              onChange={(e) => updateSection('branding', { registeredAddress: e.target.value })}
            />
            <InputField
              label="Phone Number"
              value={draft.branding?.phone || ''}
              onChange={(e) => updateSection('branding', { phone: e.target.value })}
            />
            <InputField
              label="Official Email"
              value={draft.branding?.email || ''}
              onChange={(e) => updateSection('branding', { email: e.target.value })}
            />
            <InputField
              label="Website"
              value={draft.branding?.website || ''}
              onChange={(e) => updateSection('branding', { website: e.target.value })}
            />
            <InputField
              label="GSTIN"
              value={draft.branding?.gstin || ''}
              onChange={(e) => updateSection('branding', { gstin: e.target.value.toUpperCase() })}
            />
            <InputField
              label="PAN"
              value={draft.branding?.pan || ''}
              onChange={(e) => updateSection('branding', { pan: e.target.value.toUpperCase() })}
            />
            <div className="screen-doc-settings__color">
              <label>
                <span>Primary Brand Color</span>
                <input
                  type="color"
                  value={draft.branding?.primaryColor || '#1d4ed8'}
                  onChange={(e) => updateSection('branding', { primaryColor: e.target.value })}
                />
              </label>
              <label>
                <span>Secondary Accent Color</span>
                <input
                  type="color"
                  value={draft.branding?.secondaryColor || '#0f2942'}
                  onChange={(e) => updateSection('branding', { secondaryColor: e.target.value })}
                />
              </label>
            </div>
          </div>

          <div className="screen-doc-settings__uploads">
            <div className="screen-doc-settings__upload-card">
              <strong>Company Logo (PNG / JPEG / WebP)</strong>
              {draft.branding?.logoDataUrl ? (
                <img src={draft.branding.logoDataUrl} alt="Company Logo Preview" className="screen-doc-settings__thumb" />
              ) : (
                <span className="screen-doc-settings__placeholder">No custom logo uploaded (using company initials)</span>
              )}
              <div className="screen-doc-settings__upload-actions">
                <label className="screen-doc-settings__file-btn">
                  <Upload size={14} /> Upload Logo
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleImageUpload(e, 'logoDataUrl', 'Company Logo', 512 * 1024)} />
                </label>
                {draft.branding?.logoDataUrl && (
                  <Button size="sm" variant="ghost" onClick={() => updateSection('branding', { logoDataUrl: '' })}>
                    Remove Logo
                  </Button>
                )}
              </div>
            </div>

            {perms.canManageSignatures && (
              <div className="screen-doc-settings__upload-card">
                <strong>Authorized Signatory Image (PNG / JPEG / WebP)</strong>
                {draft.branding?.signatureDataUrl ? (
                  <img src={draft.branding.signatureDataUrl} alt="Signature Preview" className="screen-doc-settings__thumb" />
                ) : (
                  <span className="screen-doc-settings__placeholder">No signature image configured (blank sign line shown)</span>
                )}
                <div className="screen-doc-settings__upload-actions">
                  <label className="screen-doc-settings__file-btn">
                    <Upload size={14} /> Upload Signature
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleImageUpload(e, 'signatureDataUrl', 'Authorized Signature', 256 * 1024)} />
                  </label>
                  {draft.branding?.signatureDataUrl && (
                    <Button size="sm" variant="ghost" onClick={() => updateSection('branding', { signatureDataUrl: '' })}>
                      Remove Signature
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </FormSection>
      )}

      {activeTab === 'templates' && (
        <FormSection title="Select Default Design Template Per Document Type" subtitle="All templates share canonical saved values and tax snapshots.">
          <div className="screen-doc-settings__tpl-cards">
            {TEMPLATE_CATALOG.map((tpl) => (
              <div key={tpl.id} className="screen-doc-settings__tpl-card">
                <strong>{tpl.name}</strong>
                <p>{tpl.description}</p>
              </div>
            ))}
          </div>

          <div className="screen-doc-settings__grid">
            {DOC_CATEGORIES.map((cat) => (
              <SearchableDropdown
                key={cat.key}
                label={cat.label}
                clearable={false}
                options={TEMPLATE_CATALOG.map((t) => ({ value: t.id, label: t.name }))}
                value={draft.templates?.[cat.key] || 'corporate-blue'}
                onChange={(v) => updateSection('templates', { [cat.key]: v || 'corporate-blue' })}
              />
            ))}
          </div>
        </FormSection>
      )}

      {(activeTab === 'page' || activeTab === 'print') && (
        <FormSection title="Paper Size, Orientation & Print Margins" subtitle="Applied across HTML Preview, Browser Print (@page), and Multi-Page PDF downloads.">
          <div className="screen-doc-settings__grid">
            <SearchableDropdown
              label="Default Paper Size"
              clearable={false}
              options={[
                { value: 'A4', label: 'A4 (210 × 297 mm)' },
                { value: 'A5', label: 'A5 (148 × 210 mm — Receipts)' },
              ]}
              value={draft.page?.paperSize || 'A4'}
              onChange={(v) => updateSection('page', { paperSize: v || 'A4' })}
            />
            <SearchableDropdown
              label="Default Orientation"
              clearable={false}
              options={[
                { value: 'portrait', label: 'Portrait' },
                { value: 'landscape', label: 'Landscape' },
              ]}
              value={draft.page?.orientation || 'portrait'}
              onChange={(v) => updateSection('page', { orientation: v || 'portrait' })}
            />
            <InputField
              label="Top Margin (mm)"
              type="number"
              min="4"
              max="35"
              value={draft.page?.marginsMm?.top ?? 12}
              onChange={(e) =>
                updateSection('page', {
                  marginsMm: { ...draft.page?.marginsMm, top: Number(e.target.value || 12) },
                })
              }
            />
            <InputField
              label="Bottom Margin (mm)"
              type="number"
              min="4"
              max="35"
              value={draft.page?.marginsMm?.bottom ?? 12}
              onChange={(e) =>
                updateSection('page', {
                  marginsMm: { ...draft.page?.marginsMm, bottom: Number(e.target.value || 12) },
                })
              }
            />
            <InputField
              label="Left Margin (mm)"
              type="number"
              min="4"
              max="35"
              value={draft.page?.marginsMm?.left ?? 12}
              onChange={(e) =>
                updateSection('page', {
                  marginsMm: { ...draft.page?.marginsMm, left: Number(e.target.value || 12) },
                })
              }
            />
            <InputField
              label="Right Margin (mm)"
              type="number"
              min="4"
              max="35"
              value={draft.page?.marginsMm?.right ?? 12}
              onChange={(e) =>
                updateSection('page', {
                  marginsMm: { ...draft.page?.marginsMm, right: Number(e.target.value || 12) },
                })
              }
            />
          </div>
          <p className="screen-doc-settings__note">
            Note: Browser print dialogs allow users to adjust or override OS printer headers/footers and hardware margins.
          </p>
        </FormSection>
      )}

      {activeTab === 'headerFooter' && (
        <FormSection title="Optional Header & Footer Presentation" subtitle="Legally mandatory tax identifiers & financial totals remain visible automatically.">
          <div className="screen-doc-settings__checks">
            {[
              { key: 'showLogo', label: 'Show Company Logo / Initials' },
              { key: 'showCompanyAddress', label: 'Show Company Address' },
              { key: 'showContactDetails', label: 'Show Contact Phone / Email / Website' },
              { key: 'showFooterMessage', label: 'Show Custom Footer Message' },
              { key: 'showPageNumbers', label: 'Show Page Numbers' },
              { key: 'showAuthorizedSignatory', label: 'Show Authorized Signatory Block' },
            ].map((item) => (
              <label key={item.key} className="screen-doc-settings__check">
                <input
                  type="checkbox"
                  checked={draft.headerFooter?.[item.key] !== false}
                  onChange={(e) => updateSection('headerFooter', { [item.key]: e.target.checked })}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
          <InputField
            label="Footer Thank You / Legal Message"
            value={draft.headerFooter?.footerMessage || ''}
            onChange={(e) => updateSection('headerFooter', { footerMessage: e.target.value })}
          />
        </FormSection>
      )}

      {activeTab === 'terms' && (
        <FormSection title="Default Terms, Notes & Declarations">
          <div className="screen-doc-settings__terms-grid">
            {[
              { key: 'invoiceTerms', label: 'Client Invoice Terms & Conditions' },
              { key: 'releaseOrderTerms', label: 'Release Order Instructions & Terms' },
              { key: 'receiptNotes', label: 'Recovery Receipt Notes' },
              { key: 'voucherNotes', label: 'Accounting Voucher Declaration' },
            ].map((t) => (
              <label key={t.key} className="screen-doc-settings__textarea">
                <span>{t.label}</span>
                <textarea
                  rows={4}
                  value={draft.terms?.[t.key] || ''}
                  onChange={(e) => updateSection('terms', { [t.key]: e.target.value })}
                />
              </label>
            ))}
          </div>
        </FormSection>
      )}

      {activeTab === 'bank' && (
        <FormSection title="Company Remittance Bank Details" subtitle="Displayed cleanly on Client Invoices when configured.">
          <div className="screen-doc-settings__grid">
            <InputField
              label="Bank Name"
              value={draft.branding?.bankDetails?.bankName || ''}
              onChange={(e) =>
                updateSection('branding', {
                  bankDetails: { ...draft.branding?.bankDetails, bankName: e.target.value },
                })
              }
              placeholder="e.g. HDFC Bank Ltd."
            />
            <InputField
              label="Beneficiary Account Name"
              value={draft.branding?.bankDetails?.accountName || ''}
              onChange={(e) =>
                updateSection('branding', {
                  bankDetails: { ...draft.branding?.bankDetails, accountName: e.target.value },
                })
              }
            />
            <InputField
              label="Account Number"
              value={draft.branding?.bankDetails?.accountNumber || ''}
              onChange={(e) =>
                updateSection('branding', {
                  bankDetails: { ...draft.branding?.bankDetails, accountNumber: e.target.value },
                })
              }
            />
            <InputField
              label="IFSC Code"
              value={draft.branding?.bankDetails?.ifsc || ''}
              onChange={(e) =>
                updateSection('branding', {
                  bankDetails: { ...draft.branding?.bankDetails, ifsc: e.target.value.toUpperCase() },
                })
              }
            />
            <InputField
              label="Bank Branch"
              value={draft.branding?.bankDetails?.branch || ''}
              onChange={(e) =>
                updateSection('branding', {
                  bankDetails: { ...draft.branding?.bankDetails, branch: e.target.value },
                })
              }
            />
          </div>
        </FormSection>
      )}

      {activeTab === 'preview' && (
        <div className="screen-doc-settings__preview-wrap">
          <div className="screen-doc-settings__preview-controls">
            <SearchableDropdown
              label="Sample Document Type"
              clearable={false}
              options={[
                { value: 'invoice', label: 'Client Invoice Sample' },
                { value: 'receipt', label: 'Recovery Receipt Sample' },
                { value: 'voucher', label: 'Voucher Sample' },
              ]}
              value={sampleType}
              onChange={(v) => setSampleType(v || 'invoice')}
            />
          </div>
          <TemplatePreview
            settings={draft}
            sampleType={sampleType}
            templateId={draft.templates?.[sampleType] || 'corporate-blue'}
          />
        </div>
      )}

      <ConfirmDialog
        isOpen={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleReset}
        title="Reset Document Settings?"
        message="Restore default templates, page margins, terms, and branding preferences for this company?"
        confirmLabel="Reset Defaults"
        tone="danger"
      />
    </div>
  );
}

export default DocumentSettings;
