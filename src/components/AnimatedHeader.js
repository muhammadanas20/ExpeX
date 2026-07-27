import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
  Easing,
  FadeInDown,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../constants/colors';
import { springConfig } from '../constants/animations';

export default function AnimatedHeader({ title, subtitle, gradient = true, amount }) {
  const insets = useSafeAreaInsets();
  const scale = useSharedValue(0.9);
  const opacity = useSharedValue(0);
  const amountScale = useSharedValue(1);

  useEffect(() => {
    scale.value = withSpring(1, springConfig);
    opacity.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) });
  }, []);

  useEffect(() => {
    if (amount !== undefined) {
      amountScale.value = withSequence(
        withSpring(1.08, { damping: 8 }),
        withSpring(1, { damping: 12 })
      );
    }
  }, [amount]);

  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const amountStyle = useAnimatedStyle(() => ({
    transform: [{ scale: amountScale.value }],
  }));

  const content = (
    <Animated.View style={[styles.container, headerStyle]}>
      <Animated.Text
        entering={FadeInDown.delay(100).springify().damping(12)}
        style={styles.title}
      >
        {title}
      </Animated.Text>
      {subtitle && (
        <Animated.Text
          entering={FadeInDown.delay(200).springify().damping(12)}
          style={styles.subtitle}
        >
          {subtitle}
        </Animated.Text>
      )}
      {amount !== undefined && (
        <Animated.View style={[styles.amountContainer, amountStyle]}>
          <Text style={styles.currencySymbol}>Rs</Text>
          <Text style={styles.amount}>
            {Number(amount).toLocaleString('en-PK')}
          </Text>
        </Animated.View>
      )}
    </Animated.View>
  );

  const paddingTop = Math.max(insets.top + 16, 50);

  if (gradient) {
    return (
      <LinearGradient
        colors={[colors.bg, colors.bgLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.wrapper, { paddingTop }]}
      >
        {content}
      </LinearGradient>
    );
  }

  return <View style={[styles.wrapper, { paddingTop }]}>{content}</View>;
}

const styles = StyleSheet.create({
  wrapper: {
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  container: {
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
    letterSpacing: 0.3,
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 12,
  },
  currencySymbol: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.primaryLight,
    marginRight: 4,
  },
  amount: {
    fontSize: 38,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: 0.5,
  },
});
