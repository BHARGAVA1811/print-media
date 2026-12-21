/**
 * Centralized Browser Print Service (Phase 12).
 * Injects transient @page rules cleanly, hides app chrome during printing,
 * and cleans up cleanly on afterprint without mutating business data.
 */

export const printService = {
  printDocument({
    paperSize = 'A4',
    orientation = 'portrait',
    marginsMm = { top: 12, right: 12, bottom: 12, left: 12 },
  } = {}) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const validSize = paperSize === 'A5' ? 'A5' : 'A4';
    const validOrient = orientation === 'landscape' ? 'landscape' : 'portrait';
    const top = Math.max(4, Math.min(35, Number(marginsMm?.top ?? 12)));
    const right = Math.max(4, Math.min(35, Number(marginsMm?.right ?? 12)));
    const bottom = Math.max(4, Math.min(35, Number(marginsMm?.bottom ?? 12)));
    const left = Math.max(4, Math.min(35, Number(marginsMm?.left ?? 12)));

    const styleEl = document.createElement('style');
    styleEl.id = 'doc-system-dynamic-page-rule';
    styleEl.textContent = `@media print { @page { size: ${validSize} ${validOrient}; margin: ${top}mm ${right}mm ${bottom}mm ${left}mm; } }`;

    const prev = document.getElementById('doc-system-dynamic-page-rule');
    if (prev) prev.remove();
    document.head.appendChild(styleEl);

    document.body.classList.add('is-doc-system-printing');

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove('is-doc-system-printing');
      const node = document.getElementById('doc-system-dynamic-page-rule');
      if (node) node.remove();
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1500);
  },
};
