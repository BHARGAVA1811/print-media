import { formatCurrencyINR } from '../../utils/formatters';
import './AccountBalanceCard.css';

export function AccountBalanceCard({
  label = 'Current Account Balance',
  accountName = '',
  balance = 0,
  drCr = 'Dr',
  warning = '',
}) {
  return (
    <div className={`ui-acc-bal-card ${warning ? 'ui-acc-bal-card--warn' : ''}`}>
      <div className="ui-acc-bal-card__top">
        <span>{label}</span>
        {accountName && <b>{accountName}</b>}
      </div>
      <div className="ui-acc-bal-card__val">
        <strong>{formatCurrencyINR(balance)}</strong>
        <span className={`ui-acc-bal-card__tag ui-acc-bal-card__tag--${drCr.toLowerCase()}`}>
          {drCr}
        </span>
      </div>
      {warning && <p className="ui-acc-bal-card__warn">{warning}</p>}
    </div>
  );
}

export default AccountBalanceCard;
