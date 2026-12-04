import { createHash } from 'node:crypto';
import { bundledContent } from '../data/bundledContent';
import { validateCollection } from '../data/validateContent';
import type { ContentCatalog, ContentKind } from '../data/contentTypes';

// Firebase's ESM wrappers default-import CommonJS exports marked __esModule.
// Use the documented CommonJS entrypoints so Metro preserves the actual exports.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { applicationDefault, cert, getApps, initializeApp } = require('firebase-admin/app') as typeof import('firebase-admin/app');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getFirestore } = require('firebase-admin/firestore') as typeof import('firebase-admin/firestore');

export function firebaseDatabase() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.FIREBASE_PROJECT_ID) return null;
  const app = getApps().find(app => app.name === 'content') ?? initializeApp({
    credential: process.env.FIREBASE_SERVICE_ACCOUNT_JSON ? cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)) : applicationDefault(),
    projectId: process.env.FIREBASE_PROJECT_ID,
  }, 'content');
  return getFirestore(app);
}
const cache = new Map<ContentKind, { at: number; value: ContentCatalog[ContentKind] }>();
const collectionName = { lessons: 'units', gk: 'gkTopics', motions: 'practiceMotions' } as const;

export async function readContent<K extends ContentKind>(kind: K): Promise<ContentCatalog[K]> {
  const db = firebaseDatabase();
  if (!db) return bundledContent[kind];
  const existing = cache.get(kind);
  if (existing && Date.now() - existing.at < 30000) return existing.value as ContentCatalog[K];
  // A transaction keeps unit metadata and separate lesson documents on one consistent snapshot.
  const value = await db.runTransaction(async transaction => {
    const docs = await transaction.get(db.collection(collectionName[kind]));
    if (docs.empty) throw new Error(`Firestore ${collectionName[kind]} is empty. Publish initial content first.`);
    if (kind !== 'lessons') return Object.fromEntries(docs.docs.map(doc => [doc.id, doc.data()]));
    const lessons = await transaction.get(db.collection('lessons'));
    const byId = new Map(lessons.docs.map(doc => [doc.id, doc.data()]));
    return Object.fromEntries(docs.docs.map(doc => {
      const { lessonIds = [], ...unit } = doc.data();
      return [doc.id, { ...unit, lessons: lessonIds.map((lessonId: string) => {
        const lesson = byId.get(lessonId);
        if (!lesson) throw new Error(`Missing published lesson ${lessonId}.`);
        const { unitId: _unitId, ...content } = lesson;
        return content;
      }) }];
    }));
  });
  validateCollection(kind, value);
  const sorted = kind === 'lessons'
    ? Object.fromEntries(Object.entries(value).sort(([, a], [, b]) => Number(a['unit code']) - Number(b['unit code'])))
    : value;
  cache.set(kind, { at: Date.now(), value: sorted as ContentCatalog[K] });
  return sorted as ContentCatalog[K];
}

export async function readCatalog(): Promise<ContentCatalog> {
  const [lessons, gk, motions] = await Promise.all([readContent('lessons'), readContent('gk'), readContent('motions')]);
  return { schemaVersion: 1, lessons, gk, motions };
}
export function contentEtag(value: unknown) {
  const canonical = (item: any): any => Array.isArray(item) ? item.map(canonical)
    : item && typeof item === 'object' ? Object.fromEntries(Object.keys(item).sort().map(key => [key, canonical(item[key])])) : item;
  return `"${createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex')}"`;
}

export async function writeContent(kind: ContentKind, value: unknown, expectedEtag: string) {
  validateCollection(kind, value);
  const db = firebaseDatabase();
  if (!db) throw new Error('Configure FIREBASE_SERVICE_ACCOUNT_JSON before publishing.');
  const collection = db.collection(collectionName[kind]);
  await db.runTransaction(async transaction => {
    const meta = db.doc(`contentMeta/${kind}`);
    const revision = await transaction.get(meta);
    if (expectedEtag === '*' && revision.exists) throw new Error('CONFLICT');
    if (expectedEtag !== '*' && revision.data()?.etag !== expectedEtag) throw new Error('CONFLICT');
    const previous = await transaction.get(collection);
    const oldLessons = kind === 'lessons' ? await transaction.get(db.collection('lessons')) : null;
    const entries = Object.entries(value as Record<string, any>);
    const newIds = new Set(entries.map(([id]) => id));
    const newLessonIds = new Set(entries.flatMap(([, unit]) => kind === 'lessons' ? unit.lessons.map((lesson: any) => lesson.id) : []));
    const deletions = previous.docs.filter(doc => !newIds.has(doc.id));
    const deletedLessons = oldLessons?.docs.filter(doc => !newLessonIds.has(doc.id)) ?? [];
    const operationCount = entries.length + newLessonIds.size + deletions.length + deletedLessons.length + 1;
    if (operationCount > 450) throw new Error('This update is too large for one atomic publication. Split the catalog into versioned releases before exceeding 450 document writes.');
    for (const [id, item] of entries) {
      if (Buffer.byteLength(JSON.stringify(item), 'utf8') > 900000) throw new Error('A content document exceeds the safe 900 KB limit. Split this item before publishing.');
      if (kind === 'lessons') {
        const { lessons, ...unit } = item;
        transaction.set(collection.doc(id), { ...unit, lessonIds: lessons.map((lesson: any) => lesson.id) });
        for (const lesson of lessons) transaction.set(db.doc(`lessons/${lesson.id}`), { ...lesson, unitId: id });
      } else transaction.set(collection.doc(id), item);
    }
    for (const doc of [...deletions, ...deletedLessons]) transaction.delete(doc.ref);
    transaction.set(meta, { etag: contentEtag(value), updatedAt: new Date().toISOString() });
  });
  cache.delete(kind);
  return contentEtag(value);
}
