import { getUnitProgress } from '@/storage/learning';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { UserProfileBadge } from '@/components/UserProfileBadge';
import { units } from '@/data/units';
import {
  getCurrentUser,
  UserProfile,
} from '@/storage/database';

const drawerWidth = 340;

export default function HomeScreen() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [unitProgresses, setUnitProgresses] = useState<Record<string, number>>({});
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const drawerX = useRef(new Animated.Value(-drawerWidth)).current;

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadUser() {
      const savedUser = await getCurrentUser();

      if (!isActive) {
        return;
      }

      if (savedUser) {
        setUser(savedUser);
        await loadUnitProgresses(savedUser.uid);
      } else {
        router.replace('/login');
      }
    }

      loadUser();

      return () => {
        isActive = false;
      };
    }, [router])
  );

  useEffect(() => {
    Animated.timing(drawerX, {
      duration: 280,
      toValue: isDrawerOpen ? 0 : -drawerWidth,
      useNativeDriver: true,
    }).start();
  }, [drawerX, isDrawerOpen]);

  const loadUnitProgresses = async (userId: string) => {
    const entries = await Promise.all(
      units.map(async (unit) => [unit.id, await getUnitProgress(userId, unit.id)] as const)
    );

    setUnitProgresses(Object.fromEntries(entries));
  };

  const openUnit = (unitId: string) => {
    setIsDrawerOpen(false);
    router.push({
      pathname: '/unit',
      params: { unitId },
    });
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const firstName = user.fullName.split(' ')[0] || user.fullName;
  const initials = getInitials(user.fullName);
  const featuredUnit =
    units.find((unit) => unit.totalLessons > 0 && (unitProgresses[unit.id] ?? 0) < 100) ?? units.filter((unit) => unit.totalLessons > 0).slice(-1)[0];
  const featuredProgress = unitProgresses[featuredUnit.id] ?? 0;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.iconButton}
            activeOpacity={0.8}
            onPress={() => setIsDrawerOpen(true)}
          >
            <Ionicons name="menu" size={36} color="#cb8ba6" />
          </TouchableOpacity>

          <UserProfileBadge initials={initials} profileImageUri={user.profileImageUri} xp={user.xp ?? 0} />
        </View>

        <View style={styles.greetingBlock}>
          <Text style={styles.greeting}>Good Morning,</Text>
          <Text style={styles.username}>{firstName}</Text>
        </View>

        <View style={styles.unitsCard}>
          <Text style={styles.sectionTitle}>Units & Practice</Text>

          <View style={styles.lessonCard}>
            <View style={styles.lessonHeader}>
              <View style={styles.lessonNumber}>
                <Text style={styles.lessonNumberText}>{featuredUnit.number}</Text>
              </View>
              <Text style={styles.lessonTitle}>{featuredUnit.title}</Text>
            </View>

            <ProgressBar progress={featuredProgress} trackStyle={styles.progressTrack} />
            <Text style={styles.progressText}>{featuredProgress}% completed</Text>
          </View>

          <TouchableOpacity
            style={styles.pillButton}
            activeOpacity={0.85}
            onPress={() => openUnit(featuredUnit.id)}
          >
            <Text style={styles.pillButtonText}>Enter Unit</Text>
            <Ionicons name="arrow-forward" size={18} color="#64385c" />
          </TouchableOpacity>
        </View>

        <View style={styles.gkCard}>
          <Text style={styles.smallHeading}>{"This week's general knowledge topic is:"}</Text>
          <View style={styles.topicBox}>
            <Text style={styles.topicText}>Historical Dictatorships</Text>
          </View>
          <TouchableOpacity
            style={styles.smallPillButton}
            activeOpacity={0.85}
            onPress={() => router.push('/gk')}
          >
            <Text style={styles.smallPillText}>Learn More</Text>
            <Ionicons name="arrow-forward" size={15} color="#f9eeee" />
          </TouchableOpacity>
        </View>

        <View style={styles.motionCard}>
          <Text style={styles.motionHeading}>{"This week's practice motion is:"}</Text>
          <View style={styles.motionBox}>
            <Text style={styles.motionText}>THS amnesty for dictators</Text>
          </View>
          <TouchableOpacity
            style={styles.motionPillButton}
            activeOpacity={0.85}
            onPress={() => router.push('/motion')}
          >
            <Text style={styles.motionPillText}>Info Slide</Text>
            <Ionicons name="arrow-forward" size={15} color="#64385c" />
          </TouchableOpacity>
        </View>

        <Text style={styles.rewardText}>Log in daily for extra rewards!</Text>
      </ScrollView>

      {isDrawerOpen && (
        <Pressable style={styles.scrim} onPress={() => setIsDrawerOpen(false)} />
      )}

      <Animated.View style={[styles.drawer, { transform: [{ translateX: drawerX }] }]}>
        <View style={styles.drawerTopBar}>
          <TouchableOpacity style={styles.iconButton} activeOpacity={0.8} onPress={() => setIsDrawerOpen(false)}>
            <Ionicons name="close-circle-outline" size={34} color="#64385c" />
          </TouchableOpacity>
          <UserProfileBadge initials={initials} profileImageUri={user.profileImageUri} xp={user.xp ?? 0} />
        </View>

        <Text style={styles.drawerTitle}>Menu</Text>

        <View style={styles.drawerNav}>
          <DrawerNavItem
            icon="library-outline"
            label="Units & Lessons"
            onPress={() => {
              setIsDrawerOpen(false);
              router.push('/unit-dashboard');
            }}
          />
          <DrawerNavItem
            icon="trophy-outline"
            label="Leaderboard"
            onPress={() => {
              setIsDrawerOpen(false);
              router.push('/leaderboard');
            }}
          />
          <DrawerNavItem
            icon="options-outline"
            label="Settings"
            onPress={() => {
              setIsDrawerOpen(false);
              router.push('/settings');
            }}
          />
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

