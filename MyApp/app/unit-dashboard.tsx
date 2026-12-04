import { ComicBackdrop, ComicHeading } from '@/components/Comic';
import { comic, comicStyles } from '@/components/comicTheme';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import { Alert, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { units } from '@/data/units';
import { getCurrentUser } from '@/storage/database';
import { getLearningOverview } from '@/storage/learning';
import type { LearningAccess } from '@/data/progression';
import { useContent } from '@/services/content';

export default function UnitDashboardScreen() {
  const catalog = useContent();
  const router = useRouter();
  const [summaries, setSummaries] = useState<Record<string, { progress: number; completedLessons: number }>>({});
  const [access, setAccess] = useState<LearningAccess | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const user = await getCurrentUser();
      if (!user) { router.replace('/login'); return; }
      const overview = await getLearningOverview(user.uid);
      if (active) { setSummaries(overview.summaries); setAccess(overview.access); }
    })().catch(() => Alert.alert('Could not load progress', 'Please reopen the dashboard to try again.'));
    return () => { active = false; };
  }, [router, catalog]));
  return <SafeAreaView style={styles.container}><ComicBackdrop /><ScrollView contentContainerStyle={styles.content}>
    <TouchableOpacity accessibilityRole="button" onPress={() => router.dismissTo('/home')}><Text style={styles.back}>← Home</Text></TouchableOpacity>
    <ComicHeading style={styles.title}>Units & Lessons</ComicHeading>
    {units.map((unit) => <TouchableOpacity key={unit.id} style={[styles.card, !access?.units[unit.id]?.unlocked && { opacity: 0.65 }]} accessibilityRole="button" accessibilityState={{ disabled: !access?.units[unit.id]?.unlocked }} disabled={!access?.units[unit.id]?.unlocked} onPress={() => router.push({ pathname: '/unit', params: { unitId: unit.id } })}>
      <Text accessibilityRole="header" style={styles.heading}>Unit {unit.number}: {unit.title}</Text>
      <Text style={styles.body}>{unit.description}</Text>
      {unit.status === 'coming-soon' ? <Text style={styles.status}>Coming soon</Text> : <>
        <View style={styles.track}><View style={[styles.fill, { width: `${summaries[unit.id]?.progress ?? 0}%` }]} /></View>
        <Text style={styles.body}>{summaries[unit.id]?.completedLessons ?? 0}/{unit.totalLessons} lessons completed · {summaries[unit.id]?.progress ?? 0}%</Text>
        <View pointerEvents="none" style={styles.entryButton}>
          <Text style={styles.entryButtonText}>{access?.units[unit.id]?.unlocked ? 'Enter unit' : 'Locked'}</Text>
          <Ionicons name={access?.units[unit.id]?.unlocked ? 'arrow-forward' : 'lock-closed'} size={18} color={comic.ink} accessible={false} />
        </View>
        {!access?.units[unit.id]?.unlocked && <Text style={[styles.body, { marginTop: 12 }]}>{access ? access.units[unit.id]?.reason : 'Loading progress...'}</Text>}
      </>}
    </TouchableOpacity>)}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create(comicStyles({
  entryButton: { alignSelf: 'flex-end', marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: comic.yellow, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 3, borderColor: comic.ink, boxShadow: '3px 3px 0px #171710' },
  entryButtonText: { color: comic.ink, fontFamily: comic.strong, fontSize: 15, textTransform: 'uppercase' },
  container:{flex:1,backgroundColor:'#3a2b3e'},content:{padding:22,paddingTop:34,paddingBottom:40,maxWidth:560,width:'100%',alignSelf:'center'},back:{color:'#eab8b9',fontSize:18,marginBottom:20},title:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:30,marginBottom:20},card:{backgroundColor:'#eab8b9',borderRadius:22,padding:18,marginBottom:16},heading:{color:'#3a2b3e',fontFamily:'Alata_400Regular',fontSize:23,lineHeight:31,marginBottom:10},body:{color:'#64385c',fontFamily:'Alata_400Regular',fontSize:16,lineHeight:24},status:{color:'#64385c',fontFamily:'Alata_400Regular',fontSize:18,marginTop:12},track:{height:14,backgroundColor:'#cb8ba6',borderRadius:7,overflow:'hidden',marginVertical:12},fill:{height:'100%',backgroundColor:'#64385c'}
}, 'unit-dashboard'));
