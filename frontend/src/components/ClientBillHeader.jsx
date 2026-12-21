import ClientBillStatusBadge from './ClientBillStatusBadge';
import './ClientBillHeader.css';

export function ClientBillHeader({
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
    <header className="ui-cb-header">
      <div className="ui-cb-header__main">
        <div className="ui-cb-header__title-row">
          <h1>{title}</h1>
          <span className={`ui-cb-header__media ${mediaType === 'Electronic' ? 'is-elec' : ''}`}>
            {mediaType} Media
          </span>
          {lifecycleStatus ? <ClientBillStatusBadge status={lifecycleStatus} /> : null}
          {paymentStatus && lifecycleStatus === 'Issued' ? (
            <ClientBillStatusBadge
              status={paymentStatus}
              isOverdue={isOverdue}
              overdueDays={overdueDays}
            />
          ) : null}
          {docPage ? <span className="ui-cb-header__doc">{docPage}</span> : null}
        </div>
        {subtitle ? <p className="ui-cb-header__sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="ui-cb-header__actions">{actions}</div> : null}
    </header>
  );
}

export default ClientBillHeader;
