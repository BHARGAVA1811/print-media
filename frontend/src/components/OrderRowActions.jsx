import { useEffect, useRef, useState } from 'react';
import { Ban, Copy, Edit3, Eye, MoreVertical, Printer, Trash2 } from 'lucide-react';
import './OrderRowActions.css';

export function OrderRowActions({
  order,
  onView,
  onEdit,
  onPrint,
  onDuplicate,
  onCancel,
  onDeleteDraft,
  canEditAction = true,
  canDuplicateAction = true,
  canCancelAction = true,
  canDeleteAction = true,
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const docNumber = order.roNumber || order.orderNumber || 'record';
  const lifecycle = order.lifecycleStatus || order.status;
  const isDraft = lifecycle === 'Draft';
  const isCancelled = lifecycle === 'Cancelled';
  const isProtected = Boolean(order.hasReleaseOrders || order.hasExecutedOrBilledEntries);

  const canEdit = canEditAction && !isCancelled;
  const canDuplicate = canDuplicateAction;
  const canCancel = canCancelAction && !isCancelled && !isProtected;
  const canDelete = canDeleteAction && isDraft && !isProtected;

  return (
    <div
      className="ui-order-row-actions"
      ref={menuRef}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="ui-order-row-actions__btn"
        title="View Details"
        aria-label={`View ${docNumber}`}
        onClick={() => onView?.(order)}
      >
        <Eye size={15} />
      </button>

      <button
        type="button"
        className="ui-order-row-actions__btn"
        title={canEdit ? 'Edit' : 'Cancelled records cannot be edited'}
        aria-label={`Edit ${docNumber}`}
        disabled={!canEdit}
        onClick={() => onEdit?.(order)}
      >
        <Edit3 size={15} />
      </button>

      {onPrint ? (
        <button
          type="button"
          className="ui-order-row-actions__btn"
          title="Preview / Print Document"
          aria-label={`Print ${docNumber}`}
          onClick={() => onPrint(order)}
        >
          <Printer size={15} />
        </button>
      ) : null}

      <div className="ui-order-row-actions__menu-wrap">
        <button
          type="button"
          className="ui-order-row-actions__btn"
          title="More actions"
          aria-label={`More actions for ${docNumber}`}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <MoreVertical size={15} />
        </button>

        {open ? (
          <div className="ui-order-row-actions__menu" role="menu">
            <button
              type="button"
              className="ui-order-row-actions__item"
              role="menuitem"
              disabled={!canDuplicate}
              onClick={() => {
                setOpen(false);
                onDuplicate?.(order);
              }}
            >
              <Copy size={14} />
              <span>{order.roNumber ? 'Duplicate as Draft' : 'Duplicate Order'}</span>
            </button>

            <button
              type="button"
              className="ui-order-row-actions__item is-warn"
              role="menuitem"
              disabled={!canCancel}
              title={
                isProtected
                  ? 'Protected by active downstream execution or Release Orders'
                  : undefined
              }
              onClick={() => {
                setOpen(false);
                onCancel?.(order);
              }}
            >
              <Ban size={14} />
              <span>{order.roNumber ? 'Cancel RO' : 'Cancel Order'}</span>
            </button>

            <button
              type="button"
              className="ui-order-row-actions__item is-danger"
              role="menuitem"
              disabled={!canDelete}
              title={!canDelete ? 'Only unreferenced Drafts can be deleted' : undefined}
              onClick={() => {
                setOpen(false);
                onDeleteDraft?.(order);
              }}
            >
              <Trash2 size={14} />
              <span>Delete Draft</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default OrderRowActions;
