import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, RefreshCw } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import EmptyState from './EmptyState';
import SupplierBillStatusBadge from './SupplierBillStatusBadge';
import { publisherBillGatewayService } from '../services/publisherBillGatewayService';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import { formatTime12Hour } from '../utils/orderCalculationUtils';
import './SupplierROSelectionModal.css';

export function SupplierROSelectionModal({
  isOpen,
  companyId,
  branchId,
  financialYearId,
  supplierId,
  clientId = '',
  mediaType = 'Print',
  excludeBillId = null,
  alreadySelectedIds = [],
  clients = [],
  publications = [],
  editions = [],
  onClose,
  onAddEntries,
}) {
  const isElectronic = mediaType === 'Electronic';

  const [roNumber, setRoNumber] = useState('');
  const [sourceOrderNumber, setSourceOrderNumber] = useState('');
  const [modalClientId, setModalClientId] = useState('');
  const [publicationId, setPublicationId] = useState('');
  const [editionId, setEditionId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [checkedIds, setCheckedIds] = useState([]);
  const [reloadTick, setReloadTick] = useState(0);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isOpen || !companyId || !supplierId || !branchId) return undefined;
    let active = true;
    publisherBillGatewayService
      .getEligibleEntries({
        companyId,
        branchId,
        financialYearId,
        supplierId,
        clientId: modalClientId || clientId,
        mediaType,
        excludeBillId,
        allowPreExecution: false,
        filters: {
          roNumber,
          sourceOrderNumber,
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
    supplierId,
    clientId,
    modalClientId,
    mediaType,
    excludeBillId,
    alreadySelectedIds,
    roNumber,
    sourceOrderNumber,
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
    if (checkedIds.length === rows.length) setCheckedIds([]);
    else setCheckedIds(rows.map((r) => r.releaseOrderEntryId));
  };

  const selectedList = useMemo(
    () => rows.filter((r) => checkedIds.includes(r.releaseOrderEntryId)),
    [rows, checkedIds]
  );
  const selectedExpectedTotal = useMemo(
    () => selectedList.reduce((s, r) => s + Number(r.expectedSupplierCost || 0), 0),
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
      title={`Select Eligible ${isElectronic ? 'Electronic Telecast' : 'Print Media'} Release Order Entries`}
      size="xl"
    >
      <div className="ui-sro-modal">
        <div className="ui-sro-modal__banner">
          Fetching active Issued RO entries with{' '}
          <strong>{isElectronic ? 'Telecast' : 'Published'}</strong> execution status matching this{' '}
          {isElectronic ? 'Media Company' : 'Publisher'} and Branch. Uses historical agreed{' '}
          <strong>Expected Supplier Cost</strong> (Client selling rates are never used).
        </div>

        <div className="ui-sro-modal__filters">
          <input
            type="text"
            placeholder="RO Number..."
            value={roNumber}
            onChange={(e) => setRoNumber(e.target.value)}
          />
          {!isElectronic ? (
            <input
              type="text"
              placeholder="Order Form No..."
              value={sourceOrderNumber}
              onChange={(e) => setSourceOrderNumber(e.target.value)}
            />
          ) : null}
          <select value={modalClientId} onChange={(e) => setModalClientId(e.target.value)}>
            <option value="">{clientId ? 'Header Client Filter Active' : 'All Clients'}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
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
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <Button type="button" variant="outline" size="sm" icon={RefreshCw} onClick={triggerReload}>
            Refresh
          </Button>
        </div>

        {loading ? (
          <div className="ui-sro-modal__loading">Loading eligible Release Order entries...</div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No Eligible Supplier Billing Entries"
            description={`No unbilled ${isElectronic ? 'Telecast' : 'Published'} RO entries match this ${isElectronic ? 'Media Company' : 'Publisher'} and Branch.`}
          />
        ) : (
          <div className="ui-sro-modal__table-wrap">
            <table className="ui-sro-modal__table">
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
                  <th>Client</th>
                  <th>{isElectronic ? 'Channel' : 'Publication'}</th>
                  <th>{isElectronic ? 'Programme' : 'Edition'}</th>
                  <th>{isElectronic ? 'Telecast Date' : 'Publish Date'}</th>
                  {isElectronic ? (
                    <>
                      <th>Time From – To</th>
                      <th>Spot / Dur</th>
                      <th>Rate Basis</th>
                      <th className="is-num">Media Co. Rate</th>
                    </>
                  ) : (
                    <>
                      <th>Adv. Size</th>
                      <th>Position</th>
                      <th className="is-num">Pub. Rate</th>
                    </>
                  )}
                  <th className="is-num">Expected Cost</th>
                  <th>Supplier Billing</th>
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
                        />
                      </td>
                      <td>
                        <strong>{row.releaseOrderNumber}</strong>
                      </td>
                      <td>{row.clientName}</td>
                      <td>{isElectronic ? row.channelSnapshot : row.publicationSnapshot}</td>
                      <td>{isElectronic ? row.programmeSnapshot : row.editionSnapshot}</td>
                      <td>{formatDateDDMMYYYY(row.executionDate)}</td>
                      {isElectronic ? (
                        <>
                          <td>
                            {row.timeFrom && row.timeTo
                              ? `${formatTime12Hour(row.timeFrom)} - ${formatTime12Hour(row.timeTo)}`
                              : '—'}
                          </td>
                          <td>
                            {row.positionSnapshot} · {row.duration}s
                          </td>
                          <td>{row.rateBasis}</td>
                          <td className="is-num tabular-nums">
                            {formatCurrencyINR(row.expectedSupplierRate)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td>{row.advertisementSize}</td>
                          <td>{row.positionSnapshot}</td>
                          <td className="is-num tabular-nums">
                            {formatCurrencyINR(row.expectedSupplierRate)}
                          </td>
                        </>
                      )}
                      <td className="is-num tabular-nums">
                        <strong>{formatCurrencyINR(row.expectedSupplierCost)}</strong>
                      </td>
                      <td>
                        <SupplierBillStatusBadge status={row.publisherBillingStatus} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="ui-sro-modal__footer">
          <div className="ui-sro-modal__summary">
            <button
              type="button"
              className="ui-sro-modal__selall"
              disabled={rows.length === 0}
              onClick={toggleAll}
            >
              <CheckSquare size={14} />
              <span>{checkedIds.length === rows.length && rows.length > 0 ? 'Unselect All' : 'Select All'}</span>
            </button>
            <span>
              Selected: <strong>{selectedList.length}</strong> entry(ies) · Expected Cost:{' '}
              <strong className="tabular-nums">{formatCurrencyINR(selectedExpectedTotal)}</strong>
            </span>
          </div>

          <div className="ui-sro-modal__actions">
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

export default SupplierROSelectionModal;
