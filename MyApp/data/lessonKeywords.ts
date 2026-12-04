// Debate concepts, rather than generic words such as "good" or "important".
// Longest phrases match first so "reply speech" stays one readable unit.
const groups = [
  ['motion', 'motions', 'motion type', 'motion types'],
  ['Proposition', 'Prop'], ['Opposition', 'Opp'],
  ['1st Proposition', '1st Prop', 'first speaker', 'first speakers'],
  ['1st Opposition', '1st Opp'],
  ['2nd Prop', '2nd Opp', 'second speaker', 'second speakers'],
  ['3rd Prop', '3rd Opp', 'third speaker', 'third speakers'],
  ['reply speech', 'reply speeches', 'reply speaker', 'reply speakers', 'Prop Reply', 'Opp Reply'],
  ['Points of Information', 'Point of Information', 'POIs', 'POI'],
  ['stance'], ['case', 'cases', 'case divide'],
  ['definition', 'definitions', 'define terms', 'unfair definitions'],
  ['problem setup'], ['status quo'], ['counterfactual', 'counterfactuals'],
  ['policy', 'policies', 'policy debate', 'policy debates', 'THW'],
  ['counterpolicy', 'counter policy'],
  ['belief motion', 'belief motions', 'THBT'],
  ['actor motion', 'actor motions'],
  ['regrets motion', 'regrets motions', 'THR'],
  ['preference motion', 'preference motions', 'THP'],
  ['silent prep', 'preparation time', 'impromptu round'],
  ['stakeholder', 'stakeholders'],
  ['substantive', 'substantives', 'main argument', 'main arguments'],
  ['label', 'labels'],
  ['characterisation', 'characterising', 'characterization', 'characterizing'],
  ['trait', 'traits', 'personality traits'], ['incentive', 'incentives'],
  ['mechanisation', 'mechanization', 'intermediate steps', 'step-by-step'],
  ['assumption', 'assumptions'], ['outcome', 'outcomes'],
  ['impact', 'impacts', 'impacting', 'consequence', 'consequences'],
  ['magnitude'], ['scope'], ['severity'], ['probability'],
  ['timeframe', 'long-term', 'short-term'], ['reversibility'],
  ['rebuttal', 'rebuttals', 'rebut'],
  ['Not true'], ['Even if'], ['So what'], ['Furthermore'],
  ['clash', 'clashes'], ['new material'], ['claim', 'claims'],
  ['evidence'], ['reasoning'], ['comparison', 'comparative', 'weighing'],
];
const concepts = new Map(groups.flatMap((terms, group) => terms.map(term => [term.toLowerCase(), group] as const)));
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pattern = groups.flat().sort((a, b) => b.length - a.length).map(escape).join('|');
export type KeywordSegment = { text: string; emphasized: boolean };

export function lessonKeywordSegments(text: string): KeywordSegment[] {
  const matches = new RegExp(`(^|[^A-Za-z0-9_])(${pattern})(?=$|[^A-Za-z0-9_])`, 'gi');
  const segments: KeywordSegment[] = [];
  const seen = new Set<number>();
  let cursor = 0;
  for (const match of text.matchAll(matches)) {
    const concept = concepts.get(match[2].toLowerCase())!;
    // Emphasize each concept once per text block and keep long paragraphs calm.
    if (seen.has(concept) || seen.size >= 5) continue;
    seen.add(concept);
    const start = match.index! + match[1].length;
    if (start > cursor) segments.push({ text: text.slice(cursor, start), emphasized: false });
    segments.push({ text: match[2], emphasized: true });
    cursor = start + match[2].length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), emphasized: false });
  return segments;
}
