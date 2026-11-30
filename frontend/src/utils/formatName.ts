/**
 * Automatically capitalizes the first letter of every word (and hyphenated segment)
 * in First, Middle, and Last names while preserving spaces as the user types.
 * Examples:
 *   "stephanie"      -> "Stephanie"
 *   "dela cruz"      -> "Dela Cruz"
 *   "santos-reyes"   -> "Santos-Reyes"
 *   "juan "          -> "Juan "
 */
export function capitalizeName(value?: string | null): string {
  if (!value) return '';
  return value.replace(/(^|[\s-])([a-zA-Z\u00C0-\u024F])/g, (_match, sep, char) => {
    return `${sep}${char.toUpperCase()}`;
  });
}
