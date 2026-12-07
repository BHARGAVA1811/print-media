import { Copy, Edit2, Lock, Trash2 } from 'lucide-react';
import EmptyState from './EmptyState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { formatTime12Hour } from '../utils/orderCalculationUtils';
import './AdvertisementEntriesTable.css';

export function AdvertisementEntriesTable({
  mediaType = 'Print',
  entries = [],
  lockedEntryIds = [],
  hasOrderLevelRos = false,
  readOnly = false,
  onEditEntry,
  onDuplicateEntry,
  onRemoveEntry,
  resolveMasterName,
}) {
  const isElectronic = mediaType === 'Electronic';
  const lockedSet = new Set(lockedEntryIds || []);

  if (!entries.length) {
    return (
      <div className="ui-ad-entries__empty">
        <EmptyState
          title={isElectronic ? 'No Telecast Entries Added' : 'No Publication Entries Added'}
          description={
            isElectronic
              ? 'Use the Telecast Details builder above and click "Add Telecast Entry" to add spots.'
              : 'Use the Publication Details builder above and click "Add Publication Entry" to schedule dates and editions.'
          }
        />
      </div>
    );
  }

  return (
    <div className="ui-ad-entries">
      <div className="ui-ad-entries__scroll">
        <table className="ui-ad-entries__table">
          <thead>
            {isElectronic ? (
              <tr>
                <th>#</th>
                <th>Telecast Date</th>
                <th>Telecast Time</th>
                <th>Channel</th>
                <th>Spot</th>
                <th>Category</th>
                <th className="is-num">Duration</th>
                <th>Rate Basis</th>
                <th className="is-num">Rate</th>
                <th className="is-num">Design</th>
                <th className="is-num">Client Value</th>
                <th className="is-num">Media Co. Value</th>
                {!readOnly && <th className="is-actions">Actions</th>}
              </tr>
            ) : (
              <tr>
                <th>#</th>
                <th>Publish Date</th>
                <th>Edition</th>
                <th>Position</th>
                <th>Language</th>
                <th className="is-num">Size (W × H)</th>
                <th className="is-num">Total Col CM</th>
                <th className="is-num">Client Rate</th>
                <th className="is-num">Extra Amt</th>
                <th className="is-num">Design</th>
                <th className="is-num">Client Value</th>
                <th className="is-num">Publisher Value</th>
                {!readOnly && <th className="is-actions">Actions</th>}
              </tr>
            )}
          </thead>
          <tbody>
            {entries.map((entry, idx) => {
              const isLocked = lockedSet.has(entry.id) || (hasOrderLevelRos && entries.length === 1);
              return isElectronic ? (
                <tr key={entry.id || idx}>
                  <td className="tabular-nums">{idx + 1}</td>
                  <td>{formatDateDDMMYYYY(entry.telecastDate)}</td>
                  <td>{formatTime12Hour(entry.telecastTime)}</td>
                  <td>
                    {resolveMasterName?.('channel', entry.channelId) || entry.channelName || '—'}
                  </td>
                  <td>{resolveMasterName?.('spot', entry.spotId) || entry.spotName || '—'}</td>
                  <td>{entry.category || '—'}</td>
                  <td className="is-num tabular-nums">{entry.durationSeconds}s</td>
                  <td>{entry.clientRateBasis}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(entry.clientRate)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(entry.designCharges)}</td>
                  <td className="is-num is-bold tabular-nums">
                    {formatCurrencyINR(entry.clientValue)}
                  </td>
                  <td className="is-num tabular-nums">
                    {formatCurrencyINR(entry.mediaCompanyValue)}
                  </td>
                  {!readOnly && (
                    <td className="is-actions">
                      <div className="ui-ad-entries__row-actions">
                        {isLocked && (
                          <span
                            className="ui-ad-entries__lock"
                            title="Protected by Release Order"
                          >
                            <Lock size={13} />
                          </span>
                        )}
                        <button
                          type="button"
                          className="ui-ad-entries__icon-btn"
                          title="Edit entry"
                          onClick={() => onEditEntry?.(entry, idx)}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="ui-ad-entries__icon-btn"
                          title="Duplicate entry"
                          onClick={() => onDuplicateEntry?.(entry)}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          className="ui-ad-entries__icon-btn is-danger"
                          title={isLocked ? 'Linked to Release Order' : 'Remove entry'}
                          disabled={isLocked}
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
                  <td>{formatDateDDMMYYYY(entry.publishDate)}</td>
                  <td>
                    {resolveMasterName?.('edition', entry.editionId) || entry.editionName || '—'}
                  </td>
                  <td>
                    {resolveMasterName?.('position', entry.positionId) || entry.positionName || '—'}
                  </td>
                  <td>
                    {resolveMasterName?.('language', entry.languageId) || entry.languageName || '—'}
                  </td>
                  <td className="is-num tabular-nums">
                    {entry.width} × {entry.height}
                  </td>
                  <td className="is-num tabular-nums">{entry.totalColumnCM}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(entry.clientRate)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(entry.extraAmount)}</td>
                  <td className="is-num tabular-nums">{formatCurrencyINR(entry.designCharges)}</td>
                  <td className="is-num is-bold tabular-nums">
                    {formatCurrencyINR(entry.clientValue)}
                  </td>
                  <td className="is-num tabular-nums">
                    {formatCurrencyINR(entry.publisherValue)}
                  </td>
                  {!readOnly && (
                    <td className="is-actions">
                      <div className="ui-ad-entries__row-actions">
                        {isLocked && (
                          <span
                            className="ui-ad-entries__lock"
                            title="Protected by Release Order"
                          >
                            <Lock size={13} />
                          </span>
                        )}
                        <button
                          type="button"
                          className="ui-ad-entries__icon-btn"
                          title="Edit entry"
                          onClick={() => onEditEntry?.(entry, idx)}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="ui-ad-entries__icon-btn"
                          title="Duplicate entry"
                          onClick={() => onDuplicateEntry?.(entry)}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          className="ui-ad-entries__icon-btn is-danger"
                          title={isLocked ? 'Linked to Release Order' : 'Remove entry'}
                          disabled={isLocked}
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

export default AdvertisementEntriesTable;
