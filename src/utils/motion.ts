import { useEffect, useState } from 'react';

const MOTION_STORAGE_KEY = 'bureau_reduced_motion_v1';

let reducedMotionFlag = false;
if (typeof window !== 'undefined') {
  try {
    reducedMotionFlag = window.localStorage.getItem(MOTION_STORAGE_KEY) === 'true';
    if (reducedMotionFlag) {
      document.documentElement.classList.add('reduced-motion');
    }
  } catch {
    reducedMotionFlag = false;
  }
}

const listeners = new Set<(val: boolean) => void>();

export function setReducedMotionPreference(val: boolean) {
  reducedMotionFlag = val;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, String(val));
    } catch {
      // Ignore
    }
    document.documentElement.classList.toggle('reduced-motion', val);
  }
  listeners.forEach((fn) => fn(val));
}

export function useReducedMotionPref(): boolean {
  const [pref, setPref] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return true;
    }
    return reducedMotionFlag;
  });

  useEffect(() => {
    const fn = (val: boolean) => setPref(val);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  return pref;
}

export const BUREAU_EASE = [0.16, 1, 0.3, 1] as const;
