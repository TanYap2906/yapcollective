export type UserProfile = {
  uid: string; fullName: string; email: string; createdAt: string; role: 'user';
  profileImageUri?: string; xp?: number; earnedRewardIds?: string[];
  submittedMotionIds?: string[]; recentUnitId?: string;
};
export type MotionFeedback = { feedback: string; score: number };
export type LeaderboardUser = Pick<UserProfile, 'uid' | 'fullName' | 'xp'>;
