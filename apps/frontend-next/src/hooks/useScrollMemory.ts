
import { useEffect } from 'react';

const getScrollStorageKey = (key: string) => `scroll-memory:${key}`;

export const getStoredScrollY = (key: string) => {
  if (typeof window === 'undefined') return 0;

  const rawValue = window.sessionStorage.getItem(getScrollStorageKey(key));
  if (!rawValue) return 0;

  const parsedValue = Number(rawValue);
  return Number.isFinite(parsedValue) ? parsedValue : 0;
};

export const usePersistScrollMemory = (key: string) => {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const saveScrollPosition = () => {
      window.sessionStorage.setItem(
        getScrollStorageKey(key),
        String(window.scrollY || window.pageYOffset || 0),
      );
    };

    saveScrollPosition();
    window.addEventListener('scroll', saveScrollPosition, { passive: true });
    window.addEventListener('pagehide', saveScrollPosition);

    return () => {
      saveScrollPosition();
      window.removeEventListener('scroll', saveScrollPosition);
      window.removeEventListener('pagehide', saveScrollPosition);
    };
  }, [key]);
};
