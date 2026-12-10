import { AnswerIndicator, answerColors } from '@/components/AnswerFeedback';
import { choiceStatus, matchingStatus, orderingStatuses } from '@/data/quizFeedback';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ComicReveal, ComicBackdrop, ComicHeading } from '@/components/Comic';
import { LessonStory } from '@/components/LessonStory';
import { storyPanels } from '@/data/lessonPresentation';
import { comicStyles } from '@/components/comicTheme';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getLessonById, getUnitById, type Page } from '@/data/units';
import { assessPage, type Answer } from '@/data/assessment';
import { MAX_WRITING_LENGTH, type WritingAssessment } from '@/data/writingAssessment';
import { getCurrentUser, type UserProfile } from '@/storage/database';
import { completePage, getLearningOverview, getLessonRecord, markWritingAnswer, rememberUnit, type LessonRecord } from '@/storage/learning';
import { LearningProgressBar } from '@/components/LearningProgressBar';
import { LessonReading } from '@/components/LessonReading';
import { OrderingCards } from '@/components/OrderingCards';
import { useContent } from '@/services/content';
import { ComicFooter } from '@/components/ComicFooter';
import { LessonText } from '@/components/LessonText';
import { QuestionCard } from '@/components/QuestionCard';

function initialAnswer(page: Page, saved?: Answer): Answer {
  return saved ?? (page.type === 'ordering' ? { order: page.options?.map((option) => option['option number']) ?? [] } : {});
}

