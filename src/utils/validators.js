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
