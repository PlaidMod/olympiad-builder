import { useCallback, useEffect, useRef, useState } from 'react';
import type { StopwatchData, StopwatchSplit } from '../../types/domain';

export interface UseStopwatchResult {
  isRunning: boolean;
  elapsedMs: number;
  splits: StopwatchSplit[];
  start: () => void;
  stop: () => void;
  reset: () => void;
  split: (label: string) => void;
  toStopwatchData: () => StopwatchData;
}

export function useStopwatch(): UseStopwatchResult {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [splits, setSplits] = useState<StopwatchSplit[]>([]);
  const lastStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const step = useCallback(() => {
    if (!isRunning || lastStartRef.current == null) return;
    const now = Date.now();
    setElapsedMs((prev) => prev + (now - lastStartRef.current!));
    lastStartRef.current = now;
    rafRef.current = requestAnimationFrame(step);
  }, [isRunning]);

  const start = useCallback(() => {
    if (isRunning) return;
    lastStartRef.current = Date.now();
    setIsRunning(true);
    rafRef.current = requestAnimationFrame(step);
  }, [isRunning, step]);

  const stop = useCallback(() => {
    if (!isRunning) return;
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    const now = Date.now();
    const lastStart = lastStartRef.current;
    if (lastStart != null) {
      setElapsedMs((prev) => prev + (now - lastStart));
    }
    lastStartRef.current = null;
    setIsRunning(false);
  }, [isRunning]);

  const reset = useCallback(() => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    setElapsedMs(0);
    setSplits([]);
    lastStartRef.current = null;
    setIsRunning(false);
  }, []);

  const split = useCallback(
    (label: string) => {
      setSplits((prev) => [...prev, { label, timeS: elapsedMs / 1000 }]);
    },
    [elapsedMs]
  );

  const toStopwatchData = useCallback(
    (): StopwatchData => ({
      splits,
      totalTimeS: elapsedMs / 1000,
    }),
    [splits, elapsedMs]
  );

  useEffect(() => {
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return {
    isRunning,
    elapsedMs,
    splits,
    start,
    stop,
    reset,
    split,
    toStopwatchData,
  };
}
