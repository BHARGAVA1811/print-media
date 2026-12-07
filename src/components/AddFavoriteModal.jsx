import { useMemo, useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import { ALL_REGISTERED_SCREENS } from '../mock/navigationData';
import Button from './Button';
import InputField from './InputField';
import Modal from './Modal';
import StatusBadge from './StatusBadge';
import './AddFavoriteModal.css';

export function AddFavoriteModal({
  isOpen = false,
  onClose,
  existingPaths = [],
  onAddFavorite,
}) {
  const [query, setQuery] = useState('');

  const groupedRoutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const candidates = ALL_REGISTERED_SCREENS.filter(
      (s) => s.path !== '/favorites'
    ).filter((s) => {
      if (!q) return true;
      return (
        s.label.toLowerCase().includes(q) ||
        s.module.toLowerCase().includes(q) ||
        s.path.toLowerCase().includes(q)
      );
    });

    const groups = new Map();
    for (const item of candidates) {
      const mod = item.module || 'General';
      if (!groups.has(mod)) groups.set(mod, []);
      groups.get(mod).push(item);
    }
    return Array.from(groups.entries());
  }, [query]);

  const handleAdd = (screen) => {
    onAddFavorite?.({
      path: screen.path,
      title: screen.label,
      module: screen.module,
      description: `Direct shortcut to ${screen.label} (${screen.module}).`,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Screen to Favorites"
      subtitle="Select any registered screen grouped by module"
      size="md"
      footer={
        <Button variant="outline" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="ui-add-fav">
        <InputField
          icon={Search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search screens by name, module, or route..."
          autoFocus
        />

        <div className="ui-add-fav__groups">
          {groupedRoutes.length === 0 ? (
            <p className="ui-add-fav__empty">
              No matching screens found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            groupedRoutes.map(([moduleName, screens]) => (
              <div key={moduleName} className="ui-add-fav__group">
                <div className="ui-add-fav__group-head">
                  <strong>{moduleName}</strong>
                  <StatusBadge status={`${screens.length}`} tone="neutral" />
                </div>
                <ul className="ui-add-fav__list">
                  {screens.map((screen) => {
                    const alreadyAdded = existingPaths.includes(screen.path);
                    return (
                      <li key={screen.path} className="ui-add-fav__row">
                        <div className="ui-add-fav__info">
                          <strong>{screen.label}</strong>
                          <span>{screen.path}</span>
                        </div>
                        <Button
                          variant={alreadyAdded ? 'secondary' : 'outline'}
                          size="sm"
                          icon={alreadyAdded ? Check : Plus}
                          disabled={alreadyAdded}
                          onClick={() => handleAdd(screen)}
                        >
                          {alreadyAdded ? 'Added' : 'Add'}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}

export default AddFavoriteModal;
