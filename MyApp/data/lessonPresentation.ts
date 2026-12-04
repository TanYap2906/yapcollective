// Split only at existing paragraph/sentence boundaries; no lesson wording is rewritten.
export function storyPanels(text: string): string[] {
  return text.split(/\n\s*\n/).filter((part) => part.trim()).flatMap((paragraph) => {
    if (paragraph.length <= 360 || paragraph.includes('\u2192')) return [paragraph];
    const sentences = paragraph.split(/(?<=[.!?])\s+(?=[A-Z\u201c])/u).flatMap((sentence) => {
      if (sentence.length <= 360) return [sentence];
      const parts: string[] = [];
      let part = '';
      for (const word of sentence.split(/\s+/)) {
        if (part && part.length + word.length + 1 > 320) { parts.push(part); part = word; }
        else part += `${part ? ' ' : ''}${word}`;
      }
      if (part) parts.push(part);
      return parts;
    });
    const panels: string[] = [];
    let current = '';
    for (const sentence of sentences) {
      if (current && current.length + sentence.length > 360) {
        panels.push(current);
        current = sentence;
      } else current += `${current ? ' ' : ''}${sentence}`;
    }
    if (current) panels.push(current);
    return panels;
  });
}
