import { Copy, Edit2, Lock, Trash2 } from 'lucide-react';
import EmptyState from './EmptyState';
import ROStatusBadge from './ROStatusBadge';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { formatTime12Hour } from '../utils/orderCalculationUtils';
import './ROAdvertisementTable.css';

export function ROAdvertisementTable({
  mediaType = 'Print',
  entries = [],
  readOnly = false,
  onEditEntry,
  onDuplicateEntry,
  onRemoveEntry,
  resolveMasterName,
}) {
  const isElectronic = mediaType === 'Electronic';

  if (!entries.length) {
    return (
      <div className="ui-ro-entries__empty">
        <EmptyState
          title={isElectronic ? 'No Telecast Entries in RO' : 'No Publication Entries in RO'}
          description="Import eligible entries from an Order Form or add entries using the builder above."
        />
      </div>
    );
  }

  return (
    <div className="ui-ro-entries">
      <div className="ui-ro-entries__scroll">
        <table className="ui-ro-entries__table">
          <thead>
            {isElectronic ? (
              <tr>
                <th>#</th>
                <th>Source</th>
                <th>Telecast Date</th>
                <th>Time From</th>
                <th>Time To</th>
                <th>Channel</th>
                <th>Spot</th>
                <th>Category</th>
                <th className="is-num">Dur (C / MC)</th>
                <th className="is-num">Client Rate</th>
                <th className="is-num">Client Value</th>
                <th className="is-num">Media Co. Value</th>
                <th>Execution</th>
                {!readOnly && <th className="is-actions">Actions</th>}
              </tr>
            ) : (
              <tr>
                <th>#</th>
                <th>Source</th>
                <th>Publish Date</th>
                <th>Edition</th>
                <th>Position</th>
                <th>Language</th>
                <th className="is-num">Client Size</th>
                <th className="is-num">Pub. Size / CM</th>
                <th className="is-num">Client Col CM</th>
                <th className="is-num">Client Rate</th>
                <th className="is-num">Client Value</th>
                <th className="is-num">Pub. Rate</th>
                <th className="is-num">Publisher Value</th>
                <th>Execution</th>
                {!readOnly && <th className="is-actions">Actions</th>}
              </tr>
            )}
          </thead>
          <tbody>
            {entries.map((entry, idx) => {
              const isExecutedOrBilled =
                entry.executionStatus === 'Published' ||
                entry.executionStatus === 'Telecast' ||
                entry.billingStatus === 'Billed to Client' ||
                Boolean(entry.clientBillId);

              const hasSourceOrder = Boolean(entry.sourceOrderEntryId);
              const pubSizeText =
                Number(entry.publisherWidth) > 0 && Number(entry.publisherHeight) > 0
                  ? `${entry.publisherWidth}×${entry.publisherHeight} (${entry.publisherColumnCM})`
                  : `${entry.publisherColumnCM || 0} CM`;

              return isElectronic ? (
                <tr key={entry.id || idx}>
                  <td className="tabular-nums">{idx + 1}</td>
                  <td>
                    <span className={`ui-ro-entries__src ${hasSourceOrder ? 'is-order' : ''}`}>
                      {hasSourceOrder ? 'Order Entry' : 'Direct'}
                    </span>
                  </td>
                  <td>{formatDateDDMMYYYY(entry.telecastDate)}</td>
                  <td>{formatTime12Hour(entry.telecastTimeFrom)}</td>
                  <td>
                    {formatTime12Hour(entry.telecastTimeTo)}
                    {entry.isNextDay ? ' (+1d)' : ''}
                  </td>
                  <td>{resolveMasterName?.('channel', entry.channelId) || entry.channelName || '—'}</td>
                  <td>{resolveMasterName?.('spot', entry.spotId) || entry.spotName || '—'}</td>
                  <td>{entry.category || '—'}</td>
                  <td className="is-num tabular-nums">
                    {entry.durationSeconds}s / {entry.mediaCompanyDurationSeconds}s
                  </td>
                  <td className="is-num tabular-nums">
                    {formatCurrencyINR(entry.clientRate)}
                    <span className="ui-ro-entries__sub">{entry.clientRateBasis}</span>
                  </td>
                  <td className="is-num is-bold tabular-nums">
                    {formatCurrencyINR(entry.clientValue)}
                  </td>
                  <td className="is-num tabular-nums">
                    {formatCurrencyINR(entry.mediaCompanyValue)}
                  </td>
                  <td>
                    <ROStatusBadge status={entry.executionStatus || 'Pending'} />
                  </td>
                  {!readOnly && (
                    <td className="is-actions">
                      <div className="ui-ro-entries__row-actions">
                        {isExecutedOrBilled && (
                          <span className="ui-ro-entries__lock" title="Executed/Billed entry">
                            <Lock size={13} />
                          </span>
                        )}
                        <button
                          type="button"
                          className="ui-ro-entries__icon-btn"
                          title="Edit entry"
                          disabled={isExecutedOrBilled}
                          onClick={() => onEditEntry?.(entry)}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="ui-ro-entries__icon-btn"
                          title={
                            hasSourceOrder
                              ? 'Imported Order Form entries cannot be duplicated across ROs'
                              : 'Duplicate direct entry'
                          }
                          disabled={hasSourceOrder}
                          onClick={() => onDuplicateEntry?.(entry)}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          className="ui-ro-entries__icon-btn is-danger"
                          title={isExecutedOrBilled ? 'Protected entry' : 'Remove entry'}
                          disabled={isExecutedOrBilled}
                          onClick={() => onRemoveEntry?.(entry)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ) : (
                <tr key={entry.id || idx}>
                  <td className="tabular-nums">{idx + 1}</td>
                  <td>
                    <span className={`ui-ro-entries__src ${hasSourceOrder ? 'is-order' : ''}`}>
                      {hasSourceOrder ? 'Order Entry' : 'Direct'}
                    </span>
                  </td>
                  <td>{formatDateDDMMYYYY(entry.publishDate)}</td>
                  <td>{resolveMasterName?.('edition', entry.editionId) || entry.editionName || '—'}</td>
                  <td>{resolveMasterName?.('position', entry.positionId) || entry.positionName || '—'}</td>
                  <td>{resolveMasterName?.('language', entry.languageId) || entry.languageName || '—'}</td>
                  <td className="is-num tabular-nums">
                    {entry.width}×{entry.height}
                  </td>
                  <td className="is-num tabular-nums">{pubSizeText}</td>
                  <td className="is-num tabular-nums">{entry.totalColumnCM}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(entry.clientRate)}</td>
                  <td className="is-num is-bold tabular-nums">
                    {formatCurrencyINR(entry.clientValue)}
                  </td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(entry.publisherRate)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(entry.publisherValue)}</td>
                  <td>
                    <ROStatusBadge status={entry.executionStatus || 'Pending'} />
                  </td>
                  {!readOnly && (
                    <td className="is-actions">
                      <div className="ui-ro-entries__row-actions">
                        {isExecutedOrBilled && (
                          <span className="ui-ro-entries__lock" title="Executed/Billed entry">
                            <Lock size={13} />
                          </span>
                        )}
                        <button
                          type="button"
                          className="ui-ro-entries__icon-btn"
                          title="Edit entry"
                          disabled={isExecutedOrBilled}
                          onClick={() => onEditEntry?.(entry)}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="ui-ro-entries__icon-btn"
                          title={
                            hasSourceOrder
                              ? 'Imported Order Form entries cannot be duplicated across ROs'
                              : 'Duplicate direct entry'
                          }
                          disabled={hasSourceOrder}
                          onClick={() => onDuplicateEntry?.(entry)}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          className="ui-ro-entries__icon-btn is-danger"
                          title={isExecutedOrBilled ? 'Protected entry' : 'Remove entry'}
                          disabled={isExecutedOrBilled}
                          onClick={() => onRemoveEntry?.(entry)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ROAdvertisementTable;
