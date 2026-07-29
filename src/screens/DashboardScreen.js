import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Alert,
  TouchableOpacity,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { colors, shadows } from '../constants/colors';
import { getStats, deleteExpense } from '../utils/storage';
import StatsCard from '../components/StatsCard';
import ExpenseCard from '../components/ExpenseCard';
import AnimatedHeader from '../components/AnimatedHeader';
import EmptyState from '../components/EmptyState';
import AnimatedLoader from '../components/AnimatedLoader';
import FooterCredit from '../components/FooterCredit';

export default function DashboardScreen({ onSeeAll }) {
  const navigation = useNavigation();
  const [stats, setStats] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [])
  );

  const loadStats = async () => {
    const data = await getStats();
    setStats(data);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  };

  const handleDelete = (item) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch (e) {}
    Alert.alert(
      'Delete Expense',
      `Remove "${item.title}" (Rs ${item.amount.toLocaleString('en-PK')})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteExpense(item.id);
            try {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch (e) {}
            loadStats();
          },
        },
      ]
    );
  };

  if (!stats) {
    return (
      <LinearGradient colors={[colors.bg, colors.bgLight]} style={styles.container}>
        <AnimatedLoader message="Loading financial overview..." />
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={[colors.bg, colors.bgLight]} style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryLight}
            colors={[colors.primaryLight]}
          />
        }
      >
        <AnimatedHeader
          title="ExpeX"
          subtitle="Your Personal Finance Tracker"
          amount={stats.monthlyTotal}
        />

        <View style={styles.statsGrid}>
          <View style={styles.statsRow}>
            <StatsCard
              label="Today"
              value={stats.todayTotal}
              icon="today"
              index={0}
              color={colors.accent}
            />
            <StatsCard
              label="This Month"
              value={stats.monthlyTotal}
              icon="monthly"
              index={1}
              color={colors.primaryLight}
            />
          </View>
          <View style={styles.statsRow}>
            <StatsCard
              label="This Year"
              value={stats.yearlyTotal}
              icon="yearly"
              index={2}
              color={colors.secondary}
            />
            <StatsCard
              label="All Time"
              value={stats.allTimeTotal}
              icon="total"
              index={3}
              color="#F59E0B"
            />
          </View>
        </View>

        <Animated.View
          entering={FadeInDown.delay(300).springify().damping(15)}
          style={styles.summaryCard}
        >
          <LinearGradient
            colors={[colors.bgCard, colors.bgCardLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.summaryGradient}
          >
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Ionicons name="receipt" size={20} color={colors.primaryLight} />
                <Text style={styles.summaryValue}>{stats.monthlyCount}</Text>
                <Text style={styles.summaryLabel}>This Month</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Ionicons name="documents" size={20} color={colors.secondary} />
                <Text style={styles.summaryValue}>{stats.totalCount}</Text>
                <Text style={styles.summaryLabel}>Total Entries</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Ionicons name="pricetags" size={20} color={colors.accent} />
                <Text style={styles.summaryValue}>
                  {Object.keys(stats.categoryTotals).length}
                </Text>
                <Text style={styles.summaryLabel}>Categories</Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(400).springify().damping(15)}
          style={styles.sectionHeader}
        >
          <Text style={styles.sectionTitle}>Recent Expenses</Text>
          <View style={styles.sectionActions}>
            <TouchableOpacity
              style={styles.addDirectBtn}
              onPress={() => navigation.navigate('AddExpense')}
            >
              <Ionicons name="add" size={16} color={colors.primaryLight} />
              <Text style={styles.addDirectText}>Add</Text>
            </TouchableOpacity>
            {stats.totalCount > 0 && (
              <TouchableOpacity onPress={() => (onSeeAll ? onSeeAll() : navigation.navigate('AddExpense'))}>
                <Text style={styles.seeAll}>See All</Text>
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>

        {stats.recentExpenses.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title="No expenses added yet!"
            subtitle="Tap the mic button or Add button to track your first expense"
          />
        ) : (
          stats.recentExpenses.map((item, index) => (
            <ExpenseCard
              key={item.id}
              item={item}
              index={index}
              onPress={(expense) => navigation.navigate('AddExpense', { expense })}
              onDelete={handleDelete}
            />
          ))
        )}

        <FooterCredit />
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  statsGrid: {
    paddingHorizontal: 12,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
  },
  summaryCard: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 20,
    ...shadows.card,
  },
  summaryGradient: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
    gap: 4,
  },
  summaryValue: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.text,
  },
  summaryLabel: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  sectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  addDirectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.primary + '20',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  addDirectText: {
    fontSize: 12,
    color: colors.primaryLight,
    fontWeight: '700',
  },
  seeAll: {
    fontSize: 13,
    color: colors.primaryLight,
    fontWeight: '600',
  },
  bottomSpacer: {
    height: 90,
  },
});
