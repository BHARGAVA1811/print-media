import './TermsAndConditions.css';

export function TermsAndConditions({ title = 'Terms & Conditions', items = [] }) {
  if (!items || !items.length) return null;

  return (
    <div className="ui-doc-terms ui-doc-keep-together">
      <h4>{title}</h4>
      <ul>
        {items.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

export default TermsAndConditions;
