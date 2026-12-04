import type { UnitContent } from './units';

export type GKQuestion = { id: string; question: string; options: string[]; answer: string; explanation?: string };
export type GKTopic = {
  id: string; title: string; featured?: boolean;
  articles: string[]; readingLinks: string[];
  quiz: { id: string; rewardXp: number; questions: GKQuestion[] };
};
export type PracticeMotion = { id: string; title: string; infoSlide: string; featured?: boolean };
export type ContentCatalog = {
  schemaVersion: 1;
  lessons: Record<string, UnitContent>;
  gk: Record<string, GKTopic>;
  motions: Record<string, PracticeMotion>;
};
export type ContentKind = 'lessons' | 'gk' | 'motions';
export function featuredContent<T extends { featured?: boolean }>(items: Record<string, T>): T {
  return Object.values(items).find(item => item.featured) ?? Object.values(items)[0];
}
