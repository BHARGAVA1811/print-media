import { HubGrid, ModuleScreenShell } from '../../../components';
import './PlacesHubPage.css';

const HUB_CARDS = [
  {
    "title": "New Country Creation",
    "description": "Manage Countries.",
    "path": "/admin/places/countries",
    "hasList": true,
    "docPages": "31-32"
  },
  {
    "title": "New States Creation",
    "description": "Manage States by Country.",
    "path": "/admin/places/states",
    "hasList": true,
    "docPages": "31, 33-34"
  },
  {
    "title": "New Districts Creation",
    "description": "Manage Districts by Country and State.",
    "path": "/admin/places/districts",
    "hasList": true,
    "docPages": "31-33"
  },
  {
    "title": "New Cities Creation",
    "description": "Manage Cities and Zip/PinCode.",
    "path": "/admin/places/cities",
    "hasList": true,
    "docPages": "31, 34"
  },
  {
    "title": "Areas",
    "description": "Area master (Legacy 404 — requires specification).",
    "path": "/admin/places/areas",
    "hasList": true,
    "docPages": "32-33"
  }
];

export function PlacesHubPage() {
  return (
    <div className="screen-places-hub">
      <ModuleScreenShell
        routePath="/admin/places"
        title="Places"
        moduleName="Admin"
        docPages="31-32"
        breadcrumbs={[{"label":"Admin","to":"/admin/places"},{"label":"Places"}]}
        description="Geographic master hierarchy: Countries, States, Districts, Cities, and Areas."
      >
        <HubGrid cards={HUB_CARDS} />
      </ModuleScreenShell>
    </div>
  );
}

export default PlacesHubPage;
