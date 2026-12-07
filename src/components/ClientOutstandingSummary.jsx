import { Info } from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';
import './ClientOutstandingSummary.css';

export function ClientOutstandingSummary({
  client = {},
  ledgerOpeningBalances = [],
}) {
  return (
    <div className="ui-rec-client-summary">
      <div className="ui-rec-client-summary__grid">
        <section className="ui-rec-client-summary__card">
          <h3>Client Master Information</h3>
          <dl>
            <div>
              <dt>Client Name</dt>
              <dd>{client.name || '—'}</dd>
            </div>
            <div>
              <dt>Contact Person</dt>
              <dd>{client.personName || '—'}</dd>
            </div>
            <div>
              <dt>Mobile / Phone</dt>
              <dd>{[client.mobile, client.phone].filter(Boolean).join(' / ') || '—'}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{client.email || '—'}</dd>
            </div>
            <div>
              <dt>Billing Address</dt>
              <dd>{client.address || '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="ui-rec-client-summary__card">
          <h3>Tax, Location &amp; Credit Terms</h3>
          <dl>
            <div>
              <dt>GSTIN</dt>
              <dd className="is-mono">{client.gstin || 'Unregistered / Not Specified'}</dd>
            </div>
            <div>
              <dt>State &amp; City</dt>
              <dd>
                {[client.cityName || client.city, client.stateName].filter(Boolean).join(', ') || '—'}
              </dd>
            </div>
            <div>
              <dt>Credit Period</dt>
              <dd>
                {client.creditDays !== null && client.creditDays !== undefined
                  ? `${client.creditDays} Days`
                  : 'Not Configured in Client Master'}
              </dd>
            </div>
            <div>
              <dt>Credit Limit</dt>
              <dd>
                {client.creditLimit !== null && client.creditLimit !== undefined
                  ? formatCurrencyINR(client.creditLimit)
                  : 'Not Configured in Client Master'}
              </dd>
            </div>
            <div>
              <dt>Account Group</dt>
              <dd>{client.accountGroupName || 'Sundry Debtors'}</dd>
            </div>
          </dl>
        </section>
      </div>

      {ledgerOpeningBalances.length > 0 ? (
        <div className="ui-rec-client-summary__ob-note">
          <Info size={16} />
          <div>
            <strong>Account Master Opening Balance (Informational):</strong>{' '}
            {ledgerOpeningBalances
              .map(
                (ob) =>
                  `${ob.branchId} (${ob.financialYearId}): ${formatCurrencyINR(ob.openingBalance)} ${ob.drCr}`
              )
              .join(' · ')}{' '}
            — Displayed separately so bill-wise receivables are never double-counted.
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default ClientOutstandingSummary;
