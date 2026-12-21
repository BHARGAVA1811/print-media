import './PageLoader.css';

export function PageLoader({ label = 'Loading module...' }) {
  return (
    <div className="ui-page-loader" role="status" aria-live="polite">
      <div className="ui-page-loader__spinner" aria-hidden="true" />
      <span className="ui-page-loader__text">{label}</span>
    </div>
  );
}

export default PageLoader;
