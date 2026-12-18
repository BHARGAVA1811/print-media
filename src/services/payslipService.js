import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { amountToIndianWords } from '../utils/clientBillCalculationUtils';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { branchService } from './branchService';

function formatPdfCurrency(amount) {
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${num < 0 ? '-' : ''}Rs. ${formatted}`;
}

export const payslipService = {
  async getPayslips({
    companyId = '',
    branchId = 'ALL',
    departmentId = '',
    employeeId = '',
    year = '',
    month = '',
    status = 'all',
  } = {}) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/payslips', {
        params: { companyId, branchId, departmentId, employeeId, year, month, status },
      });
    }

    const db = mockDataService.getDatabase();
    const empMap = Object.fromEntries((db.executives || []).map((e) => [e.id, e]));
    const rows = [];

    for (const run of db.payrollBatches || []) {
      if (companyId && run.companyId !== companyId) continue;
      if (year && Number(run.year) !== Number(year)) continue;
      if (month && Number(run.month) !== Number(month)) continue;
      if (status !== 'all' && run.status !== status) continue;

      for (const line of run.lines || []) {
        const emp = empMap[line.employeeId] || {};
        if (
          branchId &&
          branchId !== 'ALL' &&
          !branchService.matchesBranchScope(emp.branchId, branchId, companyId || run.companyId)
        ) {
          continue;
        }
        if (departmentId && emp.departmentId !== departmentId) continue;
        if (employeeId && line.employeeId !== employeeId) continue;

        const branchLabel = emp.branchId
          ? branchService.resolveBranchLabel(emp.branchId, companyId || run.companyId)
          : '—';

        rows.push({
          id: `${run.id}__${line.employeeId}`,
          payslipNumber: `PS-${run.runNumber}-${line.employeeCode}`,
          runId: run.id,
          runNumber: run.runNumber,
          year: run.year,
          month: run.month,
          periodLabel: run.periodLabel,
          status: run.status,
          paymentStatus: run.paymentStatus,
          finalizedAt: run.finalizedAt,
          employeeId: line.employeeId,
          employeeCode: line.employeeCode,
          employeeName: line.employeeName,
          departmentName: line.departmentName || emp.departmentName || '—',
          designation: emp.designation || '—',
          branchId: branchLabel,
          branchKey: emp.branchId || '',
          joiningDate: emp.joiningDate || '',
          ...line,
        });
      }
    }

    return mockDelay(
      rows.sort((a, b) => Number(b.year) - Number(a.year) || Number(b.month) - Number(a.month)),
      45
    );
  },

  async getPayslip(payslipId, companyId = '') {
    const all = await this.getPayslips({ companyId });
    return all.find((p) => p.id === payslipId) || null;
  },

  buildPayslipViewModel(payslip, company = null) {
    if (!payslip) return null;
    const isDraft = payslip.status !== 'Finalized';
    return {
      ...payslip,
      isDraft,
      watermarkText: isDraft ? `DRAFT DEMONSTRATION PAYSLIP (${payslip.status})` : 'DEMONSTRATION PAYSLIP',
      companyInfo: {
        initials: company?.initials || 'KC',
        name: company?.name || 'Advertising Agency',
        address: company?.location || '',
      },
      netPayWords: payslip.netPay >= 0 ? amountToIndianWords(payslip.netPay) : 'Negative Net Pay — Under Review',
      generatedDateLabel: formatDateDDMMYYYY(new Date().toISOString().slice(0, 10)),
    };
  },

  async downloadPayslipPdf(payslip, company = null) {
    const model = this.buildPayslipViewModel(payslip, company);
    if (!model) return;
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 64, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(model.companyInfo.name, 32, 26);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    if (model.companyInfo.address) doc.text(model.companyInfo.address, 32, 42);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('PAYSLIP (DEMONSTRATION)', pageW - 32, 26, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(model.periodLabel, pageW - 32, 42, { align: 'right' });

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`${model.employeeName} (${model.employeeCode})`, 32, 86);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `Payslip No: ${model.payslipNumber}  |  Dept: ${model.departmentName}  |  Designation: ${model.designation}`,
      32,
      101
    );
    doc.text(
      `Branch: ${model.branchId}  |  Joined: ${model.joiningDate ? formatDateDDMMYYYY(model.joiningDate) : '-'}  |  Status: ${model.status}`,
      32,
      115
    );
    doc.text(
      `Scheduled Days: ${model.scheduledWorkingDays}  |  Paid Days: ${model.paidDays}  |  Unpaid Days: ${model.unpaidDays}`,
      32,
      129
    );

    const maxRows = Math.max(
      (model.earningsBreakdown || []).length,
      (model.deductionsBreakdown || []).length
    );
    const body = [];
    for (let i = 0; i < maxRows; i += 1) {
      const e = model.earningsBreakdown?.[i];
      const d = model.deductionsBreakdown?.[i];
      body.push([
        e ? e.name : '',
        e ? formatPdfCurrency(e.amount) : '',
        d ? d.name : '',
        d ? formatPdfCurrency(d.amount) : '',
      ]);
    }
    body.push([
      'Gross Earnings',
      formatPdfCurrency(model.grossEarnings),
      'Total Deductions',
      formatPdfCurrency(model.totalDeductions),
    ]);

    autoTable(doc, {
      startY: 146,
      head: [['Earnings Component', 'Amount', 'Deduction Component', 'Amount']],
      body,
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 32, right: 32 },
    });

    const y = (doc.lastAutoTable?.finalY || 220) + 22;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Net Pay: ${formatPdfCurrency(model.netPay)}`, 32, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`In Words: ${model.netPayWords}`, 32, y + 16);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${model.watermarkText}  |  Generated: ${model.generatedDateLabel}  |  System Demonstration Document`,
      32,
      y + 38
    );

    doc.save(`${model.payslipNumber}.pdf`);
  },
};
