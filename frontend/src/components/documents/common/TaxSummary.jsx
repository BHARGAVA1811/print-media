import { formatDocCurrency } from '../../../utils/documents/documentFormattingUtils';
import './TaxSummary.css';

export function TaxSummary({ items = [] }) {
  if (!items.length) return null;

  return (
    <div className="ui-doc-tax-sum ui-doc-keep-together">
      <h4>Tax Breakdown</h4>
      <table className="ui-doc-tax-sum__table">
        <thead>
          <tr>
            <th>Component</th>
            <th className="ui-doc-num">Taxable</th>
            <th className="ui-doc-num">CGST</th>
            <th className="ui-doc-num">SGST</th>
            <th className="ui-doc-num">IGST</th>
            <th className="ui-doc-num">Total Tax</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={i}>
              <td>{item.label}</td>
              <td className="ui-doc-num">{formatDocCurrency(item.taxableValue)}</td>
              <td className="ui-doc-num">{formatDocCurrency(item.cgst)}</td>
              <td className="ui-doc-num">{formatDocCurrency(item.sgst)}</td>
              <td className="ui-doc-num">{formatDocCurrency(item.igst)}</td>
              <td className="ui-doc-num">{formatDocCurrency(item.totalTax)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default TaxSummary;
