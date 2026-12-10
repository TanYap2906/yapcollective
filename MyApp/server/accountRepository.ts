import { firebaseDatabase, readContent, contentEtag } from './contentRepository';
import { assessPage, type Answer } from '../data/assessment';
import { MAX_WRITING_LENGTH, type WritingAssessment } from '../data/writingAssessment';
import { markLessonAnswer, type LessonMarkingInput } from './lessonMarker';
import type { Lesson, Page } from '../data/units';
import { learningAccess } from '../data/progression';
import type { UserProfile } from '../data/userTypes';
import { judgeDebateArgument } from './openaiJudge';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getAuth } = require('firebase-admin/auth') as typeof import('firebase-admin/auth');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getApps } = require('firebase-admin/app') as typeof import('firebase-admin/app');
export class UserDataError extends Error {
  constructor(message: string, public status = 400, public code = 'account/invalid') { super(message); }
}
function database() {
  const db = firebaseDatabase();
  if (!db) throw new UserDataError('The account server has no Firebase configuration.', 503, 'account/config');
  return db;
}
export async function verifiedUser(request: Request) {
  database();
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new UserDataError('Please sign in.', 401, 'auth/required');
  try { return await getAuth(getApps().find(app => app.name === 'content')).verifyIdToken(token, true); }
  catch { throw new UserDataError('Your sign-in has expired. Please sign in again.', 401, 'auth/expired'); }
}
type Identity = { uid: string; email?: string; name?: string };
type RecordData = { completedPageIds: string[]; answers: Record<string, Answer> };
const validId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,200}$/.test(id);
function check(value: unknown, message: string): asserts value { if (!value) throw new UserDataError(message); }
function cleanName(value: unknown): string { check(typeof value === 'string' && value.trim().length > 0 && value.length <= 100, 'Please use a name between 1 and 100 characters.'); return value.trim(); }
function cleanPhoto(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  check(typeof value === 'string' && value.length <= 120000 && (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value) || /^https:\/\//.test(value)), 'Choose a smaller profile photo.');
  return value;
}
const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])];
function board(profile: UserProfile) { return { uid: profile.uid, fullName: profile.fullName, xp: profile.xp ?? 0 }; }
export async function accountRead(user: Identity, section: string | null) {
  const db = database(), ref = db.doc(`users/${user.uid}`);
  if (section === 'leaderboard') return (await db.collection('leaderboard').orderBy('xp', 'desc').limit(100).get()).docs.map(doc => board(doc.data() as UserProfile));
  if (section === 'learning') {
    const [profile, lessons] = await Promise.all([ref.get(), ref.collection('lessons').get()]);
    return { records: Object.fromEntries(lessons.docs.map(doc => [doc.id, doc.data()])), recentUnitId: profile.data()?.recentUnitId ?? null };
  }
  if (section?.startsWith('motion:')) {
    const id = section.slice(7); check(validId(id), 'Invalid submission.');
    return (await ref.collection('motions').doc(id).get()).data() ?? {};
  }
  const profile = await ref.get();
  if (!profile.exists) throw new UserDataError('Create your cloud profile first.', 404, 'account/profile-missing');
  return profile.data();
}
export async function accountWrite(user: Identity, operation: string, payload: any) {
  const db = database(), ref = db.doc(`users/${user.uid}`);
  if (operation === 'create') {
    const name = cleanName(payload?.fullName ?? user.name ?? user.email?.split('@')[0]);
    return db.runTransaction(async tx => {
      const saved = await tx.get(ref);
      if (saved.exists) return saved.data();
      const profile: UserProfile = { uid: user.uid, fullName: name, email: user.email ?? '', role: 'user', createdAt: new Date().toISOString(), xp: 0, earnedRewardIds: [], submittedMotionIds: [] };
      tx.create(ref, profile); tx.set(db.doc(`leaderboard/${user.uid}`), board(profile)); return profile;
    });
  }
  if (operation === 'migrate') return migrate(user, payload);
  if (operation === 'profile') {
    check(payload && !Object.keys(payload).some(key => !['fullName', 'profileImageUri'].includes(key)), 'Only your name and photo can be changed here.');
    const updates: Partial<UserProfile> = {};
    if (payload.fullName !== undefined) updates.fullName = cleanName(payload.fullName);
    if (payload.profileImageUri !== undefined) updates.profileImageUri = cleanPhoto(payload.profileImageUri);
    return db.runTransaction(async tx => {
      const saved = await tx.get(ref); check(saved.exists, 'Profile not found.');
      const profile = { ...saved.data(), ...updates } as UserProfile;
      tx.update(ref, updates); tx.set(db.doc(`leaderboard/${user.uid}`), board(profile)); return profile;
    });
  }
  if (operation === 'recentUnit') {
    const units = await readContent('lessons'); check(validId(payload?.unitId) && units[payload.unitId], 'Unit not found.');
    await ref.update({ recentUnitId: payload.unitId }); return { saved: true };
  }
  if (operation === 'completePage') return complete(user, payload);
  if (operation === 'gradeWriting') return gradeWriting(user, payload);
  if (operation === 'quiz') return quiz(user, payload);
  if (operation === 'judgeMotion') return judge(user, payload);
  if (operation === 'draft') {
    check(validId(payload?.submissionId) && typeof payload.text === 'string' && payload.text.length <= 30000, 'Invalid practice draft.');
    const draft = ref.collection('motions').doc(payload.submissionId);
    await db.runTransaction(async tx => {
      const saved = await tx.get(draft); check(!saved.data()?.submitted, 'This argument has already been submitted.');
      tx.set(draft, { argument: payload.text }, { merge: true });
    });
    return { saved: true };
  }
  throw new UserDataError('Unknown account operation.');
}
async function complete(user: Identity, payload: any) {
  const units = await readContent('lessons');
  const unit = Object.values(units).find(unit => unit.lessons.some(lesson => lesson.id === payload?.lessonId));
  const lesson = unit?.lessons.find(lesson => lesson.id === payload?.lessonId);
  const page = lesson?.pages.find(page => page.id === payload?.pageId);
  check(unit && lesson && page, 'Lesson page not found.');
  const answer = payload.answer as Answer; check(answer && typeof answer === 'object', 'Provide an answer.');
  const writing = page.type === 'writing' || page.type === 'reflection';
  const marking = writing ? writingInput(lesson, page, answer) : undefined;
  if (writing) check(marking, 'Write an answer before continuing.');
  else if (page.type !== 'content') check(assessPage(page, answer).correct, 'Check your answer before continuing.');
  const db = database(), ref = db.doc(`users/${user.uid}`), lessonRef = ref.collection('lessons').doc(lesson.id);
  return db.runTransaction(async tx => {
    const profileDoc = await tx.get(ref); check(profileDoc.exists, 'Profile not found.');
    const profile = profileDoc.data() as UserProfile;
    const all = await tx.get(ref.collection('lessons'));
    const records = Object.fromEntries(all.docs.map(doc => [doc.id, doc.data() as RecordData]));
    const access = learningAccess(units, records).lessons[lesson.id]; check(access?.unlocked, access?.reason ?? 'Lesson locked.');
    const previous = records[lesson.id] ?? { completedPageIds: [], answers: {} };
    const index = lesson.pages.findIndex(item => item.id === page.id);
    check(lesson.pages.slice(0, index).every(item => previous.completedPageIds.includes(item.id)), 'Finish the earlier pages first.');
    if (marking) {
      const grade = (await tx.get(ref.collection('lessonGrades').doc(page.id))).data();
      check(grade?.fingerprint === contentEtag(marking) && grade.assessment?.correct === true
        && grade.assessment.criteria?.length === marking.criteria.length
        && grade.assessment.criteria.every((item: any, i: number) => item.met === true && item.criterion === marking.criteria[i]),
      'Your current answer must pass AI marking for every criterion before continuing.');
    }
    const savedAnswer = writing ? { text: marking!.answer } : answer;
    const record = { completedPageIds: union(previous.completedPageIds, [page.id]), answers: { ...previous.answers, [page.id]: savedAnswer } };
    const requests = [{ id: `learning-v1:${page.id}`, amount: page.xp }];
    if (lesson.pages.every(item => record.completedPageIds.includes(item.id))) requests.push({ id: `lesson-v1:${lesson.id}`, amount: 25 });
    const rewardRefs = requests.map(item => ref.collection('rewards').doc(item.id));
    const rewards = await Promise.all(rewardRefs.map(reward => tx.get(reward)));
    let xp = 0;
    requests.forEach((item, i) => {
      if (item.amount > 0 && !rewards[i].exists && !profile.earnedRewardIds?.includes(item.id)) {
        xp += item.amount; tx.create(rewardRefs[i], { amount: item.amount, createdAt: new Date().toISOString() });
      }
    });
    const updated = { ...profile, xp: (profile.xp ?? 0) + xp, recentUnitId: unit.id };
    tx.set(lessonRef, record); tx.set(ref, updated); tx.set(db.doc(`leaderboard/${user.uid}`), board(updated));
    return { record, xp };
  });
}
function writingInput(lesson: Lesson, page: Page, answer: Answer): LessonMarkingInput {
  check(typeof answer?.text === 'string' && answer.text.trim().length > 0 && answer.text.length <= MAX_WRITING_LENGTH, 'Write an answer of up to 12,000 characters.');
  check(page.question && page.rubric?.length, 'This question is missing its marking criteria.');
  const index = lesson.pages.findIndex(item => item.id === page.id);
  const context = lesson.pages.slice(0, index).filter(item => item.type === 'content').map(item => [item.header1, item.content1, item.example1].filter(Boolean).join('\n')).join('\n\n');
  return { question: page.question, criteria: page.rubric, answer: answer.text.trim(),
    lessonContext: `${lesson['lesson name']}\n${context}`.slice(0, 18000), referenceAnswer: page['model answer'] ?? '' };
}
const markingRequests = new Map<string, Promise<WritingAssessment>>();
const markingUsers = new Set<string>();
async function gradeWriting(user: Identity, payload: any): Promise<WritingAssessment> {
  const units = await readContent('lessons');
  const lesson = Object.values(units).flatMap(unit => unit.lessons).find(item => item.id === payload?.lessonId);
  const page = lesson?.pages.find(item => item.id === payload?.pageId);
  check(lesson && page && ['writing', 'reflection'].includes(page.type), 'Written question not found.');
  const input = writingInput(lesson, page, payload.answer);
  const db = database(), ref = db.doc(`users/${user.uid}`), lessonRef = ref.collection('lessons').doc(lesson.id);
  const gradeRef = ref.collection('lessonGrades').doc(page.id);
  const [profile, lessons, previousGrade] = await Promise.all([ref.get(), ref.collection('lessons').get(), gradeRef.get()]);
  check(profile.exists, 'Profile not found.');
  const records = Object.fromEntries(lessons.docs.map(doc => [doc.id, doc.data() as RecordData]));
  const access = learningAccess(units, records).lessons[lesson.id]; check(access?.unlocked, access?.reason ?? 'Lesson locked.');
  const previous = records[lesson.id] ?? { completedPageIds: [], answers: {} };
  check(lesson.pages.slice(0, lesson.pages.indexOf(page)).every(item => previous.completedPageIds.includes(item.id)), 'Finish the earlier pages first.');
  const fingerprint = contentEtag(input);
  if (previousGrade.data()?.fingerprint === fingerprint) return previousGrade.data()!.assessment as WritingAssessment;
  const requestKey = `${user.uid}:${page.id}:${fingerprint}`;
  const pending = markingRequests.get(requestKey); if (pending) return pending;
  if (markingUsers.has(user.uid)) throw new UserDataError('Your previous answer is still being marked. Please wait and try again.', 429, 'lesson/marking-busy');
  markingUsers.add(user.uid);
  const operation = (async () => {
    let assessment: WritingAssessment;
    try { assessment = await markLessonAnswer(input); }
    catch { throw new UserDataError('AI marking is temporarily unavailable. Your answer has not passed yet. Please try marking it again.', 503, 'lesson/marking-unavailable'); }
    await db.runTransaction(async tx => {
      const saved = (await tx.get(lessonRef)).data() as RecordData | undefined;
      if (!saved?.completedPageIds.includes(page.id)) tx.set(lessonRef, { completedPageIds: saved?.completedPageIds ?? [], answers: { ...saved?.answers, [page.id]: { text: input.answer } } });
      tx.set(gradeRef, { fingerprint, assessment, markedAt: new Date().toISOString() });
    });
    return assessment;
  })().finally(() => { markingRequests.delete(requestKey); markingUsers.delete(user.uid); });
  markingRequests.set(requestKey, operation);
  return operation;
}
async function quiz(user: Identity, payload: any) {
  const topics = await readContent('gk'), topic = topics[payload?.topicId]; check(topic, 'Quiz not found.');
  const answers = payload.answers;
  check(answers && topic.quiz.questions.every((question, index) => question.options.includes(answers[index])), 'Answer every quiz question before submitting.');
  const score = topic.quiz.questions.filter((question, index) => answers[index] === question.answer).length;
  const db = database(), ref = db.doc(`users/${user.uid}`), reward = ref.collection('rewards').doc(`gk-quiz-${topic.quiz.id}`);
  return db.runTransaction(async tx => {
    const [saved, earned] = await Promise.all([tx.get(ref), tx.get(reward)]); check(saved.exists, 'Profile not found.');
    const profile = saved.data() as UserProfile;
    const awarded = !earned.exists && !profile.earnedRewardIds?.includes(reward.id);
    const updated = { ...profile, xp: (profile.xp ?? 0) + (awarded ? topic.quiz.rewardXp : 0) };
    if (awarded) tx.create(reward, { amount: topic.quiz.rewardXp, score, createdAt: new Date().toISOString() });
    tx.set(ref, updated); tx.set(db.doc(`leaderboard/${user.uid}`), board(updated));
    return { awarded, user: updated, score, amount: awarded ? topic.quiz.rewardXp : 0 };
  });
}
async function judge(user: Identity, payload: any) {
  const motions = await readContent('motions'), motion = motions[payload?.motionId];
  check(motion && ['proposition', 'opposition'].includes(payload.side) && typeof payload.argument === 'string' && payload.argument.trim().length > 0 && payload.argument.length <= 30000, 'Provide a valid practice argument.');
  const db = database(), ref = db.doc(`users/${user.uid}`), submission = ref.collection('motions').doc(`${motion.id}-${payload.side}`);
  const existing = await submission.get();
  if (existing.data()?.submitted) return { ...existing.data()!.feedback, awarded: false, user: await accountRead(user, null) };
  const feedback = await judgeDebateArgument({ argument: payload.argument, infoSlide: motion.infoSlide, motion: motion.title, side: payload.side, userId: user.uid });
  const reward = ref.collection('rewards').doc(`motion-submit-${submission.id}`);
  return db.runTransaction(async tx => {
    const [saved, prior, earned] = await Promise.all([tx.get(ref), tx.get(submission), tx.get(reward)]); check(saved.exists, 'Profile not found.');
    const profile = saved.data() as UserProfile;
    if (prior.data()?.submitted) return { ...prior.data()!.feedback, awarded: false, user: profile };
    const awarded = !earned.exists && !profile.earnedRewardIds?.includes(reward.id);
    const updated = { ...profile, xp: (profile.xp ?? 0) + (awarded ? feedback.score : 0), submittedMotionIds: union(profile.submittedMotionIds, [submission.id]) };
    tx.set(submission, { argument: payload.argument, feedback, submitted: true });
    if (awarded) tx.create(reward, { amount: feedback.score, createdAt: new Date().toISOString() });
    tx.set(ref, updated); tx.set(db.doc(`leaderboard/${user.uid}`), board(updated));
    return { ...feedback, awarded, user: updated };
  });
}
async function migrate(user: Identity, payload: any) {
  check(validId(payload?.legacyId) && payload.profile?.email?.toLowerCase() === user.email?.toLowerCase(), 'The local account does not match your signed-in email.');
  const source = payload.profile;
  check(!('password' in source), 'Passwords must not be uploaded as profile data.');
  check(Number.isInteger(source.xp) && source.xp >= 0 && source.xp <= 10000000, 'Invalid legacy XP.');
  for (const field of ['earnedRewardIds', 'submittedMotionIds']) check(Array.isArray(source[field]) && source[field].length <= 5000 && source[field].every(validId), 'Invalid saved rewards.');
  const lessons = payload.lessons ?? {}, motions = payload.motions ?? {};
  check(typeof lessons === 'object' && typeof motions === 'object' && Object.keys(lessons).length + Object.keys(motions).length <= 400, 'Too much local data for one migration.');
  for (const [id, record] of Object.entries(lessons) as [string, any][]) check(validId(id) && Array.isArray(record.completedPageIds) && record.completedPageIds.every(validId) && record.answers && typeof record.answers === 'object', 'Invalid saved lesson.');
  for (const [id, record] of Object.entries(motions) as [string, any][]) check(validId(id) && (!record.argument || typeof record.argument === 'string') && (!record.feedback || (typeof record.feedback.feedback === 'string' && Number.isFinite(record.feedback.score))), 'Invalid saved practice submission.');
  const photo = cleanPhoto(source.profileImageUri), name = cleanName(source.fullName);
  const db = database(), ref = db.doc(`users/${user.uid}`), marker = ref.collection('migrations').doc(payload.legacyId);
  return db.runTransaction(async tx => {
    const [done, saved, oldLessons, oldMotions] = await Promise.all([tx.get(marker), tx.get(ref), tx.get(ref.collection('lessons')), tx.get(ref.collection('motions'))]);
    if (done.exists) return saved.data();
    if (process.env.ALLOW_LEGACY_ACCOUNT_MIGRATION !== 'true') throw new UserDataError('Existing-account migration needs to be enabled on your server. Your local account and saved data are still intact.', 409, 'migration/disabled');
    const prior = saved.data() as UserProfile | undefined;
    const profile: UserProfile = {
      uid: user.uid, email: user.email ?? '', fullName: prior?.fullName ?? name, role: 'user',
      createdAt: prior?.createdAt ?? source.createdAt ?? new Date().toISOString(), xp: Math.max(prior?.xp ?? 0, source.xp),
      earnedRewardIds: union(prior?.earnedRewardIds, source.earnedRewardIds), submittedMotionIds: union(prior?.submittedMotionIds, source.submittedMotionIds),
    };
    if (prior?.profileImageUri ?? photo) profile.profileImageUri = prior?.profileImageUri ?? photo;
    if (prior?.recentUnitId ?? payload.recentUnitId) profile.recentUnitId = prior?.recentUnitId ?? payload.recentUnitId;
    const knownLessons = new Map(oldLessons.docs.map(doc => [doc.id, doc.data()]));
    for (const [id, record] of Object.entries(lessons) as [string, RecordData][]) {
      const existing = knownLessons.get(id);
      tx.set(ref.collection('lessons').doc(id), { completedPageIds: union(existing?.completedPageIds, record.completedPageIds), answers: { ...record.answers, ...existing?.answers } });
    }
    const knownMotions = new Map(oldMotions.docs.map(doc => [doc.id, doc.data()]));
    for (const [id, record] of Object.entries(motions) as [string, any][]) tx.set(ref.collection('motions').doc(id), {
      ...record, submitted: source.submittedMotionIds.includes(id), ...knownMotions.get(id),
    });
    tx.set(ref, profile); tx.set(db.doc(`leaderboard/${user.uid}`), board(profile));
    tx.create(marker, { createdAt: new Date().toISOString() }); return profile;
  });
}
