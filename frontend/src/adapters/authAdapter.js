/**
 * Authentication Request & Response DTO Adapter (Phase 13).
 * Explicit camelCase/PascalCase normalization without fabricating tokens or credentials.
 */

export const authAdapter = {
  toLoginRequest({ username, password }) {
    return {
      username: String(username || '').trim(),
      password: String(password || ''),
    };
  },

  fromLoginResponse(raw = {}) {
    const srcUser = raw.user || raw.profile || raw;
    const accessToken = raw.accessToken || raw.token || '';
    const user = {
      id: srcUser.id || srcUser.userId || '',
      username: srcUser.username || srcUser.userName || '',
      fullName: srcUser.fullName || srcUser.displayName || srcUser.username || '',
      role: srcUser.role || srcUser.roleName || 'Viewer',
      email: srcUser.email || '',
      department: srcUser.department || '',
      avatarInitials:
        srcUser.avatarInitials ||
        String(srcUser.fullName || srcUser.username || 'U')
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
      defaultBranch: srcUser.defaultBranch || srcUser.branchId || '',
      permissions: Array.isArray(srcUser.permissions || raw.permissions)
        ? srcUser.permissions || raw.permissions
        : [],
      lastLogin: srcUser.lastLogin || new Date().toISOString(),
    };

    return { user, accessToken };
  },
};
