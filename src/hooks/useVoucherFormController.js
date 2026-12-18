import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { accountService } from '../services/accountService';
import { employeeService } from '../services/employeeService';
import { accountBalanceService } from '../services/accountBalanceService';
import { voucherService } from '../services/voucherService';
import { getAccountingTodayISO } from '../utils/accountingDateUtils';
import { computeVoucherGrandTotal } from '../utils/accountingCalculationUtils';
import { useCompany } from './useCompany';
import { useApp } from './useApp';
import { useToast } from './useToast';
import { getBranchOperationalKey } from '../models/branchModel';

const createEmptyRow = () => ({
  accountId: '',
  particulars: '',
  amount: '',
  chequeNumber: '',
  chequeDate: '',
  chequeBank: '',
  chequePlace: '',
});

export function useVoucherFormController({
  voucherType,
  defaultPaymentMode = 'Cash',
  defaultDepositType = '',
  listPath,
  favoriteMeta,
}) {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { selectedCompany, selectedFY, activeBranch, activeCompanyBranches } = useCompany();
  const { isFavorite, addFavorite, removeFavorite } = useApp();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const financialYearId = selectedFY?.id || '2026-2027';
  const defaultBranch = activeBranch && activeBranch !== 'ALL' ? activeBranch : '';

  const [accounts, setAccounts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(Boolean(isEdit));
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(() => ({
    voucherType,
    transactionDate: getAccountingTodayISO(financialYearId),
    branchId: defaultBranch,
    primaryAccountId: '',
    executiveId: '',
    depositType: defaultDepositType,
    paymentMode: defaultPaymentMode,
    referenceNumber: '',
    chequeNumber: '',
    chequeDate: '',
    chequeBank: '',
    chequePlace: '',
    narration: '',
    status: 'Draft',
    voucherNumber: 'AUTO-PREVIEW',
  }));

  const [rows, setRows] = useState(() => [createEmptyRow()]);
  const [allocations, setAllocations] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [primaryBalance, setPrimaryBalance] = useState({
    closingBalance: 0,
    closingDrCr: 'Dr',
    signedClosing: 0,
  });
  const [numberPreview, setNumberPreview] = useState({ draftNumber: 'DRAFT', nextPostedNumber: '' });
  const [printVoucher, setPrintVoucher] = useState(null);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    Promise.all([
      accountService.getAll({ companyId, status: 'Active' }),
      employeeService.getEmployees({ companyId, branchId: 'ALL' }),
    ]).then(([accs, emps]) => {
      if (!active) return;
      setAccounts(accs || []);
      setEmployees(emps || []);
    });
    return () => {
      active = false;
    };
  }, [companyId]);

  useEffect(() => {
    if (!isEdit || !id) return undefined;
    let active = true;
    voucherService.getVoucherById(id, companyId).then((doc) => {
      if (!active) return;
      setLoading(false);
      if (!doc) {
        addToast({ title: 'Not Found', message: 'Voucher could not be loaded.', type: 'error' });
        navigate(listPath);
        return;
      }
      if (doc.status !== 'Draft') {
        addToast({
          title: 'Read-Only Redirect',
          message: `${doc.voucherNumber} is ${doc.status} and cannot be edited.`,
          type: 'warning',
        });
        navigate(`/accounts/vouchers/${doc.id}`);
        return;
      }
      setForm({
        voucherType: doc.voucherType,
        transactionDate: doc.transactionDate,
        branchId: doc.branchId,
        primaryAccountId: doc.primaryAccountId,
        executiveId: doc.executiveId || '',
        depositType: doc.depositType || defaultDepositType,
        paymentMode: doc.paymentMode || defaultPaymentMode,
        referenceNumber: doc.referenceNumber || '',
        chequeNumber: doc.chequeNumber || '',
        chequeDate: doc.chequeDate || '',
        chequeBank: doc.chequeBank || '',
        chequePlace: doc.chequePlace || '',
        narration: doc.narration || '',
        status: doc.status,
        voucherNumber: doc.voucherNumber,
      });
      setRows(
        doc.rows?.length
          ? doc.rows.map((r) => ({
              id: r.id,
              accountId: r.accountId,
              particulars: r.particulars || '',
              amount: String(r.amount || ''),
              chequeNumber: r.chequeNumber || '',
              chequeDate: r.chequeDate || '',
              chequeBank: r.chequeBank || '',
              chequePlace: r.chequePlace || '',
            }))
          : [createEmptyRow()]
      );
      setAllocations(doc.allocations || []);
    });
    return () => {
      active = false;
    };
  }, [isEdit, id, companyId, listPath, navigate, addToast, defaultDepositType, defaultPaymentMode]);

  useEffect(() => {
    if (!companyId || !form.branchId) return undefined;
    let active = true;
    Promise.all([
      voucherService.previewNextVoucherNumber({
        companyId,
        branchId: form.branchId,
        financialYearId,
        voucherType,
        isDraft: true,
      }),
      voucherService.previewNextVoucherNumber({
        companyId,
        branchId: form.branchId,
        financialYearId,
        voucherType,
        isDraft: false,
      }),
    ]).then(([draftRes, postedRes]) => {
      if (!active) return;
      if (draftRes && typeof draftRes === 'object') {
        setNumberPreview({
          draftNumber: draftRes.draftNumber || 'DRAFT',
          nextPostedNumber: draftRes.nextPostedNumber || '',
        });
      } else {
        setNumberPreview({
          draftNumber: String(draftRes || 'DRAFT'),
          nextPostedNumber: String(postedRes || ''),
        });
      }
    });
    return () => {
      active = false;
    };
  }, [companyId, form.branchId, financialYearId, voucherType]);

  useEffect(() => {
    if (!companyId || !form.primaryAccountId) return undefined;
    let active = true;
    accountBalanceService
      .getAccountBalance(form.primaryAccountId, {
        companyId,
        branchId: form.branchId,
        financialYearId,
        asOnDate: form.transactionDate,
      })
      .then((bal) => {
        if (active && bal) {
          setPrimaryBalance({
            closingBalance: bal.closingBalance || 0,
            closingDrCr: bal.closingDrCr || 'Dr',
            signedClosing: bal.closingDrCr === 'Dr' ? bal.closingBalance : -(bal.closingBalance || 0),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [companyId, form.primaryAccountId, form.branchId, financialYearId, form.transactionDate]);

  const grandTotal = useMemo(() => computeVoucherGrandTotal(rows), [rows]);

  const payload = useMemo(
    () => ({
      ...form,
      id: isEdit ? id : undefined,
      voucherType,
      companyId,
      financialYearId,
      rows,
      allocations,
    }),
    [form, isEdit, id, voucherType, companyId, financialYearId, rows, allocations]
  );

  const accountingPreview = useMemo(
    () => voucherService.previewAccountingEntries(payload),
    [payload]
  );

  const favActive = favoriteMeta ? isFavorite(favoriteMeta.path) : false;

  const toggleFavorite = async () => {
    if (!favoriteMeta) return;
    if (favActive) {
      await removeFavorite(favoriteMeta.path);
      addToast({ title: 'Removed', message: `${favoriteMeta.label} removed from Favorites.`, type: 'info' });
    } else {
      await addFavorite(favoriteMeta);
      addToast({ title: 'Favorited', message: `${favoriteMeta.label} added to Favorites.`, type: 'success' });
    }
  };

  const submitWithService = async (service, { post = false, openPrint = false } = {}) => {
    setSaving(true);
    setFieldErrors({});
    setRowErrors({});
    try {
      const saved = post
        ? await service.post(payload, isEdit ? id : null)
        : await service.saveDraft(payload, isEdit ? id : null);
      addToast({
        title: post ? `${voucherType} Posted` : 'Draft Saved',
        message: `${saved.voucherNumber} saved successfully.`,
        type: 'success',
      });
      if (openPrint) {
        const full = await voucherService.getVoucherById(saved.id, companyId);
        setPrintVoucher(full || saved);
      } else {
        navigate(`/accounts/vouchers/${saved.id}`);
      }
    } catch (err) {
      if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      if (err.rowErrors) setRowErrors(err.rowErrors);
      addToast({ title: 'Validation Error', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return {
    id,
    isEdit,
    loading,
    saving,
    companyId,
    financialYearId,
    selectedCompany,
    activeCompanyBranches,
    branchOptions: activeCompanyBranches.map((b) => ({
      value: getBranchOperationalKey(b),
      label: `${b.name} (${b.code})`,
    })),
    accounts,
    employees,
    form,
    setForm,
    rows,
    setRows,
    allocations,
    setAllocations,
    fieldErrors,
    rowErrors,
    primaryBalance,
    numberPreview,
    grandTotal,
    accountingPreview,
    favActive,
    toggleFavorite,
    printVoucher,
    setPrintVoucher,
    submitWithService,
    goToList: () => navigate(listPath),
    goToVoucherDetail: (voucherId) => navigate(`/accounts/vouchers/${voucherId}`),
  };
}
