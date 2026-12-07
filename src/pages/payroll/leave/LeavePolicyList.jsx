import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit3, Plus } from 'lucide-react';
import { Breadcrumbs, Button, DataTable } from '../../../components';
import { PayrollStatusBadge } from '../../../components/payroll';
import { leavePolicyService } from '../../../services/leavePolicyService';
import { useCompany } from '../../../hooks/useCompany';
import { useToast } from '../../../hooks/useToast';
import './LeavePolicyList.css';

export function LeavePolicyList() {
  const navigate = useNavigate();
  const { selectedCompany } = useCompany();
  const { addToast } = useToast();

  const companyId = selectedCompany?.id || '';
  const [policies, setPolicies] = useState([]);

  useEffect(() => {
    if (!companyId) return undefined;
    let active = true;
    leavePolicyService
      .getLeavePolicies({ companyId, includeInactive: true })
      .then((res) => {
        if (active) setPolicies(res);
      })
      .catch((err) => {
        if (active) addToast({ title: 'Load failed', message: err.message, type: 'error' });
      });
    return () => {
      active = false;
    };
  }, [companyId, addToast]);

  const columns = [
    { key: 'leaveTypeCode', header: 'Code', sortable: true },
    { key: 'leaveTypeName', header: 'Policy Name', sortable: true },
    { key: 'annualEntitlement', header: 'Annual Quota', align: 'right' },
    { key: 'accrualFrequency', header: 'Accrual Frequency' },
    {
      key: 'isLossOfPay',
      header: 'Paid / LOP',
      render: (_, r) => (
        <PayrollStatusBadge
          status={r.isLossOfPay ? 'Loss of Pay' : 'Paid Leave'}
          tone={r.isLossOfPay ? 'warning' : 'success'}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (_, r) => <PayrollStatusBadge status={r.status || 'Active'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (_, r) => (
        <Button
          size="sm"
          variant="outline"
          icon={Edit3}
          onClick={() => navigate(`/payroll/leave/policies/${r.id}/edit`)}
        >
          Configure
        </Button>
      ),
    },
  ];

  return (
    <div className="screen-pay-leave-pol">
      <Breadcrumbs
        items={[
          { label: 'Payroll', to: '/payroll' },
          { label: 'Leave', to: '/payroll/leave' },
          { label: 'Leave Policies' },
        ]}
      />

      <div className="screen-pay-leave-pol__header">
        <div>
          <h1>Leave Policy Master</h1>
          <p>
            Configure annual quotas, accrual cadence, carry-forward caps, half-day rules, and LOP
            classification.
          </p>
        </div>
        <Button variant="primary" icon={Plus} onClick={() => navigate('/payroll/leave/policies/new')}>
          New Leave Policy
        </Button>
      </div>

      <DataTable columns={columns} data={policies} rowKey="id" />
    </div>
  );
}

export default LeavePolicyList;
