import { formatCurrencyINR } from '../../utils/formatters';
import './SalaryBreakdown.css';

export function SalaryBreakdown({
  earnings = [],
  deductions = [],
  grossAmount = 0,
  totalDeductions = 0,
  netPay = 0,
}) {
  return (
    <div className="ui-pay-breakdown">
      <div className="ui-pay-breakdown__cols">
        <div className="ui-pay-breakdown__panel">
          <h4>Earnings</h4>
          <table>
            <tbody>
              {earnings.map((item) => (
                <tr key={item.code}>
                  <td>{item.name}</td>
                  <td className="ui-pay-breakdown__amt">
                    {formatCurrencyINR(item.amount ?? item.monthlyAmount ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Gross Earnings</th>
                <th className="ui-pay-breakdown__amt">{formatCurrencyINR(grossAmount)}</th>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="ui-pay-breakdown__panel">
          <h4>Deductions</h4>
          <table>
            <tbody>
              {deductions.map((item) => (
                <tr key={item.code}>
                  <td>{item.name}</td>
                  <td className="ui-pay-breakdown__amt">
                    {formatCurrencyINR(item.amount ?? item.monthlyAmount ?? 0)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Total Deductions</th>
                <th className="ui-pay-breakdown__amt">{formatCurrencyINR(totalDeductions)}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="ui-pay-breakdown__net">
        <span>Calculated Net Pay (Demo)</span>
        <strong className={netPay < 0 ? 'ui-pay-breakdown__neg' : ''}>
          {formatCurrencyINR(netPay)}
        </strong>
      </div>
    </div>
  );
}

export default SalaryBreakdown;
