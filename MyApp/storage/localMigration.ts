import AsyncStorage from '@react-native-async-storage/async-storage';
import { cloudProfilePhoto } from '../services/profilePhoto';
import type { UserProfile } from '../data/userTypes';

export type LegacyUser = UserProfile & { password: string };
const json = async (key: string) => JSON.parse(await AsyncStorage.getItem(key) ?? 'null');
export async function legacyUser(email: string): Promise<LegacyUser | undefined> {
  const users = await json('users') ?? [];
  return users.find((user: LegacyUser) => user.email?.trim().toLowerCase() === email.trim().toLowerCase());
}
export async function migrationPayload(user: LegacyUser) {
  const [learning, argumentsByUser, feedbackByUser, recentUnitId] = await Promise.all([
    json('debateLearning.v1'), json('motionArguments'), json('motionFeedback'), AsyncStorage.getItem(`debateRecentUnit.v1:${user.uid}`),
  ]);
  const profile: UserProfile = {
    uid: user.uid, fullName: user.fullName, email: user.email, createdAt: user.createdAt,
    role: 'user', xp: user.xp ?? 0, earnedRewardIds: user.earnedRewardIds ?? [], submittedMotionIds: user.submittedMotionIds ?? [],
  };
  if (user.profileImageUri) profile.profileImageUri = await cloudProfilePhoto(user.profileImageUri);
  const args = argumentsByUser?.[user.uid] ?? {}, feedback = feedbackByUser?.[user.uid] ?? {};
  const motions = Object.fromEntries([...new Set([...Object.keys(args), ...Object.keys(feedback)])].map(id => [id, {
    ...(args[id] !== undefined ? { argument: args[id] } : {}), ...(feedback[id] ? { feedback: feedback[id] } : {}),
  }]));
  // Passwords never enter this payload. Firebase Authentication handles the credential.
  return { legacyId: user.uid, profile, lessons: learning?.[user.uid] ?? {}, motions, recentUnitId };
}
export async function removeMigratedLocalData(user: LegacyUser) {
  // Called only after the server acknowledges the complete migration. Retry-safe cleanup.
  for (const key of ['debateLearning.v1', 'motionArguments', 'motionFeedback']) {
    const data = await json(key);
    if (data?.[user.uid]) { delete data[user.uid]; await AsyncStorage.setItem(key, JSON.stringify(data)); }
  }
  await AsyncStorage.removeItem(`debateRecentUnit.v1:${user.uid}`);
  const current = await json('currentUser');
  if (current?.uid === user.uid) await AsyncStorage.removeItem('currentUser');
  const users = await json('users') ?? [];
  await AsyncStorage.setItem('users', JSON.stringify(users.filter((item: LegacyUser) => item.uid !== user.uid)));
}
