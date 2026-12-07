import { HubGrid, ModuleScreenShell } from '../../../components';
import './BillingMastersHubPage.css';

const HUB_CARDS = [
  {
    "title": "Publication/Channel",
    "description": "Manage magazines, newspapers, and channels.",
    "path": "/billing/masters/publications",
    "hasList": true,
    "docPages": "16-17"
  },
  {
    "title": "Positions",
    "description": "Manage ad positions and TV spot categories.",
    "path": "/billing/masters/positions",
    "hasList": true,
    "docPages": "17"
  },
  {
    "title": "Editions",
    "description": "Manage print editions and electronic programmes.",
    "path": "/billing/masters/editions",
    "hasList": true,
    "docPages": "17-18"
  },
  {
    "title": "Languages",
    "description": "Manage publication and telecast languages.",
    "path": "/billing/masters/languages",
    "hasList": true,
    "docPages": "18"
  }
];

export function BillingMastersHubPage() {
  return (
    <div className="screen-billing-masters-hub">
      <ModuleScreenShell
        routePath="/billing/masters"
        title="Billing Masters"
        moduleName="Billing"
        docPages="16"
        breadcrumbs={[{"label":"Billing","to":"/billing"},{"label":"Masters"}]}
        description="Master data for Publications/Channels, Editions/Programmes, Positions/Spots, and Languages."
      >
        <HubGrid cards={HUB_CARDS} />
      </ModuleScreenShell>
    </div>
  );
}

export default BillingMastersHubPage;
