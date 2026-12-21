/**
 * Lazy-loading PDF engine helper (Phase 14 Performance Optimization).
 * Defers jsPDF and jspdf-autotable chunks strictly until a PDF export action occurs.
 */
export async function loadPdfEngine() {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  return {
    jsPDF,
    autoTable: autoTableModule.default || autoTableModule,
  };
}
