import { MAX_NEAREST_LIMIT } from '../../api/types';

export const SEARCH_LIMIT_ERROR = `Saisissez un nombre entier de 1 à ${MAX_NEAREST_LIMIT}.`;

export function parseSearchLimit(value: string): number | null {
  const text = value.trim();
  if (!/^[0-9]+$/.test(text)) return null;
  const limit = Number(text);
  return limit >= 1 && limit <= MAX_NEAREST_LIMIT ? limit : null;
}
