import { comic, comicStyles } from '@/components/comicTheme';
import { useRouter } from 'expo-router';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type UserProfileBadgeProps = {
  initials: string;
  profileImageUri?: string;
  xp: number;
};

export function UserProfileBadge({ initials, profileImageUri, xp }: UserProfileBadgeProps) {
  const router = useRouter();

  return (
    <View style={styles.profileRow}>
      <View style={styles.xpPill}>
        <Text style={styles.xpText}>{xp} XP</Text>
      </View>
      <TouchableOpacity
        accessibilityLabel="Open settings"
        activeOpacity={0.82}
        style={styles.profileCircle}
        onPress={() => router.push('/settings')}
      >
        {profileImageUri ? (
          <Image source={{ uri: profileImageUri }} style={styles.profileImage} />
        ) : (
          <Text style={styles.profileText}>{initials}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create(comicStyles({
  profileRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  xpPill: {
    alignItems: 'center',
    backgroundColor: '#64385c',
    borderRadius: 18,
    justifyContent: 'center',
    minHeight: 34,
    minWidth: 78,
    paddingHorizontal: 14,
  },
  xpText: {
    color: '#eab8b9',
    fontFamily: comic.strong,
    fontSize: 17,
  },
  profileCircle: {
    alignItems: 'center',
    backgroundColor: '#eab8b9',
    borderRadius: 26,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 48,
  },
  profileImage: {
    height: '100%',
    width: '100%',
  },
  profileText: {
    color: '#3a2b3e',
    fontFamily: 'Alata_400Regular',
    fontSize: 18,
  },
}, 'UserProfileBadge'));
