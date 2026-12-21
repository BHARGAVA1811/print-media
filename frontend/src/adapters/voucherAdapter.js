import { toApiDateOnly } from '../utils/dateUtils.js';

/**
 * General Accounting Voucher DTO Adapter (Phase 13).
 * Preserves double-entry DR/CR lines and totals untouched.
 */
export const voucherAdapter = {
  fromDto(dto = {}) {
    if (!dto) return null;
    return {
      ...dto,
      id: dto.id || dto.voucherId || '',
      voucherNumber: dto.voucherNumber || dto.voucherNo || '',
      voucherType: dto.voucherType || 'JournalVoucher',
      voucherDate: toApiDateOnly(dto.voucherDate) || dto.voucherDate || '',
      totalDebit: Number(dto.totalDebit ?? 0),
      totalCredit: Number(dto.totalCredit ?? 0),
      narration: dto.narration || '',
      lines: Array.isArray(dto.lines)
        ? dto.lines.map((line) => ({
            ...line,
            accountId: line.accountId || '',
            accountName: line.accountName || '',
            drCr: String(line.drCr || line.type || 'DR').toUpperCase(),
            amount: Number(line.amount ?? 0),
            lineNarration: line.lineNarration || '',
          }))
        : [],
      status: dto.status || 'Draft',
      branch: dto.branch || '',
      financialYear: dto.financialYear || '',
      rowVersion: dto.rowVersion || dto.etag || '',
    };
  },

  toRequest(model = {}) {
    return {
      id: model.id || undefined,
      voucherNumber: model.voucherNumber || undefined,
      voucherType: model.voucherType || 'JournalVoucher',
      voucherDate: toApiDateOnly(model.voucherDate),
      narration: String(model.narration || '').trim(),
      lines: Array.isArray(model.lines)
        ? model.lines.map((line) => ({
            accountId: line.accountId || '',
            drCr: String(line.drCr || line.type || 'DR').toUpperCase(),
            amount: Number(line.amount ?? 0),
            lineNarration: line.lineNarration || '',
          }))
        : [],
      branch: model.branch || '',
      ...(model.rowVersion ? { rowVersion: model.rowVersion } : {}),
    };
  },
};
