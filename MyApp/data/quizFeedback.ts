import type { Answer } from './assessment';
import type { Page } from './units';

export type AnswerStatus = 'correct' | 'incorrect' | 'missed';
export function choiceStatus(expected: boolean, selected: boolean): AnswerStatus | undefined {
  return expected ? selected ? 'correct' : 'missed' : selected ? 'incorrect' : undefined;
}
export function orderingStatuses(page: Page, answer: Answer): Record<number, AnswerStatus> {
  const expected = [...(page.options ?? [])].sort((a, b) => (a['correct order'] ?? 0) - (b['correct order'] ?? 0));
  return Object.fromEntries((answer.order ?? []).map((id, index) => [id, expected[index]?.['option number'] === id ? 'correct' : 'incorrect']));
}
export function matchingStatus(page: Page, answer: Answer, id: number): AnswerStatus {
  const expected = page.options?.find((option) => option['option number'] === id)?.['correct match'];
  return expected !== undefined && answer.matches?.[String(id)] === expected ? 'correct' : 'incorrect';
}
