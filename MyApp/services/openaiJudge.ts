import { accountRequest } from './accountApi';
import type { UserProfile } from '../data/userTypes';
export type JudgeSide = 'opposition' | 'proposition';
export type DebateJudgeInput = { argument: string; infoSlide: string; motion: string; motionId: string; side: JudgeSide; userId: string };
export type DebateJudgeResult = { feedback: string; score: number; awarded: boolean; user: UserProfile };
export async function judgeDebateArgument(input: DebateJudgeInput): Promise<DebateJudgeResult> {
  return accountRequest('judgeMotion', { argument: input.argument, motionId: input.motionId, side: input.side });
}
