import DataTable from '../DataTable';
import { VoucherStatusBadge } from './VoucherStatusBadge';
import { formatCurrencyINR } from '../../utils/formatters';
import { formatDateDDMMYYYY } from '../../utils/dateUtils';
import './GSTRegisterTable.css';

export function GSTRegisterTable({
  rows = [],
  mediaType = 'Print',
}) {
  const columns = [
    { key: 'billNumber', header: 'Invoice #', sortable: true },
    {
      key: 'billDate',
      header: 'Date',
      sortable: true,
      render: (_, r) => formatDateDDMMYYYY(r.billDate),
    },
    { key: 'documentType', header: 'Doc Type' },
    {
      key: 'clientName',
      header: 'Client & GSTIN',
      sortable: true,
      render: (_, r) => (
        <div className="ui-acc-gst-table__client">
          <strong>{r.clientName}</strong>
          <span>{r.gstin}</span>
        </div>
      ),
    },
    { key: 'placeOfSupply', header: 'Place of Supply' },
    { key: 'branchId', header: 'Branch' },
    {
      key: 'mediaReference',
      header: mediaType === 'Electronic' ? 'Channel Ref' : 'Publication Ref',
    },
    { key: 'hsnSac', header: 'HSN/SAC' },
    {
      key: 'taxableValue',
      header: 'Taxable',
      align: 'right',
      numeric: true,
      render: (_, r) => formatCurrencyINR(r.taxableValue),
    },
    { key: 'gstRate', header: 'Rate' },
    {
      key: 'cgstAmount',
      header: 'CGST',
      align: 'right',
      numeric: true,
      render: (_, r) => formatCurrencyINR(r.cgstAmount),
    },
    {
      key: 'sgstAmount',
      header: 'SGST',
      align: 'right',
      numeric: true,
      render: (_, r) => formatCurrencyINR(r.sgstAmount),
    },
    {
      key: 'igstAmount',
      header: 'IGST',
      align: 'right',
      numeric: true,
      render: (_, r) => formatCurrencyINR(r.igstAmount),
    },
    {
      key: 'totalGst',
      header: 'Total GST',
      align: 'right',
      numeric: true,
      render: (_, r) => formatCurrencyINR(r.totalGst),
    },
    {
      key: 'invoiceTotal',
      header: 'Invoice Total',
      align: 'right',
      numeric: true,
      render: (_, r) => <strong>{formatCurrencyINR(r.invoiceTotal)}</strong>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (_, r) => <VoucherStatusBadge status={r.status === 'Issued' ? 'Posted' : r.status} />,
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={rows}
      rowKey="id"
      compact
      emptyTitle={`No ${mediaType} Media GST documents found`}
      emptyDescription="Adjust State, Branch, Date Range, or Status filters."
    />
  );
}

export default GSTRegisterTable;
