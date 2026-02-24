import { LanguageType } from '../types/language';

export class Constants {
  static readonly DEFAULT_LANGUAGE: { code: LanguageType; name: string } = {
    code: 'en',
    name: 'English',
  };
}
