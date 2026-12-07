import { HubGrid, ModuleScreenShell } from '../../../components';
import './ReleaseOrdersHubPage.css';

const HUB_CARDS = [
  {
    "title": "R.O - Print Media",
    "description": "Create and list Print Release Orders.",
    "path": "/billing/release-orders/print",
    "hasList": true,
    "docPages": "4"
  },
  {
    "title": "R.O - Electronic Media",
    "description": "Create and list Electronic Release Orders.",
    "path": "/billing/release-orders/electronic",
    "hasList": true,
    "docPages": "5, 7"
  },
  {
    "title": "Dairy - Print Media",
    "description": "Daily status tracking and Bill To Client handoff for Print ROs.",
    "path": "/billing/release-orders/diary-print",
    "docPages": "5-6"
  },
  {
    "title": "Dairy - Electronic Media",
    "description": "Daily telecast status tracking for Electronic ROs.",
    "path": "/billing/release-orders/diary-electronic",
    "docPages": "7-8"
  },
  {
    "title": "Print - RO Dairy",
    "description": "Printable Print Release Order Diary report.",
    "path": "/billing/release-orders/print-ro-diary",
    "docPages": "6"
  },
  {
    "title": "Electronic R.O Dairy",
    "description": "Printable Electronic Release Order Diary report.",
    "path": "/billing/release-orders/electronic-ro-diary",
    "docPages": "8"
  },
  {
    "title": "Electronic - R.O Register",
    "description": "Release Order Register report for Electronic Media.",
    "path": "/billing/release-orders/electronic-register",
    "docPages": "6-7"
  }
];

export function ReleaseOrdersHubPage() {
  return (
    <div className="screen-release-orders-hub">
      <ModuleScreenShell
        routePath="/billing/release-orders"
        title="Release Orders"
        moduleName="Billing"
        docPages="4, 5"
        breadcrumbs={[{"label":"Billing","to":"/billing"},{"label":"Release Orders"}]}
        description="Print & Electronic Release Orders, Daily Diaries, and Registers."
      >
        <HubGrid cards={HUB_CARDS} />
      </ModuleScreenShell>
    </div>
  );
}

export default ReleaseOrdersHubPage;
