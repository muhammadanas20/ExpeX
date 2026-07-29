import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors, shadows } from '../constants/colors';

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Heatmap intensity colors: 0 (empty) to 4 (intense/highest expenditure)
const INTENSITY_COLORS = {
  0: { bg: '#1A1A2E', border: '#2B2B48' },
  1: { bg: '#4C1D95', border: '#5B21B6' }, // soft purple
  2: { bg: '#7C3AED', border: '#8B5CF6' }, // vibrant primary purple
  3: { bg: '#A78BFA', border: '#C4B5FD' }, // bright lavender
  4: { bg: '#FFFFFF', border: '#DDD6FE', shadow: '#A78BFA' }, // pure white glow for highest expense
};

function getIntensityLevel(amount) {
  if (!amount || amount <= 0) return 0;
  if (amount <= 500) return 1;
  if (amount <= 1500) return 2;
  if (amount <= 4000) return 3;
  return 4;
}

export default function ExpenseHeatmap({ expenses = [], onSelectDay }) {
  const { weeks, monthLabels, totalActiveDays, grandTotal3Months } = useMemo(() => {
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    // Calculate start date: ~90 days ago (13 weeks back)
    // Align start date to Sunday for a clean grid layout
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 90);
    const dayOfWeek = startDate.getDay(); // 0 for Sunday
    startDate.setDate(startDate.getDate() - dayOfWeek); // move to preceding Sunday
    startDate.setHours(0, 0, 0, 0);

    // Group expenses by YYYY-MM-DD
    const expenseMap = {};
    expenses.forEach((e) => {
      if (!e.date) return;
      const d = new Date(e.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      if (!expenseMap[key]) {
        expenseMap[key] = { total: 0, items: [] };
      }
      expenseMap[key].total += e.amount || 0;
      expenseMap[key].items.push(e);
    });

    const weeksArr = [];
    const monthsSet = [];
    let currentWeek = [];
    let activeDays = 0;
    let sum3Months = 0;

    let curr = new Date(startDate);
    let colIndex = 0;

    while (curr <= today) {
      const year = curr.getFullYear();
      const month = curr.getMonth();
      const dateNum = curr.getDate();
      const dayIdx = curr.getDay();
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(dateNum).padStart(2, '0')}`;

      const dayExpenses = expenseMap[key] || { total: 0, items: [] };
      const totalAmount = dayExpenses.total;
      const count = dayExpenses.items.length;
      const isFuture = curr > today;

      if (totalAmount > 0) {
        activeDays += 1;
        sum3Months += totalAmount;
      }

      // Track month labels positioning
      if (dateNum <= 7 && !monthsSet.some((m) => m.month === month && m.year === year)) {
        const monthName = curr.toLocaleString('en-US', { month: 'short' });
        monthsSet.push({ monthName, colIndex, month, year });
      }

      currentWeek.push({
        date: new Date(curr),
        dateKey: key,
        dateFormatted: curr.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        totalAmount,
        count,
        items: dayExpenses.items,
        level: isFuture ? 0 : getIntensityLevel(totalAmount),
        isToday:
          curr.getDate() === today.getDate() &&
          curr.getMonth() === today.getMonth() &&
          curr.getFullYear() === today.getFullYear(),
        isFuture,
      });

      if (dayIdx === 6) {
        weeksArr.push(currentWeek);
        currentWeek = [];
        colIndex += 1;
      }

      curr.setDate(curr.getDate() + 1);
    }

    if (currentWeek.length > 0) {
      weeksArr.push(currentWeek);
    }

    return {
      weeks: weeksArr,
      monthLabels: monthsSet,
      totalActiveDays: activeDays,
      grandTotal3Months: sum3Months,
    };
  }, [expenses]);

  const handlePressDay = (day) => {
    if (day.isFuture) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {}
    if (onSelectDay) {
      onSelectDay(day);
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(250).springify().damping(15)}
      style={styles.cardContainer}
    >
      <LinearGradient
        colors={[colors.bgCard, colors.bgCardLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientCard}
      >
        {/* Header */}
        <View style={styles.cardHeader}>
          <View style={styles.headerTitleRow}>
            <Ionicons name="calendar-outline" size={18} color={colors.primaryLight} />
            <Text style={styles.cardTitle}>3-Month Activity</Text>
          </View>

          <View style={styles.statsBadge}>
            <Text style={styles.statsBadgeText}>
              {totalActiveDays} Days Active
            </Text>
          </View>
        </View>

        <Text style={styles.subtext}>
          Rs {grandTotal3Months.toLocaleString('en-PK')} spent in recent 3 months
        </Text>

        {/* Heatmap Grid Section */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.gridScrollContent}
        >
          <View style={styles.gridWrapper}>
            {/* Month Labels */}
            <View style={styles.monthHeaderRow}>
              <View style={{ width: 28 }} />
              {monthLabels.map((m, idx) => (
                <Text
                  key={`${m.monthName}-${idx}`}
                  style={[
                    styles.monthText,
                    { left: m.colIndex * 18 + 28 },
                  ]}
                >
                  {m.monthName}
                </Text>
              ))}
            </View>

            {/* Main Grid: Rows for Day of Week, Cols for Weeks */}
            <View style={styles.heatmapBody}>
              {/* Day Labels Column */}
              <View style={styles.dayLabelsCol}>
                <Text style={styles.dayLabelText}>Mon</Text>
                <Text style={styles.dayLabelText}>Wed</Text>
                <Text style={styles.dayLabelText}>Fri</Text>
              </View>

              {/* Grid Squares */}
              <View style={styles.columnsContainer}>
                {weeks.map((week, wIdx) => (
                  <View key={`week-${wIdx}`} style={styles.weekColumn}>
                    {week.map((day) => {
                      const styleInfo = INTENSITY_COLORS[day.level] || INTENSITY_COLORS[0];
                      const isHigh = day.level === 4;

                      return (
                        <TouchableOpacity
                          key={day.dateKey}
                          onPress={() => handlePressDay(day)}
                          activeOpacity={day.isFuture ? 1 : 0.6}
                          disabled={day.isFuture}
                          style={[
                            styles.square,
                            {
                              backgroundColor: styleInfo.bg,
                              borderColor: day.isToday ? colors.accent : styleInfo.border,
                              borderWidth: day.isToday ? 1.5 : 1,
                            },
                            isHigh && shadows.glow,
                          ]}
                        />
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Legend Footer */}
        <View style={styles.legendRow}>
          <Text style={styles.legendText}>Less</Text>
          <View style={styles.legendSquares}>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <View
                key={`leg-${lvl}`}
                style={[
                  styles.legendSquare,
                  {
                    backgroundColor: INTENSITY_COLORS[lvl].bg,
                    borderColor: INTENSITY_COLORS[lvl].border,
                  },
                ]}
              />
            ))}
          </View>
          <Text style={styles.legendText}>More (Rs 4,000+)</Text>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 20,
    ...shadows.card,
  },
  gradientCard: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  subtext: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  statsBadge: {
    backgroundColor: colors.primary + '25',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary + '40',
  },
  statsBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryLight,
  },
  gridScrollContent: {
    paddingVertical: 4,
  },
  gridWrapper: {
    flexDirection: 'column',
  },
  monthHeaderRow: {
    height: 18,
    position: 'relative',
    marginBottom: 4,
  },
  monthText: {
    position: 'absolute',
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '600',
  },
  heatmapBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  dayLabelsCol: {
    width: 28,
    height: 116,
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  dayLabelText: {
    fontSize: 9,
    color: colors.textMuted,
    fontWeight: '500',
  },
  columnsContainer: {
    flexDirection: 'row',
    gap: 4,
  },
  weekColumn: {
    flexDirection: 'column',
    gap: 4,
  },
  square: {
    width: 14,
    height: 14,
    borderRadius: 3.5,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  legendText: {
    fontSize: 10,
    color: colors.textMuted,
    fontWeight: '500',
  },
  legendSquares: {
    flexDirection: 'row',
    gap: 4,
  },
  legendSquare: {
    width: 11,
    height: 11,
    borderRadius: 3,
    borderWidth: 1,
  },
});
