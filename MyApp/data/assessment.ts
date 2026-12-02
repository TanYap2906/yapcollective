import type { Page } from './units';

export type Answer = {
  selected?: number[];
  order?: number[];
  matches?: Record<string, string>;
  text?: string;
  checks?: number[];
};

export function assessPage(page: Page, answer: Answer): { correct: boolean; feedback: string } {
  const options = page.options ?? [];
  let correct = false;
  let solution = '';
  if (page.type === 'mcq' || page.type === 'multi-select') {
    const expected = options.filter((option) => option['correct or not']).map((option) => option['option number']);
    const selected = answer.selected ?? [];
    correct = selected.length === expected.length && new Set(selected).size === selected.length && expected.every((id) => selected.includes(id));
    solution = options.filter((option) => option['correct or not']).map((option) => option['option text']).join('\n\n');
  } else if (page.type === 'ordering') {
    const expected = [...options].sort((a, b) => (a['correct order'] ?? 0) - (b['correct order'] ?? 0));
    correct = answer.order?.length === expected.length && expected.every((option, i) => answer.order?.[i] === option['option number']);
    solution = expected.map((option, i) => `${i + 1}. ${option['option text']}`).join('\n');
  } else if (page.type === 'matching') {
    correct = options.every((option) => answer.matches?.[String(option['option number'])] === option['correct match']);
    solution = options.map((option) => `${option['option text']} → ${option['correct match']}`).join('\n\n');
  }
  return { correct, feedback: [page.explanation, !correct && solution ? `Answer guidance:\n${solution}` : ''].filter(Boolean).join('\n\n') };
}

export function writingReady(page: Page, answer: Answer) {
  return Boolean(answer.text?.trim()) && (page.rubric ?? []).every((_, i) => answer.checks?.includes(i));
}
