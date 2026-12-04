import { Platform, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

export const comic = {
  ink: '#171710', paper: '#ddd8bd', white: '#f2f0da', yellow: '#fac429',
  red: '#76241f', deepRed: '#591e19', blue: '#76241f', blush: '#a24332', paleBlue: '#ddd8bd',
  background: '#76241f', backdropBurst: '#90534b',
  display: Platform.select({ web: 'Bangers, Impact, "Arial Narrow", sans-serif', default: 'Bangers' }),
  masthead: Platform.select({ web: 'OffYerTrolley, sans-serif', default: 'OffYerTrolley' }),
  body: Platform.select({ web: 'BalsamiqSans, BubbleSans, sans-serif', default: 'BubbleSans' }),
  strong: Platform.select({ web: 'BubbleSans, sans-serif', default: 'BubbleSans' }),
  caption: Platform.select({ web: 'Bangers, Impact, "Arial Narrow", sans-serif', default: 'Bangers' }),
};
export const inkShadow: ViewStyle = { boxShadow: '4px 5px 0px #171710' };
type Style = ViewStyle & TextStyle & ImageStyle;
type MutableStyle = { -readonly [K in keyof Style]: Style[K] };
export function comicStyles<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(source: T, scope: string): T {
  const result = {} as T;
  for (const name in source) {
    const style = { ...source[name] } as MutableStyle;
    const bg = style.backgroundColor;
    if (style.fontFamily === 'Alata_400Regular') style.fontFamily = comic.body;
    if (style.color) style.color = comic.ink;
    if (style.borderColor) style.borderColor = comic.ink;
    if (style.borderBottomColor) style.borderBottomColor = comic.ink;
    if (style.borderLeftColor) style.borderLeftColor = comic.red;
    if (style.shadowColor) style.shadowColor = comic.ink;
    if (bg) style.backgroundColor = bg === '#cb8ba6' ? comic.yellow : bg === '#f5dfe3' || bg === '#523149' ? comic.paper : comic.white;
    if (name === 'container') style.backgroundColor = comic.background;
    if (name === 'loadingScreen') style.backgroundColor = comic.deepRed;
    if (name === 'content') {
      style.alignSelf = 'center'; style.width = '100%';
      style.maxWidth = /unit|lesson/.test(scope) ? 860 : /login|signup/.test(scope) ? 470 : 700;
      style.paddingBottom = Math.max(Number(style.paddingBottom) || 0, 42);
    }
    if (/card$|box$|^feedback$|^option$|^input$|^textInput$|^rankRow$|^step$|^speaker$/i.test(name) && bg) {
      style.backgroundColor = comic.white; style.borderWidth = /input|option|step|speaker/i.test(name) ? 3 : 6; style.borderColor = comic.ink; style.borderRadius = 0;
      Object.assign(style, inkShadow);
      if (style.marginBottom !== undefined) style.marginBottom = Math.max(Number(style.marginBottom) || 0, 18);
    }
    if (/button$|pillButton$|^xpPill$|^smallPillButton$/i.test(name) && (bg || name === 'iconButton')) {
      style.backgroundColor = comic.yellow; style.borderWidth = 3; style.borderColor = comic.ink;
      style.borderRadius = 1; style.minHeight = Math.max(Number(style.minHeight) || 0, 44);
      style.boxShadow = '3px 4px 0px #171710';
      if (name === 'iconButton') style.alignItems = 'center';
    }
    if (/selected|highlight/i.test(name) && bg) { style.backgroundColor = comic.yellow; style.borderColor = comic.red; }
    if (/title$|heading$|greeting$|username$|logoText$|lessonLabel$|amountText$|rankNumber$|numberText$|buttonText$|pillText$|namePreview$/i.test(name) && style.fontSize) {
      style.fontFamily = comic.display; style.fontWeight = '400'; style.textTransform = 'uppercase'; style.letterSpacing = 0.6;
    }
    if (['title', 'back', 'intro', 'caption', 'completionCount', 'footerText', 'rewardText', 'subheading', 'signupText', 'loginText', 'signupLink', 'loginLink', 'loadingText', 'namePreview', 'emailText'].includes(name)) style.color = name === 'title' || name === 'back' ? comic.yellow : comic.white;
    if (name === 'heading' && /login|signup/.test(scope)) style.color = comic.yellow;
    if (name === 'title' && scope === 'leaderboard') style.color = comic.ink;
    if (name === 'question') style.color = comic.white;
    if (['sectionTitle', 'topicHeading', 'motionHeading', 'linksHeading', 'quizHeaderTitle', 'quizIntroTitle', 'inputTitle', 'feedbackTitle'].includes(name)) {
      style.backgroundColor = comic.ink; style.color = comic.yellow; style.paddingHorizontal = 12; style.paddingVertical = 8; style.fontStyle = 'normal';
      style.fontFamily = comic.caption; style.textTransform = 'uppercase'; style.fontSize = Math.max(Number(style.fontSize) || 26, 28); style.lineHeight = Math.ceil(Number(style.fontSize) * 1.15);
      style.textShadowColor = comic.ink; style.textShadowOffset = { width: 0, height: 0 }; style.textShadowRadius = 0;
    }
    if (name === 'heading' && /unit/.test(scope)) { style.backgroundColor = comic.yellow; style.color = comic.ink; style.padding = 10; style.borderWidth = 3; style.borderColor = comic.ink; }
    if (name === 'track' || name === 'progressTrack') { style.backgroundColor = comic.paper; style.borderWidth = 4; style.borderColor = comic.ink; style.borderRadius = 0; style.height = Math.max(Number(style.height) || 0, 18); }
    if (name === 'fill' || name === 'progressFill') { style.backgroundColor = comic.red; style.borderRadius = 0; }
    if (name === 'number' || name === 'rankCircle') { style.backgroundColor = comic.ink; style.borderRadius = 1; }
    if (name === 'numberText' || name === 'rankNumber') style.color = comic.yellow;
    if (name === 'profileCircle' || name === 'avatarButton') { style.borderWidth = 3; style.borderColor = comic.ink; style.backgroundColor = comic.yellow; }
    if (name === 'lessonHeader') { style.maxWidth = '100%'; style.paddingHorizontal = 0; style.backgroundColor = comic.deepRed; style.borderBottomWidth = 4; style.borderBottomColor = comic.ink; }
    if (name === 'lessonNumber') style.color = comic.white;
    if (name === 'lessonLabel') { style.color = comic.yellow; style.fontSize = 34; style.lineHeight = 41; style.fontFamily = comic.caption; }
    if (name === 'question') { style.backgroundColor = comic.white; style.color = comic.ink; style.padding = 16; style.borderWidth = 3; style.borderColor = comic.ink; style.fontSize = 21; style.lineHeight = 31; }
    if (name === 'back') {
      style.fontFamily = comic.strong; style.fontWeight = '400'; style.textTransform = 'uppercase';
      style.lineHeight = Math.ceil((Number(style.fontSize) || 18) * 1.4);
      style.backgroundColor = comic.ink; style.paddingHorizontal = 8; style.paddingVertical = 5;
    }
    if (name === 'timeline') { style.backgroundColor = comic.paper; style.borderWidth = 3; style.borderColor = comic.ink; style.borderRadius = 0; }
    if (name === 'prop') style.backgroundColor = comic.yellow;
    if (name === 'opp') style.backgroundColor = comic.paper;
    if (name === 'connector') style.backgroundColor = comic.ink;
    if (name === 'placeholder') { style.backgroundColor = comic.paper; style.borderColor = comic.yellow; style.borderRadius = 0; }
    if (name === 'lifted') { style.backgroundColor = comic.yellow; style.borderColor = comic.ink; style.boxShadow = '7px 7px 0px #171710'; }
    if (name === 'xpText') { style.color = scope === 'settings' ? comic.yellow : comic.ink; style.fontWeight = 'bold'; }
    if (['topicBox', 'quizTopicBox', 'quizTopicCard', 'motionBox'].includes(name)) style.backgroundColor = comic.yellow;
    if (name === 'feedback') style.backgroundColor = comic.white;
    if (/buttonText$|pillText$|enterQuizText$|submitText$|practiceText$/i.test(name)) { style.fontFamily = comic.strong; style.color = comic.ink; }
    if (/Card$|Box$/i.test(name) && bg) { style.borderWidth = 6; style.borderColor = comic.ink; style.borderRadius = 0; }
    result[name] = style as T[typeof name];
  }
  return result;
}
