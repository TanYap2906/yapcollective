import React, { useEffect, useRef, useState } from 'react';
import { Alert, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getLessonById, getUnitById, type Page } from '@/data/units';
import { assessPage, writingReady, type Answer } from '@/data/assessment';
import { getCurrentUser, type UserProfile } from '@/storage/database';
import { completePage, getLessonRecord, type LessonRecord } from '@/storage/learning';

function initialAnswer(page: Page, saved?: Answer): Answer {
  return saved ?? (page.type === 'ordering' ? { order: page.options?.map((option) => option['option number']) ?? [] } : {});
}

export default function LessonScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ unitId?: string; lessonId?: string }>();
  const unit = getUnitById(params.unitId);
  const lesson = unit ? getLessonById(unit.id, params.lessonId) : undefined;
  const [user, setUser] = useState<UserProfile | null>(null);
  const [record, setRecord] = useState<LessonRecord>({ completedPageIds: [], answers: {} });
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<Answer>({});
  const [checked, setChecked] = useState<{ correct: boolean; feedback: string } | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const page = lesson?.pages[index];
  const writing = page?.type === 'writing' || page?.type === 'reflection';

  useEffect(() => {
    let active = true;
    setLoaded(false);
    (async () => {
      const current = await getCurrentUser();
      if (!current) { router.replace('/login'); return; }
      if (!lesson) { if (active) setLoaded(true); return; }
      const saved = await getLessonRecord(current.uid, lesson.id);
      if (!active) return;
      const firstIncomplete = lesson.pages.findIndex((candidate) => !saved.completedPageIds.includes(candidate.id));
      const next = firstIncomplete === -1 ? 0 : firstIncomplete;
      setUser(current); setRecord(saved); setIndex(next);
      setAnswer(initialAnswer(lesson.pages[next], saved.answers[lesson.pages[next].id]));
      setChecked(null); setReviewing(false); setLoaded(true);
    })().catch(() => Alert.alert('Could not load your lesson', 'Please go back and reopen the lesson.'));
    return () => { active = false; };
  }, [lesson?.id, router]);

  function changeAnswer(next: Answer) { setAnswer(next); setChecked(null); }
  function moveTo(next: number, saved = record) {
    if (!lesson) return;
    const nextPage = lesson.pages[next];
    setIndex(next); setAnswer(initialAnswer(nextPage, saved.answers[nextPage.id]));
    setChecked(null); setReviewing(false); scroll.current?.scrollTo({ y: 0, animated: false });
  }
  async function next() {
    if (!user || !lesson || !page || busy) return;
    if (writing && !writingReady(page, answer)) { Alert.alert('Check your response', 'Write a response and check each point after reviewing the example.'); return; }
    if (!writing && page.type !== 'content' && !checked?.correct) return;
    setBusy(true);
    try {
      const saved = await completePage(user.uid, lesson, page.id, answer);
      setRecord(saved.record);
      if (index + 1 === lesson.pages.length) {
        Alert.alert('Lesson completed', saved.xp ? `You earned ${saved.xp} XP. Your progress has been saved.` : 'Your progress has been saved. You can review this lesson again.', [{ text: 'Back to lessons', onPress: () => router.replace({ pathname: '/unit', params: { unitId: unit!.id } }) }]);
      } else moveTo(index + 1, saved.record);
    } catch {
      Alert.alert('Could not finish saving', 'Stay on this page and try again. Any reward already saved will not be awarded twice.');
    } finally { setBusy(false); }
  }

  if (!loaded) return <SafeAreaView style={styles.container}><Text style={styles.loading}>Loading lesson…</Text></SafeAreaView>;
  if (!lesson || !unit || !page) return <SafeAreaView style={styles.container}><View style={styles.content}><Text style={styles.title}>Lesson not found</Text><Button label="Back to units" onPress={() => router.replace('/unit-dashboard')} /></View></SafeAreaView>;
  const options = page.options ?? [];
  const order = answer.order ?? options.map((option) => option['option number']);

  return <SafeAreaView style={styles.container}><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => router.replace({ pathname: '/unit', params: { unitId: unit.id } })}><Text style={styles.back}>← {unit.title}</Text></TouchableOpacity>
    <Text style={styles.lessonLabel}>Lesson {lesson['lesson number']}: {lesson['lesson name']}</Text>
    <Text style={styles.caption}>Page {index + 1} of {lesson.pages.length} · {page.section}{page.extension ? ' · Extension' : ''}</Text>
    <View style={styles.track}><View style={[styles.fill, { width: `${Math.floor(record.completedPageIds.length / lesson.pages.length * 100)}%` }]} /></View>
    {page.type === 'content' ? <>
      <Text style={styles.title}>{page.header1}</Text>
      <View style={styles.card}><Text style={styles.body}>{page.content1}</Text></View>
      {page.example1 && <View style={styles.feedback}><Text style={styles.feedbackBody}>{page.example1}</Text></View>}
    </> : <>
      <Text style={styles.title}>{page.type === 'reflection' ? 'Your turn' : page.section}</Text>
      <Text style={styles.question}>{page.question}</Text>
      {page.type === 'multi-select' && <Text style={styles.caption}>Select all answers that apply.</Text>}
      {(page.type === 'mcq' || page.type === 'multi-select') && options.map((option) => {
        const id = option['option number']; const selected = answer.selected?.includes(id) ?? false;
        return <TouchableOpacity key={id} disabled={busy || checked?.correct === true} accessibilityRole={page.type === 'mcq' ? 'radio' : 'checkbox'} accessibilityState={{ checked: selected }} style={[styles.option, selected && styles.selected]} onPress={() => changeAnswer({ selected: page.type === 'mcq' ? [id] : selected ? (answer.selected ?? []).filter((n) => n !== id) : [...(answer.selected ?? []), id] })}><Text style={styles.body}>{selected ? '✓ ' : ''}{option['option text']}</Text></TouchableOpacity>;
      })}
      {page.type === 'ordering' && <>
        <Text style={styles.caption}>Use the arrows to move each step.</Text>
        {order.map((id, i) => <View style={styles.orderRow} key={id}>
          <Text style={[styles.body, styles.orderText]}>{i + 1}. {options.find((option) => option['option number'] === id)?.['option text']}</Text>
          <View>
            <Button label="↑" disabled={i === 0 || busy || checked?.correct === true} onPress={() => { const nextOrder = [...order]; [nextOrder[i - 1], nextOrder[i]] = [nextOrder[i], nextOrder[i - 1]]; changeAnswer({ order: nextOrder }); }} />
            <Button label="↓" disabled={i === order.length - 1 || busy || checked?.correct === true} onPress={() => { const nextOrder = [...order]; [nextOrder[i + 1], nextOrder[i]] = [nextOrder[i], nextOrder[i + 1]]; changeAnswer({ order: nextOrder }); }} />
          </View>
        </View>)}
      </>}
      {page.type === 'matching' && options.map((option) => <View style={styles.card} key={option['option number']}>
        <Text style={styles.body}>{option['option text']}</Text>
        <View style={styles.chips}>{page.targets?.map((target) => <TouchableOpacity key={target} disabled={busy || checked?.correct === true} accessibilityRole="radio" accessibilityState={{ checked: answer.matches?.[String(option['option number'])] === target }} onPress={() => changeAnswer({ matches: { ...answer.matches, [String(option['option number'])]: target } })} style={[styles.chip, answer.matches?.[String(option['option number'])] === target && styles.chipSelected]}><Text style={styles.body}>{target}</Text></TouchableOpacity>)}</View>
      </View>)}
      {writing && <>
        <TextInput accessibilityLabel="Your written response" value={answer.text ?? ''} onChangeText={(text) => { setAnswer({ text, checks: [] }); setReviewing(false); }} editable={!busy} multiline textAlignVertical="top" style={styles.input} placeholder="Write your response here…" placeholderTextColor="#705a70" />
        <Text style={styles.caption}>This is a self-assessment task. Your writing is saved on this device; it is not automatically graded.</Text>
        {!reviewing ? <Button label="Review my response" disabled={busy || !answer.text?.trim()} onPress={() => setReviewing(true)} /> : <>
          <View style={styles.feedback}><Text style={styles.feedbackTitle}>One possible response</Text><Text style={styles.feedbackBody}>{page['model answer']}</Text><Text style={styles.feedbackBody}>{page.explanation}</Text></View>
          <Text style={styles.question}>Check your response. Revise it if a point is missing.</Text>
          {page.rubric?.map((point, i) => <TouchableOpacity key={point} disabled={busy} accessibilityRole="checkbox" accessibilityState={{ checked: answer.checks?.includes(i) ?? false }} style={styles.option} onPress={() => setAnswer({ ...answer, checks: answer.checks?.includes(i) ? answer.checks.filter((n) => n !== i) : [...(answer.checks ?? []), i] })}><Text style={styles.body}>{answer.checks?.includes(i) ? '✓ ' : '○ '}{point}</Text></TouchableOpacity>)}
        </>}
      </>}
      {!writing && checked && <View accessibilityLiveRegion="polite" style={styles.feedback}><Text style={styles.feedbackTitle}>{checked.correct ? 'Correct' : 'Try again'}</Text><Text style={styles.feedbackBody}>{checked.feedback}</Text></View>}
      {!writing && !checked?.correct && <Button label="Check answer" disabled={busy} onPress={() => setChecked(assessPage(page, answer))} />}
    </>}
    <View style={styles.navigation}>
      <Button label="Previous" disabled={busy || index === 0} onPress={() => moveTo(index - 1)} />
      {(page.type === 'content' || checked?.correct || (writing && reviewing)) && <Button label={busy ? 'Saving…' : index + 1 === lesson.pages.length ? 'Finish lesson' : 'Save & next'} disabled={busy || (writing && !writingReady(page, answer))} onPress={next} />}
    </View>
  </ScrollView></SafeAreaView>;
}

