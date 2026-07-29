import React from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadows } from '../constants/colors';
import ExpenseCard from './ExpenseCard';
import EmptyState from './EmptyState';

export default function DayDetailsModal({
  visible,
  dayData,
  onClose,
  onEditExpense,
  onDeleteExpense,
}) {
  if (!dayData) return null;

  const { dateFormatted, totalAmount, count, items = [] } = dayData;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <Animated.View
          entering={SlideInDown.duration(300).springify().damping(18)}
          style={styles.container}
        >
          <View style={styles.cardWrapper}>
            <LinearGradient
              colors={[colors.bgCard, colors.bgLight]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.card}
            >
              {/* Header Bar */}
              <View style={styles.header}>
                <View style={styles.headerTitleGroup}>
                  <View style={styles.dateIconBadge}>
                    <Ionicons name="calendar" size={18} color={colors.primaryLight} />
                  </View>
                  <View>
                    <Text style={styles.dateTitle}>{dateFormatted}</Text>
                    <Text style={styles.entriesSubtitle}>
                      {count} {count === 1 ? 'entry' : 'entries'} recorded
                    </Text>
                  </View>
                </View>

                <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                  <Ionicons name="close" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              {/* Total Amount Badge */}
              <View style={styles.totalContainer}>
                <LinearGradient
                  colors={[colors.primary + '20', colors.bgCardLight]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.totalGradient}
                >
                  <Text style={styles.totalLabel}>Daily Spent</Text>
                  <Text style={styles.totalValue}>
                    Rs {totalAmount.toLocaleString('en-PK')}
                  </Text>
                </LinearGradient>
              </View>

              {/* Expenses List */}
              <ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.scrollList}
                contentContainerStyle={styles.scrollContent}
              >
                {items.length === 0 ? (
                  <EmptyState
                    icon="receipt-outline"
                    title="No expenses on this day"
                    subtitle="No expenditure recorded for this specific date"
                  />
                ) : (
                  items.map((item, index) => (
                    <ExpenseCard
                      key={item.id || index}
                      item={item}
                      index={index}
                      onPress={(expense) => {
                        onClose();
                        if (onEditExpense) onEditExpense(expense);
                      }}
                      onDelete={(expense) => {
                        if (onDeleteExpense) onDeleteExpense(expense);
                      }}
                    />
                  ))
                )}
              </ScrollView>
            </LinearGradient>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  container: {
    width: '100%',
    maxHeight: '80%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  cardWrapper: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    ...shadows.glow,
  },
  card: {
    padding: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary + '40',
  },
  dateTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  entriesSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.bgLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  totalContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  totalGradient: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.accent,
  },
  scrollList: {
    maxHeight: 380,
  },
  scrollContent: {
    paddingBottom: 20,
  },
});