export default function LessonScreen() {
  useContent();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ unitId?: string; lessonId?: string }>();
  const unit = getUnitById(params.unitId);
  const lesson = unit ? getLessonById(unit.id, params.lessonId) : undefined;
  const [user, setUser] = useState<UserProfile | null>(null);
  const [record, setRecord] = useState<LessonRecord>({ completedPageIds: [], answers: {} });
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer>({});
  const [checked, setChecked] = useState<({ correct: boolean; feedback: string } & Partial<Pick<WritingAssessment, 'criteria'>>) | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draggingOrder, setDraggingOrder] = useState(false);
  const [reading, setReading] = useState({ pageId: '', index: 0 });
  const [loadedLessonId, setLoadedLessonId] = useState<string | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const page = lesson?.pages[index];
  const writing = page?.type === 'writing' || page?.type === 'reflection';
  const panels = useMemo(() => storyPanels(page?.content1 ?? ''), [page?.content1]);
  const panelIndex = reading.pageId === page?.id ? Math.min(reading.index, Math.max(0, panels.length - 1)) : 0;
  const changeOrder = useCallback((nextOrder: number[]) => {
    setAnswer({ order: nextOrder });
    setChecked(null);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const current = await getCurrentUser();
      if (!current) { router.replace('/login'); return; }
      if (!lesson) { if (active) setLoadedLessonId('not-found'); return; }
      const overview = await getLearningOverview(current.uid);
      if (!active) return;
      const access = overview.access.lessons[lesson.id];
      if (!access?.unlocked) {
        Alert.alert('Lesson locked', access?.reason ?? 'Finish the earlier lessons first.');
        router.dismissTo('/unit-dashboard');
        return;
      }
      const saved = await getLessonRecord(current.uid, lesson.id);
      if (unit) await rememberUnit(current.uid, unit.id);
      if (!active) return;
      const firstIncomplete = lesson.pages.findIndex((candidate) => !saved.completedPageIds.includes(candidate.id));
      const next = firstIncomplete === -1 ? 0 : firstIncomplete;
      setUser(current); setRecord(saved); setIndex(next);
      setAnswer(initialAnswer(lesson.pages[next], saved.answers[lesson.pages[next].id]));
      setChecked(null); setReviewing(false); setLoadedLessonId(lesson.id);
    })().catch(() => Alert.alert('Could not load your lesson', 'Please go back and reopen the lesson.'));
    return () => { active = false; };
  }, [lesson, unit, router]);

  function changeAnswer(next: Answer) { setAnswer(next); setChecked(null); }
  function moveTo(next: number, saved = record) {
    if (!lesson) return;
    const nextPage = lesson.pages[next];
    setReading({ pageId: nextPage.id, index: 0 });
    setIndex(next); setAnswer(initialAnswer(nextPage, saved.answers[nextPage.id]));
    setChecked(null); setReviewing(false); scroll.current?.scrollTo({ y: 0, animated: false });
  }
  async function markWriting() {
    if (!user || !lesson || !page || busy || !answer.text?.trim()) return;
    setBusy(true); setChecked(null); setReviewing(false);
    try { setChecked(await markWritingAnswer(user.uid, lesson.id, page.id, answer)); }
    catch (error) { Alert.alert('Could not mark your answer', error instanceof Error ? error.message : 'Please try again. Your answer has not passed yet.'); }
    finally { setBusy(false); }
  }
  async function next() {
    if (!user || !lesson || !page || busy) return;
    if (page.type === 'content' && panelIndex < panels.length - 1) {
      setReading({ pageId: page.id, index: panelIndex + 1 });
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    if (page.type !== 'content' && !checked?.correct) return;
    setBusy(true);
    try {
      const saved = await completePage(user.uid, lesson, page.id, answer);
      setRecord(saved.record);
      if (index + 1 === lesson.pages.length) {
        Alert.alert('Lesson completed', saved.xp ? `You earned ${saved.xp} XP. Your progress has been saved.` : 'Your progress has been saved. You can review this lesson again.', [{ text: 'Back to lessons', onPress: () => router.dismissTo({ pathname: '/unit', params: { unitId: unit!.id } }) }]);
      } else moveTo(index + 1, saved.record);
    } catch (error) {
      if (writing) setChecked(null);
      Alert.alert('Could not finish saving', error instanceof Error ? error.message : 'Stay on this page and try again. Any reward already saved will not be awarded twice.');
    } finally { setBusy(false); }
  }

  if (loadedLessonId !== (lesson?.id ?? 'not-found')) return <View style={styles.container}><ComicBackdrop /><Text style={styles.loading}>Loading lesson…</Text></View>;
  if (!lesson || !unit || !page) return <View style={styles.container}><ComicBackdrop /><View style={styles.content}><ComicHeading style={styles.title}>Lesson not found</ComicHeading><Button label="Back to units" onPress={() => router.dismissTo('/unit-dashboard')} /></View></View>;
  const options = page.options ?? [];
  const order = answer.order ?? options.map((option) => option['option number']);
  const completedPages = lesson.pages.filter((item) => record.completedPageIds.includes(item.id)).length;

  return <View style={styles.container}><ComicBackdrop />
    <View style={[styles.lessonHeader, { paddingTop: insets.top + 8 }]}><View style={styles.headerInner}>
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => router.dismissTo({ pathname: '/unit', params: { unitId: unit.id } })}><Text style={styles.back}>← {unit.title}</Text></TouchableOpacity>
    <Text style={styles.lessonNumber}>Lesson {lesson['lesson number']}</Text>
    <ComicHeading style={styles.lessonLabel}>{lesson['lesson name']}</ComicHeading>
    <Text style={styles.caption}>Page {index + 1} of {lesson.pages.length} · {writing ? 'AI-marked practice' : page.section}{page.extension ? ' · Extension' : ''}</Text>
    <LearningProgressBar progress={completedPages / lesson.pages.length * 100} label="Lesson completion" style={styles.lessonProgress} />
    <Text style={styles.completionCount}>{completedPages}/{lesson.pages.length} pages completed</Text>
    </View></View>
    <ScrollView style={{ flex: 1, minHeight: 0 }} ref={scroll} scrollEnabled={!draggingOrder} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 36 }]}>
    <ComicReveal key={page.id}>
    {page.type === 'content' ? <>
      <LessonStory panels={panels} index={panelIndex} heading={page.header1 ?? page.section}
        question={page.header1 === 'Start with a question'} example={page.header1 === 'Worked example'}
        onSelect={(nextPanel) => { setReading({ pageId: page.id, index: nextPanel }); scroll.current?.scrollTo({ y: 0, animated: false }); }} />
      {panelIndex === panels.length - 1 && page.example1 && <View style={styles.feedback}><LessonReading text={page.example1} light /></View>}
    </> : <>
      <ComicHeading style={styles.title}>{writing ? 'AI-marked practice' : page.section}</ComicHeading>
      <QuestionCard text={page.question} />
      {page.type === 'multi-select' && <ComicFooter>Select all answers that apply.</ComicFooter>}
      {(page.type === 'mcq' || page.type === 'multi-select') && options.map((option) => {
        const id = option['option number']; const selected = answer.selected?.includes(id) ?? false;
        const status = checked ? choiceStatus(Boolean(option['correct or not']), selected) : undefined;
        return <TouchableOpacity key={id} disabled={busy || checked?.correct === true} accessibilityRole={page.type === 'mcq' ? 'radio' : 'checkbox'} accessibilityState={{ checked: selected }} style={[styles.option, selected && styles.selected, status && answerColors[status]]} onPress={() => changeAnswer({ selected: page.type === 'mcq' ? [id] : selected ? (answer.selected ?? []).filter((n) => n !== id) : [...(answer.selected ?? []), id] })}><Text style={styles.body}>{selected ? '✓ ' : ''}<LessonText text={option['option text']} /></Text>{status && <AnswerIndicator status={status} />}</TouchableOpacity>;
      })}
      {page.type === 'ordering' && <>
        <ComicFooter>Drag the handles to put the steps in order.</ComicFooter>
        <OrderingCards key={page.id} order={order} options={options} disabled={busy || checked?.correct === true}
          results={checked ? orderingStatuses(page, answer) : undefined} onChange={changeOrder} onDraggingChange={setDraggingOrder} />
      </>}
      {page.type === 'matching' && options.map((option) => <View style={[styles.card, checked && answerColors[matchingStatus(page, answer, option['option number'])]]} key={option['option number']}>
        <LessonText style={styles.body} text={option['option text']} />
        <View style={styles.chips}>{page.targets?.map((target) => <TouchableOpacity key={target} disabled={busy || checked?.correct === true} accessibilityRole="radio" accessibilityState={{ checked: answer.matches?.[String(option['option number'])] === target }} onPress={() => changeAnswer({ matches: { ...answer.matches, [String(option['option number'])]: target } })} style={[styles.chip, answer.matches?.[String(option['option number'])] === target && styles.chipSelected, checked && target === option['correct match'] && answerColors.correct, checked && target !== option['correct match'] && answer.matches?.[String(option['option number'])] === target && answerColors.incorrect]}><LessonText style={styles.body} text={target} /></TouchableOpacity>)}</View>
        {checked && <AnswerIndicator status={matchingStatus(page, answer, option['option number'])} label={matchingStatus(page, answer, option['option number']) === 'correct' ? 'Correct match' : `Incorrect — correct match: ${option['correct match']}`} />}
      </View>)}
      {writing && <>
        <ComicHeading style={styles.feedbackTitle}>What your answer needs</ComicHeading>
        {page.rubric?.map((point, i) => <View key={i} style={styles.option}><LessonText style={styles.body} text={String(i + 1) + '. ' + point} /></View>)}
        <TextInput accessibilityLabel="Your written response" value={answer.text ?? ''} onChangeText={(text) => { changeAnswer({ text }); setReviewing(false); }} editable={!busy} maxLength={MAX_WRITING_LENGTH} multiline textAlignVertical="top" style={styles.input} placeholder="Write your response here." placeholderTextColor="#705a70" />
        <ComicFooter>Your answer must meet every criterion before you can continue.</ComicFooter>
        {!checked?.correct && <Button label={busy ? 'Marking your answer...' : checked ? 'Try again' : 'Mark my answer'} disabled={busy || !answer.text?.trim()} onPress={markWriting} />}
        {checked && <View accessibilityLiveRegion="polite" style={[styles.feedback, checked.correct ? answerColors.correct : answerColors.incorrect]}>
          <AnswerIndicator status={checked.correct ? 'correct' : 'incorrect'} label={checked.correct ? 'Passed — every criterion met' : 'Not yet — improve your answer and try again'} />
          <LessonReading text={checked.feedback} />
          {checked.criteria?.map((criterion, i) => <View key={i} style={[styles.card, criterion.met ? answerColors.correct : answerColors.incorrect]}>
            <AnswerIndicator status={criterion.met ? 'correct' : 'incorrect'} label={(criterion.met ? 'Met: ' : 'Needs work: ') + criterion.criterion} />
            <LessonReading text={criterion.feedback} />
          </View>)}
        </View>}
        {checked?.correct && <Button label={reviewing ? 'Hide example' : 'View example'} disabled={busy} onPress={() => setReviewing(!reviewing)} />}
        {checked?.correct && reviewing && <View style={styles.feedback}><ComicHeading style={styles.feedbackTitle}>One possible response</ComicHeading><LessonReading text={page['model answer']} /><View style={styles.readingGap} /><LessonReading text={page.explanation} /></View>}
      </>}
      {!writing && checked && <View accessibilityLiveRegion="polite" style={[styles.feedback, checked.correct ? answerColors.correct : answerColors.incorrect]}><AnswerIndicator status={checked.correct ? 'correct' : 'incorrect'} label={checked.correct ? 'Correct — well done!' : 'Not quite — review the corrections below'} /><View style={styles.readingGap} /><LessonReading text={checked.feedback} /></View>}
      {!writing && !checked?.correct && <Button label="Check answer" disabled={busy || draggingOrder} onPress={() => setChecked(assessPage(page, answer))} />}
    </>}
    <View style={styles.navigation}>
      <Button label="Previous" disabled={busy || draggingOrder || index === 0} onPress={() => moveTo(index - 1)} />
      {(page.type === 'content' || checked?.correct) && <Button label={busy ? 'Saving…' : index + 1 === lesson.pages.length && (page.type !== 'content' || panelIndex === panels.length - 1) ? 'Finish lesson' : 'Next'} disabled={busy} onPress={next} />}
    </View>
    </ComicReveal>
  </ScrollView></View>;
}

