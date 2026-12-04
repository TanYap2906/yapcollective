import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { bundledContent } from '../data/bundledContent';
import { replaceUnitData } from '../data/units';
import { validateCatalog } from '../data/validateContent';
import { apiUrl } from './api';
import type { ContentCatalog } from '../data/contentTypes';

const CACHE_KEY = 'publishedContent.v1';
let current: ContentCatalog = bundledContent;
let etag: string | undefined;
let restored = false;
let lastCheck = 0;
let pending: Promise<void> | undefined;
const listeners = new Set<() => void>();
function apply(content: ContentCatalog) {
  if (JSON.stringify(current) === JSON.stringify(content)) return;
  current = content;
  replaceUnitData(content.lessons);
  listeners.forEach(listener => listener());
}
export function refreshContent(force = false): Promise<void> {
  if (pending) return pending;
  if (!force && Date.now() - lastCheck < 30000) return Promise.resolve();
  pending = (async () => {
    if (!restored) {
      restored = true;
      try {
        const raw = await AsyncStorage.getItem(CACHE_KEY);
        if (raw) {
          const cached = JSON.parse(raw);
          validateCatalog(cached.catalog);
          apply(cached.catalog); etag = cached.etag;
        }
      } catch { /* A damaged cache must not hide bundled lessons. */ }
    }
    try {
      const response = await fetch(apiUrl('/api/content'), {
        headers: etag ? { 'If-None-Match': etag } : {}, signal: AbortSignal.timeout(10000),
      });
      if (response.status === 304) return;
      if (!response.ok) throw new Error(`Content HTTP ${response.status}`);
      const catalog: unknown = await response.json();
      validateCatalog(catalog);
      etag = response.headers.get('etag') ?? undefined;
      apply(catalog);
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ catalog, etag }));
    } catch {
      // Offline or unavailable Firebase: keep the last valid content and all progress.
    } finally { lastCheck = Date.now(); }
  })().finally(() => { pending = undefined; });
  return pending;
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => current;
export function useContent() {
  const content = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => {
    void refreshContent();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refreshContent(); });
    return () => subscription.remove();
  }, []);
  return content;
}
