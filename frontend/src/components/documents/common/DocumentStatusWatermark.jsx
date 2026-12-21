import './DocumentStatusWatermark.css';

export function DocumentStatusWatermark({ text = '', status = '' }) {
  if (!text) return null;
  const st = String(status || '').toLowerCase();
  const isDanger = st.includes('cancel') || st.includes('revers');

  return (
    <div
      className={`ui-doc-watermark ${isDanger ? 'ui-doc-watermark--danger' : ''}`}
      role="status"
      aria-label={`Document Status: ${text}`}
    >
      {text}
    </div>
  );
}

export default DocumentStatusWatermark;
