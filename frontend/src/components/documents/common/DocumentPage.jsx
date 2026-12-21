import { useId } from 'react';
import './DocumentPage.css';

export function DocumentPage({
  templateId = 'corporate-blue',
  paperSize = 'A4',
  orientation = 'portrait',
  marginsMm = { top: 12, right: 12, bottom: 12, left: 12 },
  primaryColor = '',
  secondaryColor = '',
  children,
}) {
  const scopeId = useId().replace(/:/g, '');
  const sizeClass = paperSize === 'A5' ? 'a5' : 'a4';
  const orientClass = orientation === 'landscape' ? 'landscape' : 'portrait';
  const safeTemplate = ['corporate-blue', 'minimal-monochrome', 'modern-accent'].includes(templateId)
    ? templateId
    : 'corporate-blue';

  const sanitizeHex = (h, fb) => (/^#[0-9a-fA-F]{6}$/.test(String(h || '')) ? h : fb);
  const pCol = sanitizeHex(primaryColor, '#0284c7');
  const sCol = sanitizeHex(secondaryColor, '#0f172a');

  const mt = Math.max(4, Math.min(35, Number(marginsMm?.top ?? 12)));
  const mr = Math.max(4, Math.min(35, Number(marginsMm?.right ?? 12)));
  const mb = Math.max(4, Math.min(35, Number(marginsMm?.bottom ?? 12)));
  const ml = Math.max(4, Math.min(35, Number(marginsMm?.left ?? 12)));

  return (
    <>
      <style>{`
        .ui-doc-sheet-frame[data-doc-scope="${scopeId}"] {
          --doc-custom-primary: ${pCol};
          --doc-custom-secondary: ${sCol};
          --doc-margin-top: ${mt}mm;
          --doc-margin-right: ${mr}mm;
          --doc-margin-bottom: ${mb}mm;
          --doc-margin-left: ${ml}mm;
        }
      `}</style>
      <article
        id="doc-printable-root"
        data-doc-scope={scopeId}
        className={`ui-doc-sheet-frame doc-template-${safeTemplate} doc-paper--${sizeClass}-${orientClass}`}
      >
        {children}
      </article>
    </>
  );
}

export default DocumentPage;
