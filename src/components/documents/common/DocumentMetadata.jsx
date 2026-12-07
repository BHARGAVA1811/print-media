import { cleanDocText } from '../../../utils/documents/documentFormattingUtils';
import './DocumentMetadata.css';

export function DocumentMetadata({ title = 'Document Details', items = [] }) {
  const visible = (items || []).filter((item) => cleanDocText(item?.value));
  if (!visible.length) return null;

  return (
    <section className="ui-doc-meta">
      <h4>{title}</h4>
      <dl className="ui-doc-meta__dl">
        {visible.map((item, idx) => (
          <div key={`${item.label}-${idx}`}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default DocumentMetadata;
