import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, shadows } from '../constants/colors';

const statIcons = {
  today: 'today-outline',
  monthly: 'calendar-outline',
  yearly: 'calendar-number-outline',
  total: 'wallet-outline',
  count: 'receipt-outline',
};

export default function StatsCard({ label, value, icon, index = 0, delay = 0, isCurrency = true, color = colors.primary }) {
  const numValue = typeof value === 'number' ? value : parseFloat(value) || 0;

  return (
    <Animated.View
      entering={FadeInDown.delay(delay + index * 80).springify().damping(15)}
      style={styles.container}
    >
      <LinearGradient
        colors={[colors.bgCard, colors.bgCardLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        <View style={[styles.iconWrap, { backgroundColor: color + '20' }]}>
          <Ionicons name={statIcons[icon] || 'ellipse'} size={20} color={color} />
        </View>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.value, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {isCurrency ? `Rs ${numValue.toLocaleString('en-PK')}` : numValue}
        </Text>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    margin: 4,
    borderRadius: 16,
    ...shadows.card,
  },
  gradient: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 4,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  value: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
