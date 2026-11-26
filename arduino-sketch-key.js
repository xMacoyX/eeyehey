// Identifies a sketch independent of comments and whitespace, so a learner's unchanged (or only
// re-spaced/re-commented) lesson sketch can run from a prebuilt HEX without a compiler.
export function normalizeSketch(source) {
  return String(source)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/ ?([^\w ]) ?/g, '$1')
    .trim();
}
export async function sketchKey(source) {
  const bytes = new TextEncoder().encode(normalizeSketch(source));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
