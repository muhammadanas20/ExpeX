import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';

export default function FooterCredit() {
  return (
    <Animated.View
      entering={FadeInUp.delay(600).springify().damping(15)}
      style={styles.container}
    >
      <View style={styles.divider} />
      <View style={styles.content}>
        <Ionicons name="code-slash" size={14} color={colors.textMuted} />
        <Text style={styles.text}>
          Built by{' '}
          <Text style={styles.highlight}>Muhammad Anas</Text>
        </Text>
        <View style={styles.dot} />
        <Ionicons name="heart" size={12} color={colors.danger} />
      </View>
      <Text style={styles.subtitle}>ExpeX v1.0 — Your Personal Finance Tracker</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  divider: {
    width: 40,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary + '40',
    marginBottom: 16,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  text: {
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  highlight: {
    color: colors.primaryLight,
    fontWeight: '700',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.textMuted,
  },
  subtitle: {
    fontSize: 11,
    color: colors.textMuted + '80',
    marginTop: 4,
    letterSpacing: 0.2,
  },
});
