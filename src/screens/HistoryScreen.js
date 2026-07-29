import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import Animated, { Layout } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { colors } from '../constants/colors';
import { getExpenses, deleteExpense, clearAllExpenses, subscribeExpensesChange } from '../utils/storage';
import ExpenseCard from '../components/ExpenseCard';
import EmptyState from '../components/EmptyState';
import AnimatedLoader from '../components/AnimatedLoader';
import FooterCredit from '../components/FooterCredit';

const categories = [
  { name: 'All', icon: 'grid-outline' },
  { name: 'Food', icon: 'fast-food-outline' },
  { name: 'Transport', icon: 'car-outline' },
  { name: 'Shopping', icon: 'cart-outline' },
  { name: 'Bills', icon: 'receipt-outline' },
  { name: 'Entertainment', icon: 'film-outline' },
  { name: 'Health', icon: 'medkit-outline' },
  { name: 'Education', icon: 'book-outline' },
  { name: 'Grocery', icon: 'basket-outline' },
  { name: 'Salary', icon: 'wallet-outline' },
  { name: 'Other', icon: 'ellipse-outline' },
];

export default function HistoryScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const topScrollRef = useRef(null);
  const pagerRef = useRef(null);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  useEffect(() => {
    const unsubscribe = subscribeExpensesChange(() => {
      loadData();
    });
    return () => unsubscribe();
  }, []);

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

  const selectCategory = (index) => {
    setActiveIndex(index);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {}
    pagerRef.current?.scrollTo({ x: index * screenWidth, animated: true });
    topScrollRef.current?.scrollTo({ x: Math.max(0, index * 90 - 40), animated: true });
  };

  const handlePageScrollEnd = (e) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / screenWidth);
    if (index !== activeIndex && index >= 0 && index < categories.length) {
      setActiveIndex(index);
      topScrollRef.current?.scrollTo({ x: Math.max(0, index * 90 - 40), animated: true });
    }
  };

  if (loading) {
    return (
      <LinearGradient colors={[colors.bg, colors.bgLight]} style={styles.container}>
        <AnimatedLoader message="Loading expense history..." />
      </LinearGradient>
    );
  }

  const activeCatObj = categories[activeIndex];
  const activeCatName = activeCatObj.name;
  
  const currentFilteredExpenses = activeCatName === 'All'
    ? expenses
    : expenses.filter((e) => e.category.toLowerCase() === activeCatName.toLowerCase());

  const currentTotalAmount = currentFilteredExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);
  const paddingTop = Math.max(insets.top + 12, 44);

  return (
    <LinearGradient colors={[colors.bg, colors.bgLight]} style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop }]}>
        <View>
          <Text style={styles.headerTitle}>History</Text>
          <Text style={styles.swipeHint}>Swipe left/right to switch categories</Text>
        </View>
        <View style={styles.totalBadge}>
          <Text style={styles.totalBadgeLabel}>{activeCatName}</Text>
          <Text style={styles.totalBadgeValue}>Rs {currentTotalAmount.toLocaleString('en-PK')}</Text>
        </View>
      </View>

      {/* Category Chips Bar */}
      <View style={styles.filterWrapper}>
        <ScrollView
          ref={topScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContainer}
        >
          {categories.map((cat, idx) => {
            const isActive = idx === activeIndex;
            return (
              <TouchableOpacity
                key={cat.name}
                onPress={() => selectCategory(idx)}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={cat.icon}
                  size={14}
                  color={isActive ? colors.primaryLight : colors.textMuted}
                />
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Horizontal Swipe Pager for Categories */}
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handlePageScrollEnd}
        style={styles.pager}
      >
        {categories.map((cat) => {
          const isAll = cat.name === 'All';
          const catExpenses = isAll
            ? expenses
            : expenses.filter((e) => e.category.toLowerCase() === cat.name.toLowerCase());

          return (
            <View key={cat.name} style={{ width: screenWidth, flex: 1 }}>
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.pageContent}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor={colors.primaryLight}
                    colors={[colors.primaryLight]}
                  />
                }
              >
                {catExpenses.length === 0 ? (
                  <EmptyState
                    icon={cat.icon}
                    title={isAll ? 'No expenses added yet' : `No ${cat.name} expenses`}
                    subtitle={
                      isAll
                        ? 'Tap the mic button below to record your first expense'
                        : `Swipe or tap to view other category entries`
                    }
                  />
                ) : (
                  <Animated.View layout={Layout.springify().damping(15)}>
                    {catExpenses.map((item, index) => (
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

                {isAll && expenses.length > 0 && (
                  <TouchableOpacity style={styles.clearBtn} onPress={handleClearAll}>
                    <Ionicons name="trash-bin-outline" size={16} color={colors.danger} />
                    <Text style={styles.clearText}>Clear All History</Text>
                  </TouchableOpacity>
                )}

                <FooterCredit />
                <View style={{ height: 90 }} />
              </ScrollView>
            </View>
          );
        })}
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
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
  },
  swipeHint: {
    fontSize: 11,
    color: colors.textMuted,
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
    marginBottom: 6,
  },
  filterContainer: {
    paddingHorizontal: 16,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  pager: {
    flex: 1,
  },
  pageContent: {
    paddingBottom: 20,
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
