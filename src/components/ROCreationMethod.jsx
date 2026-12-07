import { FileCheck2, FilePlus2, Info, Search } from 'lucide-react';
import Button from './Button';
import ROStatusBadge from './ROStatusBadge';
import './ROCreationMethod.css';

export function ROCreationMethod({
  sourceType = 'ORDER_FORM',
  selectedOrder = null,
  locked = false,
  onSelectMethod,
  onOpenOrderPicker,
}) {
  return (
    <section className="ui-ro-method">
      <div className="ui-ro-method__header">
        <div>
          <h3 className="ui-ro-method__title">Release Order Creation Source</h3>
          <p className="ui-ro-method__subtitle">
            Choose to convert eligible entries from an approved Order Form (recommended) or prepare a Direct RO.
          </p>
        </div>
        {selectedOrder ? (
          <div className="ui-ro-method__selected-pill">
            <span>Linked Order:</span>
            <strong>{selectedOrder.orderNumber}</strong>
            <ROStatusBadge status={selectedOrder.status} />
          </div>
        ) : null}
      </div>

      <div className="ui-ro-method__cards">
        <button
          type="button"
          className={`ui-ro-method__card ${sourceType === 'ORDER_FORM' ? 'is-active' : ''}`}
          disabled={locked}
          onClick={() => onSelectMethod?.('ORDER_FORM')}
        >
          <div className="ui-ro-method__card-head">
            <FileCheck2 size={18} />
            <strong>Method A — From Order Form</strong>
            <span className="ui-ro-method__tag">Recommended</span>
          </div>
          <p>
            Fetch verified client, supplier, campaign, attachment, and eligible unreleased entries
            without mutating the booking Order Form.
          </p>
        </button>

        <button
          type="button"
          className={`ui-ro-method__card ${sourceType === 'DIRECT' ? 'is-active' : ''}`}
          disabled={locked}
          onClick={() => onSelectMethod?.('DIRECT')}
        >
          <div className="ui-ro-method__card-head">
            <FilePlus2 size={18} />
            <strong>Method B — Direct RO Entry</strong>
            <span className="ui-ro-method__tag is-demo">Configurable Demo</span>
          </div>
          <p>
            Create a standalone Release Order directly from active master data without generating an
            Order Form record.
          </p>
        </button>
      </div>

      {sourceType === 'ORDER_FORM' && !locked ? (
        <div className="ui-ro-method__picker-bar">
          <div className="ui-ro-method__picker-info">
            <Info size={15} />
            <span>
              {selectedOrder
                ? `Showing eligible entries from ${selectedOrder.orderNumber} (${selectedOrder.clientName}).`
                : 'Select an eligible Confirmed or Partially Released Order Form to import entries.'}
            </span>
          </div>
          <Button type="button" variant="primary" size="sm" icon={Search} onClick={onOpenOrderPicker}>
            {selectedOrder ? 'Switch Order Form' : 'Select Order Form'}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

export default ROCreationMethod;
