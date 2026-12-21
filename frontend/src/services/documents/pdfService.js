/**
 * Centralized Canonical PDF Generator (Phase 12).
 * Lazy-loads jsPDF + jspdf-autotable only on demand, renders searchable multi-page PDFs
 * directly from normalized Canonical Document Data using identical branding, margins,
 * tables, tax breakdowns, and totals as the HTML preview.
 */

import { buildDocumentFileName } from '../../utils/documents/documentFileNameUtils';
import { cleanDocText, formatDocDate, formatPdfCurrency } from '../../utils/documents/documentFormattingUtils';
import { validateSafeImageDataUrl } from '../../utils/documents/documentValidationUtils';
import { documentSettingsService } from './documentSettingsService';

function hexToRgb(hex, fallback = [15, 41, 66]) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function resolveTemplateRgb(templateId, settings) {
  if (templateId === 'minimal-monochrome') {
    return { primary: [17, 24, 39], soft: [243, 244, 246], isMono: true };
  }
  if (templateId === 'modern-accent') {
    return {
      primary: hexToRgb(settings?.branding?.primaryColor, [2, 132, 199]),
      soft: [240, 249, 255],
      isMono: false,
    };
  }
  return { primary: [15, 41, 66], soft: [239, 246, 255], isMono: false };
}

