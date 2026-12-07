import { HubGrid, ModuleScreenShell } from '../../../components';
import './PublisherBillsHubPage.css';

const HUB_CARDS = [
  {
    "title": "Publisher Bill",
    "description": "Create and list Print Publisher Bills.",
    "path": "/billing/publisher-bills/print",
    "hasList": true,
    "docPages": "12"
  },
  {
    "title": "Channel Bill",
    "description": "Create and list Electronic Channel Bills.",
    "path": "/billing/publisher-bills/channel",
    "hasList": true,
    "docPages": "13-14"
  },
  {
    "title": "Print – Publisher Bills Pending",
    "description": "Pending Print Publisher Bills report.",
    "path": "/billing/publisher-bills/print-pending",
    "docPages": "12-13"
  },
  {
    "title": "Electronic - Channel Bill Pending",
    "description": "Pending Electronic Channel Bills report.",
    "path": "/billing/publisher-bills/channel-pending",
    "docPages": "13"
  },
  {
    "title": "Print – Publisher Bills Register",
    "description": "Print Publisher Bills Register by State/Branch.",
    "path": "/billing/publisher-bills/print-register",
    "docPages": "14"
  },
  {
    "title": "Electronic Channel Bill Register",
    "description": "Electronic Channel Bill Register by State/Branch.",
    "path": "/billing/publisher-bills/channel-register",
    "docPages": "14-15"
  }
];

export function PublisherBillsHubPage() {
  return (
    <div className="screen-publisher-bills-hub">
      <ModuleScreenShell
        routePath="/billing/publisher-bills"
        title="Publisher Bills"
        moduleName="Billing"
        docPages="12"
        breadcrumbs={[{"label":"Billing","to":"/billing"},{"label":"Publisher Bills"}]}
        description="Publisher & Channel vendor bill entry, pending reports, and registers."
      >
        <HubGrid cards={HUB_CARDS} />
      </ModuleScreenShell>
    </div>
  );
}

export default PublisherBillsHubPage;
