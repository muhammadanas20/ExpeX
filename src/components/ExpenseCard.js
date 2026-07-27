import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft, Layout } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, shadows } from '../constants/colors';

const categoryIcons = {
  Food: 'fast-food',
  Transport: 'car',
  Shopping: 'cart',
  Bills: 'receipt',
  Entertainment: 'film',
  Health: 'medkit',
  Education: 'book',
  Grocery: 'basket',
  Salary: 'wallet',
  Other: 'ellipse',
};

const categoryColors = {
  Food: '#FB8B24',
  Transport: '#3B82F6',
  Shopping: '#EC4899',
  Bills: '#8B5CF6',
  Entertainment: '#06D6A0',
  Health: '#EF4444',
  Education: '#F59E0B',
  Grocery: '#10B981',
  Salary: '#22C55E',
  Other: '#6B7280',
};

export default function ExpenseCard({ item, index = 0, onPress, onDelete }) {
  const dateObj = item?.date ? new Date(item.date) : new Date();
  const isValidDate = !isNaN(dateObj.getTime());
  
  const formattedDate = isValidDate
    ? dateObj.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })
    : '';
  const formattedTime = isValidDate
    ? dateObj.toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })
    : '';

  const cat = item?.category || 'Other';
  const icon = categoryIcons[cat] || 'ellipse';
  const catColor = categoryColors[cat] || '#6B7280';
  const amountStr = (parseFloat(item?.amount) || 0).toLocaleString('en-PK');

  return (
    <Animated.View
      entering={FadeInRight.delay(Math.min(index * 60, 400)).springify().damping(15)}
      exiting={FadeOutLeft.springify().damping(15)}
      layout={Layout.springify().damping(15)}
    >
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onPress?.(item)}
        style={styles.card}
      >
        <LinearGradient
          colors={[colors.bgCard, colors.bgCardLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          <View style={[styles.iconContainer, { backgroundColor: catColor + '20' }]}>
            <Ionicons name={icon} size={22} color={catColor} />
          </View>

          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={1}>{item?.title || 'Expense'}</Text>
            <View style={styles.meta}>
              <View style={[styles.categoryBadge, { backgroundColor: catColor + '20' }]}>
                <Text style={[styles.categoryText, { color: catColor }]}>{cat}</Text>
              </View>
              {formattedDate ? (
                <Text style={styles.date}>{formattedDate} • {formattedTime}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.rightSection}>
            <Text style={styles.amount}>Rs {amountStr}</Text>
            <TouchableOpacity
              onPress={(e) => {
                e?.stopPropagation?.();
                onDelete?.(item);
              }}
              style={styles.deleteBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="trash-outline" size={15} color={colors.danger} />
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 16,
    ...shadows.card,
  },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  categoryBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '600',
  },
  date: {
    fontSize: 11,
    color: colors.textMuted,
  },
  rightSection: {
    alignItems: 'flex-end',
    gap: 6,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
  },
  deleteBtn: {
    padding: 5,
    borderRadius: 8,
    backgroundColor: colors.danger + '15',
  },
});
