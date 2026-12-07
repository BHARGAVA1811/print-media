import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';
import './Toast.css';

const ICON_MAP = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function Toast({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="ui-toast-container" aria-live="polite">
      {toasts.map((toast) => {
        const type = toast.type || 'info';
        const Icon = ICON_MAP[type] || Info;
        return (
          <div key={toast.id} className={`ui-toast ui-toast--${type}`}>
            <Icon size={18} className="ui-toast__icon" />
            <div className="ui-toast__content">
              {toast.title && <p className="ui-toast__title">{toast.title}</p>}
              {toast.message && <p className="ui-toast__message">{toast.message}</p>}
            </div>
            <button
              type="button"
              className="ui-toast__close"
              onClick={() => onDismiss?.(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default Toast;
