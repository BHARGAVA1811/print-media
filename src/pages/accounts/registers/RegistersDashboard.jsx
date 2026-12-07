import { useNavigate } from 'react-router-dom';
import { Newspaper, Radio } from 'lucide-react';
import { Breadcrumbs } from '../../../components';
import { VoucherTypeCard } from '../../../components/accounts';
import './RegistersDashboard.css';

export function RegistersDashboard() {
  const navigate = useNavigate();

  return (
    <div className="screen-acc-reg-hub">
      <Breadcrumbs
        items={[
          { label: 'Accounts', to: '/accounts' },
          { label: 'GST Registers' },
        ]}
      />

      <div className="screen-acc-reg-hub__head">
        <h1>GST Registers (Print &amp; Electronic Media)</h1>
        <p>Media-segregated tax registers compiled directly from issued billing snapshots, GSTIN master data, and credit notes.</p>
      </div>

      <div className="screen-acc-reg-hub__grid">
        <VoucherTypeCard
          title="GST Register – Print Media"
          description="Newspaper & periodical client tax invoices (SAC 998361 / stored GST breakdowns) with CGST, SGST, and IGST splits."
          badgeText="Print Media"
          icon={Newspaper}
          tone="primary"
          actionLabel="Open Print GST Register"
          onAction={() => navigate('/accounts/registers/gst-print-media')}
        />
        <VoucherTypeCard
          title="GST Register – Electronic Media"
          description="TV, Radio & Digital broadcast client invoices (SAC 998366 / stored GST snapshots) filtered by state, branch, and GSTIN."
          badgeText="Electronic Media"
          icon={Radio}
          tone="amber"
          actionLabel="Open Electronic GST Register"
          onAction={() => navigate('/accounts/registers/gst-electronic-media')}
        />
      </div>
    </div>
  );
}

export default RegistersDashboard;
