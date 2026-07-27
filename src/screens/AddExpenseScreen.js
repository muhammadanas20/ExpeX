import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadows } from '../constants/colors';
import { addExpense, updateExpense } from '../utils/storage';

const categories = [
  { name: 'Food', icon: 'fast-food' },
  { name: 'Transport', icon: 'car' },
  { name: 'Shopping', icon: 'cart' },
  { name: 'Bills', icon: 'receipt' },
  { name: 'Entertainment', icon: 'film' },
  { name: 'Health', icon: 'medkit' },
  { name: 'Education', icon: 'book' },
  { name: 'Grocery', icon: 'basket' },
  { name: 'Salary', icon: 'wallet' },
  { name: 'Other', icon: 'ellipse' },
];

export default function AddExpenseScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const editExpense = route.params?.expense;
  const [title, setTitle] = useState(editExpense?.title || '');
  const [amount, setAmount] = useState(editExpense?.amount?.toString() || '');
  const [category, setCategory] = useState(editExpense?.category || 'Other');
  const [note, setNote] = useState(editExpense?.note || '');
  const [saving, setSaving] = useState(false);

  const isEditing = !!editExpense;

  const handleSave = async () => {
    if (!title.trim()) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch (e) {}
      Alert.alert('Missing Title', 'Please enter an expense title');
      return;
    }
    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch (e) {}
      Alert.alert('Invalid Amount', 'Please enter a valid amount greater than 0');
      return;
    }

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {}
    setSaving(true);

    try {
      if (isEditing) {
        await updateExpense(editExpense.id, {
          title: title.trim(),
          amount: parseFloat(amount),
          category,
          note: note.trim(),
        });
      } else {
        await addExpense({
          title: title.trim(),
          amount: parseFloat(amount),
          category,
          note: note.trim(),
        });
      }
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', 'Failed to save expense');
    }
    setSaving(false);
  };

  const paddingTop = Math.max(insets.top + 10, 44);
  const paddingBottom = Math.max(insets.bottom + 20, 30);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <LinearGradient colors={[colors.bg, colors.bgLight]} style={styles.gradientBg}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom }}>
          <Animated.View
            entering={FadeInDown.duration(400).springify().damping(15)}
            style={[styles.header, { paddingTop }]}
          >
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {isEditing ? 'Edit Expense' : 'Add Expense'}
            </Text>
            <View style={{ width: 40 }} />
          </Animated.View>

          <Animated.View
            entering={FadeInUp.delay(100).springify().damping(15)}
            style={styles.inputGroup}
          >
            <Text style={styles.label}>Title</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="text" size={18} color={colors.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="e.g. Lunch at restaurant"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />
            </View>
          </Animated.View>

          <Animated.View
            entering={FadeInUp.delay(150).springify().damping(15)}
            style={styles.inputGroup}
          >
            <Text style={styles.label}>Amount (PKR)</Text>
            <View style={styles.inputContainer}>
              <Text style={styles.pkrPrefix}>Rs</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
              />
            </View>
          </Animated.View>

          <Animated.View
            entering={FadeInUp.delay(200).springify().damping(15)}
            style={styles.inputGroup}
          >
            <Text style={styles.label}>Category</Text>
            <View style={styles.categoryGrid}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.name}
                  onPress={() => {
                    try {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    } catch (e) {}
                    setCategory(cat.name);
                  }}
                  style={[
                    styles.categoryItem,
                    category === cat.name && styles.categoryActive,
                  ]}
                >
                  <Ionicons
                    name={cat.icon}
                    size={20}
                    color={category === cat.name ? colors.primaryLight : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.categoryName,
                      category === cat.name && styles.categoryNameActive,
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          <Animated.View
            entering={FadeInUp.delay(250).springify().damping(15)}
            style={styles.inputGroup}
          >
            <Text style={styles.label}>Note (Optional)</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="document-text" size={18} color={colors.textMuted} />
              <TextInput
                style={[styles.input, { minHeight: 40 }]}
                placeholder="Add notes..."
                placeholderTextColor={colors.textMuted}
                value={note}
                onChangeText={setNote}
                multiline
              />
            </View>
          </Animated.View>

          <Animated.View
            entering={FadeInUp.delay(300).springify().damping(15)}
            style={styles.saveContainer}
          >
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={styles.saveBtn}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={[colors.primary, colors.primaryDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveGrad}
              >
                <Ionicons
                  name={isEditing ? 'create-outline' : 'add-circle-outline'}
                  size={20}
                  color="#fff"
                />
                <Text style={styles.saveText}>
                  {saving ? 'Saving...' : isEditing ? 'Update Expense' : 'Add Expense'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradientBg: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  inputGroup: {
    marginHorizontal: 20,
    marginBottom: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 6,
    letterSpacing: 0.3,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: 12,
  },
  pkrPrefix: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryLight,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '18',
  },
  categoryName: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '500',
  },
  categoryNameActive: {
    color: colors.primaryLight,
    fontWeight: '600',
  },
  saveContainer: {
    marginHorizontal: 20,
    marginTop: 8,
  },
  saveBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    ...shadows.glow,
  },
  saveGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  saveText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
