export const MAX_WRITING_LENGTH = 12000;
export type WritingCriterion = { criterion: string; met: boolean; feedback: string };
export type WritingAssessment = { correct: boolean; feedback: string; criteria: WritingCriterion[] };
