import { HubGrid, ModuleScreenShell } from '../../../components';
import './ClientBillsHubPage.css';

const HUB_CARDS = [
  {
    "title": "Client Bill - Print Media",
    "description": "Create and list GST invoices for Print clients.",
    "path": "/billing/client-bills/print",
    "hasList": true,
    "docPages": "9"
  },
  {
    "title": "Client Bill - Electronic Media",
    "description": "Create and list GST invoices for Electronic clients.",
    "path": "/billing/client-bills/electronic",
    "hasList": true,
    "docPages": "10-11"
  },
  {
    "title": "Print Bills For Client",
    "description": "Batch print client invoices by branch and date range.",
    "path": "/billing/client-bills/print-bills-for-client",
    "docPages": "9-10"
  },
  {
    "title": "Print – Client Bills Pending",
    "description": "Print Client Bill Register / Pending report.",
    "path": "/billing/client-bills/print-pending",
    "docPages": "11"
  },
  {
    "title": "Electronic - Client Bill Pending",
    "description": "Electronic Client Bill Pending as-on-date report.",
    "path": "/billing/client-bills/electronic-pending",
    "docPages": "10"
  }
];

export function ClientBillsHubPage() {
  return (
    <div className="screen-client-bills-hub">
      <ModuleScreenShell
        routePath="/billing/client-bills"
        title="Client Bills"
        moduleName="Billing"
        docPages="8-9"
        breadcrumbs={[{"label":"Billing","to":"/billing"},{"label":"Client Bills"}]}
        description="Client invoicing and pending bill registers for Print and Electronic Media."
      >
        <HubGrid cards={HUB_CARDS} />
      </ModuleScreenShell>
    </div>
  );
}

export default ClientBillsHubPage;
