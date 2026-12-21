import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import EmptyState from './EmptyState';
import ROStatusBadge from './ROStatusBadge';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatCurrencyINR } from '../utils/formatters';
import './OrderSelectionModal.css';

export function OrderSelectionModal({
  isOpen,
  mediaType = 'Print',
  orders = [],
  selectedOrderId = '',
  onSelectOrder,
  onClose,
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.clientName.toLowerCase().includes(q) ||
        o.supplierName.toLowerCase().includes(q) ||
        o.publicationName.toLowerCase().includes(q)
    );
  }, [orders, query]);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Select Eligible ${mediaType} Media Order Form`}
      size="lg"
    >
      <div className="ui-order-picker">
        <div className="ui-order-picker__search">
          <Search size={15} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by Order Number, Client, Publisher/Media Co., or Publication/Channel..."
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={`No Eligible ${mediaType} Orders Available`}
            description="Only Confirmed or Partially Released orders with unreleased advertisement entries can be converted into a Release Order."
          />
        ) : (
          <div className="ui-order-picker__table-wrap">
            <table className="ui-order-picker__table">
              <thead>
                <tr>
                  <th>Order No</th>
                  <th>Date</th>
                  <th>Client</th>
                  <th>{mediaType === 'Electronic' ? 'Media Co.' : 'Publisher'}</th>
                  <th>{mediaType === 'Electronic' ? 'Channel' : 'Publication'}</th>
                  <th className="is-num">Total</th>
                  <th className="is-num">Released</th>
                  <th className="is-num">Available</th>
                  <th className="is-num">Booking Val</th>
                  <th>Status</th>
                  <th className="is-right">Select</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ord) => {
                  const isSelected = ord.id === selectedOrderId;
                  return (
                    <tr key={ord.id} className={isSelected ? 'is-selected' : undefined}>
                      <td className="is-bold">{ord.orderNumber}</td>
                      <td>{formatDateDDMMYYYY(ord.orderDate)}</td>
                      <td>{ord.clientName}</td>
                      <td>{ord.supplierName}</td>
                      <td>{ord.publicationName}</td>
                      <td className="is-num tabular-nums">{ord.totalEntries}</td>
                      <td className="is-num tabular-nums">{ord.releasedCount}</td>
                      <td className="is-num tabular-nums is-avail">{ord.availableCount}</td>
                      <td className="is-num tabular-nums">
                        {formatCurrencyINR(ord.totalClientValue)}
                      </td>
                      <td>
                        <ROStatusBadge status={ord.status} />
                      </td>
                      <td className="is-right">
                        <Button
                          type="button"
                          variant={isSelected ? 'primary' : 'outline'}
                          size="sm"
                          icon={isSelected ? Check : undefined}
                          onClick={() => {
                            onSelectOrder?.(ord);
                            onClose?.();
                          }}
                        >
                          {isSelected ? 'Selected' : 'Choose'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default OrderSelectionModal;
