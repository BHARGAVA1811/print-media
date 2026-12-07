import { formatCurrencyINR } from '../utils/formatters';
import './OutstandingStatementDocument.css';

export function OutstandingStatementDocument({ model }) {
  if (!model) return null;

  return (
    <article className="ui-rec-doc">
      <header className="ui-rec-doc__header">
        <div className="ui-rec-doc__brand">
          <div className="ui-rec-doc__logo">{model.companyInfo.initials}</div>
          <div>
            <h2>{model.companyInfo.name}</h2>
            {model.companyInfo.address ? <p>{model.companyInfo.address}</p> : null}
            {model.companyInfo.gstin ? (
              <p className="is-mono">GSTIN: {model.companyInfo.gstin}</p>
            ) : null}
          </div>
        </div>
        <div className="ui-rec-doc__title-box">
          <strong>{model.title}</strong>
          <span>As On Date: {model.asOnDateLabel}</span>
          <span>Branch Scope: {model.branchLabel}</span>
        </div>
      </header>

      <div className="ui-rec-doc__disclaimer">{model.subtitle}</div>

      {model.clientInfo ? (
        <section className="ui-rec-doc__client">
          <div>
            <strong>To Client:</strong> {model.clientInfo.name}{' '}
            {model.clientInfo.code ? `(${model.clientInfo.code})` : ''}
          </div>
          {model.clientInfo.address ? <div>{model.clientInfo.address}</div> : null}
          <div>
            {[
              model.clientInfo.gstin ? `GSTIN: ${model.clientInfo.gstin}` : '',
              model.clientInfo.mobile ? `Contact: ${model.clientInfo.mobile}` : '',
              model.clientInfo.email ? model.clientInfo.email : '',
            ]
              .filter(Boolean)
              .join('  ·  ')}
          </div>
        </section>
      ) : null}

      <div className="ui-rec-doc__pop">
        <strong>Reporting Scope:</strong> {model.populationLabel}
      </div>

      <div className="ui-rec-doc__table-wrap">
        <table className="ui-rec-doc__table">
          <thead>
            <tr>
              {model.columns.map((col) => (
                <th key={col}>{col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {model.rows.length === 0 ? (
              <tr>
                <td colSpan={model.columns.length} className="ui-rec-doc__none">
                  No open receivable records match the selected statement parameters.
                </td>
              </tr>
            ) : (
              model.rows.map((r) => (
                <tr key={r.id}>
                  {r.uiCells.map((cell, idx) => (
                    <td key={`${r.id}-${idx}`}>{cell}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <section className="ui-rec-doc__summary-grid">
        <div className="ui-rec-doc__totals">
          <h4>Statement Summary</h4>
          <dl>
            <div>
              <dt>Total Invoice Amount</dt>
              <dd className="tabular-nums">{formatCurrencyINR(model.summary.totalBilled)}</dd>
            </div>
            <div>
              <dt>Total Received</dt>
              <dd className="tabular-nums">{formatCurrencyINR(model.summary.totalReceived)}</dd>
            </div>
            <div>
              <dt>Credit Adjustments</dt>
              <dd className="tabular-nums">
                {formatCurrencyINR(model.summary.totalCreditAdjustments)}
              </dd>
            </div>
            <div className="is-strong">
              <dt>Total Outstanding</dt>
              <dd className="tabular-nums">{formatCurrencyINR(model.summary.totalOutstanding)}</dd>
            </div>
            <div className="is-overdue">
              <dt>Total Overdue</dt>
              <dd className="tabular-nums">{formatCurrencyINR(model.summary.totalOverdue)}</dd>
            </div>
            {model.summary.totalUnappliedAdvance > 0 ? (
              <div>
                <dt>Unapplied Client Advances (Separate)</dt>
                <dd className="tabular-nums">
                  {formatCurrencyINR(model.summary.totalUnappliedAdvance)}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>

        {model.ageingBuckets?.length > 0 ? (
          <div className="ui-rec-doc__ageing">
            <h4>Ageing Breakdown</h4>
            <table>
              <thead>
                <tr>
                  <th>Ageing Bucket</th>
                  <th style={{ textAlign: 'right' }}>Invoices</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {model.ageingBuckets.map((b) => (
                  <tr key={b.key}>
                    <td>{b.label}</td>
                    <td style={{ textAlign: 'right' }}>{b.invoiceCount}</td>
                    <td style={{ textAlign: 'right' }} className="tabular-nums">
                      {formatCurrencyINR(b.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <footer className="ui-rec-doc__footer">
        <span>Generated On: {model.generatedAtLabel}</span>
        <span>{model.subtitle}</span>
      </footer>
    </article>
  );
}

export default OutstandingStatementDocument;
