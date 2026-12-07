import { cleanDocText, formatDocDate, joinNonEmpty } from '../../../utils/documents/documentFormattingUtils';
import { validateSafeImageDataUrl } from '../../../utils/documents/documentValidationUtils';
import './DocumentHeader.css';

export function DocumentHeader({
  company = {},
  branchLabel = '',
  title = '',
  subtitle = '',
  documentNumber = '',
  documentDate = '',
  status = '',
  headerFooterSettings = {},
}) {
  const showLogo = headerFooterSettings.showLogo !== false;
  const showAddress = headerFooterSettings.showCompanyAddress !== false;
  const showContact = headerFooterSettings.showContactDetails !== false;
  const safeLogo = showLogo ? validateSafeImageDataUrl(company.logoDataUrl) : '';

  const addressLine = joinNonEmpty([
    showAddress ? company.address : '',
    branchLabel ? `Branch: ${branchLabel}` : '',
  ], ' · ');

  const contactLine = showContact
    ? joinNonEmpty([
        company.phone ? `Ph: ${company.phone}` : '',
        company.email,
        company.website,
      ], ' · ')
    : '';

  const statusLow = String(status || '').toLowerCase();

  return (
    <header className="ui-doc-header">
      <div className="ui-doc-header__brand">
        {safeLogo ? (
          <img
            src={safeLogo}
            alt={`${cleanDocText(company.name, 'Company')} Logo`}
            className="ui-doc-header__logo-img"
          />
        ) : (
          <div className="ui-doc-header__logo-initials">
            {cleanDocText(company.initials, 'PM')}
          </div>
        )}

        <div className="ui-doc-header__company-info">
          <h2>{cleanDocText(company.name, 'Agency Entity')}</h2>
          {cleanDocText(company.tradingName) && (
            <p className="ui-doc-header__trading">Trading As: {company.tradingName}</p>
          )}
          {addressLine && <p>{addressLine}</p>}
          {(company.gstin || company.pan) && (
            <p className="ui-doc-mono">
              {joinNonEmpty([
                company.gstin ? `GSTIN: ${company.gstin}` : '',
                company.pan ? `PAN: ${company.pan}` : '',
              ], ' · ')}
            </p>
          )}
          {contactLine && <p>{contactLine}</p>}
        </div>
      </div>

      <div className="ui-doc-header__title-block">
        <span className="ui-doc-header__title-tag">{cleanDocText(title, 'DOCUMENT')}</span>
        {cleanDocText(subtitle) && <small className="ui-doc-header__sub">{subtitle}</small>}
        <div className="ui-doc-header__ref-row">
          <span>Ref #</span>
          <strong className="ui-doc-mono">{cleanDocText(documentNumber)}</strong>
        </div>
        {documentDate && (
          <div className="ui-doc-header__ref-row">
            <span>Date</span>
            <strong>{formatDocDate(documentDate)}</strong>
          </div>
        )}
        {status && (
          <span
            className={`ui-doc-header__status ${
              statusLow.includes('cancel') || statusLow.includes('revers')
                ? 'is-danger'
                : statusLow.includes('draft')
                  ? 'is-draft'
                  : 'is-ok'
            }`}
          >
            {status}
          </span>
        )}
      </div>
    </header>
  );
}

export default DocumentHeader;
