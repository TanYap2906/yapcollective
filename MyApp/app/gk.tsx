import { ComicBackdrop, ComicHeading } from '@/components/Comic';
import { comicStyles } from '@/components/comicTheme';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useContent } from '@/services/content';
import { featuredContent } from '@/data/contentTypes';
import { ComicFooter } from '@/components/ComicFooter';
import { ReadingScroller } from '@/components/ReadingScroller';
import { UserProfileBadge } from '@/components/UserProfileBadge';
import { getCurrentUser, UserProfile } from '@/storage/database';

export default function GeneralKnowledgeScreen() {
  const catalog = useContent();
  const { topicId } = useLocalSearchParams<{ topicId?: string }>();
  const topic = catalog.gk[topicId ?? ''] ?? featuredContent(catalog.gk);
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    async function loadUser() {
      const savedUser = await getCurrentUser();

      if (savedUser) {
        setUser(savedUser);
      } else {
        router.replace('/login');
      }
    }

    loadUser();
  }, [router]);

  const initials = getInitials(user?.fullName);

  return (
    <SafeAreaView style={styles.container}><ComicBackdrop />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.iconButton} activeOpacity={0.8} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={34} color="#272221" />
          </TouchableOpacity>

          <UserProfileBadge initials={initials} profileImageUri={user?.profileImageUri} xp={user?.xp ?? 0} />
        </View>
        <View style={styles.topicCard}>
          <ComicHeading style={styles.topicHeading}>{"This week's general knowledge topic is:"}</ComicHeading>
          <View style={styles.topicBox}>
            <Text style={styles.topicTitle}>{topic.title}</Text>
          </View>
        </View>

        <View style={styles.articleCard}>
          <ReadingScroller key={`article-${topic.id}`} maxHeight={280} label="General knowledge article, scroll to read more">
          {topic.articles.map((article, index) => <Text key={`${topic.id}-${index}`} style={styles.articleText}>{article}</Text>)}
          </ReadingScroller>
        </View>

        <View style={styles.linksCard}>
          <ComicHeading style={styles.linksHeading}>Other reading materials:</ComicHeading>
          <ReadingScroller key={`links-${topic.id}`} maxHeight={110} label="Other reading materials, scroll for more links">
            {topic.readingLinks.map((link) => (
              <View key={link} style={styles.linkRow}>
                <Text style={styles.bullet}>-</Text>
                <Text style={styles.linkText}>{link}</Text>
              </View>
            ))}
          </ReadingScroller>
        </View>

        <View style={styles.quizIntroCard}>
          <ComicHeading numberOfLines={1} style={[styles.quizIntroTitle, { fontSize: 22, lineHeight: 28, letterSpacing: 0 }]}>General Knowledge Quiz</ComicHeading>
          <View style={styles.quizTopicBox}>
            <Text style={styles.quizTopicText}>{topic.title}</Text>
          </View>
          <TouchableOpacity
            style={styles.enterQuizButton}
            activeOpacity={0.85}
            onPress={() => router.push({ pathname: '/gk-quiz', params: { topicId: topic.id } })}
          >
            <Text style={styles.enterQuizText}>Enter Quiz</Text>
            <Ionicons name="arrow-forward" size={22} color="#272221" />
          </TouchableOpacity>
        </View>

        <ComicFooter>Read GK topics for extra rewards!</ComicFooter>
      </ScrollView>
    </SafeAreaView>
  );
}

function getInitials(name?: string) {
  if (!name) {
    return '';
  }

  return name
    .split(' ')
    .map((namePart) => namePart[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const styles = StyleSheet.create(comicStyles({
  container: { flex: 1, backgroundColor: '#3a2b3e' },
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
    marginBottom: 44,
  },
  iconButton: {
    height: 48,
    justifyContent: 'center',
    width: 52,
  },
  profileCircle: {
    alignItems: 'center',
    backgroundColor: '#eab8b9',
    borderRadius: 26,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  profileText: {
    color: '#3a2b3e',
    fontFamily: 'Alata_400Regular',
    fontSize: 18,
  },
  topicCard: {
    backgroundColor: '#eab8b9',
    borderRadius: 22,
    marginBottom: 13,
    padding: 12,
  },
  topicHeading: {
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
  topicTitle: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 24,
    textAlign: 'center',
  },
  articleCard: {
    backgroundColor: '#64385c',
    borderRadius: 20,
    marginBottom: 12,
    padding: 15,
  },
  articleText: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 17,
    lineHeight: 25,
    marginBottom: 14,
  },
  linksCard: {
    backgroundColor: '#cb8ba6',
    borderRadius: 16,
    marginBottom: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  linksHeading: {
    color: '#64385c',
    fontFamily: 'Alata_400Regular',
    fontSize: 16,
    marginBottom: 4,
    textAlign: 'center',
  },
  linksList: {
    maxHeight: 96,
  },
  linkRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 2,
  },
  bullet: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 17,
    lineHeight: 23,
  },
  linkText: {
    color: '#f9eeee',
    flex: 1,
    fontFamily: 'Alata_400Regular',
    fontSize: 14,
    lineHeight: 22,
  },
  quizIntroCard: {
    backgroundColor: '#eab8b9',
    borderRadius: 22,
    marginBottom: 18,
    padding: 12,
  },
  quizIntroTitle: {
    color: '#64385c',
    fontFamily: 'Alata_400Regular',
    fontSize: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  quizTopicBox: {
    alignItems: 'center',
    backgroundColor: '#cb8ba6',
    borderRadius: 13,
    justifyContent: 'center',
    minHeight: 58,
    paddingHorizontal: 10,
  },
  quizTopicText: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 24,
    textAlign: 'center',
  },
  enterQuizButton: {
    alignItems: 'center',
    alignSelf: 'flex-end',
    backgroundColor: '#64385c',
    borderRadius: 22,
    flexDirection: 'row',
    gap: 5,
    marginTop: 9,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  enterQuizText: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 15,
  },
  rewardText: {
    color: '#eab8b9',
    fontFamily: 'Alata_400Regular',
    fontSize: 16,
    textAlign: 'center',
  },
}, 'gk'));
