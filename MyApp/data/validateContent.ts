import type { ContentCatalog, ContentKind } from './contentTypes';

const record = (value: unknown): value is Record<string, any> => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(text);
const id = (value: unknown) => text(value) && /^[a-zA-Z0-9_-]+$/.test(value);
const nonnegative = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
function requireValid(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
function unique(values: unknown[], label: string) {
  requireValid(new Set(values).size === values.length, `Duplicate ${label}. Keep content IDs stable and unique.`);
}
export function validateCollection(kind: ContentKind, value: unknown): void {
  requireValid(record(value) && Object.keys(value).length > 0, `${kind} must be a nonempty object keyed by ID.`);
  let featured = 0;
  const lessonIds: string[] = [], pageIds: string[] = [];
  for (const [key, item] of Object.entries(value)) {
    requireValid(record(item) && id(key) && item.id === key, `Invalid ${kind} ID: ${key}.`);
    requireValid(item.featured === undefined || typeof item.featured === 'boolean', `Invalid featured flag in ${key}.`);
    if (item.featured) featured++;
    if (kind === 'lessons') {
      requireValid(text(item.name) && text(item.description) && nonnegative(item['unit code']) && Array.isArray(item.lessons), `Invalid unit ${key}.`);
      requireValid(item.lessons.length > 0 || item.status === 'coming-soon', `Unit ${key} needs lessons or coming-soon status.`);
      for (const lesson of item.lessons) {
        requireValid(record(lesson) && id(lesson.id) && text(lesson['lesson name']) && text(lesson['lesson number']) && Array.isArray(lesson.pages) && lesson.pages.length > 0, `Invalid lesson in ${key}.`);
        lessonIds.push(lesson.id);
        requireValid(lesson['number of pages'] === lesson.pages.length, `Page count does not match ${lesson.id}.`);
        for (const page of lesson.pages) {
          requireValid(record(page) && id(page.id) && ['content', 'mcq', 'multi-select', 'ordering', 'matching', 'writing', 'reflection'].includes(page.type) && text(page.section) && nonnegative(page.xp), `Invalid page in ${lesson.id}.`);
          pageIds.push(page.id);
          for (const field of ['header1', 'content1', 'example1', 'question', 'explanation', 'model answer']) requireValid(page[field] === undefined || typeof page[field] === 'string', `Invalid ${field} on ${page.id}.`);
          if (page.type === 'content') requireValid(text(page.content1), `Missing content on ${page.id}.`);
          else requireValid(text(page.question), `Missing question on ${page.id}.`);
          if (['mcq', 'multi-select', 'ordering', 'matching'].includes(page.type)) {
            requireValid(Array.isArray(page.options) && page.options.length > 0 && page.options.every((option: any) => record(option) && Number.isInteger(option['option number']) && text(option['option text'])), `Invalid options on ${page.id}.`);
            unique(page.options.map((o: any) => o['option number']), `option numbers on ${page.id}`);
            if (page.type === 'mcq' || page.type === 'multi-select') {
              const correct = page.options.filter((o: any) => o['correct or not'] === true).length;
              requireValid(page.type === 'mcq' ? correct === 1 : correct > 0, `Invalid correct answers on ${page.id}.`);
            }
            if (page.type === 'ordering') {
              const order = page.options.map((o: any) => o['correct order']);
              requireValid(order.every((n: unknown) => Number.isInteger(n) && Number(n) >= 1 && Number(n) <= order.length), `Invalid order on ${page.id}.`);
              unique(order, `order positions on ${page.id}`);
            }
            if (page.type === 'matching') requireValid(strings(page.targets) && page.options.every((o: any) => page.targets.includes(o['correct match'])), `Invalid matches on ${page.id}.`);
          }
          if (page.type === 'writing' || page.type === 'reflection') requireValid(text(page['model answer']) && strings(page.rubric) && page.rubric.length > 0, `Missing writing rubric on ${page.id}.`);
        }
      }
    } else if (kind === 'gk') {
      requireValid(text(item.title) && strings(item.articles) && item.articles.length > 0 && strings(item.readingLinks) && item.readingLinks.every((link: string) => /^https?:\/\//.test(link)), `Invalid GK article or links in ${key}.`);
      const quiz = item.quiz;
      requireValid(record(quiz) && id(quiz.id) && Number.isInteger(quiz.rewardXp) && quiz.rewardXp >= 0 && quiz.rewardXp <= 1000 && Array.isArray(quiz.questions) && quiz.questions.length > 0, `Invalid quiz in ${key}.`);
      for (const question of quiz.questions) requireValid(record(question) && id(question.id) && text(question.question) && strings(question.options) && question.options.length >= 2 && new Set(question.options).size === question.options.length && question.options.includes(question.answer) && (question.explanation === undefined || typeof question.explanation === 'string'), `Invalid quiz answer in ${key}.`);
      unique(quiz.questions.map((q: any) => q.id), `question IDs in ${key}`);
    } else requireValid(text(item.title) && typeof item.infoSlide === 'string', `Invalid practice motion ${key}.`);
  }
  requireValid(featured <= 1, `${kind} can have only one featured item.`);
  if (kind === 'lessons') {
    requireValid(lessonIds.length > 0, 'At least one unit must contain lessons.');
    unique(lessonIds, 'lesson IDs'); unique(pageIds, 'page IDs');
  }
}
export function validateCatalog(value: unknown): asserts value is ContentCatalog {
  requireValid(record(value) && value.schemaVersion === 1, 'Unsupported content schema.');
  for (const kind of ['lessons', 'gk', 'motions'] as const) validateCollection(kind, value[kind]);
}