export const pdfService = {
  async downloadDocumentPDF(canonicalDoc, options = {}) {
    if (!canonicalDoc) throw new Error('Document data is unavailable for PDF generation.');

    const perms = documentSettingsService.getDocumentPermissions();
    if (!perms.canDownloadDocuments) {
      throw new Error('You do not have permission to download PDF documents.');
    }

    const settings = options.settings || documentSettingsService.getDocumentSettingsSync(canonicalDoc.companyId);
    const templateId =
      options.templateId ||
      documentSettingsService.resolveTemplateId(canonicalDoc.documentType, canonicalDoc.companyId);

    const paperSize = (options.paperSize || canonicalDoc.recommendedPaperSize || settings.page?.paperSize || 'A4').toLowerCase();
    const orientation = options.orientation || canonicalDoc.recommendedOrientation || settings.page?.orientation || 'portrait';
    const marginsMm = options.marginsMm || settings.page?.marginsMm || { top: 12, right: 12, bottom: 12, left: 12 };

    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ]);

    const doc = new jsPDF({
      orientation: orientation === 'landscape' ? 'landscape' : 'portrait',
      unit: 'pt',
      format: paperSize === 'a5' ? 'a5' : 'a4',
    });

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const mmToPt = 2.83465;
    const mLeft = Math.max(18, Number(marginsMm.left || 12) * mmToPt);
    const mRight = Math.max(18, Number(marginsMm.right || 12) * mmToPt);
    const mTop = Math.max(20, Number(marginsMm.top || 12) * mmToPt);
    const contentW = pageW - mLeft - mRight;
    const theme = resolveTemplateRgb(templateId, settings);

    let y = mTop;

    // 1. Company Header & Title Block
    const comp = canonicalDoc.companySnapshot || {};
    const hf = settings.headerFooter || {};
    const safeLogo = hf.showLogo !== false ? validateSafeImageDataUrl(comp.logoDataUrl || settings.branding?.logoDataUrl) : '';

    let textStartX = mLeft;
    if (safeLogo) {
      try {
        const mime = safeLogo.startsWith('data:image/jpeg') ? 'JPEG' : safeLogo.startsWith('data:image/webp') ? 'WEBP' : 'PNG';
        doc.addImage(safeLogo, mime, mLeft, y, 42, 42, undefined, 'FAST');
        textStartX = mLeft + 52;
      } catch {
        textStartX = mLeft;
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...theme.primary);
    doc.text(cleanDocText(comp.name, 'Agency Entity'), textStartX, y + 12, {
      maxWidth: contentW * 0.58,
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const compLines = [
      comp.tradingName ? `Trading As: ${comp.tradingName}` : '',
      hf.showCompanyAddress !== false ? cleanDocText(comp.address) : '',
      cleanDocText(canonicalDoc.branchLabel ? `Branch: ${canonicalDoc.branchLabel}` : ''),
      comp.gstin ? `GSTIN: ${comp.gstin}` : '',
      comp.pan ? `PAN: ${comp.pan}` : '',
      hf.showContactDetails !== false
        ? [comp.phone ? `Ph: ${comp.phone}` : '', comp.email || '', comp.website || ''].filter(Boolean).join(' | ')
        : '',
    ].filter(Boolean);

    let compY = y + 24;
    compLines.forEach((line) => {
      doc.text(line, textStartX, compY, { maxWidth: contentW * 0.58 });
      compY += 10.5;
    });

    // Right side Title badge & Status
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...theme.primary);
    doc.text(cleanDocText(canonicalDoc.title).toUpperCase(), pageW - mRight, y + 12, {
      align: 'right',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(`Ref #: ${cleanDocText(canonicalDoc.documentNumber)}`, pageW - mRight, y + 26, { align: 'right' });
    if (canonicalDoc.documentDate) {
      doc.text(`Date: ${formatDocDate(canonicalDoc.documentDate)}`, pageW - mRight, y + 37, { align: 'right' });
    }
    if (canonicalDoc.status) {
      doc.text(`Status: ${canonicalDoc.status}`, pageW - mRight, y + 48, { align: 'right' });
    }

    y = Math.max(compY + 6, y + 60);

    // Header separator line
    doc.setDrawColor(...theme.primary);
    doc.setLineWidth(1.2);
    doc.line(mLeft, y, pageW - mRight, y);
    y += 10;

    if (canonicalDoc.disclaimer || canonicalDoc.watermarkText) {
      doc.setFillColor(...theme.soft);
      doc.rect(mLeft, y, contentW, 18, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...theme.primary);
      doc.text(cleanDocText(canonicalDoc.watermarkText || canonicalDoc.disclaimer), mLeft + 6, y + 12, {
        maxWidth: contentW - 12,
      });
      y += 24;
    }

    // 2. Party & Metadata Two-Column Strip
    const metaPairs = (canonicalDoc.metadata || []).filter((m) => cleanDocText(m.value));
    const party = canonicalDoc.partyDetails;
    if (party || metaPairs.length > 0) {
      const boxStartY = y;
      let leftY = boxStartY + 10;
      let rightY = boxStartY + 10;
      const halfW = contentW * 0.48;

      if (party) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...theme.primary);
        doc.text(cleanDocText(party.heading, 'Party Details'), mLeft, leftY);
        leftY += 12;

        doc.setTextColor(15, 23, 42);
        doc.setFontSize(9.5);
        const nameLines = doc.splitTextToSize(cleanDocText(party.name), halfW);
        doc.text(nameLines, mLeft, leftY);
        leftY += nameLines.length * 11;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        const partyLines = [
          ...(party.addressLines || []),
          party.gstin ? `GSTIN: ${party.gstin}` : '',
          party.pan ? `PAN: ${party.pan}` : '',
          party.mobile ? `Mob: ${party.mobile}` : '',
          party.email || '',
          ...(party.extraLines || []),
        ].filter(Boolean);

        partyLines.forEach((line) => {
          const split = doc.splitTextToSize(cleanDocText(line), halfW);
          doc.text(split, mLeft, leftY);
          leftY += split.length * 9.5;
        });
      }

      if (metaPairs.length > 0) {
        const metaX = mLeft + contentW * 0.52;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...theme.primary);
        doc.text('DOCUMENT METADATA', metaX, rightY);
        rightY += 12;

        metaPairs.forEach((m) => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(71, 85, 105);
          doc.text(`${m.label}:`, metaX, rightY);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(15, 23, 42);
          doc.text(cleanDocText(m.value, '—'), pageW - mRight, rightY, { align: 'right', maxWidth: halfW * 0.62 });
          rightY += 11;
        });
      }

      y = Math.max(leftY, rightY) + 8;
    }

    // 3. Warnings banner if present
    if (Array.isArray(canonicalDoc.warnings) && canonicalDoc.warnings.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(180, 83, 9);
      canonicalDoc.warnings.forEach((w) => {
        const txt = doc.splitTextToSize(`Notice: ${cleanDocText(w.message || w)}`, contentW);
        doc.text(txt, mLeft, y);
        y += txt.length * 10;
      });
      y += 4;
    }

    // 4. Primary Document Table (supports 10 / 50 / 100 / 500+ rows via autoTable paging & repeating headers)
    const tbl = canonicalDoc.table;
    if (tbl && Array.isArray(tbl.columns) && tbl.columns.length > 0) {
      const head = [tbl.columns.map((c) => c.label)];
      const body = (tbl.rows || []).map((row) =>
        tbl.columns.map((c) => {
          const val = row[c.key];
          if (c.isCurrency) return formatPdfCurrency(val);
          return cleanDocText(val, '—');
        })
      );
      if (tbl.totalsRow) {
        body.push(
          tbl.columns.map((c) => {
            const val = tbl.totalsRow[c.key];
            if (c.isCurrency && val !== undefined && val !== '') return formatPdfCurrency(val);
            return cleanDocText(val, '');
          })
        );
      }

      const columnStyles = {};
      tbl.columns.forEach((c, idx) => {
        if (c.align === 'right' || c.isCurrency) {
          columnStyles[idx] = { halign: 'right' };
        }
      });

      autoTable(doc, {
        startY: y,
        margin: { left: mLeft, right: mRight, top: 28, bottom: 38 },
        head,
        body: body.length ? body : [[cleanDocText(tbl.emptyMessage, 'No records available.')]],
        theme: theme.isMono ? 'grid' : 'striped',
        headStyles: {
          fillColor: theme.isMono ? [243, 244, 246] : theme.primary,
          textColor: theme.isMono ? [17, 24, 39] : [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.8,
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [15, 23, 42],
          cellPadding: 3.5,
          overflow: 'linebreak',
        },
        columnStyles,
        didParseCell: (hook) => {
          if (tbl.totalsRow && hook.row.index === body.length - 1) {
            hook.cell.styles.fontStyle = 'bold';
            hook.cell.styles.fillColor = theme.soft;
          }
        },
      });

      y = (doc.lastAutoTable?.finalY || y) + 14;
    }

    // Check remaining vertical space before Totals / Summary / Signatures
    const ensureSpace = (needed = 90) => {
      if (y + needed > pageH - 44) {
        doc.addPage();
        y = mTop;
      }
    };

    // 5. Financial Summary & Amount In Words
    if (Array.isArray(canonicalDoc.financialSummary) && canonicalDoc.financialSummary.length > 0) {
      ensureSpace(100);
      const boxW = Math.min(260, contentW * 0.48);
      const boxX = pageW - mRight - boxW;
      let sy = y;

      canonicalDoc.financialSummary.forEach((item) => {
        if (item.highlight) {
          doc.setFillColor(...theme.soft);
          doc.rect(boxX, sy - 9, boxW, 16, 'F');
        }
        doc.setFont('helvetica', item.highlight ? 'bold' : 'normal');
        doc.setFontSize(item.highlight ? 9.5 : 8.5);
        doc.setTextColor(...(item.highlight ? theme.primary : [51, 65, 85]));
        doc.text(cleanDocText(item.label), boxX + 6, sy);
        doc.text(
          item.rawDisplay ? cleanDocText(item.rawDisplay) : formatPdfCurrency(item.value),
          pageW - mRight - 6,
          sy,
          { align: 'right' }
        );
        sy += item.highlight ? 18 : 13;
      });

      // Left column alongside summary: Amount in Words & Bank Details
      let leftSy = y;
      const leftW = contentW - boxW - 16;
      if (canonicalDoc.amountInWords) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...theme.primary);
        doc.text('AMOUNT IN WORDS', mLeft, leftSy);
        leftSy += 11;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(15, 23, 42);
        const wordsLines = doc.splitTextToSize(cleanDocText(canonicalDoc.amountInWords), leftW);
        doc.text(wordsLines, mLeft, leftSy);
        leftSy += wordsLines.length * 10.5 + 8;
      }

      if (canonicalDoc.bankDetails?.bankName || canonicalDoc.bankDetails?.accountNumber) {
        const bk = canonicalDoc.bankDetails;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...theme.primary);
        doc.text('BANK DETAILS', mLeft, leftSy);
        leftSy += 11;
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        const bLines = [
          bk.bankName ? `Bank: ${bk.bankName}` : '',
          bk.accountName ? `A/c Name: ${bk.accountName}` : '',
          bk.accountNumber ? `A/c No: ${bk.accountNumber}` : '',
          bk.ifsc ? `IFSC: ${bk.ifsc}` : '',
          bk.branch ? `Branch: ${bk.branch}` : '',
        ].filter(Boolean);
        bLines.forEach((l) => {
          doc.text(l, mLeft, leftSy, { maxWidth: leftW });
          leftSy += 10;
        });
      }

      y = Math.max(sy, leftSy) + 12;
    }

    // 6. Narration, Terms & Signatory
    if (canonicalDoc.narration) {
      ensureSpace(32);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...theme.primary);
      doc.text('REMARKS / NARRATION', mLeft, y);
      y += 11;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      const narLines = doc.splitTextToSize(cleanDocText(canonicalDoc.narration), contentW);
      doc.text(narLines, mLeft, y);
      y += narLines.length * 10 + 10;
    }

    const termsList = canonicalDoc.notesAndTerms || [];
    const sig = canonicalDoc.signatures || {};
    const showSig = hf.showAuthorizedSignatory !== false;

    if (termsList.length > 0 || showSig) {
      ensureSpace(64);
      let sigY = y;
      if (termsList.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...theme.primary);
        doc.text('TERMS & CONDITIONS', mLeft, sigY);
        sigY += 11;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(71, 85, 105);
        termsList.forEach((t) => {
          const split = doc.splitTextToSize(cleanDocText(t), contentW * 0.62);
          doc.text(split, mLeft, sigY);
          sigY += split.length * 9.5 + 2;
        });
      }

      if (showSig) {
        const sigRightX = pageW - mRight;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`For ${cleanDocText(comp.name)}`, sigRightX, y + 4, { align: 'right' });

        const safeSig = sig.showSignatureImage
          ? validateSafeImageDataUrl(settings?.branding?.signatureDataUrl)
          : '';
        if (safeSig) {
          try {
            const mime = safeSig.startsWith('data:image/jpeg') ? 'JPEG' : safeSig.startsWith('data:image/webp') ? 'WEBP' : 'PNG';
            doc.addImage(safeSig, mime, sigRightX - 96, y + 8, 96, 32, undefined, 'FAST');
          } catch {
            // Skip invalid signature image quietly without breaking PDF
          }
        }
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(cleanDocText(sig.authorizedSignatoryLabel, 'Authorized Signatory'), sigRightX, y + 48, {
          align: 'right',
        });
      }
    }

    // 7. Page Numbers & Footer Message across every rendered page
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i += 1) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      if (hf.showFooterMessage !== false && hf.footerMessage) {
        doc.text(cleanDocText(hf.footerMessage), mLeft, pageH - 18, { maxWidth: contentW * 0.72 });
      }
      if (hf.showPageNumbers !== false) {
        doc.text(`Page ${i} of ${pageCount}`, pageW - mRight, pageH - 18, { align: 'right' });
      }
    }

    const fileName = buildDocumentFileName({
      documentType: canonicalDoc.documentType,
      documentNumber: canonicalDoc.documentNumber,
      fromDate: options.fromDate,
      toDate: options.toDate,
      extension: 'pdf',
    });

    doc.save(fileName);
    return { fileName, pageCount };
  },
};
