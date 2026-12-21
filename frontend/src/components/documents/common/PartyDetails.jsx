import { cleanDocText, joinNonEmpty } from '../../../utils/documents/documentFormattingUtils';
import './PartyDetails.css';

export function PartyDetails({ party }) {
  if (!party || !cleanDocText(party.name)) return null;

  const addressLines = (party.addressLines || []).map((l) => cleanDocText(l)).filter(Boolean);
  const contactLine = joinNonEmpty([
    party.mobile ? `Mob: ${party.mobile}` : '',
    party.email,
  ], ' · ');

  return (
    <section className="ui-doc-party">
      <h4>{cleanDocText(party.heading, 'Party Details')}</h4>
      <strong className="ui-doc-party__name">{party.name}</strong>
      {addressLines.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
      {contactLine && <p>{contactLine}</p>}
      {(cleanDocText(party.gstin) || cleanDocText(party.pan)) && (
        <div className="ui-doc-party__tax-box">
          {cleanDocText(party.gstin) && (
            <span>
              GSTIN: <strong className="ui-doc-mono">{party.gstin}</strong>
            </span>
          )}
          {cleanDocText(party.pan) && (
            <span>
              PAN: <strong className="ui-doc-mono">{party.pan}</strong>
            </span>
          )}
        </div>
      )}
    </section>
  );
}

export default PartyDetails;
