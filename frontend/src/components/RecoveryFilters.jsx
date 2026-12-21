import { useState } from 'react';
import { ChevronDown, ChevronUp, Play, RotateCcw } from 'lucide-react';
import Button from './Button';
import './RecoveryFilters.css';

export function RecoveryFilters({
  primaryControls = null,
  advancedControls = null,
  actions = null,
  onRun = null,
  onReset = null,
  runLabel = 'Run',
  loading = false,
  defaultExpanded = false,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section className="ui-rec-filters" aria-label="Recovery Filters">
      <div className="ui-rec-filters__main">
        <div className="ui-rec-filters__grid">{primaryControls}</div>

        <div className="ui-rec-filters__actions">
          {onRun ? (
            <Button
              variant="primary"
              size="sm"
              icon={Play}
              loading={loading}
              onClick={onRun}
            >
              {runLabel}
            </Button>
          ) : null}
          {onReset ? (
            <Button
              variant="outline"
              size="sm"
              icon={RotateCcw}
              onClick={onReset}
            >
              Reset
            </Button>
          ) : null}
          {advancedControls ? (
            <Button
              variant="outline"
              size="sm"
              icon={expanded ? ChevronUp : ChevronDown}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? 'Less Filters' : 'More Filters'}
            </Button>
          ) : null}
          {actions}
        </div>
      </div>

      {expanded && advancedControls ? (
        <div className="ui-rec-filters__advanced">{advancedControls}</div>
      ) : null}
    </section>
  );
}

export default RecoveryFilters;
