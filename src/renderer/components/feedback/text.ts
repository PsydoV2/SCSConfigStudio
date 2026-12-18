/** Copy helpers for feedback messages. */

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

const NOISE = /^(failed to [a-z ]+?:\s*|error:\s*)/i;

/**
 * Builds "Couldn't <action>: <detail>" from a backend error string, without
 * doubling up prefixes the backend already added.
 */
export function errorText(action: string, error: string | undefined): string {
  const detail = (error ?? "").trim().replace(NOISE, "");
  if (!detail) return `Couldn't ${action}. Try again.`;
  if (/^couldn'?t /i.test(detail)) return detail;
  const end = /[.!?]$/.test(detail) ? "" : ".";
  return `Couldn't ${action}: ${detail}${end}`;
}
