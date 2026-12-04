import rawData from './data.json';

export type PageType = 'content' | 'mcq' | 'multi-select' | 'ordering' | 'matching' | 'writing' | 'reflection';
export type Option = {
  'option number': number;
  'option text': string;
  'correct or not'?: boolean;
  'correct order'?: number;
  'correct match'?: string;
};
export type Page = {
  id: string;
  'page number': number;
  type: PageType;
  section: string;
  header1?: string;
  content1?: string;
  example1?: string;
  extension?: boolean;
  question?: string;
  options?: Option[];
  'number of options'?: number;
  targets?: string[];
  explanation?: string;
  'model answer'?: string;
  rubric?: string[];
  xp: number;
};
export type Lesson = {
  id: string;
  'lesson number': string;
  'lesson name': string;
  'number of pages': number;
  'pages progress': number;
  pages: Page[];
};
export type UnitContent = {
  id: string;
  name: string;
  'unit code': number;
  description: string;
  'total lessons': number;
  progress: number;
  status?: 'coming-soon';
  lessons: Lesson[];
  roadmap?: string[];
};
export type Unit = {
  id: string;
  number: number;
  title: string;
  totalLessons: number;
  description: string;
  status?: 'coming-soon';
};

export let unitData = rawData as unknown as Record<string, UnitContent>;
const summarizeUnits = (data: Record<string, UnitContent>): Unit[] => Object.values(data).map((unit) => ({
  id: unit.id,
  number: unit['unit code'],
  title: unit.name,
  totalLessons: unit.lessons.length,
  description: unit.description,
  status: unit.status,
}));
export let units = summarizeUnits(unitData);

export function replaceUnitData(data: Record<string, UnitContent>) {
  unitData = data;
  units = summarizeUnits(data);
}

export function getUnitById(unitId?: string | string[]) {
  const id = Array.isArray(unitId) ? unitId[0] : unitId;
  return units.find((unit) => unit.id === id);
}

export function getLessonById(unitId: string, lessonId?: string | string[]) {
  const id = Array.isArray(lessonId) ? lessonId[0] : lessonId;
  return unitData[unitId]?.lessons.find((lesson) => lesson.id === id);
}
