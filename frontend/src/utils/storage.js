/**
 * Backward-Compatible Storage Utility (Phase 13).
 * Delegates cleanly to centralized `src/storage/storageService.js` preserving `pm_billing_*` keys.
 */

import { storageService } from '../storage/storageService.js';

export const storage = storageService;
export default storageService;
