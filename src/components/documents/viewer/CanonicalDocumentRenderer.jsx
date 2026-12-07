import { formatDocCurrency } from '../../../utils/documents/documentFormattingUtils';
import { DocumentPage } from '../common/DocumentPage';
import { DocumentStatusWatermark } from '../common/DocumentStatusWatermark';
import { DocumentHeader } from '../common/DocumentHeader';
import { PartyDetails } from '../common/PartyDetails';
import { DocumentMetadata } from '../common/DocumentMetadata';
import { DocumentTable } from '../common/DocumentTable';
import { TaxSummary } from '../common/TaxSummary';
import { DocumentTotals } from '../common/DocumentTotals';
import { AmountInWords } from '../common/AmountInWords';
import { BankDetails } from '../common/BankDetails';
import { TermsAndConditions } from '../common/TermsAndConditions';
import { SignatureSection } from '../common/SignatureSection';
import { DocumentFooter } from '../common/DocumentFooter';
import './CanonicalDocumentRenderer.css';

export function CanonicalDocumentRenderer({
  document: docModel,
  settings = {},
  templateId = 'corporate-blue',
  paperSize = '',
  orientation = '',
  pageLabel = 'Page 1',
}) {
  if (!docModel) return null;

  const effPaperSize = paperSize || docModel.recommendedPaperSize || settings.page?.paperSize || 'A4';
  const effOrientation = orientation || docModel.recommendedOrientation || settings.page?.orientation || 'portrait';
  const marginsMm = settings.page?.marginsMm || { top: 12, right: 12, bottom: 12, left: 12 };
  const hf = settings.headerFooter || {};
  const branding = settings.branding || {};

  return (
    <DocumentPage
      templateId={templateId}
      paperSize={effPaperSize}
      orientation={effOrientation}
      marginsMm={marginsMm}
      primaryColor={branding.primaryColor}
      secondaryColor={branding.secondaryColor}
    >
      <DocumentStatusWatermark text={docModel.watermarkText} status={docModel.status} />

      <DocumentHeader
        company={docModel.companySnapshot}
        branchLabel={docModel.branchLabel}
        title={docModel.title}
        subtitle={docModel.subtitle}
        documentNumber={docModel.documentNumber}
        documentDate={docModel.documentDate}
        status={docModel.status}
        headerFooterSettings={hf}
      />

      {docModel.disclaimer && (
        <div className="ui-doc-canonical__disclaimer">{docModel.disclaimer}</div>
      )}

      {Array.isArray(docModel.warnings) && docModel.warnings.length > 0 && (
        <div className="ui-doc-canonical__warn">
          {docModel.warnings.map((w, idx) => (
            <p key={idx}>{w.message || w}</p>
          ))}
        </div>
      )}

      {(docModel.partyDetails || (docModel.metadata && docModel.metadata.length > 0)) && (
        <div
          className={`ui-doc-canonical__top-grid ${
            !docModel.partyDetails ? 'ui-doc-canonical__top-grid--single' : ''
          }`}
        >
          {docModel.partyDetails && <PartyDetails party={docModel.partyDetails} />}
          {docModel.metadata?.length > 0 && (
            <DocumentMetadata title="Document Details" items={docModel.metadata} />
          )}
        </div>
      )}

      {docModel.table && (
        <DocumentTable
          columns={docModel.table.columns}
          rows={docModel.table.rows}
          totalsRow={docModel.table.totalsRow}
          emptyMessage={docModel.table.emptyMessage}
        />
      )}

      <TaxSummary items={docModel.taxSummary || []} />

      {((docModel.financialSummary && docModel.financialSummary.length > 0) ||
        docModel.amountInWords ||
        docModel.bankDetails) && (
        <div className="ui-doc-canonical__summary-grid ui-doc-keep-together">
          <div className="ui-doc-canonical__summary-left">
            <AmountInWords text={docModel.amountInWords} />
            <BankDetails bank={docModel.bankDetails} />
          </div>
          <div className="ui-doc-canonical__summary-right">
            <DocumentTotals items={docModel.financialSummary || []} />
          </div>
        </div>
      )}

      {docModel.narration && (
        <div className="ui-doc-canonical__narration ui-doc-keep-together">
          <strong>Remarks / Narration:</strong> {docModel.narration}
        </div>
      )}

      {Array.isArray(docModel.journalEntries) && docModel.journalEntries.length > 0 && (
        <div className="ui-doc-canonical__je ui-doc-keep-together">
          <h4>Internal Double-Entry Ledger Lines</h4>
          <table>
            <thead>
              <tr>
                <th>Account</th>
                <th className="ui-doc-num">Debit (Dr)</th>
                <th className="ui-doc-num">Credit (Cr)</th>
              </tr>
            </thead>
            <tbody>
              {docModel.journalEntries.map((je, i) => (
                <tr key={je.id || i}>
                  <td>{je.accountName}</td>
                  <td className="ui-doc-num">
                    {je.debitAmount > 0 ? formatDocCurrency(je.debitAmount) : '—'}
                  </td>
                  <td className="ui-doc-num">
                    {je.creditAmount > 0 ? formatDocCurrency(je.creditAmount) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="ui-doc-canonical__bottom ui-doc-keep-together">
        <TermsAndConditions items={docModel.notesAndTerms || []} />
        <SignatureSection
          companyName={docModel.companySnapshot?.name}
          preparedBy={docModel.signatures?.preparedBy}
          authorizedSignatoryLabel={docModel.signatures?.authorizedSignatoryLabel}
          receivedByLabel={docModel.signatures?.receivedByLabel}
          signatureDataUrl={branding.signatureDataUrl}
          showSignatureImage={docModel.signatures?.showSignatureImage}
          showAuthorizedSignatory={hf.showAuthorizedSignatory !== false}
        />
      </div>

      <DocumentFooter
        company={docModel.companySnapshot}
        status={docModel.status}
        headerFooterSettings={hf}
        pageLabel={pageLabel}
      />
    </DocumentPage>
  );
}

export default CanonicalDocumentRenderer;
