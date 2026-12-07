import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Eye, Printer } from 'lucide-react';
import { Breadcrumbs, Button, EmptyState } from '../../../components';
import { PayslipDocument } from '../../../components/payroll';
import { payslipService } from '../../../services/payslipService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './PayslipDetails.css';

export function PayslipDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [payslip, setPayslip] = useState(null);
  const [loadedId, setLoadedId] = useState('');

  useEffect(() => {
    if (!companyId || !id) return undefined;
    let active = true;
    payslipService
      .getPayslip(id, companyId)
      .then((res) => {
        if (!active) return;
        setPayslip(res);
        setLoadedId(id);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, id, addToast]);

  if (loadedId === id && !payslip) {
    return (
      <EmptyState
        title="Payslip not found"
        actionLabel="Back to Payslips"
        onAction={() => navigate('/payroll/payslips')}
      />
    );
  }

  const viewModel = payslip ? payslipService.buildPayslipViewModel(payslip, selectedCompany) : null;

  return (
    <div className="screen-pay-slip-det">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Payslips', to: '/payroll/payslips' },
          { label: payslip?.employeeName || id },
        ]}
      />

      <div className="screen-pay-slip-det__topbar">
        <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/payroll/payslips')}>
          Back to Payslips
        </Button>
        {payslip && (
          <div className="screen-pay-slip-det__actions">
            <Button variant="outline" icon={Eye} onClick={() => navigate(`/documents/payslip/${payslip.id}`)}>
              Document Viewer
            </Button>
            <Button variant="outline" icon={Printer} onClick={() => window.print()}>
              Print
            </Button>
            <Button
              variant="primary"
              icon={Download}
              onClick={() => payslipService.downloadPayslipPdf(payslip, selectedCompany)}
            >
              Download PDF
            </Button>
          </div>
        )}
      </div>

      <PayslipDocument viewModel={viewModel} />
    </div>
  );
}

export default PayslipDetails;