function Button({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[styles.button, disabled && styles.disabled]}><Text style={styles.buttonText}>{label}</Text></TouchableOpacity>;
}
const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:'#3a2b3e'},content:{padding:22,paddingTop:34,paddingBottom:50,maxWidth:560,width:'100%',alignSelf:'center'},loading:{color:'#f9eeee',padding:24,fontSize:20},back:{color:'#eab8b9',fontFamily:'Alata_400Regular',fontSize:17,marginBottom:16},lessonLabel:{color:'#eab8b9',fontFamily:'Alata_400Regular',fontSize:21,marginBottom:8},caption:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:14,lineHeight:21,marginBottom:12},title:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:27,marginBottom:15},question:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:19,lineHeight:28,marginBottom:16},track:{height:12,borderRadius:6,overflow:'hidden',backgroundColor:'#cb8ba6',marginBottom:22},fill:{height:'100%',backgroundColor:'#f9eeee'},card:{padding:18,borderRadius:20,backgroundColor:'#eab8b9',marginBottom:14},body:{color:'#3a2b3e',fontFamily:'Alata_400Regular',fontSize:17,lineHeight:26},option:{backgroundColor:'#eab8b9',padding:15,borderRadius:16,marginBottom:12,borderWidth:2,borderColor:'transparent'},selected:{borderColor:'#f9eeee',backgroundColor:'#cb8ba6'},button:{paddingHorizontal:16,paddingVertical:12,borderRadius:16,backgroundColor:'#eab8b9',marginVertical:6,minHeight:44,alignItems:'center'},buttonText:{fontFamily:'Alata_400Regular',fontSize:17,color:'#64385c'},disabled:{opacity:0.45},navigation:{flexDirection:'row',justifyContent:'space-between',gap:14,marginTop:18},feedback:{padding:18,borderRadius:18,backgroundColor:'#64385c',marginVertical:14},feedbackTitle:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:20,marginBottom:8},feedbackBody:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:16,lineHeight:25,marginBottom:8},input:{backgroundColor:'#f9eeee',borderRadius:16,minHeight:180,padding:16,color:'#3a2b3e',fontFamily:'Alata_400Regular',fontSize:17,lineHeight:26,marginBottom:12},orderRow:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#eab8b9',borderRadius:16,padding:14,marginBottom:12},orderText:{flex:1},chips:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:12},chip:{padding:10,borderRadius:12,borderWidth:2,borderColor:'#cb8ba6'},chipSelected:{backgroundColor:'#cb8ba6',borderColor:'#64385c'}
});
