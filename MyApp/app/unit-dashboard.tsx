import React, { useCallback, useState } from 'react';
import { Alert, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { units } from '@/data/units';
import { getCurrentUser } from '@/storage/database';
import { getUnitSummary } from '@/storage/learning';

export default function UnitDashboardScreen() {
  const router = useRouter();
  const [summaries, setSummaries] = useState<Record<string, { progress: number; completedLessons: number }>>({});
  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const user = await getCurrentUser();
      if (!user) { router.replace('/login'); return; }
      const entries = await Promise.all(units.map(async (unit) => [unit.id, await getUnitSummary(user.uid, unit.id)] as const));
      if (active) setSummaries(Object.fromEntries(entries));
    })().catch(() => Alert.alert('Could not load progress', 'Please reopen the dashboard to try again.'));
    return () => { active = false; };
  }, [router]));
  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
    <TouchableOpacity accessibilityRole="button" onPress={() => router.replace('/home')}><Text style={styles.back}>← Home</Text></TouchableOpacity>
    <Text style={styles.title}>Units & Lessons</Text>
    {units.map((unit) => <TouchableOpacity key={unit.id} style={styles.card} accessibilityRole="button" disabled={unit.status === 'coming-soon'} onPress={() => router.push({ pathname: '/unit', params: { unitId: unit.id } })}>
      <Text style={styles.heading}>Unit {unit.number}: {unit.title}</Text>
      <Text style={styles.body}>{unit.description}</Text>
      {unit.status === 'coming-soon' ? <Text style={styles.status}>Coming soon</Text> : <>
        <View style={styles.track}><View style={[styles.fill, { width: `${summaries[unit.id]?.progress ?? 0}%` }]} /></View>
        <Text style={styles.body}>{summaries[unit.id]?.completedLessons ?? 0}/{unit.totalLessons} lessons completed · {summaries[unit.id]?.progress ?? 0}%</Text>
        <Text style={styles.status}>Enter unit →</Text>
      </>}
    </TouchableOpacity>)}
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:'#3a2b3e'},content:{padding:22,paddingTop:34,paddingBottom:40,maxWidth:560,width:'100%',alignSelf:'center'},back:{color:'#eab8b9',fontSize:18,marginBottom:20},title:{color:'#f9eeee',fontFamily:'Alata_400Regular',fontSize:30,marginBottom:20},card:{backgroundColor:'#eab8b9',borderRadius:22,padding:18,marginBottom:16},heading:{color:'#3a2b3e',fontFamily:'Alata_400Regular',fontSize:23,marginBottom:10},body:{color:'#64385c',fontFamily:'Alata_400Regular',fontSize:16,lineHeight:24},status:{color:'#64385c',fontFamily:'Alata_400Regular',fontSize:18,marginTop:12},track:{height:14,backgroundColor:'#cb8ba6',borderRadius:7,overflow:'hidden',marginVertical:12},fill:{height:'100%',backgroundColor:'#64385c'}
});
