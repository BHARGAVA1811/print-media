import { useCompany } from '../hooks/useCompany';
import './Footer.css';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  const { selectedCompany, selectedFY, activeBranchName, activeBranch } = useCompany();

  return (
    <footer className="layout-footer">
      <div className="layout-footer__left">
        <span>&copy; {CURRENT_YEAR} Billing Software for Print Media</span>
        <span className="layout-footer__sep">&middot;</span>
        <span>{selectedCompany?.shortName || 'Enterprise Media ERP'}</span>
      </div>
      <div className="layout-footer__right">
        <span>Branch: {activeBranchName || activeBranch || 'Not Configured'}</span>
        <span className="layout-footer__sep">&middot;</span>
        <span>{selectedFY?.label || '01 Apr 2026 – 31 Mar 2027'}</span>
        <span className="layout-footer__sep">&middot;</span>
        <span>Phase 2 Shell</span>
      </div>
    </footer>
  );
}

export default Footer;
