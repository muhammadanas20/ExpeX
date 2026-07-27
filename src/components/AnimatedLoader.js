import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  FadeIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';

function PulseDot({ delay = 0 }) {
  const anim = useSharedValue(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      anim.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 500, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 500, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    }, delay);

    return () => clearTimeout(timer);
  }, []);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.6 + anim.value * 0.5 }],
    opacity: 0.3 + anim.value * 0.7,
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        { backgroundColor: colors.primaryLight },
        dotStyle,
      ]}
    />
  );
}

export default function AnimatedLoader({ message = 'Loading...' }) {
  const spinDeg = useSharedValue(0);

  useEffect(() => {
    spinDeg.value = withRepeat(
      withTiming(360, { duration: 1800, easing: Easing.linear }),
      -1,
      false
    );
  }, []);

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinDeg.value}deg` }],
  }));

  return (
    <View style={styles.container}>
      <Animated.View entering={FadeIn.duration(400)} style={styles.content}>
        <View style={styles.iconRow}>
          <Animated.View style={[styles.spinner, spinnerStyle]}>
            <LinearGradient
              colors={[colors.primary, colors.primaryDark]}
              style={styles.spinnerGrad}
            >
              <Ionicons name="wallet-outline" size={26} color="#fff" />
            </LinearGradient>
          </Animated.View>
        </View>

        <View style={styles.dotsRow}>
          <PulseDot delay={0} />
          <PulseDot delay={200} />
          <PulseDot delay={400} />
        </View>

        <Text style={styles.message}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    minHeight: 250,
  },
  content: {
    alignItems: 'center',
    gap: 16,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  spinner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: 'hidden',
  },
  spinnerGrad: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  message: {
    fontSize: 15,
    color: colors.textSecondary,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
});
