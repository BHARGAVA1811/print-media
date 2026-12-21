import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import Button from './Button';
import EmptyState from './EmptyState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { formatTime12Hour } from '../utils/orderCalculationUtils';
import { roundCurrency } from '../utils/clientBillCalculationUtils';
import './SupplierBillEntriesTable.css';

export function SupplierBillEntriesTable({
  mediaType = 'Print',
  entries = [],
  readOnly = false,
  canSelectRO = false,
  onOpenSelector,
  onUpdateEntryCost,
  onRemoveEntry,
  onViewSourceRO,
}) {
  const isElectronic = mediaType === 'Electronic';

  return (
    <section className="ui-sb-entries-card">
      <div className="ui-sb-entries-card__head">
        <div>
          <h3>
            Selected {isElectronic ? 'Electronic Telecast' : 'Print Media'} Release Order Entries
          </h3>
          <p>
            Expected Cost comes from the historic Release Order and remains read-only. Enter Actual
            Supplier Cost from the vendor bill; differences require a variance reason.
          </p>
        </div>

        {!readOnly ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Plus}
            disabled={!canSelectRO}
            onClick={onOpenSelector}
          >
            {entries.length > 0
              ? 'Add More Release Orders'
              : isElectronic
                ? 'Select Telecast Entries'
                : 'Select Release Orders'}
          </Button>
        ) : null}
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title="No Release Order Entries Selected"
          description={
            canSelectRO
              ? `Click "${isElectronic ? 'Select Telecast Entries' : 'Select Release Orders'}" to pull eligible unrecorded ${isElectronic ? 'Telecast' : 'Published'} RO entries.`
              : `Select a valid Branch and ${isElectronic ? 'Media Company' : 'Publisher'} first to inspect eligible RO entries.`
          }
        />
      ) : (
        <div className="ui-sb-entries-scroll">
          <table className="ui-sb-entries-table">
            <thead>
              <tr>
                <th>#</th>
                <th>RO Number</th>
                <th>Client</th>
                <th>{isElectronic ? 'Channel & Programme' : 'Publication & Edition'}</th>
                <th>{isElectronic ? 'Telecast Date' : 'Publish Date'}</th>
                <th>{isElectronic ? 'Slot / Dur' : 'Adv. Size'}</th>
                <th className="is-num">{isElectronic ? 'Media Co. Rate' : 'Pub. Rate'}</th>
                <th className="is-num">Expected Cost</th>
                <th className="is-num">Actual Supplier Cost</th>
                <th className="is-num">Difference</th>
                <th>Variance Reason</th>
                <th className="is-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, idx) => {
                const expected = Number(entry.expectedSupplierCost || 0);
                const actual = Number(entry.actualSupplierCost ?? expected);
                const diff = roundCurrency(actual - expected);
                const hasDiff = Math.abs(diff) > 0.01;

                return (
                  <tr key={entry.releaseOrderEntryId || entry.id || idx}>
                    <td>{idx + 1}</td>
                    <td>
                      <button
                        type="button"
                        className="ui-sb-ro-link"
                        disabled={!entry.releaseOrderId}
                        onClick={() => onViewSourceRO?.(entry.releaseOrderId)}
                      >
                        <span>{entry.releaseOrderNumber || '—'}</span>
                        {entry.releaseOrderId ? <ExternalLink size={12} /> : null}
                      </button>
                    </td>
                    <td>{entry.clientName || entry.clientId || '—'}</td>
                    <td>
                      <strong>
                        {isElectronic ? entry.channelSnapshot : entry.publicationSnapshot}
                      </strong>
                      <div className="ui-sb-subcell">
                        {isElectronic ? entry.programmeSnapshot : entry.editionSnapshot}
                      </div>
                    </td>
                    <td>{formatDateDDMMYYYY(entry.executionDate)}</td>
                    <td>
                      {isElectronic ? (
                        <>
                          {entry.timeFrom && entry.timeTo
                            ? `${formatTime12Hour(entry.timeFrom)} - ${formatTime12Hour(entry.timeTo)}`
                            : '—'}
                          <div className="ui-sb-subcell">{entry.duration || 0}s ({entry.rateBasis})</div>
                        </>
                      ) : (
                        entry.advertisementSize || '—'
                      )}
                    </td>
                    <td className="is-num tabular-nums">
                      {formatCurrencyINR(entry.expectedSupplierRate)}
                    </td>
                    <td className="is-num tabular-nums">
                      {formatCurrencyINR(expected)}
                    </td>
                    <td className="is-num">
                      {readOnly ? (
                        <strong className="tabular-nums">{formatCurrencyINR(actual)}</strong>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="ui-sb-cost-input tabular-nums"
                          value={entry.actualSupplierCost}
                          onChange={(e) =>
                            onUpdateEntryCost?.(
                              entry.releaseOrderEntryId || entry.id,
                              'actualSupplierCost',
                              e.target.value
                            )
                          }
                        />
                      )}
                    </td>
                    <td className="is-num tabular-nums">
                      <span
                        className={`ui-sb-diff ${
                          diff > 0.01 ? 'is-up' : diff < -0.01 ? 'is-down' : ''
                        }`}
                      >
                        {diff > 0 ? '+' : ''}
                        {formatCurrencyINR(diff)}
                      </span>
                    </td>
                    <td>
                      {readOnly ? (
                        <span className="ui-sb-subcell">{entry.varianceReason || '—'}</span>
                      ) : (
                        <input
                          type="text"
                          className={`ui-sb-reason-input ${hasDiff && !String(entry.varianceReason || '').trim() ? 'is-missing' : ''}`}
                          placeholder={hasDiff ? 'Reason required...' : 'Optional note'}
                          value={entry.varianceReason || ''}
                          onChange={(e) =>
                            onUpdateEntryCost?.(
                              entry.releaseOrderEntryId || entry.id,
                              'varianceReason',
                              e.target.value
                            )
                          }
                        />
                      )}
                    </td>
                    <td className="is-actions">
                      <div className="ui-sb-entry-acts">
                        {entry.releaseOrderId ? (
                          <button
                            type="button"
                            className="ui-sb-icon-btn"
                            title="View Source RO"
                            onClick={() => onViewSourceRO?.(entry.releaseOrderId)}
                          >
                            <ExternalLink size={14} />
                          </button>
                        ) : null}
                        {!readOnly ? (
                          <button
                            type="button"
                            className="ui-sb-icon-btn is-danger"
                            title="Remove from Draft (source RO remains intact)"
                            onClick={() => onRemoveEntry?.(entry.releaseOrderEntryId || entry.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default SupplierBillEntriesTable;
