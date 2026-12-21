import { useCallback, useEffect, useRef, useState } from 'react';
import { createAbortController } from '../api/apiClient';
import { normalizeApiError } from '../api/apiErrorHandler';
import { apiCache } from '../utils/apiCache';

/**
 * Declarative Query Hook with Context-Scoped Caching & AbortController (Phase 13).
 * Refetches cleanly when `deps` change or `app-context-changed` fires.
 */
export function useApiQuery(queryFn, deps = [], options = {}) {
  const {
    enabled = true,
    cacheKey = '',
    cacheTtlMs = 0,
    initialData = null,
    refetchOnContextChange = true,
  } = options;

  const [state, setState] = useState(() => ({
    data: initialData,
    loading: Boolean(enabled),
    error: null,
  }));

  const fnRef = useRef(queryFn);
  const abortRef = useRef(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    fnRef.current = queryFn;
  }, [queryFn]);

  const runFetch = useCallback(
    async ({ bypassCache = false } = {}) => {
      if (!enabled) return null;

      if (cacheKey && !bypassCache) {
        const cached = apiCache.get(cacheKey, cacheTtlMs);
        if (cached !== null) {
          setState({ data: cached, loading: false, error: null });
          return cached;
        }
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = createAbortController();
      abortRef.current = controller;
      const reqId = ++requestSeqRef.current;

      setState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const result = await fnRef.current({ signal: controller.signal });
        if (reqId !== requestSeqRef.current) return null;
        if (cacheKey && cacheTtlMs > 0) {
          apiCache.set(cacheKey, result, cacheTtlMs);
        }
        setState({ data: result, loading: false, error: null });
        return result;
      } catch (err) {
        if (reqId !== requestSeqRef.current) return null;
        const normalized = normalizeApiError(err);
        if (!normalized.isCanceled) {
          setState((prev) => ({ ...prev, loading: false, error: normalized }));
        }
        return null;
      }
    },
    [enabled, cacheKey, cacheTtlMs]
  );

  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setTimeout(() => {
      void runFetch();
    }, 0);
    return () => {
      clearTimeout(timer);
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, runFetch, ...deps]);

  useEffect(() => {
    if (!refetchOnContextChange || !enabled) return undefined;
    const onContextChange = () => {
      void runFetch({ bypassCache: true });
    };
    window.addEventListener('app-context-changed', onContextChange);
    return () => window.removeEventListener('app-context-changed', onContextChange);
  }, [enabled, refetchOnContextChange, runFetch]);

  const refetch = useCallback(() => runFetch({ bypassCache: true }), [runFetch]);

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    refetch,
  };
}
