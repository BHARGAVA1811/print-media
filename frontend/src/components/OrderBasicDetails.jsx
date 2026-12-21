import { AlertTriangle, RefreshCw } from 'lucide-react';
import DatePicker from './DatePicker';
import FormSection from './FormSection';
import InputField from './InputField';
import SearchableDropdown from './SearchableDropdown';
import { useCompany } from '../hooks/useCompany';
import { getBranchOperationalKey } from '../models/branchModel';
import './OrderBasicDetails.css';

export function OrderBasicDetails({
  mediaType = 'Print',
  form,
  errors = {},
  isEdit = false,
  lockParties = false,
  clients = [],
  suppliers = [],
  publications = [],
  executives = [],
  programmes = [],
  onChangeField,
  onBranchChange,
  onSupplierChange,
  onPublicationChange,
  onRegenerateNumber,
  onAddNewClient,
  onAddNewSupplier,
  onAddNewPublication,
  onAddNewProgramme,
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

  const execOptions = executives.map((e) => ({
    value: e.id,
    label: e.name,
    meta: `${e.code} · ${e.branchId}`,
  }));

  const programmeOptions = programmes.map((p) => ({
    value: p.id,
    label: p.status === 'Inactive' ? `${p.name} (Inactive)` : p.name,
    meta: p.publicationName || p.code,
  }));

  return (
    <FormSection
      title={isElectronic ? 'Section A — Electronic Order Details' : 'Section A — Order Information'}
      subtitle={
        isElectronic
          ? 'Client booking header for television, broadcast & electronic airtime (Doc p.3).'
          : 'Client booking header mapped from legacy Order Form Print Media (Doc p.3).'
      }
      badge={form.status || 'Draft'}
    >
      {lockParties ? (
        <div className="ui-order-basic__lock-banner">
          <AlertTriangle size={16} />
          <span>
            This order is linked to active Release Order(s). Branch, Client, and Supplier changes
            are locked to protect release order integrity.
          </span>
        </div>
      ) : null}

      <div className="ui-order-basic__grid">
        <div className="ui-field ui-order-basic__col-4">
          <label className="ui-field__label">
            <span>Branch</span>
            <span className="ui-field__required">*</span>
          </label>
          <select
            className="ui-order-basic__select"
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

        <InputField
          className="ui-order-basic__col-4"
          label="Order Number"
          value={form.orderNumber}
          onChange={(e) => onChangeField('orderNumber', e.target.value.toUpperCase())}
          placeholder="Auto-generated (e.g., BHM-26-27-P-0001)"
          title="Final sequential numbering will be controlled by the backend API."
          error={errors.orderNumber}
          disabled={isEdit}
          rightAction={
            !isEdit && onRegenerateNumber ? (
              <button
                type="button"
                className="ui-order-basic__regen-btn"
                title="Refresh next sequence number (final sequence controlled by API)"
                aria-label="Refresh next sequence number"
                onClick={onRegenerateNumber}
              >
                <RefreshCw size={14} />
              </button>
            ) : null
          }
          required
        />

        <DatePicker
          className="ui-order-basic__col-4"
          label="Order Date"
          value={form.orderDate}
          onChange={(e) => onChangeField('orderDate', e.target.value)}
          error={errors.orderDate}
          required
        />

        <SearchableDropdown
          className="ui-order-basic__col-3"
          label="Client"
          options={clientOptions}
          value={form.clientId}
          onChange={(val) => onChangeField('clientId', val)}
          placeholder="Select active Client..."
          emptyMessage={`No active Clients permitted for branch ${form.branchId}.`}
          error={errors.clientId}
          disabled={lockParties}
          onAddNew={!lockParties ? onAddNewClient : null}
          addNewLabel="Add Client"
          required
        />

        <SearchableDropdown
          className="ui-order-basic__col-3"
          label={isElectronic ? 'Channel Account' : 'Publisher'}
          options={supplierOptions}
          value={form.supplierAccountId}
          onChange={(val) => onSupplierChange?.(val)}
          placeholder={
            isElectronic ? 'Select Media Company...' : 'Select Publisher...'
          }
          emptyMessage={
            isElectronic
              ? `No active Media Companies permitted for branch ${form.branchId}.`
              : `No active Publishers permitted for branch ${form.branchId}.`
          }
          error={errors.supplierAccountId}
          disabled={lockParties}
          onAddNew={!lockParties ? onAddNewSupplier : null}
          addNewLabel={isElectronic ? 'Add Media Co' : 'Add Publisher'}
          required
        />

        {!isElectronic ? (
          <SearchableDropdown
            className="ui-order-basic__col-3"
            label="Publication"
            options={pubOptions}
            value={form.publicationId}
            onChange={(val) => onPublicationChange?.(val)}
            placeholder={
              form.supplierAccountId ? 'Select Publication...' : 'Select Publisher first'
            }
            emptyMessage="No active Print Publications under this Publisher."
            error={errors.publicationId}
            disabled={!form.supplierAccountId}
            onAddNew={onAddNewPublication}
            addNewLabel="Add Publication"
            required
          />
        ) : (
          <SearchableDropdown
            className="ui-order-basic__col-3"
            label="Programme (Optional)"
            options={programmeOptions}
            value={form.programmeId}
            onChange={(val) => onChangeField('programmeId', val)}
            placeholder={
              form.supplierAccountId
                ? 'Select Programme...'
                : 'Select Channel Account first'
            }
            emptyMessage="No Programmes found under this Channel Account."
            error={errors.programmeId}
            disabled={!form.supplierAccountId}
            onAddNew={onAddNewProgramme}
            addNewLabel="Add Programme"
          />
        )}

        <SearchableDropdown
          className="ui-order-basic__col-3"
          label="Executive"
          options={execOptions}
          value={form.executiveId}
          onChange={(val) => onChangeField('executiveId', val)}
          placeholder="Select Servicing Executive..."
          error={errors.executiveId}
          required
        />

        <InputField
          className="ui-order-basic__col-6"
          label="Caption"
          value={form.caption}
          onChange={(e) => onChangeField('caption', e.target.value)}
          placeholder="Advertisement headline or campaign title"
          error={errors.caption}
        />

        {!isElectronic ? (
          <>
            <InputField
              className="ui-order-basic__col-3"
              label="Scheme"
              value={form.scheme}
              onChange={(e) => onChangeField('scheme', e.target.value)}
              placeholder="e.g., Festive 2+1, Annual Contract"
            />
            <InputField
              className="ui-order-basic__col-3"
              label="Request"
              value={form.request}
              onChange={(e) => onChangeField('request', e.target.value)}
              placeholder="Placement or special creative request"
            />
          </>
        ) : (
          <>
            <InputField
              className="ui-order-basic__col-3"
              label="Product"
              value={form.product}
              onChange={(e) => onChangeField('product', e.target.value)}
              placeholder="Product or brand name featured in spot"
            />
            <InputField
              className="ui-order-basic__col-3"
              label="Key Number"
              value={form.keyNumber}
              onChange={(e) => onChangeField('keyNumber', e.target.value)}
              placeholder="Agency / broadcaster commercial key reference"
            />
          </>
        )}
      </div>
    </FormSection>
  );
}

export default OrderBasicDetails;
