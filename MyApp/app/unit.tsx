import React, { useCallback, useState } from 'react';
import { Alert, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { getUnitById, unitData } from '@/data/units';
import { getCurrentUser } from '@/storage/database';
import { getLessonRecord } from '@/storage/learning';

export default function UnitScreen() {
  const router = useRouter();
  const { unitId } = useLocalSearchParams<{ unitId?: string }>();
  const unit = getUnitById(unitId);
  const lessons = unit ? unitData[unit.id].lessons : [];
  const [progress, setProgress] = useState<Record<string, number>>({});
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const user = await getCurrentUser();
      if (!user) { router.replace('/login'); return; }
      const entries = await Promise.all(lessons.map(async (lesson) => {
        const saved = await getLessonRecord(user.uid, lesson.id);
        return [lesson.id, lesson.pages.filter((page) => saved.completedPageIds.includes(page.id)).length] as const;
      }));
      if (active) setProgress(Object.fromEntries(entries));
    })().catch(() => Alert.alert('Could not load lessons', 'Please reopen this unit to try again.'));
    return () => { active = false; };
  }, [unit?.id, router]));
  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
    <TouchableOpacity accessibilityRole="button" onPress={() => router.replace('/unit-dashboard')}><Text style={styles.back}>← Units</Text></TouchableOpacity>
    <Text style={styles.title}>{unit ? `Unit ${unit.number}: ${unit.title}` : 'Unit not found'}</Text>
    {unit && <Text style={styles.intro}>{unit.description}</Text>}
    {lessons.map((lesson) => {
      const done = progress[lesson.id] ?? 0;
      return <TouchableOpacity accessibilityRole="button" key={lesson.id} style={styles.card} onPress={() => router.push({ pathname: '/lesson', params: { unitId: unit!.id, lessonId: lesson.id } })}>
        <Text style={styles.heading}>Lesson {lesson['lesson number']}: {lesson['lesson name']}</Text>
        <View style={styles.track}><View style={[styles.fill, { width: `${Math.floor(done / lesson.pages.length * 100)}%` }]} /></View>
        <Text style={styles.body}>{done}/{lesson.pages.length} pages completed</Text>
        <Text style={styles.body}>{done === lesson.pages.length ? 'Review lesson →' : done ? 'Continue lesson →' : 'Start lesson →'}</Text>
      </TouchableOpacity>;
    })}
    {unit?.status === 'coming-soon' && <Text style={styles.intro}>These lessons are coming soon.</Text>}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({container:{flex:1,backgroundColor:'#3a2b3e'},content:{padding:22,paddingTop:34,paddingBottom:40,maxWidth:560,width:'100%',alignSelf:'center'},back:{color:'#eab8b9',fontSize:18,marginBottom:20},title:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:29,marginBottom:14},intro:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:16,lineHeight:24,marginBottom:20},card:{backgroundColor:'#eab8b9',borderRadius:22,padding:18,marginBottom:16},heading:{color:'#3a2b3e',fontFamily:'Alata_400Regular',fontSize:22},body:{color:'#64385c',fontFamily:'Alata_400Regular',fontSize:16,lineHeight:24,marginTop:8},track:{height:12,backgroundColor:'#cb8ba6',borderRadius:6,overflow:'hidden',marginTop:14},fill:{height:'100%',backgroundColor:'#64385c'}});
