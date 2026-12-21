import { useMemo } from 'react';
import { ArrowRightLeft, Clock, Plus, RotateCcw, Save } from 'lucide-react';
import Button from './Button';
import DatePicker from './DatePicker';
import FormSection from './FormSection';
import InputField from './InputField';
import SearchableDropdown from './SearchableDropdown';
import { ELECTRONIC_CATEGORY_SUGGESTIONS } from '../mock/ordersData';
import {
  ELECTRONIC_RATE_BASIS_OPTIONS,
  calculateElectronicEntry,
  formatTime12Hour,
} from '../utils/orderCalculationUtils';
import { formatCurrencyINR } from '../utils/formatters';
import './ElectronicTelecastEntry.css';

export function ElectronicTelecastEntry({
  draftEntry,
  errors = {},
  editingEntryId = null,
  supplierAccountId = '',
  channels = [],
  spots = [],
  onChangeField,
  onChannelChange,
  onCopyClientDuration,
  onSubmitEntry,
  onCancelEdit,
  onAddNewChannel,
  onAddNewSpot,
}) {
  const computed = useMemo(() => calculateElectronicEntry(draftEntry), [draftEntry]);

  const channelOptions = useMemo(
    () =>
      channels.map((c) => ({
        value: c.id,
        label: c.status === 'Inactive' ? `${c.name} (Inactive)` : c.name,
        meta: c.code,
      })),
    [channels]
  );

  const spotOptions = useMemo(
    () =>
      spots
        .filter((s) => !draftEntry.channelId || s.publicationId === draftEntry.channelId)
        .map((s) => ({
          value: s.id,
          label: s.status === 'Inactive' ? `${s.name} (Inactive)` : s.name,
          meta: s.code,
        })),
    [spots, draftEntry.channelId]
  );

  return (
    <FormSection
      title={
        editingEntryId
          ? 'Section B — Edit Telecast Entry'
          : 'Section B — Telecast Details Builder'
      }
      subtitle="Dependent hierarchy: Channel Account → Channel → Spot. Duration unit is seconds with configurable rate basis."
      badge={editingEntryId ? 'Editing Row' : 'Multi-Entry'}
    >
      <div className="ui-elec-entry__stack">
        <div className="ui-elec-entry__grid">
          <DatePicker
            label="Telecast Date"
            value={draftEntry.telecastDate}
            onChange={(e) => onChangeField('telecastDate', e.target.value)}
            error={errors.telecastDate}
            required
          />

          <div className="ui-field">
            <label className="ui-field__label">
              <span>Telecast Time</span>
              <span className="ui-field__required">*</span>
            </label>
            <div className="ui-elec-entry__time-wrap">
              <input
                type="time"
                className="ui-elec-entry__input"
                value={draftEntry.telecastTime || ''}
                onChange={(e) => onChangeField('telecastTime', e.target.value)}
              />
              <span className="ui-elec-entry__time-pill">
                <Clock size={12} />
                {formatTime12Hour(draftEntry.telecastTime)}
              </span>
            </div>
            {errors.telecastTime ? <span className="ui-field__error">{errors.telecastTime}</span> : null}
          </div>

          <SearchableDropdown
            label="Channel"
            options={channelOptions}
            value={draftEntry.channelId}
            onChange={(val) => onChannelChange?.(val)}
            placeholder={supplierAccountId ? 'Select Channel...' : 'Select Channel Account first'}
            emptyMessage="No active Channels under this Media Company."
            disabled={!supplierAccountId}
            error={errors.channelId}
            onAddNew={supplierAccountId ? onAddNewChannel : null}
            addNewLabel="Add Channel"
            required
          />

          <SearchableDropdown
            label="Spot"
            options={spotOptions}
            value={draftEntry.spotId}
            onChange={(val) => onChangeField('spotId', val)}
            placeholder={draftEntry.channelId ? 'Select Spot...' : 'Select Channel first'}
            emptyMessage="No active Spots found for this Channel."
            disabled={!draftEntry.channelId}
            error={errors.spotId}
            onAddNew={draftEntry.channelId ? onAddNewSpot : null}
            addNewLabel="Add Spot"
            required
          />

          <div className="ui-field">
            <label className="ui-field__label">Category</label>
            <input
              type="text"
              list="elec-category-suggestions"
              className="ui-elec-entry__input"
              value={draftEntry.category || ''}
              onChange={(e) => onChangeField('category', e.target.value)}
              placeholder="e.g., Commercial Spot, Aston Band"
            />
            <datalist id="elec-category-suggestions">
              {ELECTRONIC_CATEGORY_SUGGESTIONS.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Client Telecast Pricing */}
        <div className="ui-elec-entry__subcard">
          <div className="ui-elec-entry__subhead">
            <h4>Client Telecast Duration &amp; Pricing</h4>
            <span className="ui-elec-entry__hint">
              Basis: {draftEntry.clientRateBasis} · Base = {formatCurrencyINR(computed.baseValue)} · Client Value = Base + Design
            </span>
          </div>

          <div className="ui-elec-entry__calc-grid">
            <InputField
              label="Client Duration (Sec)"
              type="number"
              min="1"
              step="1"
              value={draftEntry.durationSeconds}
              onChange={(e) => onChangeField('durationSeconds', e.target.value)}
              error={errors.durationSeconds}
              required
            />

            <div className="ui-field">
              <label className="ui-field__label">Client Rate Basis</label>
              <select
                className="ui-elec-entry__input"
                value={draftEntry.clientRateBasis}
                onChange={(e) => onChangeField('clientRateBasis', e.target.value)}
              >
                {ELECTRONIC_RATE_BASIS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <InputField
              label={`Client Rate (₹ / ${draftEntry.clientRateBasis})`}
              type="number"
              min="0"
              step="0.01"
              value={draftEntry.clientRate}
              onChange={(e) => onChangeField('clientRate', e.target.value)}
              error={errors.clientRate}
              required
            />

            <InputField
              label="Design Charges (₹)"
              type="number"
              min="0"
              step="0.01"
              value={draftEntry.designCharges}
              onChange={(e) => onChangeField('designCharges', e.target.value)}
              error={errors.designCharges}
            />

            <InputField
              className="ui-elec-entry__total-field"
              label="Client Value (Est. ₹)"
              value={formatCurrencyINR(computed.clientValue)}
              disabled
            />
          </div>
        </div>

        {/* Independent Media Company Cost */}
        <div className="ui-elec-entry__subcard">
          <div className="ui-elec-entry__subhead">
            <h4>Media Company Cost (Independent Duration &amp; Rate Basis)</h4>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={ArrowRightLeft}
              onClick={() => onCopyClientDuration?.(computed.durationSeconds)}
            >
              Copy Client Duration ({computed.durationSeconds}s)
            </Button>
          </div>

          <div className="ui-elec-entry__supplier-grid">
            <InputField
              label="Media Co. Duration (Sec)"
              type="number"
              min="0"
              step="1"
              value={draftEntry.mediaCompanyDurationSeconds}
              onChange={(e) => onChangeField('mediaCompanyDurationSeconds', e.target.value)}
              error={errors.mediaCompanyDurationSeconds}
            />

            <div className="ui-field">
              <label className="ui-field__label">Media Co. Rate Basis</label>
              <select
                className="ui-elec-entry__input"
                value={draftEntry.mediaCompanyRateBasis}
                onChange={(e) => onChangeField('mediaCompanyRateBasis', e.target.value)}
              >
                {ELECTRONIC_RATE_BASIS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <InputField
              label={`Media Co. Rate (₹ / ${draftEntry.mediaCompanyRateBasis})`}
              type="number"
              min="0"
              step="0.01"
              value={draftEntry.mediaCompanyRate}
              onChange={(e) => onChangeField('mediaCompanyRate', e.target.value)}
              error={errors.mediaCompanyRate}
            />

            <InputField
              label="Media Co. Value (Est. ₹)"
              value={formatCurrencyINR(computed.mediaCompanyValue)}
              disabled
            />

            <InputField
              className={`ui-elec-entry__margin-field ${
                computed.estimatedGrossMargin < 0 ? 'is-negative' : ''
              }`}
              label="Est. Gross Margin (₹)"
              value={formatCurrencyINR(computed.estimatedGrossMargin)}
              disabled
            />
          </div>
        </div>

        <div className="ui-elec-entry__actions">
          {editingEntryId ? (
            <>
              <Button type="button" variant="outline" icon={RotateCcw} onClick={onCancelEdit}>
                Cancel Edit
              </Button>
              <Button type="button" variant="primary" icon={Save} onClick={onSubmitEntry}>
                Update Telecast Entry
              </Button>
            </>
          ) : (
            <Button type="button" variant="primary" icon={Plus} onClick={onSubmitEntry}>
              Add Telecast Entry
            </Button>
          )}
        </div>
      </div>
    </FormSection>
  );
}

export default ElectronicTelecastEntry;
