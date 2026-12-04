import { AnswerIndicator, answerColors } from '@/components/AnswerFeedback';
import { choiceStatus } from '@/data/quizFeedback';
import { ComicBackdrop, ComicHeading } from '@/components/Comic';
import { comicStyles } from '@/components/comicTheme';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useContent } from '@/services/content';
import { featuredContent, type GKTopic } from '@/data/contentTypes';
import { QuestionCard } from '@/components/QuestionCard';
import { UserProfileBadge } from '@/components/UserProfileBadge';
import { XpPopup } from '@/components/XpPopup';
import { submitGKQuiz, getCurrentUser, UserProfile } from '@/storage/database';

export default function GeneralKnowledgeQuizScreen() {
  const catalog = useContent();
  const { topicId } = useLocalSearchParams<{ topicId?: string }>();
  const topic = catalog.gk[topicId ?? ''] ?? featuredContent(catalog.gk);
  return <Quiz key={`${topic.id}:${JSON.stringify(topic.quiz)}`} topic={topic} />;
}

function Quiz({ topic }: { topic: GKTopic }) {
  const quizQuestions = topic.quiz.questions;
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [xpPopup, setXpPopup] = useState<{ amount: number; message: string } | null>(null);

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

  const handleAnswer = (questionIndex: number, answer: string) => {
    setSubmitted(false);
    setSelectedAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionIndex]: answer,
    }));
  };

  const handleSubmitQuiz = async () => {
    if (submitting) return;
    if (Object.keys(selectedAnswers).length < quizQuestions.length) {
      Alert.alert('Almost there', `Please answer all ${quizQuestions.length} questions before submitting.`);
      return;
    }

    if (!user) return;
    setSubmitting(true);
    try {
      const result = await submitGKQuiz(topic.id, selectedAnswers);
      setSubmitted(true); setUser(result.user);
      if (result.awarded) setXpPopup({ amount: result.amount, message: `You completed the GK quiz with ${result.score}/${quizQuestions.length}!` });
      else Alert.alert('Quiz submitted', `You scored ${result.score}/${quizQuestions.length}.`);
    } catch (error) {
      Alert.alert('Quiz submission', error instanceof Error ? error.message : 'Could not save your quiz. Please retry.');
    } finally { setSubmitting(false); }

  };

  return (
    <SafeAreaView style={styles.container}><ComicBackdrop />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.iconButton} activeOpacity={0.8} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={34} color="#272221" />
          </TouchableOpacity>

          <UserProfileBadge initials={initials} profileImageUri={user?.profileImageUri} xp={user?.xp ?? 0} />
        </View>
        <View style={styles.quizHeaderCard}>
          <ComicHeading style={styles.quizHeaderTitle}>General Knowledge Quiz</ComicHeading>
          <View style={styles.quizTopicBox}>
            <Text style={styles.quizTopicText}>{topic.title}</Text>
          </View>
        </View>

        {quizQuestions.map((question, questionIndex) => (
          <View key={question.id} style={styles.questionCard}>
            <QuestionCard label={`Question ${questionIndex + 1}`} text={question.question} />
            {question.options.map((option) => {
              const isSelected = selectedAnswers[questionIndex] === option;
              const status = submitted ? choiceStatus(option === question.answer, isSelected) : undefined;

              return (
                <TouchableOpacity
                  key={option}
                  style={[styles.answerButton, isSelected && styles.answerButtonSelected, status && answerColors[status]]}
                  activeOpacity={0.85}
                  onPress={() => handleAnswer(questionIndex, option)}
                >
                  <Text style={[styles.answerText, isSelected && styles.answerTextSelected]}>
                    {option}
                  </Text>
                  {status && <AnswerIndicator status={status} />}
                </TouchableOpacity>
              );
            })}
            {submitted && question.explanation && <Text style={styles.questionTitle}>{question.explanation}</Text>}
          </View>
        ))}

        <TouchableOpacity style={[styles.submitQuizButton, submitting && { opacity: 0.6 }]} disabled={submitting} activeOpacity={0.85} onPress={handleSubmitQuiz}>
          <Text style={styles.submitQuizText}>{submitting ? 'Saving...' : 'Submit Quiz'}</Text>
          <Ionicons name="arrow-forward" size={18} color="#272221" />
        </TouchableOpacity>
      </ScrollView>
      <XpPopup
        amount={xpPopup?.amount ?? 0}
        message={xpPopup?.message ?? ''}
        visible={Boolean(xpPopup)}
        onClose={() => setXpPopup(null)}
      />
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
    marginBottom: 24,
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
  quizHeaderCard: {
    backgroundColor: '#eab8b9',
    borderRadius: 22,
    marginBottom: 14,
    padding: 12,
  },
  quizHeaderTitle: {
    color: '#64385c',
    fontFamily: 'Alata_400Regular',
    fontSize: 20,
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
  questionCard: {
    backgroundColor: '#64385c',
    borderRadius: 28,
    marginBottom: 12,
    padding: 16,
  },
  questionTitle: {
    color: '#f9eeee',
    fontFamily: 'Alata_400Regular',
    fontSize: 21,
    lineHeight: 30,
    marginBottom: 18,
  },
  answerButton: {
    backgroundColor: '#eab8b9',
    borderRadius: 22,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  answerButtonSelected: {
    backgroundColor: '#cb8ba6',
  },
  answerText: {
    color: '#3a2b3e',
    fontFamily: 'Alata_400Regular',
    fontSize: 17,
  },
  answerTextSelected: {
    color: '#3a2b3e',
  },
  submitQuizButton: {
    alignItems: 'center',
    alignSelf: 'flex-end',
    backgroundColor: '#eab8b9',
    borderRadius: 17,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 5,
  },
  submitQuizText: {
    color: '#64385c',
    fontFamily: 'Alata_400Regular',
    fontSize: 18,
  },
}, 'gk-quiz'));
