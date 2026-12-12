import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { getLocales } from 'expo-localization';

export type Language = 'ko' | 'en';
const key = 'family_language';
const listeners = new Set<() => void>();
let language: Language = 'ko';
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function update(next: Language) {
  language = next;
  listeners.forEach(fn => fn());
}
export async function initLanguage() {
  const saved = Platform.OS === 'web' ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  update(saved === 'ko' || saved === 'en' ? saved : getLocales()[0]?.languageCode === 'en' ? 'en' : 'ko');
}
export async function changeLanguage(next: Language) {
  if (Platform.OS === 'web') localStorage.setItem(key, next);
  else await SecureStore.setItemAsync(key, next);
  update(next);
}
export function useLanguage() {
  const lang = useSyncExternalStore(subscribe, () => language, () => 'ko' as const);
  return { lang, t: (ko: string, en: string) => lang === 'en' ? en : ko };
}
export const currentLanguage = () => language;
export const tr = (ko: string, en: string) => language === 'en' ? en : ko;