type ProgressBarProps = {
  progress: number;
  trackStyle: object;
};

function ProgressBar({ progress, trackStyle }: ProgressBarProps) {
  const animatedProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedProgress, {
      duration: 650,
      toValue: progress,
      useNativeDriver: false,
    }).start();
  }, [animatedProgress, progress]);

  return (
    <View style={trackStyle}>
      <Animated.View
        style={[
          styles.progressFill,
          {
            width: animatedProgress.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%'],
            }),
          },
        ]}
      />
    </View>
  );
}

type DrawerNavItemProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
};

function DrawerNavItem({ icon, label, onPress }: DrawerNavItemProps) {
  return (
    <TouchableOpacity style={styles.drawerNavItem} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.drawerNavIcon}>
        <Ionicons name={icon} size={24} color="#64385c" />
      </View>
      <Text style={styles.drawerNavText}>{label}</Text>
      <Ionicons name="chevron-forward-circle-outline" size={24} color="#64385c" />
    </TouchableOpacity>
  );
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((namePart) => namePart[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#3a2b3e' },
  centerContent: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: '#f9eeee', fontFamily: 'Alata_400Regular', fontSize: 20 },
  content: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 430,
    paddingBottom: 24,
    paddingHorizontal: 22,
    paddingTop: 34,
    width: '100%',
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
  },
  iconButton: {
    height: 48,
    justifyContent: 'center',
    width: 52,
  },
  profileButton: {
    alignItems: 'center',
    backgroundColor: '#eab8b9',
    borderRadius: 26,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  profileInitials: {
    color: '#3a2b3e',
    fontFamily: 'Alata_400Regular',
    fontSize: 18,
  },
  greetingBlock: { marginBottom: 34 },
  greeting: {
    color: '#eab8b9',
    fontFamily: 'Alata_400Regular',
    fontSize: 27,
    marginBottom: 4,
  },
  username: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 33,
    lineHeight: 42,
  },
  unitsCard: {
    backgroundColor: '#cb8ba6',
    borderRadius: 27,
    marginBottom: 10,
    paddingBottom: 12,
    paddingHorizontal: 11,
    paddingTop: 8,
  },
  sectionTitle: {
    color: '#3a2b3e',
    fontFamily: 'Alata_400Regular',
    fontSize: 27,
    textAlign: 'center',
  },
  lessonCard: {
    backgroundColor: '#eab8b9',
    borderRadius: 15,
    marginTop: 6,
    padding: 12,
  },
  lessonHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 9,
    marginBottom: 10,
  },
  lessonNumber: {
    alignItems: 'center',
    backgroundColor: '#64385c',
    borderRadius: 24,
    height: 47,
    justifyContent: 'center',
    width: 47,
  },
  lessonNumberText: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 25,
  },
  lessonTitle: {
    color: '#3a2b3e',
    fontFamily: 'Alata_400Regular',
    fontSize: 27,
  },
  progressTrack: {
    backgroundColor: '#cb8ba6',
    borderRadius: 12,
    height: 26,
    overflow: 'hidden',
  },
  progressFill: {
    backgroundColor: '#64385c',
    borderRadius: 12,
    height: '100%',
  },
  progressText: {
    alignSelf: 'flex-end',
    color: '#3a2b3e',
    fontFamily: 'Alata_400Regular',
    fontSize: 15,
    marginTop: 5,
  },
  pillButton: {
    alignItems: 'center',
    alignSelf: 'flex-end',
    backgroundColor: '#f9eeee',
    borderRadius: 16,
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
    marginTop: 9,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  pillButtonText: {
    color: '#64385c',
    fontFamily: 'Alata_400Regular',
    fontSize: 16,
  },
  gkCard: {
    backgroundColor: '#eab8b9',
    borderRadius: 22,
    marginBottom: 10,
    padding: 12,
  },
  smallHeading: {
    color: '#64385c',
    fontFamily: 'Alata_400Regular',
    fontSize: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  topicBox: {
    alignItems: 'center',
    backgroundColor: '#cb8ba6',
    borderRadius: 13,
    justifyContent: 'center',
    minHeight: 58,
    paddingHorizontal: 10,
  },
  topicText: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 25,
    textAlign: 'center',
  },
  smallPillButton: {
    alignItems: 'center',
    alignSelf: 'flex-end',
    backgroundColor: '#64385c',
    borderRadius: 15,
    flexDirection: 'row',
    gap: 4,
    marginTop: 9,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  smallPillText: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 14,
  },
  motionCard: {
    backgroundColor: '#64385c',
    borderRadius: 22,
    marginBottom: 18,
    padding: 12,
  },
  motionHeading: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  motionBox: {
    alignItems: 'center',
    backgroundColor: '#cb8ba6',
    borderRadius: 13,
    justifyContent: 'center',
    minHeight: 57,
    paddingHorizontal: 10,
  },
  motionText: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 23,
    textAlign: 'center',
  },
  motionPillButton: {
    alignItems: 'center',
    alignSelf: 'flex-end',
    backgroundColor: '#eab8b9',
    borderRadius: 15,
    flexDirection: 'row',
    gap: 4,
    marginTop: 9,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  motionPillText: {
    color: '#64385c',
    fontFamily: 'Alata_400Regular',
    fontSize: 14,
  },
  rewardText: {
    color: '#eab8b9',
    fontFamily: 'Alata_400Regular',
    fontSize: 16,
    textAlign: 'center',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(58, 43, 62, 0.52)',
  },
  drawer: {
    backgroundColor: '#cb8ba6',
    bottom: 0,
    left: 0,
    paddingBottom: 24,
    paddingHorizontal: 18,
    paddingTop: 58,
    position: 'absolute',
    top: 0,
    width: drawerWidth,
  },
  drawerTopBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  drawerTitle: {
    color: '#3a2b3e',
    fontFamily: 'Alata_400Regular',
    fontSize: 33,
    marginBottom: 18,
  },
  drawerNav: {
    gap: 2,
  },
  drawerNavItem: {
    alignItems: 'center',
    borderBottomColor: '#eab8b9',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 14,
    minHeight: 58,
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  drawerNavIcon: {
    alignItems: 'center',
    backgroundColor: '#f9eeee',
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  drawerNavText: {
    color: '#3a2b3e',
    flex: 1,
    fontFamily: 'Alata_400Regular',
    fontSize: 22,
  },
});
