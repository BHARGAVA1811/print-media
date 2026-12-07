import { cleanDocText } from '../../../utils/documents/documentFormattingUtils';
import { validateSafeImageDataUrl } from '../../../utils/documents/documentValidationUtils';
import './SignatureSection.css';

export function SignatureSection({
  companyName = '',
  preparedBy = '',
  authorizedSignatoryLabel = 'Authorized Signatory',
  receivedByLabel = '',
  signatureDataUrl = '',
  showSignatureImage = false,
  showAuthorizedSignatory = true,
}) {
  if (!showAuthorizedSignatory && !preparedBy && !receivedByLabel) return null;
  const safeSig = showSignatureImage ? validateSafeImageDataUrl(signatureDataUrl) : '';

  return (
    <div className="ui-doc-sig ui-doc-keep-together">
      {preparedBy ? (
        <div className="ui-doc-sig__slot">
          <div className="ui-doc-sig__spacer" />
          <strong>{cleanDocText(preparedBy)}</strong>
          <span>Prepared By</span>
        </div>
      ) : null}

      {receivedByLabel ? (
        <div className="ui-doc-sig__slot">
          <div className="ui-doc-sig__spacer" />
          <strong>&nbsp;</strong>
          <span>{receivedByLabel}</span>
        </div>
      ) : null}

      {showAuthorizedSignatory ? (
        <div className="ui-doc-sig__slot ui-doc-sig__slot--auth">
          <small>For {cleanDocText(companyName, 'Company')}</small>
          {safeSig ? (
            <img src={safeSig} alt="Authorized Signatory" className="ui-doc-sig__img" />
          ) : (
            <div className="ui-doc-sig__spacer" />
          )}
          <span>{cleanDocText(authorizedSignatoryLabel, 'Authorized Signatory')}</span>
        </div>
      ) : null}
    </div>
  );
}

export default SignatureSection;
