import { useCallback, useEffect, useRef, useState } from 'react';
import { createIdempotencyKey } from '../api/apiClient';
import { normalizeApiError } from '../api/apiErrorHandler';
import { apiCache } from '../utils/apiCache';

/**
 * Financial & State Mutation Hook (Phase 13).
 * Enforces an in-flight double-submit lock, generates a stable `idempotencyKey`
 * per logical action, and invalidates specified cache prefixes on success.
 */
export function useApiMutation(mutationFn, options = {}) {
  const { invalidatePrefixes = [], idempotencyPrefix = 'mut', onSuccess, onError } = options;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const inFlightRef = useRef(false);
  const fnRef = useRef(mutationFn);

  useEffect(() => {
    fnRef.current = mutationFn;
  }, [mutationFn]);

  const mutate = useCallback(
    async (payload, callOptions = {}) => {
      if (inFlightRef.current) {
        return null;
      }
      inFlightRef.current = true;
      setSubmitting(true);
      setError(null);

      const idempotencyKey = callOptions.idempotencyKey || createIdempotencyKey(idempotencyPrefix);

      try {
        const result = await fnRef.current(payload, {
          ...callOptions,
          idempotencyKey,
        });
        invalidatePrefixes.forEach((prefix) => apiCache.invalidateByPrefix(prefix));
        setData(result);
        setSubmitting(false);
        inFlightRef.current = false;
        if (typeof onSuccess === 'function') {
          onSuccess(result, payload);
        }
        return result;
      } catch (err) {
        const normalized = normalizeApiError(err);
        setError(normalized);
        setSubmitting(false);
        inFlightRef.current = false;
        if (typeof onError === 'function') {
          onError(normalized, payload);
        }
        throw normalized;
      }
    },
    [idempotencyPrefix, invalidatePrefixes, onError, onSuccess]
  );

  const reset = useCallback(() => {
    setError(null);
    setData(null);
    setSubmitting(false);
    inFlightRef.current = false;
  }, []);

  return {
    mutate,
    submitting,
    error,
    data,
    reset,
  };
}
