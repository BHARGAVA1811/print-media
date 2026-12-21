import { CheckSquare, Download, Lock } from 'lucide-react';
import Button from './Button';
import FormSection from './FormSection';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { formatTime12Hour } from '../utils/orderCalculationUtils';
import './OrderEntrySelector.css';

export function OrderEntrySelector({
  mediaType = 'Print',
  sourceOrder = null,
  releasedEntryIds = [],
  alreadyImportedSourceIds = [],
  selectedIds = [],
  onToggleEntry,
  onSelectAllEligible,
  onImportSelected,
}) {
  if (!sourceOrder) return null;

  const isElectronic = mediaType === 'Electronic';
  const releasedSet = new Set(releasedEntryIds || []);
  const importedSet = new Set(alreadyImportedSourceIds || []);
  const selectedSet = new Set(selectedIds || []);

  const entries = sourceOrder.entries || [];
  const eligibleIds = entries
    .filter((e) => !releasedSet.has(e.id) && !importedSet.has(e.id))
    .map((e) => e.id);

  return (
    <FormSection
      title={`Eligible Entries from Order ${sourceOrder.orderNumber}`}
      subtitle="Select individual unreleased advertisement entries to pull into this Release Order."
      badge={`${eligibleIds.length} Available`}
    >
      <div className="ui-entry-selector__toolbar">
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={CheckSquare}
          disabled={eligibleIds.length === 0}
          onClick={() => onSelectAllEligible?.(eligibleIds)}
        >
          Select All Eligible Entries ({eligibleIds.length})
        </Button>

        <Button
          type="button"
          variant="primary"
          size="sm"
          icon={Download}
          disabled={selectedSet.size === 0}
          onClick={onImportSelected}
        >
          Import Selected Entries ({selectedSet.size})
        </Button>
      </div>

      <div className="ui-entry-selector__table-wrap">
        <table className="ui-entry-selector__table">
          <thead>
            <tr>
              <th style={{ width: '48px' }}>Pick</th>
              <th>Date</th>
              <th>{isElectronic ? 'Channel / Time' : 'Edition / Position'}</th>
              <th>{isElectronic ? 'Spot' : 'Size / Col CM'}</th>
              <th className="is-num">Client Value</th>
              <th className="is-num">{isElectronic ? 'Media Co. Val' : 'Publisher Val'}</th>
              <th>Release Availability</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const isAlreadyReleased = releasedSet.has(entry.id);
              const isAlreadyInForm = importedSet.has(entry.id);
              const disabled = isAlreadyReleased || isAlreadyInForm;
              return (
                <tr key={entry.id} className={disabled ? 'is-locked' : undefined}>
                  <td>
                    <input
                      type="checkbox"
                      checked={!disabled && selectedSet.has(entry.id)}
                      disabled={disabled}
                      onChange={() => onToggleEntry?.(entry.id)}
                      aria-label={`Select entry ${entry.id}`}
                    />
                  </td>
                  <td>
                    {formatDateDDMMYYYY(
                      isElectronic ? entry.telecastDate : entry.publishDate
                    )}
                  </td>
                  <td>
                    {isElectronic
                      ? `${entry.channelName || '—'} (${formatTime12Hour(entry.telecastTime)})`
                      : `${entry.editionName || '—'} · ${entry.positionName || '—'}`}
                  </td>
                  <td>
                    {isElectronic
                      ? `${entry.spotName || '—'} (${entry.durationSeconds}s)`
                      : `${entry.width}×${entry.height} (${entry.totalColumnCM} Col CM)`}
                  </td>
                  <td className="is-num tabular-nums">
                    {formatCurrencyINR(entry.clientValue)}
                  </td>
                  <td className="is-num tabular-nums">
                    {formatCurrencyINR(
                      isElectronic ? entry.mediaCompanyValue : entry.publisherValue
                    )}
                  </td>
                  <td>
                    {isAlreadyReleased ? (
                      <span className="ui-entry-selector__status is-locked">
                        <Lock size={12} /> Already Released
                      </span>
                    ) : isAlreadyInForm ? (
                      <span className="ui-entry-selector__status is-queued">
                        Imported in RO
                      </span>
                    ) : (
                      <span className="ui-entry-selector__status is-open">Eligible</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </FormSection>
  );
}

export default OrderEntrySelector;