function Button({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.button, disabled && styles.disabled]}><Text style={styles.buttonText}>{label}</Text></TouchableOpacity>;
}
const styles = StyleSheet.create(comicStyles({
  headerInner: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: 22 },
  lessonNumber: { color: '#eee2bf', fontFamily: 'Alata_400Regular', fontSize: 17, marginBottom: 2 },
  lessonHeader: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 14, maxWidth: 560, width: '100%', alignSelf: 'center', borderBottomWidth: 1, borderBottomColor: '#64385c' },
  lessonProgress: { marginTop: 2, height: 18 },
  completionCount: { color: '#eab8b9', fontFamily: 'Alata_400Regular', fontSize: 12, marginTop: 8 },
  readingCard: { backgroundColor: '#eab8b9', borderRadius: 24, padding: 18, marginBottom: 18 },
  readingAccent: { alignSelf: 'flex-start', backgroundColor: '#f5dfe3', padding: 10, borderRadius: 14, marginBottom: 18 },
  readingGap: { height: 16 },
  container:{flex:1,backgroundColor:'#3a2b3e'},content:{padding:22,paddingTop:34,paddingBottom:50,maxWidth:560,width:'100%',alignSelf:'center'},loading:{color:'#f9eeee',padding:24,fontSize:20},back:{color:'#eab8b9',fontFamily:'Alata_400Regular',fontSize:17,marginBottom:16},lessonLabel:{color:'#eab8b9',fontFamily:'Alata_400Regular',fontSize:21,marginBottom:8},caption:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:14,lineHeight:21,marginBottom:12},title:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:27,marginBottom:15},question:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:19,lineHeight:28,marginBottom:16},track:{height:12,borderRadius:6,overflow:'hidden',backgroundColor:'#cb8ba6',marginBottom:22},fill:{height:'100%',backgroundColor:'#f9eeee'},card:{padding:18,borderRadius:20,backgroundColor:'#eab8b9',marginBottom:14},body:{color:'#3a2b3e',fontFamily:'Alata_400Regular',fontSize:17,lineHeight:26},option:{backgroundColor:'#eab8b9',padding:15,borderRadius:16,marginBottom:12,borderWidth:2,borderColor:'transparent'},selected:{borderColor:'#f9eeee',backgroundColor:'#cb8ba6'},button:{paddingHorizontal:16,paddingVertical:12,borderRadius:16,backgroundColor:'#eab8b9',marginVertical:6,minHeight:44,alignItems:'center'},buttonText:{fontFamily:'Alata_400Regular',fontSize:17,color:'#64385c'},disabled:{opacity:0.45},navigation:{flexDirection:'row',justifyContent:'space-between',gap:14,marginTop:18},feedback:{padding:18,borderRadius:18,backgroundColor:'#64385c',marginVertical:14},feedbackTitle:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:20,marginBottom:8},feedbackBody:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:16,lineHeight:25,marginBottom:8},input:{backgroundColor:'#f9eeee',borderRadius:16,minHeight:180,padding:16,color:'#3a2b3e',fontFamily:'Alata_400Regular',fontSize:17,lineHeight:26,marginBottom:12},orderRow:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#eab8b9',borderRadius:16,padding:14,marginBottom:12},orderText:{flex:1},chips:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:12},chip:{padding:10,borderRadius:12,borderWidth:2,borderColor:'#cb8ba6'},chipSelected:{backgroundColor:'#cb8ba6',borderColor:'#64385c'}
}, 'lesson'));
