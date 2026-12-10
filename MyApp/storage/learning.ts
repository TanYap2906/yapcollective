import { accountRequest } from '@/services/accountApi';
import { firebaseAuth } from '@/services/firebase';
import { unitData, type Lesson } from '@/data/units';
import type { Answer } from '@/data/assessment';
import { learningAccess } from '@/data/progression';
import type { WritingAssessment } from '@/data/writingAssessment';

export type LessonRecord = { completedPageIds: string[]; answers: Record<string, Answer> };
type Records = Record<string, Record<string, LessonRecord>>;
let writes: Promise<unknown> = Promise.resolve();
const empty = (): LessonRecord => ({ completedPageIds: [], answers: {} });

function identity(userId: string) {
  if (firebaseAuth().currentUser?.uid !== userId) throw new Error('Please sign in to this account.');
}
async function readRecords(userId: string): Promise<Records> {
  identity(userId);
  const data = await accountRequest<{ records: Record<string, LessonRecord> }>(undefined, undefined, 'learning');
  return { [userId]: data.records };
}

export async function getLessonRecord(userId: string, lessonId: string): Promise<LessonRecord> {
  await writes.catch(() => undefined);
  return (await readRecords(userId))[userId]?.[lessonId] ?? empty();
}

export function completedLesson(record: LessonRecord, lesson: Lesson) {
  return lesson.pages.every((page) => record.completedPageIds.includes(page.id));
}

function summarizeUnit(records: Record<string, LessonRecord>, unitId: string) {
  const lessons = unitData[unitId]?.lessons ?? [];
  const total = lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0);
  const completed = lessons.reduce((sum, lesson) => sum + lesson.pages.filter((page) => records[lesson.id]?.completedPageIds.includes(page.id)).length, 0);
  return {
    progress: total ? Math.floor(completed / total * 100) : 0,
    completedPages: completed,
    totalPages: total,
    completedLessons: lessons.filter((lesson) => completedLesson(records[lesson.id] ?? empty(), lesson)).length,
  };
}

export async function getUnitSummary(userId: string, unitId: string) {
  await writes.catch(() => undefined);
  return summarizeUnit((await readRecords(userId))[userId] ?? {}, unitId);
}

export async function rememberUnit(userId: string, unitId: string) {
  identity(userId);
  if (unitData[unitId]?.lessons.length) await accountRequest('recentUnit', { unitId });
}

export async function getLearningOverview(userId: string) {
  await writes.catch(() => undefined);
  identity(userId);
  const data = await accountRequest<{ records: Record<string, LessonRecord>; recentUnitId: string | null }>(undefined, undefined, 'learning');
  const records = data.records;
  const recentUnitId = data.recentUnitId;
  const summaries = Object.fromEntries(Object.keys(unitData).map((id) => [id, summarizeUnit(records, id)]));
  const access = learningAccess(unitData, records);
  const lessonCompletedPages = Object.fromEntries(Object.values(unitData).flatMap(unit => unit.lessons.map(lesson => [lesson.id, lesson.pages.filter(page => records[lesson.id]?.completedPageIds.includes(page.id)).length])));
  return { summaries, recentUnitId, access, lessonCompletedPages };
}

export async function getUnitProgress(userId: string, unitId: string) {
  return (await getUnitSummary(userId, unitId)).progress;
}

export function completePage(userId: string, lesson: Lesson, pageId: string, answer: Answer) {
  const operation = writes.catch(() => undefined).then(async () => {
    identity(userId);
    return accountRequest<{ record: LessonRecord; xp: number }>('completePage', { lessonId: lesson.id, pageId, answer });
  });
  writes = operation;
  return operation;
}
export async function markWritingAnswer(userId: string, lessonId: string, pageId: string, answer: Answer) {
  await writes.catch(() => undefined);
  identity(userId);
  return accountRequest<WritingAssessment>('gradeWriting', { lessonId, pageId, answer: { text: answer.text } });
}
