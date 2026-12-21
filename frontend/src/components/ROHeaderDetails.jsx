import { AlertTriangle, ExternalLink, RefreshCw, Search } from 'lucide-react';
import Button from './Button';
import DatePicker from './DatePicker';
import FormSection from './FormSection';
import InputField from './InputField';
import SearchableDropdown from './SearchableDropdown';
import { useCompany } from '../hooks/useCompany';
import { getBranchOperationalKey } from '../models/branchModel';
import './ROHeaderDetails.css';

export function ROHeaderDetails({
  mediaType = 'Print',
  form,
  errors = {},
  isEdit = false,
  isEditIssued = false,
  lockParties = false,
  clients = [],
  suppliers = [],
  publications = [],
  programmes = [],
  executives = [],
  selectedOrder = null,
  onChangeField,
  onBranchChange,
  onSupplierChange,
  onPublicationChange,
  onRegenerateNumber,
  onOpenOrderPicker,
  onViewSourceOrder,
}) {
  const { companyBranches, activeCompanyBranches } = useCompany();
  const branchOptions = lockParties ? companyBranches : activeCompanyBranches;
  const isElectronic = mediaType === 'Electronic';

  const clientOptions = clients.map((c) => ({
    value: c.id,
    label: c.status === 'Inactive' ? `${c.name} (Inactive)` : c.name,
    meta: c.gstin || c.code,
  }));

  const supplierOptions = suppliers.map((s) => ({
    value: s.id,
    label: s.status === 'Inactive' ? `${s.name} (Inactive)` : s.name,
    meta: s.gstin || s.code,
  }));

  const pubOptions = publications.map((p) => ({
    value: p.id,
    label: p.status === 'Inactive' ? `${p.name} (Inactive)` : p.name,
    meta: p.code,
  }));

  const progOptions = programmes.map((p) => ({
    value: p.id,
    label: p.status === 'Inactive' ? `${p.name} (Inactive)` : p.name,
    meta: p.publicationName || p.code,
  }));

  const execOptions = executives.map((e) => ({
    value: e.id,
    label: e.name,
    meta: `${e.code} · ${e.branchId}`,
  }));

  return (
    <FormSection
      title={isElectronic ? 'Section A — Electronic RO Details' : 'Section A — Release Order Information'}
      subtitle={
        isElectronic
          ? 'Media company broadcast authorization header (Doc p.5, 7).'
          : 'Publisher space release authorization header (Doc p.4).'
      }
      badge={form.lifecycleStatus || 'Draft'}
    >
      {lockParties ? (
        <div className="ui-ro-header__warn">
          <AlertTriangle size={16} />
          <span>
            This Release Order contains already executed (Published/Telecast) or billed entries.
            Branch, Client, and Supplier modifications are locked.
          </span>
        </div>
      ) : null}

      <div className="ui-ro-header__grid">
        <div className="ui-field">
          <label className="ui-field__label">
            <span>Branch</span>
            <span className="ui-field__required">*</span>
          </label>
          <select
            className="ui-ro-header__select"
            value={form.branchId || ''}
            onChange={(e) => onBranchChange?.(e.target.value)}
            disabled={lockParties || branchOptions.length === 0}
          >
            {branchOptions.length === 0 ? (
              <option value="">-- No Active Branch Available --</option>
            ) : (
              branchOptions.map((b) => {
                const val = getBranchOperationalKey(b);
                return (
                  <option key={b.id || b.code} value={val}>
                    {b.name} ({b.code})
                  </option>
                );
              })
            )}
          </select>
          {errors.branchId ? <span className="ui-field__error">{errors.branchId}</span> : null}
        </div>

        <div className="ui-ro-header__number-wrap">
          <InputField
            label="RO Number"
            value={form.roNumber}
            onChange={(e) => onChangeField('roNumber', e.target.value.toUpperCase())}
            placeholder="e.g., BHM-26-27-RO-P-0001"
            error={errors.roNumber}
            helperText="Unique per company & FY; backend API issues final concurrent sequence."
            disabled={isEdit}
            required
          />
          {!isEdit && onRegenerateNumber ? (
            <button
              type="button"
              className="ui-ro-header__regen-btn"
              title="Refresh next RO sequence"
              onClick={onRegenerateNumber}
            >
              <RefreshCw size={14} />
            </button>
          ) : null}
        </div>

        <DatePicker
          label="RO Date"
          value={form.roDate}
          onChange={(e) => onChangeField('roDate', e.target.value)}
          error={errors.roDate}
          required
        />

        {/* Order Form Number Selector */}
        <div className="ui-field">
          <label className="ui-field__label">Order Form Number</label>
          <div className="ui-ro-header__order-link-row">
            <input
              type="text"
              className="ui-ro-header__select"
              readOnly
              value={selectedOrder ? selectedOrder.orderNumber : 'Direct RO (No Order Form)'}
            />
            {onOpenOrderPicker && form.sourceType === 'ORDER_FORM' && !lockParties ? (
              <Button type="button" variant="outline" size="sm" icon={Search} onClick={onOpenOrderPicker}>
                Pick
              </Button>
            ) : null}
            {selectedOrder && onViewSourceOrder ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={ExternalLink}
                title="Open Source Order Form"
                onClick={() => onViewSourceOrder(selectedOrder.id)}
              />
            ) : null}
          </div>
        </div>

        <SearchableDropdown
          label="Client"
          options={clientOptions}
          value={form.clientId}
          onChange={(val) => onChangeField('clientId', val)}
          placeholder="Select Client..."
          error={errors.clientId}
          disabled={lockParties || form.sourceType === 'ORDER_FORM'}
          required
        />

        <SearchableDropdown
          label={isElectronic ? 'Channel Account (Media Company)' : 'Publisher'}
          options={supplierOptions}
          value={form.supplierAccountId}
          onChange={(val) => onSupplierChange?.(val)}
          placeholder={isElectronic ? 'Select Media Company...' : 'Select Publisher...'}
          error={errors.supplierAccountId}
          disabled={lockParties || form.sourceType === 'ORDER_FORM'}
          required
        />

        {!isElectronic ? (
          <SearchableDropdown
            label="Publication"
            options={pubOptions}
            value={form.publicationId}
            onChange={(val) => onPublicationChange?.(val)}
            placeholder={form.supplierAccountId ? 'Select Publication...' : 'Select Publisher first'}
            disabled={!form.supplierAccountId || lockParties}
            error={errors.publicationId}
            required
          />
        ) : (
          <SearchableDropdown
            label="Programme (Order Header)"
            options={progOptions}
            value={form.programmeId}
            onChange={(val) => onChangeField('programmeId', val)}
            placeholder={form.supplierAccountId ? 'Select Programme...' : 'Select Media Co. first'}
            disabled={!form.supplierAccountId}
            error={errors.programmeId}
          />
        )}

        <SearchableDropdown
          label="Executive"
          options={execOptions}
          value={form.executiveId}
          onChange={(val) => onChangeField('executiveId', val)}
          placeholder="Select Executive..."
          error={errors.executiveId}
          required
        />

        <InputField
          label="RO Done By"
          value={form.roDoneBy}
          onChange={(e) => onChangeField('roDoneBy', e.target.value)}
          placeholder="Authorized staff username"
        />

        <InputField
          label="Caption"
          value={form.caption}
          onChange={(e) => onChangeField('caption', e.target.value)}
          placeholder="Advertisement headline / campaign caption"
        />

        {!isElectronic ? (
          <>
            <InputField
              label="Scheme"
              value={form.scheme}
              onChange={(e) => onChangeField('scheme', e.target.value)}
              placeholder="Contract or scheme reference"
            />
            <InputField
              label="Request"
              value={form.request}
              onChange={(e) => onChangeField('request', e.target.value)}
              placeholder="Positioning / issue request"
            />
          </>
        ) : (
          <>
            <InputField
              label="Product"
              value={form.product}
              onChange={(e) => onChangeField('product', e.target.value)}
              placeholder="Product / brand featured"
            />
            <InputField
              label="Key Number"
              value={form.keyNumber}
              onChange={(e) => onChangeField('keyNumber', e.target.value)}
              placeholder="Broadcaster commercial key reference"
            />
          </>
        )}

        <div className="ui-ro-header__full">
          <InputField
            label="Special Instructions"
            multiline
            rows={2}
            value={form.specialInstructions}
            onChange={(e) => onChangeField('specialInstructions', e.target.value)}
            placeholder="Release instructions for publisher/broadcaster production desk"
          />
        </div>

        {isEditIssued ? (
          <div className="ui-ro-header__full">
            <InputField
              label="Audit Reason for Modifying Issued RO"
              value={form.editReason || ''}
              onChange={(e) => onChangeField('editReason', e.target.value)}
              placeholder="Explain why material details or rates are being revised after issuance"
              error={errors.editReason}
              required
            />
          </div>
        ) : null}
      </div>
    </FormSection>
  );
}

export default ROHeaderDetails;
