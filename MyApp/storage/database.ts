import { createUserWithEmailAndPassword, EmailAuthProvider, reauthenticateWithCredential, signInWithEmailAndPassword, signOut, updatePassword, updateProfile } from 'firebase/auth';
import { firebaseAuth, configureLoginPersistence } from '../services/firebase';
import { AccountError, accountRequest } from '../services/accountApi';
import { legacyUser, migrationPayload, removeMigratedLocalData } from './localMigration';
import type { LeaderboardUser, MotionFeedback, UserProfile } from '../data/userTypes';
import { clearHomePreview } from './homePreview';
export type { MotionFeedback, UserProfile } from '../data/userTypes';

const ready = new Set<string>();
const preparing = new Map<string, Promise<UserProfile>>();
function identity(userId: string) {
  if (firebaseAuth().currentUser?.uid !== userId) throw new Error('Please sign in to this account again.');
}
async function prepareAccount(): Promise<UserProfile> {
  const auth = firebaseAuth(); await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in.');
  if (ready.has(user.uid)) return accountRequest<UserProfile>();
  const existing = preparing.get(user.uid); if (existing) return existing;
  const operation = (async () => {
    const legacy = user.email ? await legacyUser(user.email) : undefined;
    let profile: UserProfile;
    if (legacy) {
      profile = await accountRequest<UserProfile>('migrate', await migrationPayload(legacy));
      await removeMigratedLocalData(legacy);
    } else {
      profile = await accountRequest<UserProfile>('create', { fullName: user.displayName || user.email?.split('@')[0] || 'Yapper' });
    }
    ready.add(user.uid); return profile;
  })().finally(() => preparing.delete(user.uid));
  preparing.set(user.uid, operation); return operation;
}
export function accountErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/wrong-password': 'The email or password is incorrect.',
    'auth/email-already-in-use': 'This email already has a Firebase account. Please log in instead.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/weak-password': 'Use a password with at least 6 characters, meeting your project’s password policy.',
    'auth/operation-not-allowed': 'Enable Email/Password under Firebase Authentication → Sign-in method.',
    'auth/configuration-not-found': 'Set up Firebase Authentication and enable Email/Password in the Firebase console.',
    'auth/invalid-api-key': 'Check EXPO_PUBLIC_FIREBASE_API_KEY in .env and restart Expo.',
    'auth/network-request-failed': 'Could not reach Firebase. Please check your connection.',
    'auth/too-many-requests': 'Too many sign-in attempts. Please wait and try again.',
    'auth/requires-recent-login': 'Please log out and log in again before changing your password.',
  };
  return messages[code ?? ''] ?? (error instanceof Error ? error.message : 'Please try again.');
}
export async function signInUser(email: string, password: string, upgradedPassword?: string, keepSignedIn = true): Promise<UserProfile> {
  const auth = firebaseAuth(), normalized = email.trim().toLowerCase();
  await configureLoginPersistence(keepSignedIn);
  const legacy = await legacyUser(normalized);
  try { await signInWithEmailAndPassword(auth, normalized, password); }
  catch (error) {
    const code = (error as { code?: string }).code;
    if (!legacy || legacy.password !== password || !['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password'].includes(code ?? '')) throw error;
    const nextPassword = upgradedPassword || password;
    if (nextPassword.length < 6) throw new AccountError('Your saved password is too short for Firebase. Enter a new password of at least 6 characters below; your saved data will be kept.', 'migration/new-password');
    // Never reset an existing cloud account or grant access using just a local match.
    try { await createUserWithEmailAndPassword(auth, normalized, nextPassword); }
    catch (creationError) {
      if ((creationError as { code?: string }).code === 'auth/email-already-in-use') throw new Error('This account already exists in Firebase. Use its Firebase password to sign in; your local data will then be merged.');
      throw creationError;
    }
    await updateProfile(auth.currentUser!, { displayName: legacy.fullName });
  }
  return prepareAccount();
}
export async function registerUser(fullName: string, email: string, password: string, keepSignedIn = true): Promise<UserProfile> {
  if (!fullName.trim()) throw new Error('Please enter your name.');
  if (password.length < 6) throw new Error('Please use a password with at least 6 characters.');
  const auth = firebaseAuth();
  await configureLoginPersistence(keepSignedIn);
  await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  await updateProfile(auth.currentUser!, { displayName: fullName.trim() });
  return prepareAccount();
}
export async function getCurrentUser(): Promise<UserProfile | null> {
  const auth = firebaseAuth(); await auth.authStateReady();
  return auth.currentUser ? prepareAccount() : null;
}
export async function getSignedInUserId(): Promise<string | null> {
  const auth = firebaseAuth(); await auth.authStateReady();
  return auth.currentUser?.uid ?? null;
}
export async function logoutUser(): Promise<void> {
  const uid = firebaseAuth().currentUser?.uid;
  await signOut(firebaseAuth()); ready.clear(); preparing.clear();
  if (uid) await clearHomePreview(uid).catch(() => undefined);
}
export async function getUsers(): Promise<LeaderboardUser[]> {
  return accountRequest<LeaderboardUser[]>(undefined, undefined, 'leaderboard');
}
export async function updateCurrentUserProfile(updates: {
  fullName?: string; password?: string; currentPassword?: string; profileImageUri?: string;
}): Promise<UserProfile> {
  const auth = firebaseAuth(); await auth.authStateReady();
  const user = auth.currentUser; if (!user?.email) throw new Error('Please sign in.');
  if (updates.password) {
    if (updates.password.length < 6) throw new Error('Use a new password of at least 6 characters.');
    if (!updates.currentPassword) throw new Error('Enter your current password to choose a new one.');
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, updates.currentPassword));
    await updatePassword(user, updates.password);
  }
  const profileUpdates = {
    ...(updates.fullName !== undefined ? { fullName: updates.fullName } : {}),
    ...(updates.profileImageUri !== undefined ? { profileImageUri: updates.profileImageUri } : {}),
  };
  try { return await accountRequest<UserProfile>('profile', profileUpdates); }
  catch (error) {
    if (updates.password) throw new Error(`Your password changed, but profile saving failed. ${accountErrorMessage(error)}`);
    throw error;
  }
}
export async function submitGKQuiz(topicId: string, answers: Record<number, string>) {
  return accountRequest<{ awarded: boolean; user: UserProfile; score: number; amount: number }>('quiz', { topicId, answers });
}
export async function hasSubmittedMotion(userId: string, motionId: string): Promise<boolean> {
  identity(userId); return (await prepareAccount()).submittedMotionIds?.includes(motionId) ?? false;
}
export async function getMotionArgument(userId: string, submissionId: string): Promise<string> {
  identity(userId); return (await accountRequest<{ argument?: string }>(undefined, undefined, `motion:${submissionId}`)).argument ?? '';
}
export async function saveMotionArgument(userId: string, submissionId: string, text: string): Promise<void> {
  identity(userId); await accountRequest('draft', { submissionId, text });
}
export async function getMotionFeedback(userId: string, submissionId: string): Promise<MotionFeedback | null> {
  identity(userId); return (await accountRequest<{ feedback?: MotionFeedback }>(undefined, undefined, `motion:${submissionId}`)).feedback ?? null;
}
