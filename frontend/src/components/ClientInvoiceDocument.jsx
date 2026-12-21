import { Download, Printer } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import { DocumentPreviewModal } from './documents';
import { formatCurrencyINR } from '../utils/formatters';
import { invoiceDocumentService } from '../services/invoiceDocumentService';
import './ClientInvoiceDocument.css';

function InvoiceSheetContent({ model }) {
  if (!model) return null;
  const f = model.financials;

  return (
    <article className="ui-cb-doc-sheet">
      {model.watermarkText ? (
        <div
          className={`ui-cb-doc-watermark ${
            model.lifecycleStatus === 'Cancelled' ? 'is-cancelled' : ''
          }`}
        >
          {model.watermarkText}
        </div>
      ) : null}

      <header className="ui-cb-doc-sheet__head">
        <div className="ui-cb-doc-sheet__brand">
          <div className="ui-cb-doc-sheet__logo">{model.companyInfo.initials}</div>
          <div>
            <h2>{model.companyInfo.legalName}</h2>
            <p>
              {[
                model.companyInfo.addressLine,
                model.companyInfo.branchName ? `Branch: ${model.companyInfo.branchName}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {model.companyInfo.gstin ? <p>GSTIN: {model.companyInfo.gstin}</p> : null}
          </div>
        </div>

        <div className="ui-cb-doc-sheet__title-box">
          <span className="ui-cb-doc-sheet__type">{model.documentTitle}</span>
          <small>{model.mediaType} Media Advertising</small>
        </div>
      </header>

      <section className="ui-cb-doc-sheet__meta-grid">
        <div className="ui-cb-doc-sheet__box">
          <h4>Billed To</h4>
          <strong>{model.clientInfo.billingName}</strong>
          {model.clientInfo.address ? <p>{model.clientInfo.address}</p> : null}
          {model.clientInfo.city || model.clientInfo.state ? (
            <p>
              {[model.clientInfo.city, model.clientInfo.state].filter(Boolean).join(', ')}
              {model.clientInfo.stateCode ? ` (State Code: ${model.clientInfo.stateCode})` : ''}
            </p>
          ) : null}
          {model.clientInfo.gstin ? <p>Client GSTIN: {model.clientInfo.gstin}</p> : null}
          {model.clientInfo.mobile || model.clientInfo.email ? (
            <p>
              {[
                model.clientInfo.mobile ? `Mob: ${model.clientInfo.mobile}` : '',
                model.clientInfo.email,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ) : null}
        </div>

        <div className="ui-cb-doc-sheet__box">
          <h4>Invoice Particulars</h4>
          <dl className="ui-cb-doc-sheet__dl">
            <div>
              <dt>Bill Number</dt>
              <dd>{model.billNumber}</dd>
            </div>
            <div>
              <dt>Bill Date</dt>
              <dd>{model.billDateLabel}</dd>
            </div>
            <div>
              <dt>Due Date</dt>
              <dd>{model.dueDateLabel}</dd>
            </div>
            {model.clientInfo.placeOfSupply ? (
              <div>
                <dt>Place of Supply</dt>
                <dd>{model.clientInfo.placeOfSupply}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      </section>

      <div className="ui-cb-doc-sheet__table-wrap">
        <table className="ui-cb-doc-sheet__table">
          <thead>
            <tr>
              {model.columns.map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {model.rows.map((row, idx) => (
              <tr key={row.raw.id || row.raw.releaseOrderEntryId || idx}>
                {row.uiCells.map((val, cIdx) => (
                  <td
                    key={`${idx}-${cIdx}`}
                    className={
                      cIdx >= row.uiCells.length - (model.mediaType === 'Electronic' ? 3 : 4)
                        ? 'is-num tabular-nums'
                        : ''
                    }
                  >
                    {val}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="ui-cb-doc-sheet__bottom">
        <div className="ui-cb-doc-sheet__left-notes">
          <div className="ui-cb-doc-sheet__words">
            <span>Amount Chargeable (In Words)</span>
            <strong>{f.amountInWords}</strong>
          </div>

          <div className="ui-cb-doc-sheet__terms">
            <h5>Payment &amp; Terms</h5>
            <p>1. Please remit payment on or before {model.dueDateLabel} referencing {model.billNumber}.</p>
            <p>2. Tear-sheets / broadcast telecast logs available upon billing verification.</p>
            {model.companyInfo.bankDetails ? (
              <p>Bank: {model.companyInfo.bankDetails}</p>
            ) : null}
          </div>
        </div>

        <div className="ui-cb-doc-sheet__totals">
          <div>
            <span>Advertisement Base Value</span>
            <strong className="tabular-nums">{formatCurrencyINR(f.advertisementBaseValue)}</strong>
          </div>
          <div>
            <span>Extra Charges</span>
            <strong className="tabular-nums">{formatCurrencyINR(f.extraCharges)}</strong>
          </div>
          <div className="is-sub">
            <span>Bill Value</span>
            <strong className="tabular-nums">{formatCurrencyINR(f.billValue)}</strong>
          </div>
          <div>
            <span>Design Charges</span>
            <strong className="tabular-nums">{formatCurrencyINR(f.designCharges)}</strong>
          </div>
          {f.otherCharges > 0 ? (
            <div>
              <span>
                {f.otherChargesDescription ? `Others (${f.otherChargesDescription})` : 'Other Charges'}
              </span>
              <strong className="tabular-nums">{formatCurrencyINR(f.otherCharges)}</strong>
            </div>
          ) : null}
          <div className="is-sub">
            <span>Gross Amount</span>
            <strong className="tabular-nums">{formatCurrencyINR(f.grossAmount)}</strong>
          </div>
          {f.discountAmount > 0 ? (
            <div>
              <span>Discount{f.discountPercentage > 0 ? ` (${f.discountPercentage}%)` : ''}</span>
              <strong className="tabular-nums">-{formatCurrencyINR(f.discountAmount)}</strong>
            </div>
          ) : null}
          <div className="is-sub">
            <span>Taxable Value</span>
            <strong className="tabular-nums">{formatCurrencyINR(f.taxableValue)}</strong>
          </div>
          {f.taxLines.map((tl) => (
            <div key={tl.label}>
              <span>{tl.label}</span>
              <strong className="tabular-nums">{formatCurrencyINR(tl.amount)}</strong>
            </div>
          ))}
          {f.roundOff !== 0 ? (
            <div>
              <span>Round Off</span>
              <strong className="tabular-nums">
                {f.roundOff > 0 ? '+' : ''}
                {formatCurrencyINR(f.roundOff)}
              </strong>
            </div>
          ) : null}
          <div className="is-grand">
            <span>Grand Total</span>
            <strong className="tabular-nums">{formatCurrencyINR(f.grandTotal)}</strong>
          </div>
        </div>
      </section>

      <footer className="ui-cb-doc-sheet__sign">
        <div>
          {model.billDoneBy ? <span>Prepared By: {model.billDoneBy}</span> : null}
        </div>
        <div className="ui-cb-doc-sheet__auth">
          <strong>For {model.companyInfo.legalName}</strong>
          <span>Authorized Signatory</span>
        </div>
      </footer>
    </article>
  );
}

/**
 * Canonical A4 Invoice Document component shared by Invoice Preview, Browser Print,
 * Batch Print, and PDF Download (same view-model).
 */
export function ClientInvoiceDocument({
  isOpen = false,
  bill = null,
  bills = null,
  company = null,
  onClose,
}) {
  const list = Array.isArray(bills) && bills.length > 0 ? bills : bill ? [bill] : [];
  if (!isOpen || list.length === 0) return null;

  const isBatch = list.length > 1;
  if (!isBatch) {
    const single = list[0];
    return (
      <DocumentPreviewModal
        isOpen={isOpen}
        onClose={onClose}
        documentType={single.mediaType === 'Electronic' ? 'electronic-invoice' : 'print-invoice'}
        documentId={single.id}
        companyId={single.companyId || company?.id || 'KCPL'}
        rawRecord={single}
      />
    );
  }
  const models = list.map((b) => invoiceDocumentService.buildCanonicalInvoiceModel(b, company)).filter(Boolean);

  const handlePrint = () => {
    document.body.classList.add('is-cb-doc-printing');
    const cleanup = () => {
      document.body.classList.remove('is-cb-doc-printing');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  const handleDownloadPdf = () => {
    if (isBatch) {
      invoiceDocumentService.downloadBatchInvoicesPdf(list, company);
    } else {
      invoiceDocumentService.downloadInvoicePdf(list[0], company);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isBatch
          ? `Batch Invoice Preview (${list.length} Invoices)`
          : `Client Invoice Preview — ${list[0].billNumber}`
      }
      size="xl"
    >
      <div className="ui-cb-doc-toolbar">
        <span className="ui-cb-doc-toolbar__info">
          Canonical A4 Tax Invoice Layout · Client-facing only (supplier costs &amp; internal margins excluded)
        </span>
        <div className="ui-cb-doc-toolbar__btns">
          <Button type="button" variant="outline" size="sm" icon={Download} onClick={handleDownloadPdf}>
            Download PDF
          </Button>
          <Button type="button" variant="primary" size="sm" icon={Printer} onClick={handlePrint}>
            {isBatch ? `Batch Print (${list.length})` : 'Print Invoice (A4)'}
          </Button>
        </div>
      </div>

      <div id="client-invoice-printable-area" className="ui-cb-doc-stack">
        {models.map((model, idx) => (
          <div
            key={model.billId || idx}
            className={idx < models.length - 1 ? 'ui-cb-doc-pagebreak' : ''}
          >
            <InvoiceSheetContent model={model} />
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default ClientInvoiceDocument;
