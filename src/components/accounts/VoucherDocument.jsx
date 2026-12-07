import { VoucherTemplateDocument } from '../documents/vouchers/VoucherDocument';

export function VoucherDocument({ voucher, company }) {
  if (!voucher) return null;

  return (
    <VoucherTemplateDocument
      voucher={voucher}
      companyId={voucher.companyId || company?.id || 'KCPL'}
    />
  );
}

export default VoucherDocument;
