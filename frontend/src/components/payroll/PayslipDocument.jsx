import { formatCurrencyINR } from '../../utils/formatters';
import { SalaryBreakdown } from './SalaryBreakdown';
import './PayslipDocument.css';

export function PayslipDocument({ viewModel }) {
  if (!viewModel) return null;

  return (
    <div className="ui-pay-payslip">
      <div className="ui-pay-payslip__watermark">{viewModel.watermarkText}</div>
      <div className="ui-pay-payslip__header">
        <div>
          <h2>{viewModel.companyInfo?.name || 'Print Media Agency'}</h2>
          <p>{viewModel.companyInfo?.address || 'Registered Office'}</p>
        </div>
        <div className="ui-pay-payslip__meta">
          <strong>PAYSLIP — {viewModel.periodLabel}</strong>
          <span>Payslip #: {viewModel.payslipNumber}</span>
          <span>Run: {viewModel.runNumber} • {viewModel.status}</span>
        </div>
      </div>

      <div className="ui-pay-payslip__emp-grid">
        <div>
          <span>Employee Name</span>
          <strong>{viewModel.employeeName}</strong>
        </div>
        <div>
          <span>Employee Code</span>
          <strong>{viewModel.employeeCode}</strong>
        </div>
        <div>
          <span>Department</span>
          <strong>{viewModel.departmentName}</strong>
        </div>
        <div>
          <span>Designation</span>
          <strong>{viewModel.designation}</strong>
        </div>
        <div>
          <span>Scheduled Working Days</span>
          <strong>{viewModel.scheduledWorkingDays}</strong>
        </div>
        <div>
          <span>Paid / Unpaid Days</span>
          <strong>
            {viewModel.paidDays} / {viewModel.unpaidDays}
          </strong>
        </div>
      </div>

      <SalaryBreakdown
        earnings={viewModel.earningsBreakdown || []}
        deductions={viewModel.deductionsBreakdown || []}
        grossAmount={viewModel.grossEarnings}
        totalDeductions={viewModel.totalDeductions}
        netPay={viewModel.netPay}
      />

      <div className="ui-pay-payslip__footer">
        <div>
          <span>Amount in Words</span>
          <strong>{viewModel.netPayWords}</strong>
        </div>
        <div className="ui-pay-payslip__note">
          Gross Monthly Reference: {formatCurrencyINR(viewModel.grossMonthlySalary)} • Demonstration Salary Statement (Not an accounting payment voucher)
        </div>
      </div>
    </div>
  );
}

export default PayslipDocument;
