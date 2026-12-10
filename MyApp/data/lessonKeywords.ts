import { readingSentences } from './readingSentences';

// Debate concepts and learning actions, rather than generic linking words.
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
  ['support', 'supports', 'supporting'], ['oppose', 'opposes', 'opposing'],
  ['define', 'defines', 'defining'], ['explain', 'explains', 'explaining'],
  ['identify', 'identifies', 'identifying'], ['compare', 'compares', 'comparing'],
  ['evaluate', 'evaluates', 'evaluating'], ['justify', 'justifies', 'justifying'],
  ['prove', 'proves', 'proving'], ['challenge', 'challenges', 'challenging'],
  ['argue', 'argues', 'arguing'], ['analyse', 'analyze', 'analysing', 'analyzing'],
  ['persuade', 'persuades', 'persuading'], ['respond', 'responds', 'responding'],
  ['develop', 'develops', 'developing'], ['present', 'presents', 'presented', 'presenting'],
  ['cause', 'causes', 'causing'], ['affect', 'affects', 'affecting'],
  ['increase', 'increases', 'increasing'], ['reduce', 'reduces', 'reducing'],
  ['prevent', 'prevents', 'preventing'], ['protect', 'protects', 'protecting'],
  ['ban', 'bans', 'banned', 'banning'], ['weigh', 'weighs'],
  ['accept', 'accepts', 'accepting'], ['reject', 'rejects', 'rejecting'],
  ['listen', 'listens', 'listening'], ['choose', 'chooses', 'choosing'],
  ['practise', 'practice', 'practising', 'practicing'], ['learn', 'learns', 'learnt', 'learning'],
  ['benefit', 'benefits'], ['harm', 'harms'], ['reason', 'reasons'],
  ['problem', 'problems'], ['solution', 'solutions'],
  ['debate', 'debates', 'debating'], ['argument', 'arguments'],
  ['speaker', 'speakers', 'speaker roles'], ['speech', 'speeches', 'speech timings'],
  ['topic', 'topics'], ['rules'], ['conclusion'], ['decision', 'decisions'],
  ['framework'], ['primary education'], ['extra hour'], ['interested in'],
  ['feedback'], ['improvement', 'improve', 'improves', 'improving'],
  ['steps', 'step'], ['structure', 'structured'], ['skills'],
  ['brainstorm', 'brainstorming'], ['think', 'thinking'],
  ['check', 'checks', 'checking'], ['remember'], ['notice'],
  ['imagine', 'imagining'], ['act', 'acts', 'acting'],
  ['create', 'creates', 'creating'], ['show', 'shows', 'showing'],
  ['use', 'uses', 'using'], ['cover', 'covers', 'covered'],
  ['guide', 'guides', 'guiding'], ['supervise', 'supervising'],
  ['control', 'controlling'], ['differ', 'differs'], ['look like'],
  ['change', 'changes', 'changing'], ['join', 'joining'],
  ['illustrate', 'illustrates', 'illustrating'], ['link', 'links', 'linking'],
  ['assumes', 'assume'], ['care'], ['look'], ['disprove', 'disproves'],
  ['discussion'], ['theory'], ['individual preferences'], ['consider', 'considering'],
  ['features', 'habits', 'personality'],
];
const concepts = new Map(groups.flatMap((terms, group) => terms.map(term => [term.toLowerCase(), group] as const)));
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pattern = groups.flat().sort((a, b) => b.length - a.length).map(escape).join('|');
export type KeywordSegment = { text: string; emphasized: boolean };

export function lessonKeywordSegments(text: string): KeywordSegment[] {
  return readingSentences(text).flatMap(sentence => sentenceKeywordSegments(sentence));
}

function sentenceKeywordSegments(text: string): KeywordSegment[] {
  const matches = new RegExp(`(^|[^A-Za-z0-9_])(${pattern})(?=$|[^A-Za-z0-9_])`, 'gi');
  const segments: KeywordSegment[] = [];
  const seen = new Set<number>();
  let cursor = 0;
  for (const match of text.matchAll(matches)) {
    const concept = concepts.get(match[2].toLowerCase())!;
    // Repeat important terms in new sentences, without underlining every occurrence.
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
