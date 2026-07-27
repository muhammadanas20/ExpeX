import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import Animated, { Layout } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { colors } from '../constants/colors';
import { getExpenses, deleteExpense, clearAllExpenses } from '../utils/storage';
import ExpenseCard from '../components/ExpenseCard';
import EmptyState from '../components/EmptyState';
import AnimatedLoader from '../components/AnimatedLoader';
import FooterCredit from '../components/FooterCredit';

const categories = ['All', 'Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Health', 'Education', 'Grocery', 'Salary', 'Other'];

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    setLoading(true);
    const exp = await getExpenses();
    setExpenses(exp);
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    const exp = await getExpenses();
    setExpenses(exp);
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
            loadData();
          },
        },
      ]
    );
  };

  const handlePress = (item) => {
    navigation.navigate('AddExpense', { expense: item });
  };

  const handleClearAll = () => {
    if (expenses.length === 0) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch (e) {}
    Alert.alert(
      'Clear All Expenses',
      'This will permanently delete all expenses. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: async () => {
            await clearAllExpenses();
            try {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch (e) {}
            loadData();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <LinearGradient colors={[colors.bg, colors.bgLight]} style={styles.container}>
        <AnimatedLoader message="Loading expense history..." />
      </LinearGradient>
    );
  }

  const filteredExpenses = filter === 'all'
    ? expenses
    : expenses.filter((e) => e.category.toLowerCase() === filter.toLowerCase());

  const totalFilteredAmount = filteredExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);
  const paddingTop = Math.max(insets.top + 12, 44);

  return (
    <LinearGradient colors={[colors.bg, colors.bgLight]} style={styles.container}>
      <View style={[styles.header, { paddingTop }]}>
        <View>
          <Text style={styles.headerTitle}>History</Text>
          <Text style={styles.headerCount}>{filteredExpenses.length} entries</Text>
        </View>
        <View style={styles.totalBadge}>
          <Text style={styles.totalBadgeLabel}>Total</Text>
          <Text style={styles.totalBadgeValue}>Rs {totalFilteredAmount.toLocaleString('en-PK')}</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryLight}
            colors={[colors.primaryLight]}
          />
        }
      >
        <View style={styles.filterWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterContainer}
          >
            {categories.map((cat) => {
              const catKey = cat.toLowerCase();
              const isActive = (filter === 'all' && catKey === 'all') || filter.toLowerCase() === catKey;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    } catch (e) {}
                    setFilter(catKey);
                  }}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {filteredExpenses.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title={filter !== 'all' ? `No ${filter} expenses` : 'No expenses found'}
            subtitle={
              filter !== 'all'
                ? 'Try selecting a different category filter'
                : 'Tap the mic button to add your first expense'
            }
          />
        ) : (
          <Animated.View layout={Layout.springify().damping(15)}>
            {filteredExpenses.map((item, index) => (
              <ExpenseCard
                key={item.id}
                item={item}
                index={index}
                onPress={handlePress}
                onDelete={handleDelete}
              />
            ))}
          </Animated.View>
        )}

        {expenses.length > 0 && (
          <TouchableOpacity style={styles.clearBtn} onPress={handleClearAll}>
            <Ionicons name="trash-bin-outline" size={16} color={colors.danger} />
            <Text style={styles.clearText}>Clear All History</Text>
          </TouchableOpacity>
        )}

        <FooterCredit />
        <View style={{ height: 90 }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
  },
  headerCount: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
    marginTop: 2,
  },
  totalBadge: {
    alignItems: 'flex-end',
    backgroundColor: colors.bgCard,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  totalBadgeLabel: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  totalBadgeValue: {
    fontSize: 15,
    color: colors.primaryLight,
    fontWeight: '700',
  },
  filterWrapper: {
    marginBottom: 8,
  },
  filterContainer: {
    paddingHorizontal: 16,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  filterChip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary + '25',
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterTextActive: {
    color: colors.primaryLight,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.danger + '40',
    backgroundColor: colors.danger + '10',
  },
  clearText: {
    color: colors.danger,
    fontWeight: '600',
    fontSize: 13,
  },
});
