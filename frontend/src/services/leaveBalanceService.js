import apiClient, { USE_MOCK_API, mockDelay } from './apiClient';
import { mockDataService } from './mockDataService';
import { triggerCsvDownload } from './clientBillReportService';
import { calculateLeaveLedgerBalance } from '../utils/leaveCalculationUtils';
import { getPayrollTodayISO } from '../utils/payrollDateUtils';
import { loadPdfEngine } from '../utils/documents/pdfLoader';
import { formatDateDDMMYYYY } from '../utils/dateUtils';

export const leaveBalanceService = {
  async getLeaveLedger({
    companyId,
    employeeId = '',
    leaveTypeCode = '',
    policyPeriod = '',
    asOnDate = getPayrollTodayISO(),
  }) {
    if (!USE_MOCK_API) {
      return apiClient.get('/payroll/leave/ledger', {
        params: { companyId, employeeId, leaveTypeCode, policyPeriod, asOnDate },
      });
    }
    const db = mockDataService.getDatabase();
    const rows = (db.leaveLedger || [])
      .filter((tx) => !companyId || tx.companyId === companyId)
      .filter((tx) => !employeeId || tx.employeeId === employeeId)
      .filter((tx) => !leaveTypeCode || tx.leaveTypeCode === leaveTypeCode)
      .filter((tx) => !policyPeriod || tx.policyPeriod === policyPeriod)
      .filter((tx) => !asOnDate || !tx.transactionDate || tx.transactionDate <= asOnDate)
      .sort((a, b) => String(b.transactionDate || '').localeCompare(String(a.transactionDate || '')));
    return mockDelay(rows, 35);
  },

  async getLeaveBalance({
    companyId,
    employeeId,
    leaveTypeCode = '',
    policyPeriod = '2026-2027',
    asOnDate = getPayrollTodayISO(),
  }) {
    if (!companyId || !employeeId) return mockDelay([], 20);
    const db = mockDataService.getDatabase();
    const policies = (db.leavePolicies || []).filter(
      (p) =>
        p.companyId === companyId &&
        p.status !== 'Inactive' &&
        p.leaveTypeCode !== 'OPT' &&
        (!policyPeriod || p.policyPeriod === policyPeriod) &&
        (!leaveTypeCode || p.leaveTypeCode === leaveTypeCode)
    );
    const ledger = (db.leaveLedger || []).filter((tx) => tx.companyId === companyId);
    const pendingApps = (db.leaveApplications || []).filter(
      (a) => a.companyId === companyId && a.status === 'Pending Approval'
    );

    const balances = policies.map((pol) => {
      const calc = calculateLeaveLedgerBalance({
        ledgerTransactions: ledger,
        employeeId,
        leaveTypeCode: pol.leaveTypeCode,
        policyPeriod: pol.policyPeriod,
        asOnDate,
        pendingApplications: pendingApps,
      });
      return {
        leavePolicyId: pol.id,
        leaveTypeCode: pol.leaveTypeCode,
        leaveTypeName: pol.leaveTypeName,
        policyPeriod: pol.policyPeriod,
        isLossOfPay: Boolean(pol.isLossOfPay),
        ...calc,
      };
    });

    return mockDelay(leaveTypeCode ? balances[0] || null : balances, 35);
  },

  async getLeaveBalanceReport({
    companyId,
    branchId = 'ALL',
    departmentId = '',
    employeeId = '',
    leaveTypeCode = '',
    policyPeriod = '2026-2027',
    asOnDate = getPayrollTodayISO(),
  }) {
    const db = mockDataService.getDatabase();
    const deptMap = Object.fromEntries((db.departments || []).map((d) => [d.id, d]));

    const employees = (db.executives || [])
      .filter((e) => !companyId || e.companyId === companyId)
      .filter((e) => e.status !== 'Inactive')
      .filter((e) => !branchId || branchId === 'ALL' || e.branchId === branchId)
      .filter((e) => !departmentId || e.departmentId === departmentId)
      .filter((e) => !employeeId || e.id === employeeId);

    const policies = (db.leavePolicies || []).filter(
      (p) =>
        p.companyId === companyId &&
        p.status !== 'Inactive' &&
        p.leaveTypeCode !== 'OPT' &&
        (!policyPeriod || p.policyPeriod === policyPeriod) &&
        (!leaveTypeCode || p.leaveTypeCode === leaveTypeCode)
    );

    const ledger = (db.leaveLedger || []).filter((tx) => tx.companyId === companyId);
    const pendingApps = (db.leaveApplications || []).filter(
      (a) => a.companyId === companyId && a.status === 'Pending Approval'
    );

    const rows = [];
    for (const emp of employees) {
      for (const pol of policies) {
        const calc = calculateLeaveLedgerBalance({
          ledgerTransactions: ledger,
          employeeId: emp.id,
          leaveTypeCode: pol.leaveTypeCode,
          policyPeriod: pol.policyPeriod,
          asOnDate,
          pendingApplications: pendingApps,
        });
        rows.push({
          id: `${emp.id}-${pol.leaveTypeCode}`,
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.name,
          branchId: emp.branchId,
          departmentName: deptMap[emp.departmentId]?.name || emp.departmentName || '—',
          leaveTypeCode: pol.leaveTypeCode,
          leaveTypeName: pol.leaveTypeName,
          policyPeriod: pol.policyPeriod,
          ...calc,
        });
      }
    }

    return mockDelay(rows, 55);
  },

  exportLeaveBalancesCsv(rows = [], asOnDate = getPayrollTodayISO()) {
    triggerCsvDownload(
      `leave-balances-${asOnDate}.csv`,
      [
        'Code',
        'Employee Name',
        'Branch',
        'Department',
        'Leave Type',
        'Opening',
        'Accrued',
        'Adjustments',
        'Carry Forward',
        'Approved Taken',
        'Pending Requested',
        'Expired',
        'Available Balance',
      ],
      rows.map((r) => [
        r.employeeCode,
        r.employeeName,
        r.branchId,
        r.departmentName,
        r.leaveTypeName,
        r.openingBalance,
        r.accruedLeave,
        r.adjustments,
        r.carryForward,
        r.approvedTaken,
        r.pendingRequestedDays,
        r.expiredLeave,
        r.availableBalance,
      ])
    );
  },

  async downloadLeaveBalancesPdf({ company, rows = [], asOnDate = getPayrollTodayISO() }) {
    const { jsPDF, autoTable } = await loadPdfEngine();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 56, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${company?.name || 'Agency'} — Leave Balance Report`, 28, 25);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`As On Date: ${formatDateDDMMYYYY(asOnDate)}`, 28, 42);

    autoTable(doc, {
      startY: 70,
      head: [['Code', 'Employee', 'Dept', 'Leave Type', 'Opening', 'Accrued', 'Adj', 'Carry Fwd', 'Taken', 'Pending', 'Available']],
      body: rows.map((r) => [
        r.employeeCode,
        r.employeeName,
        r.departmentName,
        r.leaveTypeName,
        String(r.openingBalance),
        String(r.accruedLeave),
        String(r.adjustments),
        String(r.carryForward),
        String(r.approvedTaken),
        String(r.pendingRequestedDays),
        String(r.availableBalance),
      ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] },
      margin: { left: 28, right: 28 },
    });

    doc.save(`leave-balances-${asOnDate}.pdf`);
  },
};
