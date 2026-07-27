import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadows } from '../constants/colors';
import { addExpense } from '../utils/storage';
import VoiceModal from '../components/VoiceModal';
import DashboardScreen from '../screens/DashboardScreen';
import HistoryScreen from '../screens/HistoryScreen';

export default function BottomTabNavigator() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [voiceModalVisible, setVoiceModalVisible] = useState(false);

  const handleVoiceExpense = async (parsed) => {
    try {
      await addExpense({
        title: parsed.title || 'Voice Expense',
        amount: parsed.amount || 0,
        category: parsed.category || 'Other',
      });
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (e) {}
    } catch (e) {
      console.log('Error saving voice expense:', e);
    }
  };

  const onMicPress = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch (e) {}
    setVoiceModalVisible(true);
  };

  const switchTab = (tab) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {}
    setActiveTab(tab);
  };

  const bottomPadding = Math.max(insets.bottom, 12);

  return (
    <View style={styles.container}>
      <View style={styles.screenContainer}>
        {activeTab === 'Dashboard' ? <DashboardScreen /> : <HistoryScreen />}
      </View>

      <View style={[styles.tabBarWrapper, { paddingBottom: bottomPadding }]}>
        <LinearGradient
          colors={[colors.bgCard, colors.bgLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.tabGradient}
        >
          {/* Left Tab: Home */}
          <TouchableOpacity
            onPress={() => switchTab('Dashboard')}
            style={styles.tabItem}
            activeOpacity={0.7}
          >
            <Ionicons
              name={activeTab === 'Dashboard' ? 'home' : 'home-outline'}
              size={22}
              color={activeTab === 'Dashboard' ? colors.primaryLight : colors.textMuted}
            />
            <Text
              style={[
                styles.tabLabel,
                { color: activeTab === 'Dashboard' ? colors.primaryLight : colors.textMuted },
              ]}
            >
              Home
            </Text>
            <View
              style={[
                styles.activeIndicator,
                { opacity: activeTab === 'Dashboard' ? 1 : 0 },
              ]}
            />
          </TouchableOpacity>

          {/* Center Floating Gemini RGB Mic Button */}
          <View style={styles.micWrapper}>
            <TouchableOpacity activeOpacity={0.85} onPress={onMicPress}>
              <View style={styles.micRingBorder}>
                <LinearGradient
                  colors={['#00F5D4', '#7C3AED', '#EC4899', '#3B82F6', '#F59E0B']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.micGradientBorder}
                >
                  <LinearGradient
                    colors={[colors.primary, colors.primaryDark]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.micButton}
                  >
                    <Ionicons name="mic" size={26} color="#fff" />
                  </LinearGradient>
                </LinearGradient>
              </View>
            </TouchableOpacity>
          </View>

          {/* Right Tab: History */}
          <TouchableOpacity
            onPress={() => switchTab('History')}
            style={styles.tabItem}
            activeOpacity={0.7}
          >
            <Ionicons
              name={activeTab === 'History' ? 'time' : 'time-outline'}
              size={22}
              color={activeTab === 'History' ? colors.primaryLight : colors.textMuted}
            />
            <Text
              style={[
                styles.tabLabel,
                { color: activeTab === 'History' ? colors.primaryLight : colors.textMuted },
              ]}
            >
              History
            </Text>
            <View
              style={[
                styles.activeIndicator,
                { opacity: activeTab === 'History' ? 1 : 0 },
              ]}
            />
          </TouchableOpacity>
        </LinearGradient>
      </View>

      <VoiceModal
        visible={voiceModalVisible}
        onClose={() => setVoiceModalVisible(false)}
        onExpenseParsed={handleVoiceExpense}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  screenContainer: {
    flex: 1,
  },
  tabBarWrapper: {
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  tabGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 24,
    height: 64,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    ...shadows.glow,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 6,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  activeIndicator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primaryLight,
    marginTop: 2,
  },
  micWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -28,
  },
  micRingBorder: {
    borderRadius: 31,
    padding: 2,
    backgroundColor: colors.bg,
    ...shadows.glow,
  },
  micGradientBorder: {
    borderRadius: 30,
    padding: 2,
  },
  micButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
