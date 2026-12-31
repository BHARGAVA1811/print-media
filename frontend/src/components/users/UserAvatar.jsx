import './UserAvatar.css';

export function UserAvatar({
  src = '',
  initials = '',
  name = '',
  size = 'md',
  className = '',
}) {
  const safeInitials =
    initials ||
    String(name || 'U')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || '')
      .join('')
      .toUpperCase() ||
    'U';

  return (
    <span
      className={`pm-user-avatar pm-user-avatar--${size} ${className}`.trim()}
      aria-hidden={!name}
      title={name || undefined}
    >
      {src ? (
        <img src={src} alt={name || 'User profile'} className="pm-user-avatar__img" />
      ) : (
        <span className="pm-user-avatar__initials">{safeInitials}</span>
      )}
    </span>
  );
}

export default UserAvatar;
