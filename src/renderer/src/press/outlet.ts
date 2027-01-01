/** A stable small hash of an event id, to pick a headline variant that never changes on reload. */
export function variantOf(id: number, count: number): number {
  let h = 0x811c_9dc5;
  const text = String(id);
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x0100_0193) >>> 0;
  }
  return h % count;
}
