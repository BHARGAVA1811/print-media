import { cleanDocText } from '../../../utils/documents/documentFormattingUtils';
import './BankDetails.css';

export function BankDetails({ bank }) {
  if (!bank) return null;
  const hasAny =
    cleanDocText(bank.bankName) ||
    cleanDocText(bank.accountNumber) ||
    cleanDocText(bank.ifsc);
  if (!hasAny) return null;

  return (
    <div className="ui-doc-bank ui-doc-keep-together">
      <h4>Bank Remittance Details</h4>
      <dl className="ui-doc-bank__dl">
        {cleanDocText(bank.bankName) && (
          <div>
            <dt>Bank</dt>
            <dd>{bank.bankName}</dd>
          </div>
        )}
        {cleanDocText(bank.accountName) && (
          <div>
            <dt>Account Name</dt>
            <dd>{bank.accountName}</dd>
          </div>
        )}
        {cleanDocText(bank.accountNumber) && (
          <div>
            <dt>Account No</dt>
            <dd className="ui-doc-mono">{bank.accountNumber}</dd>
          </div>
        )}
        {cleanDocText(bank.ifsc) && (
          <div>
            <dt>IFSC</dt>
            <dd className="ui-doc-mono">{bank.ifsc}</dd>
          </div>
        )}
        {cleanDocText(bank.branch) && (
          <div>
            <dt>Branch</dt>
            <dd>{bank.branch}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

export default BankDetails;
