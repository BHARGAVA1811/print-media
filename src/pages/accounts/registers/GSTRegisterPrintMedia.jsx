import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { Breadcrumbs, Button, InputField, ReportDocumentActions, SearchableDropdown } from '../../../components';
import { AccountsSummaryCards, FinancialReportFilters, GSTRegisterTable } from '../../../components/accounts';
import { gstRegisterService } from '../../../services/gstRegisterService';
import { locationService } from '../../../services/locationService';
import { MOCK_BRANCHES } from '../../../mock/branches';
import { getAccountingTodayISO, getFYDateBounds } from '../../../utils/accountingDateUtils';
import { formatCurrencyINR } from '../../../utils/formatters';
import { useCompany } from '../../../hooks/useCompany';
import './GSTRegisterPrintMedia.css';

export function GSTRegisterPrintMedia() {
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch } = useCompany();
  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';

  const [states, setStates] = useState([]);
  const [filters, setFilters] = useState(() => ({
    stateId: 'ALL',
    branchId: activeBranch || 'ALL',
    documentType: 'ALL',
    registrationType: 'ALL',
    gstinQuery: '',
    fromDate: getFYDateBounds(financialYearId).startDate,
    toDate: getAccountingTodayISO(financialYearId),
  }));
  const [data, setData] = useState(null);
  const [queryTrigger, setQueryTrigger] = useState(0);

  useEffect(() => {
    locationService.getStates().then((res) => setStates(res || []));
  }, []);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    gstRegisterService
      .getPrintMediaGSTRegister({
        companyId,
        financialYearId,
        stateId: filters.stateId,
        branchId: filters.branchId,
        documentType: filters.documentType,
        registrationType: filters.registrationType,
        gstinQuery: filters.gstinQuery,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
      })
      .then((res) => {
        if (active) setData(res);
      });
    return () => {
      active = false;
    };
  }, [companyId, financialYearId, filters, queryTrigger]);

  const cards = useMemo(() => {
    const s = data?.summary || {};
    return [
      { label: 'Print GST Documents', value: String(s.totalDocuments || 0), subtext: 'Issued tax invoices & credit notes', tone: 'slate' },
      { label: 'Taxable Value', value: formatCurrencyINR(s.taxableValue || 0), tone: 'primary' },
      { label: 'CGST + SGST + IGST', value: formatCurrencyINR(s.totalGst || 0), subtext: `C:${formatCurrencyINR(s.cgstAmount || 0)} S:${formatCurrencyINR(s.sgstAmount || 0)} I:${formatCurrencyINR(s.igstAmount || 0)}`, tone: 'amber' },
      { label: 'Invoice Total', value: formatCurrencyINR(s.invoiceTotal || 0), tone: 'success' },
    ];
  }, [data]);

  return (
    <div className="screen-acc-gst-print">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'GST Registers', to: '/accounts/registers' },
          { label: 'GST Register – Print Media' },
        ]}
      />

      <div className="screen-acc-gst-print__head">
        <div>
          <h1>GST Register — Print Media</h1>
          <p>Compiled strictly from issued Print Media client billing tax snapshots and credit note adjustments.</p>
        </div>
        <div className="screen-acc-gst-print__head-actions">
          <Button variant="outline" icon={Download} onClick={() => data && gstRegisterService.exportCsv(data, 'Print')}>
            Export CSV
          </Button>
          <Button variant="outline" icon={Printer} onClick={() => data && gstRegisterService.downloadPdf(selectedCompany, data, 'Print')}>
            Download PDF
          </Button>
          <ReportDocumentActions
            documentType="gst-register-print"
            companyId={companyId}
            branchId={filters.branchId}
            financialYearId={financialYearId}
            query={filters}
            reportData={data}
          />
        </div>
      </div>

      <FinancialReportFilters
        branches={MOCK_BRANCHES}
        filters={filters}
        onChange={setFilters}
        onGenerate={() => setQueryTrigger((t) => t + 1)}
        onReset={() =>
          setFilters({
            stateId: 'ALL',
            branchId: 'ALL',
            documentType: 'ALL',
            registrationType: 'ALL',
            gstinQuery: '',
            fromDate: getFYDateBounds(financialYearId).startDate,
            toDate: getAccountingTodayISO(financialYearId),
          })
        }
        onBack={() => navigate('/accounts/registers')}
        extraFilters={
          <>
            <SearchableDropdown
              label="State"
              clearable={false}
              options={[{ value: 'ALL', label: 'All States' }, ...states.map((s) => ({ value: s.id, label: s.name }))]}
              value={filters.stateId}
              onChange={(v) => setFilters((p) => ({ ...p, stateId: v || 'ALL' }))}
            />
            <SearchableDropdown
              label="Document Type"
              clearable={false}
              options={[
                { value: 'ALL', label: 'Invoices & Credit Notes' },
                { value: 'Tax Invoice', label: 'Tax Invoices Only' },
                { value: 'Credit Note', label: 'Credit Notes Only' },
              ]}
              value={filters.documentType}
              onChange={(v) => setFilters((p) => ({ ...p, documentType: v || 'ALL' }))}
            />
            <SearchableDropdown
              label="Registration Type"
              clearable={false}
              options={[
                { value: 'ALL', label: 'All Clients' },
                { value: 'REGISTERED', label: 'Registered B2B (With GSTIN)' },
                { value: 'UNREGISTERED', label: 'Unregistered / Missing GSTIN' },
              ]}
              value={filters.registrationType}
              onChange={(v) => setFilters((p) => ({ ...p, registrationType: v || 'ALL' }))}
            />
            <InputField
              label="GSTIN Filter"
              value={filters.gstinQuery}
              onChange={(e) => setFilters((p) => ({ ...p, gstinQuery: e.target.value }))}
              placeholder="e.g. 37AABCU"
            />
          </>
        }
      />

      <AccountsSummaryCards cards={cards} />
      <GSTRegisterTable rows={data?.rows || []} mediaType="Print" />
    </div>
  );
}

export default GSTRegisterPrintMedia;
