export type LanguageType = 'en' | 'tr';

export function isLanguageType(value: string): value is LanguageType {
  return value === 'en' || value === 'tr';
}
