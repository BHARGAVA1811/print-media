import './AmountInWords.css';

export function AmountInWords({ text = '' }) {
  if (!text) return null;

  return (
    <div className="ui-doc-words ui-doc-keep-together">
      <span>Amount in Words</span>
      <strong>{text}</strong>
    </div>
  );
}

export default AmountInWords;
