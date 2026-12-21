import { useCallback, useEffect, useMemo, useState } from 'react';
import { CompanyContext } from './contextObjects';
import { companyService } from '../services/companyService';
import { branchService } from '../services/branchService';
import { authService } from '../services/authService';
import { USE_MOCK_API } from '../services/apiClient';
import { getBranchOperationalKey } from '../models/branchModel';

function filterUserAuthorizedBranches(branches = []) {
  const user = authService.getStoredSession();
  const active = branches.filter((b) => b.status === 'Active');
  if (user && Array.isArray(user.allowedBranches) && user.allowedBranches.length > 0) {
    const allowedSet = new Set(user.allowedBranches.map((v) => String(v).toUpperCase()));
    return active.filter(
      (b) =>
        allowedSet.has(String(b.id || '').toUpperCase()) ||
        allowedSet.has(String(b.legacyBranchKey || '').toUpperCase()) ||
        allowedSet.has(String(b.code || '').toUpperCase()) ||
        allowedSet.has(String(b.name || '').toUpperCase())
    );
  }
  return active;
}

function resolveBranchKeyFromList(activeList = [], preferredKey = '') {
  if (!activeList || activeList.length === 0) return '';
  if (preferredKey) {
    const upper = String(preferredKey).trim().toUpperCase();
    const match = activeList.find(
      (b) =>
        String(b.id || '').toUpperCase() === upper ||
        String(b.legacyBranchKey || '').toUpperCase() === upper ||
        String(b.name || '').toUpperCase() === upper ||
        String(b.code || '').toUpperCase() === upper
    );
    if (match) return getBranchOperationalKey(match);
  }
  const def =
    activeList.find((b) => b.isDefault) ||
    activeList.find((b) => b.isHeadOffice || b.branchType === 'Head Office') ||
    activeList[0];
  return def ? getBranchOperationalKey(def) : '';
}

