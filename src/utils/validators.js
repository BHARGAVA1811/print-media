export function isRequired(value) {
  return value !== null && value !== undefined && String(value).trim().length > 0;
}

export function isValidGSTIN(gstin) {
  if (!gstin || !String(gstin).trim()) return true;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(
    String(gstin).trim().toUpperCase()
  );
}

export function isValidPAN(pan) {
  if (!pan || !String(pan).trim()) return true;
  return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(String(pan).trim().toUpperCase());
}

export function isValidIndianPin(pin) {
  if (!pin || !String(pin).trim()) return true;
  return /^[1-9][0-9]{5}$/.test(String(pin).trim());
}

export function isValidEmail(email) {
  if (!email || !String(email).trim()) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

export function isNonNegativeNumber(val) {
  if (val === '' || val === null || val === undefined) return true;
  const num = Number(val);
  return !Number.isNaN(num) && Number.isFinite(num) && num >= 0;
}

export function normalizeName(val) {
  return String(val || '').trim().toLowerCase();
}

export function normalizeWhitespace(val) {
  return String(val || '').trim().replace(/\s+/g, ' ');
}

export function normalizeCompanyCode(val) {
  return String(val || '').trim().replace(/\s+/g, '').toUpperCase();
}

export function isValidIndianMobile(mobile) {
  if (!mobile || !String(mobile).trim()) return true;
  const cleaned = String(mobile).trim().replace(/[\s()-]/g, '');
  return /^(?:\+91|91|0)?[6-9][0-9]{9}$/.test(cleaned);
}

export function isValidWebsiteUrl(url) {
  if (!url || !String(url).trim()) return true;
  const raw = String(url).trim();
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function isValidCIN(cin, companyType = '') {
  if (!cin || !String(cin).trim()) return true;
  const val = String(cin).trim().toUpperCase();
  if (companyType === 'LLP') {
    return /^[A-Z]{3}-?[0-9]{4}$/.test(val) || /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(val);
  }
  return /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(val);
}

export function isValidGSTStateCode(code) {
  if (!code || !String(code).trim()) return true;
  return /^(0[1-9]|[1-2][0-9]|3[0-8]|97|99)$/.test(String(code).trim());
}
