"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Polling hook with exponential backoff; stops when `stopWhen` returns true. */
export function useLiveQuery<T>(
  fetcher: () => Promise<T>,
  opts: { intervalMs?: number; maxIntervalMs?: number; stopWhen?: (data: T) => boolean; enabled?: boolean } = {},
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  const stopRef = useRef(opts.stopWhen);
  useEffect(() => {
    fetcherRef.current = fetcher;
    stopRef.current = opts.stopWhen;
  });

  const load = useCallback(async () => {
    try {
      const result = await fetcherRef.current();
      setData(result);
      setError(null);
      setLoading(false);
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    if (opts.enabled === false) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let delay = opts.intervalMs ?? 3000;
    const maxDelay = opts.maxIntervalMs ?? 15000;
    const tick = async () => {
      const result = await load();
      if (cancelled) return;
      if (result !== null && stopRef.current?.(result)) return;
      timer = setTimeout(tick, delay);
      delay = Math.min(delay * 1.5, maxDelay);
    };
    void tick();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.enabled, load]);

  return { data, error, loading, reload: load };
}
