import { useState } from 'react';
import { CompanyContext } from './contextObjects';
import { companyService } from '../services/companyService';

export function CompanyProvider({ children }) {
  const [selectedCompany, setSelectedCompany] = useState(() =>
    companyService.getStoredCompany()
  );
  const [selectedFY, setSelectedFY] = useState(() =>
    companyService.getStoredFinancialYear()
  );
  const [activeBranch, setActiveBranchState] = useState(() =>
    companyService.getStoredBranch()
  );

  const selectCompanyAndFY = async (companyId, fyId) => {
    const { company, fy } = await companyService.selectCompanyAndYear({ companyId, fyId });
    setSelectedCompany(company);
    setSelectedFY(fy);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app-context-changed', { detail: { companyId: company?.id, fyId: fy?.id } }));
    }
    return { company, fy };
  };

  const switchFinancialYear = async (fyId) => {
    if (!selectedCompany) return null;
    return selectCompanyAndFY(selectedCompany.id, fyId);
  };

  const setActiveBranch = (branchName) => {
    companyService.saveBranch(branchName);
    setActiveBranchState(branchName);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('app-context-changed', { detail: { branchId: branchName } }));
    }
  };

  const clearCompanySelection = () => {
    companyService.clearContext();
    setSelectedCompany(null);
    setSelectedFY(null);
  };

  return (
    <CompanyContext.Provider
      value={{
        selectedCompany,
        selectedFY,
        activeBranch,
        hasCompanySelected: Boolean(selectedCompany && selectedFY),
        selectCompanyAndFY,
        switchFinancialYear,
        setActiveBranch,
        clearCompanySelection,
      }}
    >
      {children}
    </CompanyContext.Provider>
  );
}
