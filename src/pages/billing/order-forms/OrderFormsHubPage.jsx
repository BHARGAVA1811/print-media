import { HubGrid, ModuleScreenShell } from '../../../components';
import './OrderFormsHubPage.css';

const HUB_CARDS = [
  {
    "title": "Order Form - Print Media",
    "description": "Create and list Print Media advertising order forms.",
    "path": "/billing/order-forms/print",
    "hasList": true,
    "docPages": "3"
  },
  {
    "title": "Order Form - Electronic Media",
    "description": "Create and list Electronic Media telecast order forms.",
    "path": "/billing/order-forms/electronic",
    "hasList": true,
    "docPages": "3"
  }
];

export function OrderFormsHubPage() {
  return (
    <div className="screen-order-forms-hub">
      <ModuleScreenShell
        routePath="/billing/order-forms"
        title="Order Forms"
        moduleName="Billing"
        docPages="2"
        breadcrumbs={[{"label":"Billing","to":"/billing"},{"label":"Order Forms"}]}
        description="Select Print Media or Electronic Media Order Form workflow."
      >
        <HubGrid cards={HUB_CARDS} />
      </ModuleScreenShell>
    </div>
  );
}

export default OrderFormsHubPage;
