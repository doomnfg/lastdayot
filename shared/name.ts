/** 整理暱稱；不合規定時回傳 null */
export function cleanName(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 60) return null;
  const name = v.normalize('NFKC').trim();
  return !name || [...name].length > 16 || /\p{C}/u.test(name) ? null : name;
}
