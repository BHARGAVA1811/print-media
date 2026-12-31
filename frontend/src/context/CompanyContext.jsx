import { useCallback, useEffect, useMemo, useState } from 'react';
import { CompanyContext } from './contextObjects';
import { companyService } from '../services/companyService';
import { financialYearService } from '../services/financialYearService';
import { branchService } from '../services/branchService';
import { authService } from '../services/authService';
import { isUserAuthorizedForCompanyScope } from '../services/permissionService';
import { USE_MOCK_API } from '../services/apiClient';
import { setInMemoryAccessToken } from '../api/apiInterceptors';
import { apiCache } from '../utils/apiCache';
import { getBranchOperationalKey } from '../models/branchModel';

function filterUserAuthorizedBranches(branches = [], companyId = '') {
  const user = authService.getStoredSession();
  if (!user) return [];
  if (companyId && !isUserAuthorizedForCompanyScope(user, companyId)) return [];
  return authService.filterBranchesForUser(user, companyId, branches);
}

function resolveBranchKeyFromList(activeList = [], preferredKey = '', userDefaultBranch = '') {
  if (!activeList || activeList.length === 0) return '';
  for (const candidate of [preferredKey, userDefaultBranch]) {
    if (!candidate) continue;
    const upper = String(candidate).trim().toUpperCase();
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
  const [selectedCompany, setSelectedCompany] = useState(() => {
    const stored = companyService.getStoredCompany();
    const user = authService.getStoredSession();
    if (stored && user && !isUserAuthorizedForCompanyScope(user, stored.id)) {
      companyService.clearContext();
      return null;
    }
    return stored;
  });
  const [selectedFY, setSelectedFY] = useState(() =>
    companyService.getStoredFinancialYear()
  );
  const [financialYears, setFinancialYears] = useState(() =>
    financialYearService.getCachedFinancialYears()
  );
  const [financialYearsLoading, setFinancialYearsLoading] = useState(false);
  const [financialYearsError, setFinancialYearsError] = useState('');
  const [companyBranches, setCompanyBranches] = useState(() => {
    const comp = companyService.getStoredCompany();
    const user = authService.getStoredSession();
    if (!comp?.id || !USE_MOCK_API) return [];
    if (user && !isUserAuthorizedForCompanyScope(user, comp.id)) return [];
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
  const [accessRevision, setAccessRevision] = useState(0);

  const activeCompanyBranches = useMemo(() => {
    void accessRevision;
    return filterUserAuthorizedBranches(companyBranches, selectedCompany?.id || '');
  }, [companyBranches, selectedCompany?.id, accessRevision]);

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

        const user = authService.getStoredSession();
        const activeList = filterUserAuthorizedBranches(safeList, compId);
        const storedPref =
          preferredBranch || companyService.getStoredBranch(compId) || activeBranch;
        const userDef =
          user?.defaultCompanyId === compId ? user?.defaultBranchId || user?.defaultBranch || '' : '';
        const resolvedKey = resolveBranchKeyFromList(activeList, storedPref, userDef);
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

  const refreshFinancialYears = useCallback(async ({ forceRefresh = false } = {}) => {
    const user = authService.getStoredSession();
    if (!user) {
      financialYearService.clearCache();
      setFinancialYears([]);
      setFinancialYearsError('');
      setFinancialYearsLoading(false);
      return [];
    }

    setFinancialYearsLoading(true);
    setFinancialYearsError('');
    try {
      const list = await financialYearService.getFinancialYears({ forceRefresh });
      const safeList = Array.isArray(list) ? list : [];
      setFinancialYears(safeList);

      // Revalidate any persisted FY selection against fresh backend records
      setSelectedFY((prev) => {
        if (!prev?.id) return prev;
        if (safeList.length === 0) {
          companyService.saveFinancialYear(null);
          return null;
        }
        const matched = safeList.find((item) => item.id === prev.id);
        if (!matched) {
          companyService.saveFinancialYear(null);
          return null;
        }
        const changed =
          matched.label !== prev.label ||
          matched.shortLabel !== prev.shortLabel ||
          matched.yearRange !== prev.yearRange ||
          matched.startDate !== prev.startDate ||
          matched.endDate !== prev.endDate ||
          matched.isActive !== prev.isActive ||
          matched.isClosed !== prev.isClosed ||
          matched.isDefault !== prev.isDefault;
        if (changed) {
          companyService.saveFinancialYear(matched);
          return matched;
        }
        return prev;
      });
      return safeList;
    } catch (err) {
      if (err?.isCanceled || err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') {
        return [];
      }
      setFinancialYearsError(err?.message || 'Unable to load financial years.');
      return [];
    } finally {
      setFinancialYearsLoading(false);
    }
  }, []);

  // Load and validate global Financial Years once per authenticated session
  useEffect(() => {
    if (!selectedCompany?.id && !authService.getStoredSession()) {
      return undefined;
    }
    let active = true;
    Promise.resolve().then(() => {
      if (active) refreshFinancialYears();
    });
    const onSessionExpired = () => {
      financialYearService.clearCache();
      setFinancialYears([]);
      setFinancialYearsError('');
      setSelectedFY(null);
    };
    window.addEventListener('auth-session-expired', onSessionExpired);
    return () => {
      active = false;
      window.removeEventListener('auth-session-expired', onSessionExpired);
    };
  }, [selectedCompany?.id, refreshFinancialYears]);

  // Immediately clear or re-scope context if logged-in user's permissions/assignments change
  useEffect(() => {
    const onAccessChanged = () => {
      setAccessRevision((n) => n + 1);
      const user = authService.getStoredSession();
      if (!user) {
        financialYearService.clearCache();
        companyService.clearContext();
        setSelectedCompany(null);
        setSelectedFY(null);
        setFinancialYears([]);
        setFinancialYearsError('');
        setCompanyBranches([]);
        setActiveBranchState('');
        return;
      }
      if (selectedCompany?.id && !isUserAuthorizedForCompanyScope(user, selectedCompany.id)) {
        companyService.clearContext();
        setSelectedCompany(null);
        setSelectedFY(null);
        setCompanyBranches([]);
        setActiveBranchState('');
        return;
      }
      if (selectedCompany?.id) {
        refreshBranches(selectedCompany.id);
      }
    };
    window.addEventListener('app-users-changed', onAccessChanged);
    window.addEventListener('app-roles-changed', onAccessChanged);
    return () => {
      window.removeEventListener('app-users-changed', onAccessChanged);
      window.removeEventListener('app-roles-changed', onAccessChanged);
    };
  }, [selectedCompany?.id, refreshBranches]);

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
      .catch((err) => {
        if (cancelled) return;
        if (/Unauthorized/i.test(String(err?.message || ''))) {
          companyService.clearContext();
          setSelectedCompany(null);
          setSelectedFY(null);
          setCompanyBranches([]);
          setActiveBranchState('');
        }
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
        const user = authService.getStoredSession();
        const activeList = filterUserAuthorizedBranches(safeList, selectedCompany.id);
        const storedPref = companyService.getStoredBranch(selectedCompany.id);
        const userDef =
          user?.defaultCompanyId === selectedCompany.id
            ? user?.defaultBranchId || user?.defaultBranch || ''
            : '';
        const resolvedKey = resolveBranchKeyFromList(activeList, storedPref, userDef);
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
        apiCache.clearAll();
        companyService.clearContext();
        setSelectedCompany(null);
        setSelectedFY(null);
        setCompanyBranches([]);
        setActiveBranchState('');
        setBranchesLoading(false);
        return;
      }

      if (detail.company) {
        apiCache.clearAll();
        companyService.saveCompany(detail.company);
        setSelectedCompany(detail.company);
      } else {
        companyService
          .getCompanyById(selectedCompany.id)
          .then((latest) => {
            if (cancelled) return;
            if (!latest || latest.status === 'Inactive' || latest.isActive === false) {
              apiCache.clearAll();
              companyService.clearContext();
              setSelectedCompany(null);
              setSelectedFY(null);
              setCompanyBranches([]);
              setActiveBranchState('');
            } else {
              companyService.saveCompany(latest);
              setSelectedCompany(latest);
            }
          })
          .catch(() => {
            // Keep existing context on transient refresh failure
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
    const user = authService.getStoredSession();
    if (user && !isUserAuthorizedForCompanyScope(user, companyId)) {
      throw new Error('Unauthorized: You do not have access to the selected company.');
    }

    const switchingCompanies = Boolean(selectedCompany?.id && selectedCompany.id !== companyId);
    const contextRes = await companyService.selectCompanyAndYear({
      companyId,
      fyId,
      branchId: branchId || (preserveBranch && !switchingCompanies ? activeBranch : ''),
    });
    const { company, fy, branches } = contextRes;
    if (contextRes?.accessToken) {
      setInMemoryAccessToken(contextRes.accessToken);
    }
    const safeList =
      Array.isArray(branches) && !USE_MOCK_API
        ? branches
        : await branchService.getBranches(company.id);

    const activeList = filterUserAuthorizedBranches(safeList, company.id);
    const userDef =
      user?.defaultCompanyId === company.id
        ? user?.defaultBranchId || user?.defaultBranch || ''
        : '';
    // Never carry a branch from Company A into Company B
    const preferred =
      branchId ||
      (preserveBranch && !switchingCompanies ? activeBranch : '') ||
      companyService.getStoredBranch(company.id);
    const nextBranch = resolveBranchKeyFromList(activeList, preferred, userDef);

    // Clear all cached API data from the previous company before exposing the new company context
    apiCache.clearAll();

    companyService.saveCompany(company);
    companyService.saveFinancialYear(fy);
    companyService.saveBranch(nextBranch, company.id);
    setSelectedCompany(company);
    setSelectedFY(fy);
    if (fy?.id) {
      setFinancialYears((prev) => {
        if (!Array.isArray(prev) || prev.length === 0) return [fy];
        return prev.some((item) => item.id === fy.id) ? prev : [...prev, fy];
      });
    }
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
        financialYears,
        financialYearsLoading,
        financialYearsError,
        refreshFinancialYears,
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
