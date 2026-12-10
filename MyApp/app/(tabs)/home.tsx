import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Halftone, ComicBackdrop, ComicHeading } from '@/components/Comic';
import { comic } from '@/components/comicTheme';
import { LearningProgressBar } from '@/components/LearningProgressBar';
import { UserProfileBadge } from '@/components/UserProfileBadge';
import { getLearningOverview } from '@/storage/learning';
import { getCurrentUser, getSignedInUserId } from '@/storage/database';
import { readHomePreview, saveHomePreview, type HomePreview } from '@/storage/homePreview';
import { units } from '@/data/units';
import { useContent } from '@/services/content';
import { featuredContent } from '@/data/contentTypes';

const drawerWidth = 320;
export default function HomeScreen() {
  const catalog = useContent();
  const gk = featuredContent(catalog.gk);
  const motion = featuredContent(catalog.motions);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [state, setState] = useState<HomePreview | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerX] = useState(() => new Animated.Value(-drawerWidth));
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoadError('');
    (async () => {
      const uid = await getSignedInUserId();
      if (!active) return;
      if (!uid) { setState(null); router.replace('/login'); return; }
      setState(previous => previous?.user.uid === uid ? previous : null);
      const preview = await readHomePreview(uid);
      if (!active) return;
      if (preview) setState(preview);
      setRefreshing(true);
      const user = await getCurrentUser();
      if (!active) return;
      if (!user || user.uid !== uid) { setState(null); router.replace('/login'); return; }
      const learning = await getLearningOverview(user.uid);
      if (active) {
        setState({ user, learning });
        void saveHomePreview({ user, learning }).catch(() => undefined);
      }
    })().catch(() => { if (active) setLoadError('Could not refresh progress. Check your connection and try again.'); })
      .finally(() => { if (active) setRefreshing(false); });
    return () => { active = false; };
  }, [router, catalog, loadAttempt]));
  useEffect(() => {
    const animation = Animated.timing(drawerX, { duration: 240, toValue: isDrawerOpen ? 0 : -drawerWidth, useNativeDriver: true });
    animation.start(); return () => animation.stop();
  }, [drawerX, isDrawerOpen]);
  if (!state) return <SafeAreaView style={styles.loading}><ComicBackdrop />{!loadError && <ActivityIndicator color={comic.yellow} />}<Text style={styles.loadingText}>{loadError || 'Loading your account. The server may be waking up...'}</Text>{Boolean(loadError) && <Action label="Try again" onPress={() => setLoadAttempt(value => value + 1)} />}</SafeAreaView>;
  const { user, learning } = state;
  const available = units.filter((unit) => unit.totalLessons > 0 && learning.access.units[unit.id]?.unlocked);
  if (!available.length) return <SafeAreaView style={styles.loading}><ComicBackdrop /><Text style={styles.loadingText}>Loading your unlocked units...</Text><Action label="View Units" onPress={() => router.push('/unit-dashboard')} /></SafeAreaView>;
  const featured = available.find((unit) => (learning.summaries[unit.id]?.progress ?? 0) < 100)
    ?? available.find((unit) => unit.id === learning.recentUnitId)
    ?? available.find((unit) => (learning.summaries[unit.id]?.completedPages ?? 0) > 0 && (learning.summaries[unit.id]?.progress ?? 0) < 100)
    ?? available.find((unit) => (learning.summaries[unit.id]?.progress ?? 0) < 100)
    ?? available[available.length - 1];
  const summary = learning.summaries[featured.id] ?? { totalPages: 0, completedPages: 0, progress: 0, completedLessons: 0 };
  const progress = summary.totalPages ? summary.completedPages / summary.totalPages * 100 : 0;
  const initials = user.fullName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning,' : hour < 18 ? 'Good Afternoon,' : 'Good Evening,';
  const openUnit = () => router.push({ pathname: '/unit', params: { unitId: featured.id } });
  const navigate = (path: '/unit-dashboard' | '/leaderboard' | '/settings' | '/parents') => { setIsDrawerOpen(false); router.push(path); };
  return <SafeAreaView style={styles.screen}><ComicBackdrop />
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {Boolean(refreshing || loadError) && <View style={styles.refreshNotice}><Text style={styles.refreshText}>{loadError || 'Showing saved progress while checking for updates...'}</Text>{Boolean(loadError) && <Action label="Retry" onPress={() => setLoadAttempt(value => value + 1)} />}</View>}
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open menu" onPress={() => setIsDrawerOpen(true)} style={styles.iconButton}><Ionicons name="menu" size={30} color={comic.yellow} /></Pressable>
        <UserProfileBadge initials={initials} profileImageUri={user.profileImageUri} xp={user.xp ?? 0} />
      </View>
      <View style={styles.greetingBlock}><ComicHeading outline="strong" style={styles.greeting}>{greeting}</ComicHeading><ComicHeading outline="heavy" style={styles.username}>{user.fullName.split(' ')[0]}</ComicHeading></View>
      <View style={styles.panelGroup}>
        <ComicHeading outline="strong" style={[styles.sectionTitle, styles.unitsLabel]}>Units & Practice</ComicHeading>
        <View style={styles.panel}>
          <View style={styles.lessonContent}>
            <View style={styles.unitHeading}><View style={styles.unitNumber}><Text style={styles.unitNumberText}>{featured.number}</Text></View><Text style={[styles.lessonTitle, width < 360 && { fontSize: 24, lineHeight: 32 }]}>{featured.title}</Text></View>
            <LearningProgressBar key={featured.id} progress={progress} label={`${featured.title} completion`} color={comic.red} style={styles.progressTrack} />
            <View style={styles.actionRow}>
              <Text style={styles.progressText}>{summary.progress}% completed | {summary.completedPages}/{summary.totalPages} pages</Text>
              <Action label="Enter Unit" onPress={openUnit} />
            </View>
          </View>
        </View>
      </View>
      <View style={styles.panelGroup}>
        <ComicHeading outline="strong" style={[styles.sectionTitle, styles.weeklyHeader]}>This week&apos;s general knowledge topic is:</ComicHeading>
        <View style={[styles.panel, styles.knowledgePanel]}>
          <View style={styles.topicContent}>
            <View pointerEvents="none" style={styles.knowledgeDots}><Halftone pattern="corner" color="#bc3c28" opacity={0.48} style={{ width: 180, height: 180, right: 0, top: 0 }} /></View>
            <Text style={[styles.topicTypography, styles.topicTitle, width < 360 && styles.compactTopicTypography]}>{gk.title}</Text>
            <View style={styles.rightAction}><Action label="Learn More" onPress={() => router.push({ pathname: '/gk', params: { topicId: gk.id } })} /></View>
          </View>
        </View>
      </View>
      <View style={styles.panelGroup}>
        <ComicHeading outline="strong" style={[styles.sectionTitle, styles.weeklyHeader]}>This week&apos;s practice motion is:</ComicHeading>
        <View style={[styles.panel, styles.motionPanel]}>
          <View style={styles.topicContent}>
            <View pointerEvents="none" style={styles.motionDots}><Halftone pattern="corner" color={comic.white} opacity={0.4} style={{ width: 180, height: 180, left: 0, bottom: 0, transform: [{ rotate: '180deg' }] }} /></View>
            <ComicHeading outline="heavy" style={[styles.topicTypography, styles.motionTitle, width < 360 && styles.compactTopicTypography]}>{motion.title}</ComicHeading>
            <View style={styles.motionFooter}><Action label="Practice" onPress={() => router.push({ pathname: '/motion', params: { motionId: motion.id } })} /></View>
          </View>
        </View>
      </View>
    </ScrollView>
    {isDrawerOpen && <Pressable accessibilityRole="button" accessibilityLabel="Close menu" style={styles.scrim} onPress={() => setIsDrawerOpen(false)} />}
    <Animated.View accessibilityElementsHidden={!isDrawerOpen} importantForAccessibility={isDrawerOpen ? 'auto' : 'no-hide-descendants'} style={[styles.drawer, { transform: [{ translateX: drawerX }] }]}>
      <View style={styles.drawerTop}><Text style={styles.drawerTitle}>Menu</Text><Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={() => setIsDrawerOpen(false)} style={styles.iconButton}><Ionicons name="close" size={30} color={comic.yellow} /></Pressable></View>
      <DrawerItem label="Units & Lessons" icon="library-outline" onPress={() => navigate('/unit-dashboard')} />
      <DrawerItem label="Leaderboard" icon="trophy-outline" onPress={() => navigate('/leaderboard')} />
      <DrawerItem label="Note to parents" icon="people-outline" onPress={() => navigate('/parents')} />
      <DrawerItem label="Settings" icon="options-outline" onPress={() => navigate('/settings')} />
    </Animated.View>
  </SafeAreaView>;
}
function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable hitSlop={5} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && { transform: [{ translateX: 2 }, { translateY: 2 }], boxShadow: '1px 1px 0px #171710' }]}><Text style={styles.actionText}>{label}</Text><Ionicons name="arrow-forward" size={18} color={comic.ink} /></Pressable>;
}
function DrawerItem({ label, icon, onPress }: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.drawerItem}><Ionicons name={icon} size={26} color={comic.yellow} /><Text style={styles.drawerItemText}>{label}</Text><Ionicons name="chevron-forward" size={20} color={comic.yellow} /></Pressable>;
}
const styles = StyleSheet.create({
  screen: { flex: 1 }, loading: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 }, loadingText: { fontFamily: comic.body, color: comic.white },
  refreshNotice: { backgroundColor: comic.white, borderWidth: 2, borderColor: comic.ink, padding: 10, marginBottom: 12, gap: 10 },
  refreshText: { fontFamily: comic.body, color: comic.ink, fontSize: 14, lineHeight: 20 },
  content: { width: '100%', maxWidth: 740, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 22, paddingBottom: 32 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 12 },
  iconButton: { width: 40, height: 40, backgroundColor: comic.ink, borderWidth: 3, borderColor: comic.yellow, justifyContent: 'center', alignItems: 'center', boxShadow: '3px 3px 0px #171710' },
  greetingBlock: { marginBottom: 14, paddingLeft: 6 }, greeting: { fontFamily: comic.strong, color: comic.yellow, fontSize: 17, lineHeight: 22, textTransform: 'uppercase' },
  username: { fontFamily: comic.masthead, color: comic.white, fontSize: 44, lineHeight: 46, textTransform: 'uppercase', textShadowColor: comic.ink, textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0 },
  panelGroup: { marginBottom: 16 },
  panel: { marginTop: -7, backgroundColor: comic.white, borderWidth: 7, borderColor: comic.ink, boxShadow: '4px 5px 0px rgba(23,20,16,0.65)' },
  sectionTitle: { zIndex: 2, alignSelf: 'stretch', marginLeft: 0, marginBottom: 0, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: comic.ink, color: comic.white, fontFamily: comic.caption, fontSize: 34, lineHeight: 39, textTransform: 'uppercase', letterSpacing: -0.2 },
  unitsLabel: { color: comic.yellow }, weeklyHeader: { fontSize: 28, lineHeight: 33 },
  lessonContent: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 18 }, unitHeading: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 12 },
  unitNumber: { width: 38, height: 38, borderWidth: 4, borderColor: comic.ink, backgroundColor: comic.yellow, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '7deg' }] },
  unitNumberText: { fontFamily: comic.strong, fontWeight: '700', color: comic.ink, fontSize: 27, lineHeight: 32, includeFontPadding: false },
  lessonTitle: { flex: 1, minWidth: 0, fontFamily: comic.strong, fontSize: 30, lineHeight: 36, textTransform: 'uppercase', color: comic.ink },
  progressTrack: { height: 14, backgroundColor: comic.paper, borderWidth: 4, borderColor: comic.ink, borderRadius: 0 },
  progressText: { flex: 1, minWidth: 85, fontFamily: comic.body, fontSize: 10, lineHeight: 14, color: comic.ink, textTransform: 'uppercase' },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginTop: 8, flexWrap: 'wrap' },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, minHeight: 34, backgroundColor: comic.yellow, borderWidth: 3, borderColor: comic.ink, boxShadow: '3px 3px 0px #171710' },
  actionText: { fontFamily: comic.strong, textTransform: 'uppercase', fontSize: 15, color: comic.ink },
  knowledgeDots: { position: 'absolute', top: 0, right: 0, width: 180, height: 180, overflow: 'hidden' },
  motionFooter: { minHeight: 34, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-end', gap: 12 },
  motionDots: { position: 'absolute', left: 0, bottom: 0, width: 180, height: 180, overflow: 'hidden' },
  knowledgePanel: { backgroundColor: comic.yellow }, topicContent: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 18, overflow: 'hidden' },
  topicTypography: { fontFamily: comic.masthead, fontSize: 32, lineHeight: 38, textTransform: 'uppercase' },
  compactTopicTypography: { fontSize: 28, lineHeight: 34 },
  topicTitle: { color: comic.ink, marginBottom: 12, maxWidth: 480 },
  rightAction: { alignItems: 'flex-end' }, motionPanel: { backgroundColor: comic.red },
  motionTitle: { color: comic.white, marginBottom: 12 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.7)' },
  drawer: { position: 'absolute', left: 0, top: 0, bottom: 0, width: drawerWidth, maxWidth: '90%', backgroundColor: '#3c1612', paddingHorizontal: 20, paddingTop: 35, borderRightWidth: 5, borderColor: comic.ink },
  drawerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 },
  drawerTitle: { fontFamily: comic.display, fontSize: 35, textTransform: 'uppercase', color: comic.yellow },
  drawerItem: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66, borderBottomWidth: 2, borderColor: comic.red },
  drawerItemText: { flex: 1, color: comic.white, fontFamily: comic.body, fontSize: 19 },
});
