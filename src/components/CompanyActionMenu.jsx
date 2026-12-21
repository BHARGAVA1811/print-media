import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  EllipsisVertical,
  Eye,
  GitBranch,
  Pencil,
  PowerOff,
  Trash2,
} from 'lucide-react';
import './CompanyActionMenu.css';

export function CompanyActionMenu({
  company,
  permissions = {},
  onView,
  onEdit,
  onManageBranches,
  onToggleStatus,
  onDelete,
  isOpen: controlledOpen,
  onOpenChange,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = useCallback(
    (next) => {
      if (controlledOpen === undefined) setInternalOpen(next);
      onOpenChange?.(next);
    },
    [controlledOpen, onOpenChange]
  );

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();
  const [position, setPosition] = useState({ top: 0, left: 0, placement: 'bottom' });

  const isInactive = company?.status === 'Inactive' || company?.isActive === false;

  const actions = [
    permissions.viewCompany !== false && onView
      ? {
          key: 'view',
          label: 'View Company',
          icon: Eye,
          tone: 'neutral',
          onSelect: () => onView(company),
        }
      : null,
    permissions.editCompany && onEdit
      ? {
          key: 'edit',
          label: 'Edit Company',
          icon: Pencil,
          tone: 'primary',
          onSelect: () => onEdit(company),
        }
      : null,
    permissions.manageBranches && onManageBranches
      ? {
          key: 'branches',
          label: 'Manage Branches',
          icon: GitBranch,
          tone: 'primary',
          onSelect: () => onManageBranches(company),
        }
      : null,
    isInactive && permissions.activateCompany && onToggleStatus
      ? {
          key: 'activate',
          label: 'Activate Company',
          icon: CheckCircle2,
          tone: 'success',
          onSelect: () => onToggleStatus(company, 'activate'),
        }
      : null,
    !isInactive && permissions.deactivateCompany && onToggleStatus
      ? {
          key: 'deactivate',
          label: 'Deactivate Company',
          icon: PowerOff,
          tone: 'warning',
          onSelect: () => onToggleStatus(company, 'deactivate'),
        }
      : null,
    permissions.deleteCompany && onDelete
      ? {
          key: 'delete',
          label: 'Delete Company',
          icon: Trash2,
          tone: 'danger',
          dividerBefore: true,
          onSelect: () => onDelete(company),
        }
      : null,
  ].filter(Boolean);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 216;
    const estimatedHeight = actions.length * 38 + 20;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    let left = rect.right - menuWidth;
    if (left < 12) left = 12;
    if (left + menuWidth > viewportW - 12) {
      left = Math.max(12, viewportW - menuWidth - 12);
    }

    const spaceBelow = viewportH - rect.bottom - 12;
    const placement = spaceBelow < estimatedHeight && rect.top > estimatedHeight ? 'top' : 'bottom';
    const top = placement === 'bottom' ? rect.bottom + 6 : Math.max(12, rect.top - estimatedHeight - 6);

    setPosition({ top, left, placement });
  }, [actions.length]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const frame = requestAnimationFrame(() => {
      const firstItem = menuRef.current?.querySelector('[role="menuitem"]');
      firstItem?.focus?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus?.();
      }
    };
    const handleViewportChange = () => updatePosition();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [isOpen, setOpen, updatePosition]);

  if (actions.length === 0) return null;

  const handleMenuKeyDown = (e) => {
    const items = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') || []);
    if (items.length === 0) return;
    const currentIndex = items.indexOf(document.activeElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(currentIndex + 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div
      className="company-action-menu"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`company-action-menu__trigger${isOpen ? ' company-action-menu__trigger--open' : ''}`}
        aria-label={`Actions for ${company?.name || 'company'}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(!isOpen);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            e.stopPropagation();
            setOpen(true);
          }
        }}
      >
        <EllipsisVertical size={18} />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={`${company?.shortName || company?.name || 'Company'} actions`}
            className={`company-action-menu__popover company-action-menu__popover--${position.placement}`}
            style={{ top: `${position.top}px`, left: `${position.left}px` }}
            onKeyDown={handleMenuKeyDown}
            onClick={(e) => e.stopPropagation()}
          >
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <div key={action.key}>
                  {action.dividerBefore && <div className="company-action-menu__divider" role="separator" />}
                  <button
                    type="button"
                    role="menuitem"
                    className={`company-action-menu__item company-action-menu__item--${action.tone}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setOpen(false);
                      action.onSelect();
                    }}
                  >
                    <Icon size={15} className="company-action-menu__icon" />
                    <span>{action.label}</span>
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

export default CompanyActionMenu;
