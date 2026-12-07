import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Bookmark, BookmarkCheck, Info, Layers, Sparkles } from 'lucide-react';
import Button from './Button';
import StatusBadge from './StatusBadge';
import EmptyState from './EmptyState';
import { useApp } from '../hooks/useApp';
import { useToast } from '../hooks/useToast';
import './ModuleScreenShell.css';

export function ModuleScreenShell({
  routePath,
  title,
  moduleName,
  docPages,
  description = '',
  fields = [],
  actions = [],
  clarifications = [],
  children = null,
}) {
  const { isFavorite, toggleFavorite } = useApp();
  const { addToast } = useToast();
  const location = useLocation();
  const previewNotice = location.state?.previewNotice || '';
  const fav = isFavorite(routePath);

  const handleToggleFav = async () => {
    const added = await toggleFavorite({
      path: routePath,
      title,
      module: moduleName,
      description: description || `Quick shortcut to ${title}.`,
    });
    addToast({
      type: added ? 'success' : 'info',
      title: added ? 'Added to Favorites' : 'Removed from Favorites',
      message: title,
    });
  };

  return (
    <section className="ui-screen-shell">
      {previewNotice && (
        <div
          className="pm-card"
          style={{
            padding: '10px 14px',
            backgroundColor: 'var(--color-info-bg)',
            borderColor: 'var(--color-info-border)',
            color: 'var(--color-info-text)',
            fontSize: 'var(--text-xs)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Info size={15} />
          <span>{previewNotice}</span>
        </div>
      )}

      <div className="ui-screen-shell__top">
        <div className="ui-screen-shell__header">
          <div>
            <div className="ui-screen-shell__title-row">
              <h1 className="ui-screen-shell__title">{title}</h1>
              <StatusBadge status="Upcoming Phase" tone="info" />
              {docPages && (
                <span className="ui-screen-shell__doc-ref">
                  Ref: Doc p.{docPages}
                </span>
              )}
            </div>
            {description && (
              <p className="ui-screen-shell__desc">{description}</p>
            )}
          </div>
          <div className="ui-screen-shell__header-actions">
            <Button
              variant={fav ? 'primary' : 'outline'}
              size="sm"
              icon={fav ? BookmarkCheck : Bookmark}
              onClick={handleToggleFav}
            >
              {fav ? 'Favorited' : 'Add to Favorites'}
            </Button>
            <Link to="/dashboard">
              <Button variant="ghost" size="sm" icon={ArrowLeft}>
                Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {children ? (
        children
      ) : (
        <div className="ui-screen-shell__grid">
          <div className="pm-card">
            <div className="pm-card-header">
              <div>
                <h2 className="pm-card-title">Module Placeholder — Upcoming Phase</h2>
                <p className="pm-card-subtitle">
                  This module screen is registered in the application shell and will be
                  implemented in Phase 4+.
                </p>
              </div>
              <StatusBadge status={moduleName} tone="neutral" />
            </div>
            <div className="pm-card-body">
              <EmptyState
                icon={Layers}
                title={`${title} — Scheduled for Future Phase`}
                description="No billing, payroll, or accounting form logic is active yet. Legacy fields and workflow specifications are preserved in docs/requirements-matrix.md."
              />
            </div>
          </div>

          <div className="ui-screen-shell__meta-col">
            {fields.length > 0 && (
              <div className="pm-card">
                <div className="pm-card-header">
                  <h3 className="pm-card-title">Captured Legacy Fields</h3>
                  <span className="ui-screen-shell__count">{fields.length}</span>
                </div>
                <div className="pm-card-body">
                  <ul className="ui-screen-shell__tags">
                    {fields.map((field) => (
                      <li key={field} className="ui-screen-shell__tag">
                        {field}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {actions.length > 0 && (
              <div className="pm-card">
                <div className="pm-card-header">
                  <h3 className="pm-card-title">Workflow Actions</h3>
                </div>
                <div className="pm-card-body">
                  <ul className="ui-screen-shell__tags">
                    {actions.map((act) => (
                      <li
                        key={act}
                        className="ui-screen-shell__tag ui-screen-shell__tag--action"
                      >
                        {act}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {clarifications.length > 0 && (
              <div className="pm-card ui-screen-shell__clarification-card">
                <div className="pm-card-header">
                  <h3 className="pm-card-title">
                    <Sparkles size={15} style={{ display: 'inline', marginRight: 6 }} />
                    Clarification Items
                  </h3>
                </div>
                <div className="pm-card-body">
                  <ul className="ui-screen-shell__notes">
                    {clarifications.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default ModuleScreenShell;
