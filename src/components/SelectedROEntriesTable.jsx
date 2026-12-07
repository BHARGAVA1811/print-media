import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import Button from './Button';
import EmptyState from './EmptyState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { formatTime12Hour } from '../utils/orderCalculationUtils';
import './SelectedROEntriesTable.css';

export function SelectedROEntriesTable({
  mediaType = 'Print',
  entries = [],
  readOnly = false,
  canOpenSelector = false,
  onOpenSelector,
  onRemoveEntry,
  onViewSourceRO,
}) {
  const isElectronic = mediaType === 'Electronic';

  return (
    <section className="ui-cb-entries-card">
      <div className="ui-cb-entries-card__head">
        <div>
          <h3>Selected Release Order Advertisement Entries</h3>
          <p>
            Totals recalculate automatically whenever entries are added or removed. Imported RO
            rates stay read-only to preserve agreement integrity.
          </p>
        </div>

        {!readOnly ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Plus}
            disabled={!canOpenSelector}
            onClick={onOpenSelector}
          >
            {entries.length > 0 ? 'Add More Release Orders' : 'Fetch / Select Release Orders'}
          </Button>
        ) : null}
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title="No Release Order Entries Selected"
          description={
            canOpenSelector
              ? `Click "Fetch / Select Release Orders" above to pull eligible ${isElectronic ? 'Telecast' : 'Published'} RO entries for this client.`
              : 'Select a valid Branch and Client first, then fetch eligible executed Release Order entries.'
          }
        />
      ) : (
        <div className="ui-cb-entries-scroll">
          <table className="ui-cb-entries-table">
            <thead>
              {isElectronic ? (
                <tr>
                  <th>#</th>
                  <th>RO Number</th>
                  <th>Telecast Date</th>
                  <th>Channel &amp; Programme</th>
                  <th>Time Slot</th>
                  <th>Spot / Dur</th>
                  <th>Rate Basis</th>
                  <th className="is-num">Rate</th>
                  <th className="is-num">Adv. Value</th>
                  <th className="is-num">Design</th>
                  <th className="is-num">Total</th>
                  <th className="is-actions">Actions</th>
                </tr>
              ) : (
                <tr>
                  <th>#</th>
                  <th>RO Number</th>
                  <th>Publish Date</th>
                  <th>Publication</th>
                  <th>Edition</th>
                  <th>Position</th>
                  <th>Size</th>
                  <th className="is-num">Rate</th>
                  <th className="is-num">Adv. Amount</th>
                  <th className="is-num">Extra Charges</th>
                  <th className="is-num">Design Charges</th>
                  <th className="is-num">Total</th>
                  <th className="is-actions">Actions</th>
                </tr>
              )}
            </thead>
            <tbody>
              {entries.map((entry, idx) => (
                <tr key={entry.releaseOrderEntryId || entry.id || idx}>
                  <td>{idx + 1}</td>
                  <td>
                    <button
                      type="button"
                      className="ui-cb-ro-link"
                      disabled={!entry.releaseOrderId}
                      onClick={() => onViewSourceRO?.(entry.releaseOrderId)}
                    >
                      <span>{entry.releaseOrderNumber || '—'}</span>
                      {entry.releaseOrderId ? <ExternalLink size={12} /> : null}
                    </button>
                  </td>
                  <td>{formatDateDDMMYYYY(entry.executionDate)}</td>
                  {isElectronic ? (
                    <>
                      <td>
                        <strong>{entry.publicationOrChannelSnapshot}</strong>
                        <div className="ui-cb-subcell">{entry.editionOrProgrammeSnapshot}</div>
                      </td>
                      <td>
                        {entry.timeFrom && entry.timeTo
                          ? `${formatTime12Hour(entry.timeFrom)} – ${formatTime12Hour(entry.timeTo)}${entry.isNextDay ? ' (+1d)' : ''}`
                          : '—'}
                      </td>
                      <td>
                        {entry.positionOrSpotSnapshot} · {entry.duration || 0}s
                      </td>
                      <td>{entry.rateBasis || 'Per 10 Seconds'}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(entry.rate)}</td>
                      <td className="is-num tabular-nums">
                        {formatCurrencyINR(entry.advertisementBaseValue)}
                      </td>
                      <td className="is-num tabular-nums">
                        {formatCurrencyINR(entry.designCharges)}
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{entry.publicationOrChannelSnapshot}</td>
                      <td>{entry.editionOrProgrammeSnapshot}</td>
                      <td>{entry.positionOrSpotSnapshot}</td>
                      <td>{entry.advertisementDimensions}</td>
                      <td className="is-num tabular-nums">{formatCurrencyINR(entry.rate)}</td>
                      <td className="is-num tabular-nums">
                        {formatCurrencyINR(entry.advertisementBaseValue)}
                      </td>
                      <td className="is-num tabular-nums">
                        {formatCurrencyINR(entry.extraCharges)}
                      </td>
                      <td className="is-num tabular-nums">
                        {formatCurrencyINR(entry.designCharges)}
                      </td>
                    </>
                  )}
                  <td className="is-num tabular-nums">
                    <strong>{formatCurrencyINR(entry.lineValue)}</strong>
                  </td>
                  <td className="is-actions">
                    <div className="ui-cb-entry-actions">
                      {entry.releaseOrderId ? (
                        <button
                          type="button"
                          className="ui-cb-icon-btn"
                          title="View Source Release Order"
                          onClick={() => onViewSourceRO?.(entry.releaseOrderId)}
                        >
                          <ExternalLink size={14} />
                        </button>
                      ) : null}
                      {!readOnly ? (
                        <button
                          type="button"
                          className="ui-cb-icon-btn is-danger"
                          title="Remove from Invoice (source RO remains intact)"
                          onClick={() => onRemoveEntry?.(entry.releaseOrderEntryId || entry.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default SelectedROEntriesTable;
