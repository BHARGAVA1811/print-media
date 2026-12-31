import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, RefreshCw } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import EmptyState from './EmptyState';
import ROStatusBadge from './ROStatusBadge';
import { printClientBillGatewayService } from '../services/printClientBillGatewayService';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { formatTime12Hour } from '../utils/orderCalculationUtils';
import './EligibleROSelectionModal.css';

export function EligibleROSelectionModal({
  isOpen,
  companyId,
  branchId,
  financialYearId,
  clientId,
  mediaType = 'Print',
  excludeBillId = null,
  alreadySelectedIds = [],
  publications = [],
  editions = [],
  suppliers = [],
  onClose,
  onAddEntries,
}) {
  const isElectronic = mediaType === 'Electronic';

  const [roNumber, setRoNumber] = useState('');
  const [sourceOrderNumber, setSourceOrderNumber] = useState('');
  const [supplierAccountId, setSupplierAccountId] = useState('');
  const [publicationId, setPublicationId] = useState('');
  const [editionId, setEditionId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [checkedIds, setCheckedIds] = useState([]);
  const [reloadTick, setReloadTick] = useState(0);

  const fetchEligible = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isOpen || !companyId || !clientId || !branchId) return undefined;
    let active = true;
    printClientBillGatewayService
      .getEligibleEntries({
        companyId,
        branchId,
        financialYearId,
        clientId,
        mediaType,
        excludeBillId,
        allowPreExecution: false,
        filters: {
          roNumber,
          sourceOrderNumber,
          supplierAccountId,
          publicationId,
          editionId,
          startDate,
          endDate,
        },
      })
      .then((data) => {
        if (!active) return;
        const existingSet = new Set(alreadySelectedIds);
        const available = data.filter((item) => !existingSet.has(item.releaseOrderEntryId));
        setRows(available);
        setCheckedIds([]);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    isOpen,
    companyId,
    branchId,
    financialYearId,
    clientId,
    mediaType,
    excludeBillId,
    alreadySelectedIds,
    roNumber,
    sourceOrderNumber,
    supplierAccountId,
    publicationId,
    editionId,
    startDate,
    endDate,
    reloadTick,
  ]);

  const toggleOne = (entryId) => {
    setCheckedIds((prev) =>
      prev.includes(entryId) ? prev.filter((id) => id !== entryId) : [...prev, entryId]
    );
  };

  const toggleAll = () => {
    if (checkedIds.length === rows.length) {
      setCheckedIds([]);
    } else {
      setCheckedIds(rows.map((r) => r.releaseOrderEntryId));
    }
  };

  const selectedList = useMemo(
    () => rows.filter((r) => checkedIds.includes(r.releaseOrderEntryId)),
    [rows, checkedIds]
  );
  const selectedTotal = useMemo(
    () => selectedList.reduce((s, r) => s + Number(r.lineValue || 0), 0),
    [selectedList]
  );

  const handleConfirmAdd = () => {
    if (selectedList.length === 0) return;
    onAddEntries(selectedList);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Select Eligible ${mediaType} Release Order Entries`}
      size="xl"
    >
      <div className="ui-ro-sel-modal">
        <div className="ui-ro-sel-modal__banner">
          Showing <strong>Issued</strong> {mediaType} RO entries with{' '}
          <strong>{isElectronic ? 'Telecast' : 'Published'}</strong> execution status not yet linked
          to any active Client Bill. Unexecuted entries are excluded by default.
        </div>

        <div className="ui-ro-sel-modal__filters">
          <input
            type="text"
            placeholder="RO Number..."
            value={roNumber}
            onChange={(e) => setRoNumber(e.target.value)}
          />
          <input
            type="text"
            placeholder="Order Form No..."
            value={sourceOrderNumber}
            onChange={(e) => setSourceOrderNumber(e.target.value)}
          />
          <select value={supplierAccountId} onChange={(e) => setSupplierAccountId(e.target.value)}>
            <option value="">All {isElectronic ? 'Media Companies' : 'Publishers'}</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select value={publicationId} onChange={(e) => setPublicationId(e.target.value)}>
            <option value="">All {isElectronic ? 'Channels' : 'Publications'}</option>
            {publications.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select value={editionId} onChange={(e) => setEditionId(e.target.value)}>
            <option value="">All {isElectronic ? 'Programmes' : 'Editions'}</option>
            {editions.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {ed.name}
              </option>
            ))}
          </select>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} title="From Date" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} title="To Date" />
          <Button type="button" variant="outline" size="sm" icon={RefreshCw} onClick={fetchEligible}>
            Filter
          </Button>
        </div>

        {loading ? (
          <div className="ui-ro-sel-modal__loading">Loading eligible Release Order entries...</div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No Eligible Unbilled Entries Found"
            description={`No active unbilled ${isElectronic ? 'Telecast' : 'Published'} ${mediaType} RO entries match the selected Client, Branch, and filters.`}
          />
        ) : (
          <div className="ui-ro-sel-modal__table-wrap">
            <table className="ui-ro-sel-modal__table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}>
                    <input
                      type="checkbox"
                      checked={rows.length > 0 && checkedIds.length === rows.length}
                      onChange={toggleAll}
                      aria-label="Select All Eligible Entries"
                    />
                  </th>
                  <th>RO Number</th>
                  {!isElectronic ? <th>Order Form</th> : null}
                  <th>{isElectronic ? 'Telecast Date' : 'Publish Date'}</th>
                  {!isElectronic ? <th>Publisher</th> : null}
                  <th>{isElectronic ? 'Channel' : 'Publication'}</th>
                  <th>{isElectronic ? 'Programme' : 'Edition'}</th>
                  {isElectronic ? (
                    <>
                      <th>Time Slot</th>
                      <th>Spot / Dur</th>
                      <th>Rate Basis</th>
                      <th className="is-num">Rate</th>
                      <th className="is-num">Adv. Value</th>
                    </>
                  ) : (
                    <>
                      <th>Position</th>
                      <th>Adv. Size</th>
                      <th className="is-num">Base Value</th>
                      <th className="is-num">Extra</th>
                    </>
                  )}
                  <th className="is-num">Design</th>
                  <th className="is-num">Client Value</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const checked = checkedIds.includes(row.releaseOrderEntryId);
                  return (
                    <tr key={row.releaseOrderEntryId} className={checked ? 'is-selected' : ''}>
                      <td>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOne(row.releaseOrderEntryId)}
                          aria-label={`Select ${row.releaseOrderNumber}`}
                        />
                      </td>
                      <td>
                        <strong>{row.releaseOrderNumber}</strong>
                        <div>
                          <ROStatusBadge status={row.executionStatus} />
                        </div>
                      </td>
                      {!isElectronic ? <td>{row.sourceOrderNumber || 'Direct'}</td> : null}
                      <td>{formatDateDDMMYYYY(row.executionDate)}</td>
                      {!isElectronic ? <td>{row.supplierName}</td> : null}
                      <td>{row.publicationOrChannelSnapshot}</td>
                      <td>{row.editionOrProgrammeSnapshot}</td>
                      {isElectronic ? (
                        <>
                          <td>
                            {row.timeFrom && row.timeTo
                              ? `${formatTime12Hour(row.timeFrom)} - ${formatTime12Hour(row.timeTo)}`
                              : '—'}
                          </td>
                          <td>
                            {row.positionOrSpotSnapshot} · {row.duration}s
                          </td>
                          <td>{row.rateBasis}</td>
                          <td className="is-num tabular-nums">{formatCurrencyINR(row.rate)}</td>
                          <td className="is-num tabular-nums">
                            {formatCurrencyINR(row.advertisementBaseValue)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td>{row.positionOrSpotSnapshot}</td>
                          <td>{row.advertisementDimensions}</td>
                          <td className="is-num tabular-nums">
                            {formatCurrencyINR(row.advertisementBaseValue)}
                          </td>
                          <td className="is-num tabular-nums">
                            {formatCurrencyINR(row.extraCharges)}
                          </td>
                        </>
                      )}
                      <td className="is-num tabular-nums">{formatCurrencyINR(row.designCharges)}</td>
                      <td className="is-num tabular-nums">
                        <strong>{formatCurrencyINR(row.lineValue)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="ui-ro-sel-modal__footer">
          <div className="ui-ro-sel-modal__summary">
            <button
              type="button"
              className="ui-ro-sel-modal__selall"
              disabled={rows.length === 0}
              onClick={toggleAll}
            >
              <CheckSquare size={14} />
              <span>{checkedIds.length === rows.length && rows.length > 0 ? 'Unselect All' : 'Select All Eligible Entries'}</span>
            </button>
            <span>
              Selected: <strong>{selectedList.length}</strong> entry(ies) ·{' '}
              <strong className="tabular-nums">{formatCurrencyINR(selectedTotal)}</strong>
            </span>
          </div>

          <div className="ui-ro-sel-modal__actions">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={selectedList.length === 0}
              onClick={handleConfirmAdd}
            >
              Add Selected Entries ({selectedList.length})
            </Button>
          </div>
        </footer>
      </div>
    </Modal>
  );
}

export default EligibleROSelectionModal;
