import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import './FormSection.css';

export function FormSection({
  title,
  subtitle = '',
  badge = '',
  actions = null,
  collapsible = false,
  defaultExpanded = true,
  children,
  className = '',
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section className={`pm-card ui-form-section ${className}`}>
      <div className="ui-form-section__header">
        <div>
          <div className="ui-form-section__title-row">
            <h2 className="ui-form-section__title">{title}</h2>
            {badge && <span className="ui-form-section__badge">{badge}</span>}
          </div>
          {subtitle && <p className="ui-form-section__subtitle">{subtitle}</p>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {actions}
          {collapsible && (
            <button
              type="button"
              className="ui-form-section__toggle"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
            >
              <span>{expanded ? 'Hide' : 'Show'}</span>
              {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>
          )}
        </div>
      </div>

      {(!collapsible || expanded) && (
        <div className="ui-form-section__body">{children}</div>
      )}
    </section>
  );
}

export default FormSection;
