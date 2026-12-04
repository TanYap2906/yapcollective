import type { UnitContent } from './units';

type Completion = Record<string, { completedPageIds: string[] }>;
export type AccessRule = { unlocked: boolean; reason?: string };
export type LearningAccess = { units: Record<string, AccessRule>; lessons: Record<string, AccessRule> };

export function learningAccess(catalog: Record<string, UnitContent>, records: Completion): LearningAccess {
  const access: LearningAccess = { units: {}, lessons: {} };
  let unitBlocker: string | undefined;
  for (const unit of Object.values(catalog).sort((a, b) => a['unit code'] - b['unit code'])) {
    const available = unit.status !== 'coming-soon' && unit.lessons.length > 0;
    const reason = unitBlocker ? `Finish ${unitBlocker} first.` : !available ? 'These lessons are coming soon.' : undefined;
    access.units[unit.id] = { unlocked: !reason, reason };
    let lessonBlocker = reason;
    let complete = available;
    for (const lesson of unit.lessons) {
      access.lessons[lesson.id] = { unlocked: !lessonBlocker, reason: lessonBlocker };
      const done = lesson.pages.length > 0 && lesson.pages.every(page => records[lesson.id]?.completedPageIds.includes(page.id));
      if (!done) {
        complete = false;
        lessonBlocker ??= `Finish Lesson ${lesson['lesson number']}: ${lesson['lesson name']} first.`;
      }
    }
    if (!complete) unitBlocker ??= `Unit ${unit['unit code']}: ${unit.name}`;
  }
  return access;
}
