import { ArrowDownCircle, ArrowUpCircle, Landmark, List, Plus, Wallet } from 'lucide-react';
import Button from '../Button';
import { formatCurrencyINR } from '../../utils/formatters';
import './VoucherTypeCard.css';

const ICON_BY_TYPE = {
  'Cash Receipt': ArrowDownCircle,
  'Bank Deposit': Landmark,
  'Cash Payment': ArrowUpCircle,
  'Bank Payment': Wallet,
};

export function VoucherTypeCard({
  voucherType,
  description,
  count = 0,
  postedAmount = 0,
  onCreateNew,
  onViewList,
}) {
  const Icon = ICON_BY_TYPE[voucherType] || Wallet;

  return (
    <div className="ui-acc-vtype-card">
      <div className="ui-acc-vtype-card__head">
        <span className="ui-acc-vtype-card__icon" aria-hidden="true">
          <Icon size={20} />
        </span>
        <div>
          <h3>{voucherType}</h3>
          <p>{description}</p>
        </div>
      </div>

      <div className="ui-acc-vtype-card__stats">
        <div>
          <span>Transactions</span>
          <strong>{count}</strong>
        </div>
        <div>
          <span>Posted Volume</span>
          <strong>{formatCurrencyINR(postedAmount)}</strong>
        </div>
      </div>

      <div className="ui-acc-vtype-card__actions">
        <Button size="sm" variant="primary" icon={Plus} onClick={onCreateNew}>
          Create New
        </Button>
        <Button size="sm" variant="outline" icon={List} onClick={onViewList}>
          View List
        </Button>
      </div>
    </div>
  );
}

export default VoucherTypeCard;
