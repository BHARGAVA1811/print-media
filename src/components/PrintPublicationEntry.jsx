import { useMemo } from 'react';
import { ArrowRightLeft, Plus, RotateCcw, Save } from 'lucide-react';
import Button from './Button';
import DatePicker from './DatePicker';
import FormSection from './FormSection';
import InputField from './InputField';
import SearchableDropdown from './SearchableDropdown';
import { PRINT_MATERIAL_SUGGESTIONS } from '../mock/ordersData';
import { calculatePrintEntry } from '../utils/orderCalculationUtils';
import { formatCurrencyINR } from '../utils/formatters';
import './PrintPublicationEntry.css';

export function PrintPublicationEntry({
  draftEntry,
  errors = {},
  editingEntryId = null,
  publicationId = '',
  editions = [],
  positions = [],
  languages = [],
  onChangeField,
  onCopyClientDimsToPublisher,
  onSubmitEntry,
  onCancelEdit,
  onAddNewEdition,
  onAddNewPosition,
}) {
  const computed = useMemo(() => calculatePrintEntry(draftEntry), [draftEntry]);

  const editionOptions = useMemo(
    () =>
      editions.map((e) => ({
        value: e.id,
        label: e.status === 'Inactive' ? `${e.name} (Inactive)` : e.name,
        meta: e.code,
      })),
    [editions]
  );

  const positionOptions = useMemo(
    () =>
      positions.map((p) => ({
        value: p.id,
        label: p.status === 'Inactive' ? `${p.name} (Inactive)` : p.name,
        meta: p.code,
      })),
    [positions]
  );

  const languageOptions = useMemo(
    () =>
      languages.map((l) => ({
        value: l.id,
        label: l.status === 'Inactive' ? `${l.name} (Inactive)` : l.name,
        meta: l.code,
      })),
    [languages]
  );

  return (
    <FormSection
      title={
        editingEntryId
          ? 'Section C — Edit Publication Entry'
          : 'Section C — Publication Details Builder'
      }
      subtitle="Dependent masters: Publisher → Publication → Edition / Position. Click Add to append multiple dates or editions."
      badge={editingEntryId ? 'Editing Row' : 'Multi-Entry'}
    >
      <div className="ui-print-entry__stack">
        <div className="ui-print-entry__grid">
          <DatePicker
            label="Publish Date"
            value={draftEntry.publishDate}
            onChange={(e) => onChangeField('publishDate', e.target.value)}
            error={errors.publishDate}
            required
          />

          <SearchableDropdown
            label="Edition"
            options={editionOptions}
            value={draftEntry.editionId}
            onChange={(val) => onChangeField('editionId', val)}
            placeholder={publicationId ? 'Select Edition...' : 'Select Publication first'}
            emptyMessage="No active Editions found for this Publication."
            disabled={!publicationId}
            error={errors.editionId}
            onAddNew={publicationId ? onAddNewEdition : null}
            addNewLabel="Add Edition"
            required
          />

          <SearchableDropdown
            label="Position"
            options={positionOptions}
            value={draftEntry.positionId}
            onChange={(val) => onChangeField('positionId', val)}
            placeholder={publicationId ? 'Select Position...' : 'Select Publication first'}
            emptyMessage="No active Positions found for this Publication."
            disabled={!publicationId}
            error={errors.positionId}
            onAddNew={publicationId ? onAddNewPosition : null}
            addNewLabel="Add Position"
            required
          />

          <SearchableDropdown
            label="Language"
            options={languageOptions}
            value={draftEntry.languageId}
            onChange={(val) => onChangeField('languageId', val)}
            placeholder="Select Language..."
            error={errors.languageId}
            required
          />

          <div className="ui-field">
            <label className="ui-field__label">Material</label>
            <input
              type="text"
              list="print-material-suggestions"
              className="ui-print-entry__input"
              value={draftEntry.material || ''}
              onChange={(e) => onChangeField('material', e.target.value)}
              placeholder="e.g., PDF / CDR Artwork"
            />
            <datalist id="print-material-suggestions">
              {PRINT_MATERIAL_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Client Measurement & Pricing Block */}
        <div className="ui-print-entry__subcard">
          <div className="ui-print-entry__subhead">
            <h4>Client Dimensions &amp; Booking Pricing (Cols × CM)</h4>
            <span className="ui-print-entry__hint">
              Col CM = Width × Height · Base = {formatCurrencyINR(computed.baseValue)} · Client Value = Base + Extra + Design
            </span>
          </div>

          <div className="ui-print-entry__calc-grid">
            <InputField
              label="Size Width (Cols)"
              type="number"
              min="0"
              step="0.5"
              value={draftEntry.width}
              onChange={(e) => onChangeField('width', e.target.value)}
              error={errors.width}
              required
            />

            <InputField
              label="Size Height (CM)"
              type="number"
              min="0"
              step="0.5"
              value={draftEntry.height}
              onChange={(e) => onChangeField('height', e.target.value)}
              error={errors.height}
              required
            />

            <InputField
              label="Total Col CM"
              value={String(computed.totalColumnCM)}
              disabled
            />

            <InputField
              label="Rate per Col CM (₹)"
              type="number"
              min="0"
              step="0.01"
              value={draftEntry.clientRate}
              onChange={(e) => onChangeField('clientRate', e.target.value)}
              error={errors.clientRate}
              required
            />

            <InputField
              label="Extra (%)"
              type="number"
              min="0"
              max="500"
              step="0.5"
              value={draftEntry.extraPercentage}
              onChange={(e) => onChangeField('extraPercentage', e.target.value)}
              error={errors.extraPercentage}
            />

            <InputField
              label="Extra Amount (₹)"
              value={formatCurrencyINR(computed.extraAmount)}
              disabled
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
              className="ui-print-entry__total-field"
              label="Client Value (Est. ₹)"
              value={formatCurrencyINR(computed.clientValue)}
              disabled
            />
          </div>
        </div>

        {/* Independent Publisher Cost Block */}
        <div className="ui-print-entry__subcard ui-print-entry__subcard--supplier">
          <div className="ui-print-entry__subhead">
            <h4>Publisher Space Cost (Independent Measurement &amp; Rate)</h4>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={ArrowRightLeft}
              onClick={() => onCopyClientDimsToPublisher?.(computed.totalColumnCM)}
            >
              Copy Client Col CM ({computed.totalColumnCM})
            </Button>
          </div>

          <div className="ui-print-entry__supplier-grid">
            <InputField
              label="Publisher Total Col CM"
              type="number"
              min="0"
              step="0.5"
              value={draftEntry.publisherColumnCM}
              onChange={(e) => onChangeField('publisherColumnCM', e.target.value)}
              error={errors.publisherColumnCM}
            />

            <InputField
              label="Publisher Rate (₹)"
              type="number"
              min="0"
              step="0.01"
              value={draftEntry.publisherRate}
              onChange={(e) => onChangeField('publisherRate', e.target.value)}
              error={errors.publisherRate}
            />

            <InputField
              label="Publisher Value (Est. ₹)"
              value={formatCurrencyINR(computed.publisherValue)}
              disabled
            />

            <InputField
              className={`ui-print-entry__margin-field ${
                computed.estimatedGrossMargin < 0 ? 'is-negative' : ''
              }`}
              label="Est. Gross Margin (₹)"
              value={formatCurrencyINR(computed.estimatedGrossMargin)}
              disabled
            />
          </div>
        </div>

        <div className="ui-print-entry__actions">
          {editingEntryId ? (
            <>
              <Button type="button" variant="outline" icon={RotateCcw} onClick={onCancelEdit}>
                Cancel Edit
              </Button>
              <Button type="button" variant="primary" icon={Save} onClick={onSubmitEntry}>
                Update Publication Entry
              </Button>
            </>
          ) : (
            <Button type="button" variant="primary" icon={Plus} onClick={onSubmitEntry}>
              Add Publication Entry
            </Button>
          )}
        </div>
      </div>
    </FormSection>
  );
}

export default PrintPublicationEntry;
