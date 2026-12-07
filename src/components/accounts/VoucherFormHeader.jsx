import { List, Star } from 'lucide-react';
import Button from '../Button';
import { VoucherStatusBadge } from './VoucherStatusBadge';
import './VoucherFormHeader.css';

export function VoucherFormHeader({
  title,
  subtitle,
  voucherNumber = 'DRAFT',
  status = 'Draft',
  isFavorited = false,
  onToggleFavorite,
  onGoToList,
}) {
  return (
    <div className="ui-acc-vform-header">
      <div>
        <div className="ui-acc-vform-header__title-row">
          <h1>{title}</h1>
          <span className="ui-acc-vform-header__num">{voucherNumber}</span>
          <VoucherStatusBadge status={status} />
        </div>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="ui-acc-vform-header__actions">
        {onToggleFavorite && (
          <Button variant="outline" icon={Star} onClick={onToggleFavorite}>
            {isFavorited ? 'Favorited' : 'Add To Favorites'}
          </Button>
        )}
        {onGoToList && (
          <Button variant="outline" icon={List} onClick={onGoToList}>
            Go To List
          </Button>
        )}
      </div>
    </div>
  );
}

export default VoucherFormHeader;
