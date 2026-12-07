import { cleanDocText, joinNonEmpty } from '../../../utils/documents/documentFormattingUtils';
import './DocumentFooter.css';

export function DocumentFooter({
  company = {},
  status = '',
  headerFooterSettings = {},
  pageLabel = '',
}) {
  const showMsg = headerFooterSettings.showFooterMessage !== false;
  const showPage = headerFooterSettings.showPageNumbers !== false;
  const contactText = joinNonEmpty([
    company.phone ? `Tel: ${company.phone}` : '',
    company.email,
    company.website,
  ], ' · ');

  return (
    <footer className="ui-doc-footer ui-doc-keep-together">
      <div className="ui-doc-footer__left">
        {showMsg && cleanDocText(headerFooterSettings.footerMessage) && (
          <p className="ui-doc-footer__msg">{headerFooterSettings.footerMessage}</p>
        )}
        {contactText && <p className="ui-doc-footer__contact">{contactText}</p>}
      </div>
      <div className="ui-doc-footer__right">
        {status && <span>Status: {status}</span>}
        {showPage && pageLabel && <span>{pageLabel}</span>}
      </div>
    </footer>
  );
}

export default DocumentFooter;
