import { useMemo, useState } from 'react';
import { Bookmark, Plus, Search } from 'lucide-react';
import {
  AddFavoriteModal,
  Button,
  EmptyState,
  FavoriteCard,
  InputField,
  StatusBadge,
} from '../../components';
import { useApp } from '../../hooks/useApp';
import { useToast } from '../../hooks/useToast';
import './Favorites.css';

const MODULE_CATEGORIES = ['All', 'Billing', 'Payroll', 'Accounts', 'Administration', 'Dashboard'];

export function Favorites() {
  const { favorites, addFavorite, removeFavorite, reorderFavorites } = useApp();
  const { addToast } = useToast();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [addModalOpen, setAddModalOpen] = useState(false);

  const filteredFavorites = useMemo(() => {
    const q = query.trim().toLowerCase();
    return favorites.filter((fav) => {
      if (selectedCategory !== 'All' && fav.module !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        fav.title.toLowerCase().includes(q) ||
        (fav.module || '').toLowerCase().includes(q) ||
        (fav.description || '').toLowerCase().includes(q) ||
        fav.path.toLowerCase().includes(q)
      );
    });
  }, [favorites, query, selectedCategory]);

  const isFiltered = query.trim().length > 0 || selectedCategory !== 'All';

  const handleAdd = async (item) => {
    try {
      await addFavorite(item);
      addToast({
        type: 'success',
        title: 'Added to Favorites',
        message: item.title,
      });
    } catch (err) {
      addToast({
        type: 'warning',
        title: 'Duplicate Prevented',
        message: err.message,
      });
    }
  };

  const handleRemove = async (item) => {
    await removeFavorite(item.path);
    addToast({
      type: 'info',
      title: 'Removed from Favorites',
      message: item.title,
    });
  };

  const handleMove = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= favorites.length) return;
    const copy = [...favorites];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    await reorderFavorites(copy);
  };

  return (
    <div className="screen-favorites">
      <header className="screen-favorites__header">
        <div>
          <div className="screen-favorites__title-row">
            <h1 className="screen-favorites__title">Favorites</h1>
            <StatusBadge status={`${favorites.length} Pinned`} tone="info" />
          </div>
          <p className="screen-favorites__subtitle">
            Manage personal quick-access shortcuts across Billing, Payroll, Accounts, and
            Administration.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          icon={Plus}
          onClick={() => setAddModalOpen(true)}
        >
          Add Favorite
        </Button>
      </header>

      <section className="pm-card screen-favorites__toolbar">
        <div className="screen-favorites__search">
          <InputField
            icon={Search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search favorites by screen name, module, or route..."
            aria-label="Search favorites"
          />
        </div>

        <div className="screen-favorites__filters" role="tablist" aria-label="Filter by module">
          {MODULE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`screen-favorites__filter-pill ${
                selectedCategory === cat ? 'screen-favorites__filter-pill--active' : ''
              }`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {favorites.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No favorite screens added yet"
          description="Pin frequently used screens such as RO – Print Media, Client Bill – Print Media, or Publisher Bill for instant navigation."
          action={
            <Button variant="primary" icon={Plus} onClick={() => setAddModalOpen(true)}>
              Add Your First Favorite
            </Button>
          }
        />
      ) : filteredFavorites.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching favorites"
          description="Try clearing your search or selecting the All category filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery('');
                setSelectedCategory('All');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="screen-favorites__grid">
          {filteredFavorites.map((fav, idx) => (
            <FavoriteCard
              key={fav.path}
              item={fav}
              index={idx}
              totalCount={filteredFavorites.length}
              disableReorder={isFiltered}
              onMoveUp={(i) => handleMove(i, -1)}
              onMoveDown={(i) => handleMove(i, 1)}
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}

      <AddFavoriteModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        existingPaths={favorites.map((f) => f.path)}
        onAddFavorite={handleAdd}
      />
    </div>
  );
}

export default Favorites;
