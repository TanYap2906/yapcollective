import AsyncStorage from '@react-native-async-storage/async-storage';
import { unitData, type Lesson } from '@/data/units';
import { assessPage, writingReady, type Answer } from '@/data/assessment';
import { awardXpOnce } from './database';

const LEARNING_KEY = 'debateLearning.v1';
export type LessonRecord = { completedPageIds: string[]; answers: Record<string, Answer> };
type Records = Record<string, Record<string, LessonRecord>>;
let writes: Promise<unknown> = Promise.resolve();
const empty = (): LessonRecord => ({ completedPageIds: [], answers: {} });

async function readRecords(): Promise<Records> {
  const text = await AsyncStorage.getItem(LEARNING_KEY);
  return text ? JSON.parse(text) : {};
}

export async function getLessonRecord(userId: string, lessonId: string): Promise<LessonRecord> {
  await writes.catch(() => undefined);
  return (await readRecords())[userId]?.[lessonId] ?? empty();
}

export function completedLesson(record: LessonRecord, lesson: Lesson) {
  return lesson.pages.every((page) => record.completedPageIds.includes(page.id));
}

export async function getUnitSummary(userId: string, unitId: string) {
  await writes.catch(() => undefined);
  const lessons = unitData[unitId]?.lessons ?? [];
  const records = (await readRecords())[userId] ?? {};
  const total = lessons.reduce((sum, lesson) => sum + lesson.pages.length, 0);
  const completed = lessons.reduce((sum, lesson) => sum + lesson.pages.filter((page) => records[lesson.id]?.completedPageIds.includes(page.id)).length, 0);
  return {
    progress: total ? Math.floor(completed / total * 100) : 0,
    completedLessons: lessons.filter((lesson) => completedLesson(records[lesson.id] ?? empty(), lesson)).length,
  };
}

export async function getUnitProgress(userId: string, unitId: string) {
  return (await getUnitSummary(userId, unitId)).progress;
}

export function completePage(userId: string, lesson: Lesson, pageId: string, answer: Answer) {
  const operation = writes.catch(() => undefined).then(async () => {
    const page = lesson.pages.find((candidate) => candidate.id === pageId);
    if (!page) throw new Error('This lesson page could not be found.');
    if ((page.type === 'writing' || page.type === 'reflection') && !writingReady(page, answer)) throw new Error('Review your writing before continuing.');
    if (!['content', 'writing', 'reflection'].includes(page.type) && !assessPage(page, answer).correct) throw new Error('Check the answer before continuing.');
    const records = await readRecords();
    const userRecords = records[userId] ?? {};
    const prior = userRecords[lesson.id] ?? empty();
    const record: LessonRecord = {
      completedPageIds: Array.from(new Set([...prior.completedPageIds, pageId])),
      answers: { ...prior.answers, [pageId]: answer },
    };
    records[userId] = { ...userRecords, [lesson.id]: record };
    await AsyncStorage.setItem(LEARNING_KEY, JSON.stringify(records));
    let xp = 0;
    if (page.xp > 0) {
      const reward = await awardXpOnce(userId, `learning-v1:${page.id}`, page.xp);
      if (reward.awarded) xp += page.xp;
    }
    if (completedLesson(record, lesson)) {
      const reward = await awardXpOnce(userId, `lesson-v1:${lesson.id}`, 25);
      if (reward.awarded) xp += 25;
    }
    return { record, xp };
  });
  writes = operation;
  return operation;
}
