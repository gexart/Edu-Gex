import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import bn from '../locales/bn.json';
import en from '../locales/en.json';
import hi from '../locales/hi.json';

export const LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'hi', label: 'हिन्दी' },
] as const;

const saved = (() => {
  try {
    return localStorage.getItem('locale');
  } catch {
    return null;
  }
})();

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, bn: { translation: bn }, hi: { translation: hi } },
  lng: saved ?? 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export function setLocale(code: string) {
  void i18n.changeLanguage(code);
  document.documentElement.lang = code;
  try {
    localStorage.setItem('locale', code);
  } catch {
    /* storage unavailable */
  }
}

export default i18n;
