export type Locale = 'en' | 'hi';

export const messages: Record<Locale, Record<string, string>> = {
  en: {
    appName: 'Vertex Learn AI',
    catalog: 'Catalog',
    dashboard: 'Dashboard',
    studio: 'Studio',
    admin: 'Admin',
    signIn: 'Sign in',
    getStarted: 'Get started',
  },
  hi: {
    appName: 'Vertex Learn AI',
    catalog: 'कोर्स कैटलॉग',
    dashboard: 'डैशबोर्ड',
    studio: 'स्टूडियो',
    admin: 'एडमिन',
    signIn: 'लॉग इन',
    getStarted: 'शुरू करें',
  },
};

export function t(key: string, locale: Locale = 'en'): string {
  return messages[locale]?.[key] || messages.en[key] || key;
}
