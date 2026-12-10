import AsyncStorage from '@react-native-async-storage/async-storage';
import { unitData } from '../data/units';
import type { UserProfile } from '../data/userTypes';
import type { getLearningOverview } from './learning';

export type HomePreview = {
  user: Pick<UserProfile, 'uid' | 'fullName' | 'xp' | 'profileImageUri'>;
  learning: Awaited<ReturnType<typeof getLearningOverview>>;
};
const key = (uid: string) => `homePreview.v1:${uid}`;
const structure = () => JSON.stringify(Object.values(unitData).map(unit => [unit.id, unit['unit code'], unit.status ?? null,
  unit.lessons.map(lesson => [lesson.id, lesson.pages.map(page => page.id)])]));

// Display-only snapshot. Firebase and the API still authorize and save every change.
export async function readHomePreview(uid: string): Promise<HomePreview | null> {
  try {
    const raw = await AsyncStorage.getItem(key(uid));
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved.structure !== structure() || saved.user?.uid !== uid || typeof saved.user.fullName !== 'string'
      || !saved.learning?.summaries || !saved.learning?.access?.units || !saved.learning?.access?.lessons
      || !saved.learning?.lessonCompletedPages) return null;
    return { user: saved.user, learning: saved.learning };
  } catch { return null; }
}
export async function saveHomePreview(value: HomePreview): Promise<void> {
  const { uid, fullName, xp, profileImageUri } = value.user;
  const { summaries, recentUnitId, access, lessonCompletedPages } = value.learning;
  // Do not persist email, passwords, tokens, quiz answers, or practice submissions here.
  await AsyncStorage.setItem(key(uid), JSON.stringify({ structure: structure(),
    user: { uid, fullName, xp, profileImageUri }, learning: { summaries, recentUnitId, access, lessonCompletedPages } }));
}
export async function clearHomePreview(uid: string): Promise<void> {
  await AsyncStorage.removeItem(key(uid));
}
