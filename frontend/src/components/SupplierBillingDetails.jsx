import SearchableDropdown from './SearchableDropdown';
import { isDateWithinFinancialYear } from '../utils/orderCalculationUtils';
import { getBranchOperationalKey } from '../models/branchModel';
import './SupplierBillingDetails.css';

export function SupplierBillingDetails({
  mediaType = 'Print',
  form,
  financialYearId,
  branches = [],
  suppliers = [],
  clients = [],
  internalRefHint = '',
  isLocked = false,
  errors = {},
  onChange,
  onSupplierChange,
  onBranchChange,
  onClientChange,
}) {
  const isElectronic = mediaType === 'Electronic';
  const supplierLabel = isElectronic ? 'Media Company' : 'Publisher';
  const billDateOutOfFy =
    form.billDate && financialYearId && !isDateWithinFinancialYear(form.billDate, financialYearId);

  return (
    <section className="ui-sb-details-card">
      <div className="ui-sb-details-card__head">
        <div>
          <h3>Section A — {supplierLabel} Bill Details &amp; Supplier Snapshot</h3>
          <p>
            Supplier Invoice Bill Number is entered manually from the actual vendor invoice. Internal
            Reference Number ({internalRefHint || 'PB/CB'}) tracks agency records separately.
          </p>
        </div>
        <span className="ui-sb-details-card__badge">Payables Recording (Single-Client Default)</span>
      </div>

      <div className="ui-sb-details-grid">
        <label className="ui-sb-field">
          <span>
            Branch <em>*</em>
          </span>
          <select
            value={form.branchId}
            disabled={isLocked}
            onChange={(e) => onBranchChange(e.target.value)}
          >
            <option value="">-- Select Branch --</option>
            {branches.map((b) => {
              const val = b.id || b.legacyBranchKey ? getBranchOperationalKey(b) : b.name;
              return (
                <option key={b.id || b.code} value={val}>
                  {b.name} ({b.code})
                </option>
              );
            })}
          </select>
          {errors.branchId ? <small className="ui-sb-err">{errors.branchId}</small> : null}
        </label>

        <div className="ui-sb-field">
          <SearchableDropdown
            label={supplierLabel}
            required
            disabled={isLocked}
            options={suppliers.map((s) => ({
              value: s.id,
              label: s.name,
              meta: [s.code, s.gstin].filter(Boolean).join(' · '),
            }))}
            value={form.supplierId}
            onChange={(val) => onSupplierChange(val)}
            placeholder={`Search active ${supplierLabel.toLowerCase()}...`}
          />
          {errors.supplierId ? <small className="ui-sb-err">{errors.supplierId}</small> : null}
        </div>

        <div className="ui-sb-field">
          <SearchableDropdown
            label="Client (RO Filter)"
            disabled={isLocked}
            options={clients.map((c) => ({
              value: c.id,
              label: c.name,
              meta: c.code,
            }))}
            value={form.clientId}
            onChange={(val) => onClientChange(val)}
            placeholder="All Clients / Single-Client Bill..."
          />
          <small className="ui-sb-note">
            Filters eligible ROs by client; leave blank only to inspect multi-client entries.
          </small>
        </div>

        <label className="ui-sb-field">
          <span>
            Supplier Invoice Bill Number <em>*</em>
          </span>
          <input
            type="text"
            value={form.supplierBillNumber}
            disabled={isLocked}
            onChange={(e) => onChange('supplierBillNumber', e.target.value)}
            placeholder="Actual vendor invoice number (e.g. USH/26-27/890)"
          />
          {errors.supplierBillNumber ? (
            <small className="ui-sb-err">{errors.supplierBillNumber}</small>
          ) : null}
        </label>

        <label className="ui-sb-field">
          <span>Supplier Reference No. (Legacy)</span>
          <input
            type="text"
            value={form.supplierReferenceNumber}
            disabled={isLocked}
            onChange={(e) => onChange('supplierReferenceNumber', e.target.value)}
            placeholder="Original vendor ref (if printed)"
          />
        </label>

        <label className="ui-sb-field">
          <span>Internal Agency Reference</span>
          <input
            type="text"
            value={form.internalReferenceNumber}
            disabled={isLocked}
            onChange={(e) => onChange('internalReferenceNumber', e.target.value)}
            placeholder="Assigned on Record (PB/CB-26-27-####)"
          />
        </label>

        <label className="ui-sb-field">
          <span>
            Supplier Bill Date <em>*</em>
          </span>
          <input
            type="date"
            value={form.billDate}
            disabled={isLocked}
            onChange={(e) => onChange('billDate', e.target.value)}
          />
          {errors.billDate ? <small className="ui-sb-err">{errors.billDate}</small> : null}
          {billDateOutOfFy ? (
            <small className="ui-sb-warn">
              Notice: Supplier Bill Date falls outside active FY {financialYearId}. Preserved as
              historical invoice date.
            </small>
          ) : null}
        </label>

        <label className="ui-sb-field">
          <span>Due Date</span>
          <input
            type="date"
            value={form.dueDate}
            disabled={isLocked}
            onChange={(e) => onChange('dueDate', e.target.value)}
          />
          {errors.dueDate ? <small className="ui-sb-err">{errors.dueDate}</small> : null}
        </label>

        <label className="ui-sb-field">
          <span>Bill Received Date</span>
          <input
            type="date"
            value={form.billReceivedDate}
            disabled={isLocked}
            onChange={(e) => onChange('billReceivedDate', e.target.value)}
          />
        </label>

        <label className="ui-sb-field">
          <span>{supplierLabel} GSTIN</span>
          <input
            type="text"
            value={form.supplierGstin}
            disabled={isLocked}
            onChange={(e) => onChange('supplierGstin', e.target.value)}
            placeholder="Fetched from supplier master if available"
          />
        </label>

        <label className="ui-sb-field">
          <span>Supplier State &amp; Code</span>
          <input
            type="text"
            readOnly
            value={[form.stateCode, form.supplierState].filter(Boolean).join(' - ')}
            placeholder="Auto-resolved from Supplier Master"
          />
        </label>

        <label className="ui-sb-field">
          <span>Place of Supply</span>
          <input
            type="text"
            value={form.placeOfSupply}
            disabled={isLocked}
            onChange={(e) => onChange('placeOfSupply', e.target.value)}
            placeholder="e.g. 36 - Telangana"
          />
        </label>

        <label className="ui-sb-field is-span-2">
          <span>{supplierLabel} Address</span>
          <input
            type="text"
            value={form.supplierAddress}
            disabled={isLocked}
            onChange={(e) => onChange('supplierAddress', e.target.value)}
            placeholder="Fetched from supplier master"
          />
        </label>

        <label className="ui-sb-field">
          <span>Internal Remarks</span>
          <input
            type="text"
            value={form.remarks}
            disabled={isLocked}
            onChange={(e) => onChange('remarks', e.target.value)}
            placeholder="Verification notes or payment remarks..."
          />
        </label>
      </div>
    </section>
  );
}

export default SupplierBillingDetails;
