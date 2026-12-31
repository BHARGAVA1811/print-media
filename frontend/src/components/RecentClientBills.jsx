import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, FileText } from 'lucide-react';
import Button from './Button';
import Card from './Card';
import DataTable from './DataTable';
import StatusBadge from './StatusBadge';
import DashboardErrorState from './DashboardErrorState';
import { formatDateDDMMYYYY } from '../utils/dateUtils';
import { formatShortINR } from '../utils/financialUtils';
import './RecentClientBills.css';

export function RecentClientBills({
  bills = [],
  loading = false,
  error = '',
  onRetry,
}) {
  const navigate = useNavigate();

  const handleViewInvoice = (bill) => {
    const basePath =
      bill.mediaType === 'Electronic'
        ? '/billing/client-bills/electronic'
        : '/billing/client-bills/print';
    if (bill.id) {
      navigate(`${basePath}/${encodeURIComponent(bill.id)}`);
    } else {
      navigate(basePath);
    }
  };

  const columns = [
    { key: 'billNumber', header: 'Bill Number', sortable: true },
    { key: 'clientName', header: 'Client Name', sortable: true },
    {
      key: 'transactionDate',
      header: 'Bill Date',
      sortable: true,
      render: (v) => (v ? formatDateDDMMYYYY(v) : '—'),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      sortable: true,
      render: (v) => (v ? formatDateDDMMYYYY(v) : '—'),
    },
    { key: 'mediaType', header: 'Media Type', sortable: true },
    {
      key: 'totalAmount',
      header: 'Total Amount',
      align: 'right',
      numeric: true,
      sortable: true,
      render: (v) => formatShortINR(v),
    },
    {
      key: 'receivedAmount',
      header: 'Received Amount',
      align: 'right',
      numeric: true,
      sortable: true,
      render: (v) => formatShortINR(v),
    },
    {
      key: 'outstandingAmount',
      header: 'Outstanding Amount',
      align: 'right',
      numeric: true,
      sortable: true,
      render: (v) => formatShortINR(v),
    },
    {
      key: 'paymentStatus',
      header: 'Payment Status',
      sortable: true,
      render: (v) => <StatusBadge status={v || 'Unpaid'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (_, row) => (
        <Button
          variant="ghost"
          size="sm"
          icon={FileText}
          onClick={(e) => {
            e.stopPropagation();
            handleViewInvoice(row);
          }}
        >
          View Invoice
        </Button>
      ),
    },
  ];

  return (
    <Card
      title="Recent Client Bills"
      subtitle="Latest 5 client invoices with allocated receipt balances"
      padding="none"
      headerActions={
        <Link to="/billing/client-bills">
          <Button variant="outline" size="sm" icon={ArrowRight} iconPosition="right">
            View All Client Bills
          </Button>
        </Link>
      }
      className="ui-recent-cb"
    >
      {loading ? (
        <div className="ui-recent-cb__loading">Loading client bills...</div>
      ) : error ? (
        <div style={{ padding: 'var(--space-4)' }}>
          <DashboardErrorState
            title="Unable to load recent client bills"
            message={error}
            onRetry={onRetry}
          />
        </div>
      ) : (
        <div className="ui-recent-cb__table-wrap">
          <DataTable
            columns={columns}
            data={Array.isArray(bills) ? bills : []}
            rowKey="id"
            compact
            emptyTitle="No client bills in selected range"
            emptyDescription="Try selecting This Financial Year or another branch to inspect client invoices."
          />
        </div>
      )}
    </Card>
  );
}

export default RecentClientBills;