export function CompanyProvider({ children }) {
  const [selectedCompany, setSelectedCompany] = useState(() =>
    companyService.getStoredCompany()
  );
  const [selectedFY, setSelectedFY] = useState(() =>
    companyService.getStoredFinancialYear()
  );
  const [companyBranches, setCompanyBranches] = useState(() => {
    const comp = companyService.getStoredCompany();
    if (!comp?.id || !USE_MOCK_API) return [];
    return branchService.getBranchesSync(comp.id);
  });
  const [branchesLoading, setBranchesLoading] = useState(() =>
    Boolean(companyService.getStoredCompany()?.id && !USE_MOCK_API)
  );
  const [activeBranch, setActiveBranchState] = useState(() => {
    const comp = companyService.getStoredCompany();
    if (!comp?.id) return '';
    return companyService.getStoredBranch(comp.id);
  });

  const activeCompanyBranches = useMemo(
    () => filterUserAuthorizedBranches(companyBranches),
    [companyBranches]
  );

  const activeBranchObj = useMemo(() => {
    if (!activeBranch) return null;
    const upper = String(activeBranch).trim().toUpperCase();
    return (
      activeCompanyBranches.find(
        (b) =>
          String(b.id || '').toUpperCase() === upper ||
          String(b.legacyBranchKey || '').toUpperCase() === upper ||
          String(b.name || '').toUpperCase() === upper ||
          String(b.code || '').toUpperCase() === upper
      ) || null
    );
  }, [activeCompanyBranches, activeBranch]);

  const refreshBranches = useCallback(
    async (targetCompanyId = '', { preferredBranch = '' } = {}) => {
      const compId = targetCompanyId || selectedCompany?.id || '';
      if (!compId) {
        setCompanyBranches([]);
        setActiveBranchState('');
        setBranchesLoading(false);
        return [];
      }

      setBranchesLoading(true);
      try {
        const list = await branchService.getBranches(compId);
        const safeList = Array.isArray(list) ? list : [];
        setCompanyBranches(safeList);

        const activeList = filterUserAuthorizedBranches(safeList);
        const storedPref = preferredBranch || companyService.getStoredBranch(compId) || activeBranch;
        const resolvedKey = resolveBranchKeyFromList(activeList, storedPref);
        if (resolvedKey !== activeBranch) {
          companyService.saveBranch(resolvedKey, compId);
          setActiveBranchState(resolvedKey);
        }
        return safeList;
      } finally {
        setBranchesLoading(false);
      }
    },
    [selectedCompany?.id, activeBranch]
  );

  useEffect(() => {
    if (!selectedCompany?.id) {
      return undefined;
    }

    let cancelled = false;
    companyService
      .getCompanyById(selectedCompany.id)
      .then((latest) => {
        if (cancelled) return;
        if (!latest || latest.status === 'Inactive' || latest.isActive === false) {
          companyService.clearContext();
          setSelectedCompany(null);
          setSelectedFY(null);
          setCompanyBranches([]);
          setActiveBranchState('');
          return;
        }
        // Refresh stored snapshot if key fields changed outside context
        setSelectedCompany((prev) => {
          if (!prev || prev.id !== latest.id) return prev;
          if (
            latest.updatedAt !== prev.updatedAt ||
            latest.name !== prev.name ||
            latest.code !== prev.code ||
            latest.logoDataUrl !== prev.logoDataUrl ||
            latest.shortName !== prev.shortName
          ) {
            companyService.saveCompany(latest);
            return latest;
          }
          return prev;
        });
      })
      .catch(() => {
        // Keep current session context on transient network read failure in API mode
      });

    Promise.resolve().then(() => {
      if (!cancelled && !USE_MOCK_API) setBranchesLoading(true);
    });
    branchService
      .getBranches(selectedCompany.id)
      .then((list) => {
        if (cancelled) return;
        const safeList = Array.isArray(list) ? list : [];
        setCompanyBranches(safeList);
        const activeList = filterUserAuthorizedBranches(safeList);
        const storedPref = companyService.getStoredBranch(selectedCompany.id);
        const resolvedKey = resolveBranchKeyFromList(activeList, storedPref);
        companyService.saveBranch(resolvedKey, selectedCompany.id);
        setActiveBranchState(resolvedKey);
      })
      .finally(() => {
        if (!cancelled) setBranchesLoading(false);
      });

    const onBranchesChanged = (e) => {
      const evtCompId = e?.detail?.companyId;
      if (!evtCompId || evtCompId === selectedCompany.id) {
        refreshBranches(selectedCompany.id);
      }
    };
    const onCompaniesChanged = (e) => {
      const detail = e?.detail || {};
      const evtCompId = detail.companyId;
      if (!evtCompId || evtCompId !== selectedCompany.id) return;

      if (detail.action === 'delete' || detail.action === 'deactivate') {
        companyService.clearContext();
        setSelectedCompany(null);
        setSelectedFY(null);
        setCompanyBranches([]);
        setActiveBranchState('');
        setBranchesLoading(false);
        return;
      }

      if (detail.company) {
        setSelectedCompany(detail.company);
      } else {
        companyService.getCompanyById(selectedCompany.id).then((latest) => {
          if (cancelled) return;
          if (!latest || latest.status === 'Inactive' || latest.isActive === false) {
            companyService.clearContext();
            setSelectedCompany(null);
            setSelectedFY(null);
            setCompanyBranches([]);
            setActiveBranchState('');
          } else {
            setSelectedCompany(latest);
          }
        });
      }
    };
    window.addEventListener('app-branches-changed', onBranchesChanged);
    window.addEventListener('app-companies-changed', onCompaniesChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('app-branches-changed', onBranchesChanged);
      window.removeEventListener('app-companies-changed', onCompaniesChanged);
    };
  }, [selectedCompany?.id, refreshBranches]);

  const selectCompanyAndFY = async (companyId, fyId, { preserveBranch = false, branchId = '' } = {}) => {
    const { company, fy, branches } = await companyService.selectCompanyAndYear({
      companyId,
      fyId,
      branchId: branchId || (preserveBranch ? activeBranch : ''),
    });
    const safeList = Array.isArray(branches) && !USE_MOCK_API
      ? branches
      : await branchService.getBranches(company.id);

    const activeList = filterUserAuthorizedBranches(safeList);
    const nextBranch = resolveBranchKeyFromList(
      activeList,
      branchId || (preserveBranch ? activeBranch : companyService.getStoredBranch(company.id))
    );

    companyService.saveBranch(nextBranch, company.id);
    setSelectedCompany(company);
    setSelectedFY(fy);
    setCompanyBranches(safeList);
    setActiveBranchState(nextBranch);
    setBranchesLoading(false);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('app-context-changed', {
          detail: { companyId: company?.id, fyId: fy?.id, branchId: nextBranch },
        })
      );
    }
    return { company, fy, branchId: nextBranch };
  };

  const switchFinancialYear = async (fyId) => {
    if (!selectedCompany) return null;
    return selectCompanyAndFY(selectedCompany.id, fyId, { preserveBranch: true });
  };

  const setActiveBranch = (branchKey) => {
    if (!selectedCompany?.id) return;
    const match = activeCompanyBranches.find((b) => {
      const upper = String(branchKey || '').trim().toUpperCase();
      return (
        String(b.id || '').toUpperCase() === upper ||
        String(b.legacyBranchKey || '').toUpperCase() === upper ||
        String(b.name || '').toUpperCase() === upper ||
        String(b.code || '').toUpperCase() === upper
      );
    });
    if (!match) return;
    const opKey = getBranchOperationalKey(match);
    companyService.saveBranch(opKey, selectedCompany.id);
    setActiveBranchState(opKey);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('app-context-changed', {
          detail: { companyId: selectedCompany.id, fyId: selectedFY?.id, branchId: opKey },
        })
      );
    }
  };

  const clearCompanySelection = () => {
    companyService.clearContext();
    setSelectedCompany(null);
    setSelectedFY(null);
    setCompanyBranches([]);
    setActiveBranchState('');
    setBranchesLoading(false);
  };

  return (
    <CompanyContext.Provider
      value={{
        selectedCompany,
        selectedFY,
        companyBranches,
        activeCompanyBranches,
        activeBranch,
        activeBranchId: activeBranchObj?.id || '',
        activeBranchName: activeBranchObj?.name || '',
        activeBranchObj,
        branchesLoading,
        hasActiveBranch: Boolean(activeBranchObj),
        hasCompanySelected: Boolean(selectedCompany && selectedFY),
        selectCompanyAndFY,
        switchFinancialYear,
        setActiveBranch,
        refreshBranches,
        clearCompanySelection,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
}
