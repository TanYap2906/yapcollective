// Keep every character, including punctuation and whitespace, in its original order.
export function readingSentences(text: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (!/[.!?]/.test(text[i])) continue;
    const before = text.slice(start, i + 1);
    if (text[i] === '.' && (/(?:\b(?:e\.g|i\.e|Mr|Mrs|Ms|Dr|vs|etc)|\b[A-Z]|^\s*\d+)\.$/i.test(before))) continue;
    let end = i + 1;
    while (end < text.length && /[.!?"'\u201d\u2019)\]]/.test(text[end])) end++;
    if (end < text.length && !/\s/.test(text[end])) continue;
    while (end < text.length && /\s/.test(text[end])) end++;
    parts.push(text.slice(start, end));
    start = end;
    i = end - 1;
  }
  if (start < text.length) parts.push(text.slice(start));
  return parts;
}

export function readingPoints(text: string): string[] {
  return text.split(/\n+/).flatMap(line => readingSentences(line)).map(point => point.trim()).filter(Boolean);
}
