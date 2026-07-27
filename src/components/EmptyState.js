import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { BounceIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';

export default function EmptyState({ icon = 'receipt-outline', title, subtitle }) {
  return (
    <View style={styles.container}>
      <Animated.View entering={BounceIn.springify().damping(12)}>
        <Ionicons name={icon} size={64} color={colors.textMuted} />
      </Animated.View>
      <Text style={styles.title}>{title || 'No expenses yet'}</Text>
      <Text style={styles.subtitle}>
        {subtitle || 'Tap the mic button to add your first expense'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
