import { ComicBackdrop, ComicHeading } from '@/components/Comic';
import { comicStyles } from '@/components/comicTheme';
import React, { useCallback, useState } from 'react';
import { Alert, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { getUnitById, unitData } from '@/data/units';
import { getCurrentUser } from '@/storage/database';
import { getLearningOverview, rememberUnit } from '@/storage/learning';
import type { LearningAccess } from '@/data/progression';
import { Ionicons } from '@expo/vector-icons';
import { useContent } from '@/services/content';
import { ComicFooter } from '@/components/ComicFooter';

export default function UnitScreen() {
  useContent();
  const router = useRouter();
  const { unitId } = useLocalSearchParams<{ unitId?: string }>();
  const unit = getUnitById(unitId);
  const lessons = unit ? unitData[unit.id].lessons : [];
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [access, setAccess] = useState<LearningAccess | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const user = await getCurrentUser();
      if (!user) { router.replace('/login'); return; }
      const overview = await getLearningOverview(user.uid);
      if (unit && overview.access.units[unit.id]?.unlocked) await rememberUnit(user.uid, unit.id);
      if (active) { setProgress(overview.lessonCompletedPages); setAccess(overview.access); }
    })().catch(() => Alert.alert('Could not load lessons', 'Please reopen this unit to try again.'));
    return () => { active = false; };
  }, [unit, router]));
  return <SafeAreaView style={styles.container}><ComicBackdrop /><ScrollView contentContainerStyle={styles.content}>
    <TouchableOpacity accessibilityRole="button" onPress={() => {
      if (router.canGoBack()) router.back();
      else router.dismissTo('/home');
    }}><Text style={styles.back}>← Back</Text></TouchableOpacity>
    <ComicHeading outline="strong" style={styles.title}>{unit ? `Unit ${unit.number}: ${unit.title}` : 'Unit not found'}</ComicHeading>
    {unit && <Text style={styles.intro}>{unit.description}</Text>}
    {unit && access && !access.units[unit.id]?.unlocked && <ComicFooter>{access.units[unit.id]?.reason ?? 'This unit is locked.'}</ComicFooter>}
    {lessons.map((lesson) => {
      const done = progress[lesson.id] ?? 0;
      const unlocked = access?.lessons[lesson.id]?.unlocked === true;
      return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: !unlocked }} disabled={!unlocked} key={lesson.id} style={[styles.card, !unlocked && { opacity: 0.65 }]} onPress={() => router.push({ pathname: '/lesson', params: { unitId: unit!.id, lessonId: lesson.id } })}>
        <Text accessibilityRole="header" style={styles.heading}>Lesson {lesson['lesson number']}: {lesson['lesson name']}</Text>
        <View style={styles.track}><View style={[styles.fill, { width: `${Math.floor(done / lesson.pages.length * 100)}%` }]} /></View>
        <Text style={styles.body}>{done}/{lesson.pages.length} pages completed</Text>
        {!unlocked ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 }}><Ionicons name="lock-closed" size={18} color="#171710" /><Text style={[styles.body, { flex: 1, marginTop: 0 }]}>{access ? access.lessons[lesson.id]?.reason ?? 'Locked' : 'Loading progress...'}</Text></View> : <Text style={styles.body}>{done === lesson.pages.length ? 'Review lesson →' : done ? 'Continue lesson →' : 'Start lesson →'}</Text>}
      </TouchableOpacity>;
    })}
    {unit?.status === 'coming-soon' && <ComicFooter>These lessons are coming soon.</ComicFooter>}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create(comicStyles({container:{flex:1,backgroundColor:'#3a2b3e'},content:{padding:22,paddingTop:34,paddingBottom:40,maxWidth:560,width:'100%',alignSelf:'center'},back:{color:'#eab8b9',fontSize:18,marginBottom:20},title:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:29,marginBottom:14},intro:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:16,lineHeight:24,marginBottom:20},card:{backgroundColor:'#eab8b9',borderRadius:22,padding:18,marginBottom:16},heading:{color:'#3a2b3e',fontFamily:'Alata_400Regular',fontSize:22,lineHeight:30},body:{color:'#64385c',fontFamily:'Alata_400Regular',fontSize:16,lineHeight:24,marginTop:8},track:{height:12,backgroundColor:'#cb8ba6',borderRadius:6,overflow:'hidden',marginTop:14},fill:{height:'100%',backgroundColor:'#64385c'}}, 'unit'));
