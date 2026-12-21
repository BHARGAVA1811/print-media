/**
 * Deprecated in favor of MainLayout's canonical <Breadcrumb /> bar.
 * Returns null so pages do not render a duplicate breadcrumb trail.
 */
export function Breadcrumbs({ items: _items = [] }) {
  return null;
}

export default Breadcrumbs;
