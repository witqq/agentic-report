/** Shared by the compiler and both readers. Decode once, including an escaped slash. */
export function slideAddress(hash: string): { id: string; position?: number } | undefined {
  if (!hash.startsWith('#')) return undefined;
  let value: string;
  try {
    value = decodeURIComponent(hash.slice(1));
  } catch {
    return undefined;
  }
  const match = /^([^/]+)(?:\/(\d+))?$/u.exec(value);
  if (!match?.[1]) return undefined;
  return { id: match[1], ...(match[2] === undefined ? {} : { position: Number(match[2]) }) };
}
