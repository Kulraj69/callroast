// Deterministic, fully local redaction. Runs before any model sees the text.
// The on-device model (Gemini Nano) then catches what patterns cannot (names, companies).
const PATTERNS = [
  { tag: 'EMAIL', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { tag: 'CARD', re: /\b(?:\d[ -]?){13,19}\b/g },
  { tag: 'PHONE', re: /(?<![\w])\+?\(?\d[\d\s().-]{6,16}\d(?![\w])/g },
  { tag: 'ID', re: /\b(?:[A-Z]{5}\d{4}[A-Z]|\d{4}\s?\d{4}\s?\d{4}|\d{3}-\d{2}-\d{4})\b/g },
  { tag: 'URL', re: /\bhttps?:\/\/[^\s)]+/g },
  { tag: 'AMOUNT', re: /(?:₹|Rs\.?|INR|\$|USD)\s?\d[\d,]*(?:\.\d+)?/gi },
];

export function regexRedact(text, known = {}) {
  const counters = {};
  const map = {};
  let out = text;
  const put = (tag, value) => {
    const key = tag + ':' + value.toLowerCase();
    if (!map[key]) {
      counters[tag] = (counters[tag] || 0) + 1;
      map[key] = `[${tag}_${counters[tag]}]`;
    }
    return map[key];
  };
  for (const { tag, re } of PATTERNS) {
    out = out.replace(re, (m) => (tag === 'PHONE' && m.replace(/\D/g, '').length < 8 ? m : put(tag, m)));
  }
  // Names the speaker labels reveal: "Priya:" style lines, plus any names the model found.
  const names = new Set(known.names || []);
  for (const m of out.matchAll(/^\s*([A-Z][a-z]+(?: [A-Z][a-z]+)?)\s*(?:\([^)]*\))?:/gm)) {
    if (!/^(Agent|Customer|Caller|Rep|Speaker)$/i.test(m[1])) names.add(m[1]);
  }
  const parts = new Set();
  for (const n of names) for (const w of String(n).split(/\s+/)) if (w.length >= 3) parts.add(w);
  for (const n of [...parts]) {
    if (!n || n.length < 2) continue;
    const re = new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g');
    out = out.replace(re, () => put('NAME', n));
  }
  const found = Object.keys(map).length;
  return { text: out, found, map };
}

export function leakCheck(redacted) {
  // Last guard: anything that still looks like an email or a long digit run blocks the cloud call.
  return /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(redacted) || /\d{8,}/.test(redacted.replace(/\[[A-Z_0-9]+\]/g, ''));
}
