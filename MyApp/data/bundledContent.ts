import lessons from './data.json';
import gk from './gk.json';
import motions from './practice-motions.json';
import type { ContentCatalog } from './contentTypes';

export const bundledContent = { schemaVersion: 1, lessons, gk, motions } as unknown as ContentCatalog;
