import SupplierBillStatusBadge from './SupplierBillStatusBadge';
import './SupplierBillHeader.css';

export function SupplierBillHeader({
  title,
  subtitle = '',
  mediaType = 'Print',
  lifecycleStatus = '',
  paymentStatus = '',
  isOverdue = false,
  overdueDays = 0,
  docPage = '',
  actions = null,
}) {
  return (
    <header className="ui-sb-header">
      <div className="ui-sb-header__main">
        <div className="ui-sb-header__title-row">
          <h1>{title}</h1>
          <span className={`ui-sb-header__media ${mediaType === 'Electronic' ? 'is-elec' : ''}`}>
            {mediaType === 'Electronic' ? 'Channel / Electronic' : 'Publisher / Print'}
          </span>
          {lifecycleStatus ? <SupplierBillStatusBadge status={lifecycleStatus} /> : null}
          {paymentStatus && lifecycleStatus === 'Recorded' ? (
            <SupplierBillStatusBadge
              status={paymentStatus}
              isOverdue={isOverdue}
              overdueDays={overdueDays}
            />
          ) : null}
          {docPage ? <span className="ui-sb-header__doc">{docPage}</span> : null}
        </div>
        {subtitle ? <p className="ui-sb-header__sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="ui-sb-header__actions">{actions}</div> : null}
    </header>
  );
}

export default SupplierBillHeader;
