/**
 * Standardized API Response Envelope & Pagination Normalizer (Phase 13).
 * Supports both future ASP.NET Core REST payloads (plain objects/arrays or { items, totalCount })
 * and standard frontend { success, data, pagination, message } contracts seamlessly.
 */

export function buildSuccessResponse(data, message = 'Operation completed successfully') {
  return {
    success: true,
    data,
    message,
  };
}

export function buildPaginatedResponse(
  records = [],
  { page = 1, pageSize = 20, totalRecords = null } = {}
) {
  const safeList = Array.isArray(records) ? records : [];
  const total = totalRecords !== null ? Number(totalRecords) : safeList.length;
  const safeSize = Math.max(1, Number(pageSize || 20));
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  return {
    success: true,
    data: safeList,
    pagination: {
      page: Math.max(1, Number(page || 1)),
      pageSize: safeSize,
      totalRecords: total,
      totalPages,
    },
  };
}

export function normalizeHttpResponse(axiosResponse) {
  if (!axiosResponse) return buildSuccessResponse(null, 'No content');
  if (axiosResponse.status === 204 || axiosResponse.data === '' || axiosResponse.data === undefined) {
    return buildSuccessResponse(null, 'Operation completed');
  }

  const raw = axiosResponse.data;
  const contentType = String(
    axiosResponse.headers?.['content-type'] || axiosResponse.headers?.get?.('content-type') || ''
  ).toLowerCase();
  if (
    contentType.includes('text/html') ||
    (typeof raw === 'string' && /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(raw))
  ) {
    const err = new Error(
      'Received an unexpected HTML response instead of JSON from the backend API. Verify the API base URL and tunnel status.'
    );
    err.code = 'INVALID_RESPONSE';
    err.status = Number(axiosResponse.status || 502);
    err.normalized = {
      success: false,
      message: err.message,
      code: 'INVALID_RESPONSE',
      errors: {},
      status: err.status,
      isCanceled: false,
      isTimeout: false,
      isConflict: false,
      isUnauthorized: false,
    };
    throw err;
  }

  // Already in { success: true, ... } shape
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && raw.success === true) {
    return raw;
  }

  // ASP.NET Core common paginated DTO shape: { items, totalCount, page, pageSize }
  if (
    raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    Array.isArray(raw.items) &&
    Number.isFinite(Number(raw.totalCount))
  ) {
    return buildPaginatedResponse(raw.items, {
      page: raw.page || 1,
      pageSize: raw.pageSize || 20,
      totalRecords: raw.totalCount,
    });
  }

  // Unwrapped array or object payload from REST endpoint
  return buildSuccessResponse(raw);
}

/**
 * Extracts raw data payload for legacy caller compatibility (`service.getOrders()` -> `Array | Object`).
 */
export function unwrapServicePayload(res) {
  if (res && typeof res === 'object' && !Array.isArray(res) && res.success === true && 'data' in res) {
    return res.data;
  }
  return res;
}
