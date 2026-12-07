import { DocumentPreviewModal } from './documents';

/**
 * Canonical Internal Supplier Bill Record document shared across Preview, Print & PDF Download.
 * Strictly never masquerades as the vendor's original tax invoice and omits Client Rates / Agency Margins.
 */
export function SupplierBillDocument({
  isOpen = false,
  bill = null,
  company = null,
  onClose,
}) {
  if (!isOpen || !bill) return null;
  const docType = bill.mediaType === 'Electronic' ? 'channel-bill' : 'publisher-bill';

  return (
    <DocumentPreviewModal
      isOpen={isOpen}
      onClose={onClose}
      documentType={docType}
      documentId={bill.id}
      companyId={bill.companyId || company?.id || 'KCPL'}
      rawRecord={bill}
    />
  );
}

export default SupplierBillDocument;
