import SearchableDropdown from './SearchableDropdown';
import { formatCurrencyINR } from '../utils/formatters';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { getBranchOperationalKey } from '../models/branchModel';
import './ClientBillingDetails.css';

export function ClientBillingDetails({
  mediaType = 'Print',
  form,
  branches = [],
  clients = [],
  billPrefix = '',
  previousDueInfo = { previousDue: 0, openInvoiceCount: 0, asOnDate: '' },
  isEditIssued = false,
  errors = {},
  onChange,
  onClientChange,
  onBranchChange,
}) {
  const isElectronic = mediaType === 'Electronic';

  return (
    <section className="ui-cb-details-card">
      <div className="ui-cb-details-card__head">
        <div>
          <h3>Section A — Bill Information &amp; Client Snapshot</h3>
          <p>
            Preserves legacy header fields (Branch, Client, Bill Number,{' '}
            {isElectronic ? 'Previous Due' : 'Bill To Client'}, Dates, Address, City, Bill Done By)
            plus GST &amp; Place of Supply details.
          </p>
        </div>
        <span className="ui-cb-details-card__hint">
          {billPrefix ? `Series: ${billPrefix}###` : 'Company/FY Scoped'}
        </span>
      </div>

      <div className="ui-cb-details-grid">
        <label className="ui-cb-field">
          <span>
            Branch <em>*</em>
          </span>
          <select
            value={form.branchId}
            disabled={isEditIssued}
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
          {errors.branchId ? <small className="ui-cb-err">{errors.branchId}</small> : null}
        </label>

        <div className="ui-cb-field">
          <SearchableDropdown
            label="Client"
            required
            disabled={isEditIssued}
            options={clients.map((c) => ({
              value: c.id,
              label: c.name,
              meta: [c.code, c.gstin].filter(Boolean).join(' · '),
            }))}
            value={form.clientId}
            onChange={(val) => onClientChange(val)}
            placeholder="Search active client account..."
          />
          {errors.clientId ? <small className="ui-cb-err">{errors.clientId}</small> : null}
        </div>

        <label className="ui-cb-field">
          <span>
            Bill Number <em>*</em>
          </span>
          <input
            type="text"
            value={form.billNumber}
            disabled={isEditIssued}
            onChange={(e) => onChange('billNumber', e.target.value)}
            placeholder="Assigned automatically on Issue"
          />
          <small className="ui-cb-note">
            Final invoice number is assigned when issuing (cancelled numbers are never reused).
          </small>
        </label>

        {isElectronic ? (
          <div className="ui-cb-field">
            <span>Previous Due (As On {formatDateDDMMYYYY(previousDueInfo.asOnDate || form.billDate)})</span>
            <div className="ui-cb-readonly-box">
              <strong className="tabular-nums">
                {formatCurrencyINR(previousDueInfo.previousDue || 0)}
              </strong>
              <small>
                {previousDueInfo.openInvoiceCount} open invoice(s) · Informational only (excluded
                from taxable value)
              </small>
            </div>
          </div>
        ) : (
          <label className="ui-cb-field">
            <span>Bill To Client</span>
            <input
              type="text"
              value={form.billToClient}
              disabled={isEditIssued}
              onChange={(e) => onChange('billToClient', e.target.value)}
              placeholder="Billing recipient name"
            />
            <small className="ui-cb-note">
              Defaults to selected client billing name (recipient change requires master approval).
            </small>
          </label>
        )}

        <label className="ui-cb-field">
          <span>
            Bill Date <em>*</em>
          </span>
          <input
            type="date"
            value={form.billDate}
            disabled={isEditIssued}
            onChange={(e) => onChange('billDate', e.target.value)}
          />
          {errors.billDate ? <small className="ui-cb-err">{errors.billDate}</small> : null}
        </label>

        <label className="ui-cb-field">
          <span>
            Due Date <em>*</em>
          </span>
          <input
            type="date"
            value={form.dueDate}
            disabled={isEditIssued}
            onChange={(e) => onChange('dueDate', e.target.value)}
          />
          {errors.dueDate ? <small className="ui-cb-err">{errors.dueDate}</small> : null}
        </label>

        <label className="ui-cb-field is-span-2">
          <span>Billing Address</span>
          <input
            type="text"
            value={form.address}
            disabled={isEditIssued}
            onChange={(e) => onChange('address', e.target.value)}
            placeholder="Auto-fetched from Client Master"
          />
        </label>

        <label className="ui-cb-field">
          <span>City</span>
          <input
            type="text"
            value={form.city}
            disabled={isEditIssued}
            onChange={(e) => onChange('city', e.target.value)}
            placeholder="City"
          />
        </label>

        <label className="ui-cb-field">
          <span>Client GSTIN</span>
          <input
            type="text"
            value={form.clientGstin}
            disabled={isEditIssued}
            onChange={(e) => onChange('clientGstin', e.target.value)}
            placeholder="Not available in master"
          />
        </label>

        <label className="ui-cb-field">
          <span>Billing State &amp; Code</span>
          <input
            type="text"
            value={[form.stateCode, form.billingState].filter(Boolean).join(' - ')}
            readOnly
            placeholder="Auto-resolved from Client Master"
          />
        </label>

        <label className="ui-cb-field">
          <span>Place of Supply</span>
          <input
            type="text"
            value={form.placeOfSupply}
            disabled={isEditIssued}
            onChange={(e) => onChange('placeOfSupply', e.target.value)}
            placeholder="e.g. 37 - Andhra Pradesh"
          />
        </label>

        <label className="ui-cb-field">
          <span>Client Mobile Number</span>
          <input
            type="text"
            value={form.clientMobile}
            disabled={isEditIssued}
            onChange={(e) => onChange('clientMobile', e.target.value)}
            placeholder="Fetched if configured"
          />
        </label>

        <label className="ui-cb-field">
          <span>Client Email</span>
          <input
            type="email"
            value={form.clientEmail}
            disabled={isEditIssued}
            onChange={(e) => onChange('clientEmail', e.target.value)}
            placeholder="Fetched if configured"
          />
        </label>

        <label className="ui-cb-field">
          <span>Bill Done By</span>
          <input
            type="text"
            value={form.billDoneBy}
            disabled={isEditIssued}
            onChange={(e) => onChange('billDoneBy', e.target.value)}
            placeholder="Logged-in user"
          />
        </label>
      </div>
    </section>
  );
}

export default ClientBillingDetails;
