import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  Platform,
} from 'react-native';
import Animated, {
  FadeIn,
  BounceIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSpeechRecognitionEvent, ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { colors, shadows } from '../constants/colors';

function parseExpenseFromText(text) {
  if (!text) return { title: 'Expense', amount: 0, category: 'Other', rawText: '' };
  const lower = text.toLowerCase().trim();

  // Extract digits for amount
  const amountMatch = lower.match(/(\d[\d,]*)\s*(rs|rupees|rupay|rupe|pkr)?/i);
  const amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : null;

  let title = 'Expense';
  if (amountMatch) {
    const after = text.substring(amountMatch.index + amountMatch[0].length).trim();
    const cleaned = after.replace(/^(rs|rupees|rupay|rupe|pkr|ka|ki|ke|ko|for|on|par)\s*/i, '').trim();
    if (cleaned.length > 0) {
      title = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    } else {
      const before = text.substring(0, amountMatch.index).trim();
      const cleanedBefore = before.replace(/(rs|rupees|rupay|rupe|pkr|ka|ki|ke|ko|for|on|par)\s*$/i, '').trim();
      title = cleanedBefore.length > 0 ? cleanedBefore : 'Expense';
      title = title.charAt(0).toUpperCase() + title.slice(1);
    }
  } else {
    title = text.trim().charAt(0).toUpperCase() + text.trim().slice(1);
  }

  // Urdu, Hindi, Roman Urdu, and English Category Keywords
  const categoryKeywords = {
    Food: [
      'food', 'eat', 'lunch', 'dinner', 'breakfast', 'restaurant', 'pizza', 'burger',
      'biryani', 'tea', 'chai', 'coffee', 'kfc', 'cafe', 'khana', 'roti', 'samosa',
      'mithai', 'nashta', 'salan', 'juice', 'cold drink', 'water'
    ],
    Transport: [
      'transport', 'fuel', 'petrol', 'diesel', 'cab', 'uber', 'careem', 'indrive',
      'taxi', 'bus', 'train', 'auto', 'ride', 'rickshaw', 'rikshaw', 'kiraya', 'fare', 'bik'
    ],
    Shopping: [
      'shopping', 'cloth', 'kapde', 'kapray', 'dress', 'shoe', 'joota', 'gadget',
      'mobile', 'watch', 'shirt', 'pant', 'clothes', 'suit'
    ],
    Bills: [
      'bill', 'electricity', 'water', 'gas', 'internet', 'phone', 'utility', 'wifi',
      'recharge', 'bijli', 'paani', 'panay', 'load'
    ],
    Entertainment: [
      'movie', 'cinema', 'game', 'concert', 'netflix', 'music', 'gaming', 'match', 'film', 'fun'
    ],
    Health: [
      'medicine', 'doctor', 'hospital', 'clinic', 'health', 'checkup', 'pharmacy',
      'tabs', 'dawa', 'dawae', 'sehat', 'tablet'
    ],
    Education: [
      'fee', 'fees', 'school', 'college', 'university', 'course', 'book', 'stationery',
      'tuition', 'tution', 'copy', 'kitab', 'kitaab', 'pen'
    ],
    Grocery: [
      'grocery', 'vegetable', 'subzi', 'sabzi', 'fruit', 'phool', 'meat', 'gosht',
      'chicken', 'mutton', 'store', 'mart', 'supermarket', 'sauda', 'soda', 'rashan', 'ration'
    ],
  };

  let category = 'Other';
  for (const [cat, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(k => lower.includes(k))) {
      category = cat;
      break;
    }
  }

  return {
    title: title.length > 40 ? title.substring(0, 40) : title,
    amount: amount || 0,
    category,
    rawText: text,
  };
}

export default function VoiceModal({ visible, onClose, onExpenseParsed }) {
  const [manualText, setManualText] = useState('');
  const [parsedExpense, setParsedExpense] = useState(null);
  const [step, setStep] = useState('listening'); // 'listening' | 'confirm'
  const [isListening, setIsListening] = useState(false);
  const [speechStatus, setSpeechStatus] = useState('Tap mic to speak your expense');

  const webRecognitionRef = useRef(null);

  // Native Speech Event Listeners
  useSpeechRecognitionEvent('start', () => {
    setIsListening(true);
    setSpeechStatus('Listening... Speak your expense');
  });

  useSpeechRecognitionEvent('result', (event) => {
    const transcript = event.results?.[0]?.transcript;
    if (transcript) {
      setManualText(transcript);
      setSpeechStatus(`Heard: "${transcript}"`);
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    console.log('Speech recognition error:', event?.error, event?.message);
    setIsListening(false);
    if (event?.error === 'no-match') {
      setSpeechStatus('Could not hear clearly. Tap mic to try again.');
    } else if (event?.error === 'not-allowed') {
      setSpeechStatus('Microphone permission required. Tap mic or type below.');
    } else {
      setSpeechStatus('Tap mic to speak or type expense below');
    }
  });

  useSpeechRecognitionEvent('end', () => {
    setIsListening(false);
  });

  useEffect(() => {
    if (visible) {
      setStep('listening');
      setManualText('');
      setParsedExpense(null);
      setSpeechStatus('Tap mic to speak (e.g. "500 rs biryani")');
      startVoiceRecognition();
    } else {
      stopVoiceRecognition();
    }

    return () => {
      stopVoiceRecognition();
    };
  }, [visible]);

  const startVoiceRecognition = async () => {
    setIsListening(true);
    setSpeechStatus('Listening... Speak now');

    // 1. Native Expo Speech Recognition
    if (ExpoSpeechRecognitionModule) {
      try {
        const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => ({ granted: false }));
        if (perm.granted) {
          try {
            await ExpoSpeechRecognitionModule.start({
              lang: 'en-US',
              interimResults: true,
              maxAlternatives: 1,
            });
            return;
          } catch (e1) {
            // Fallback without lang parameter if locale is different
            await ExpoSpeechRecognitionModule.start({
              interimResults: true,
            }).catch(() => {});
            return;
          }
        } else {
          setIsListening(false);
          setSpeechStatus('Microphone permission denied. Type below.');
          return;
        }
      } catch (e) {
        console.log('Native speech recognition start error:', e);
        setIsListening(false);
      }
    }

    // 2. Web Speech API (Browser)
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        try {
          const rec = new SpeechRecognition();
          rec.continuous = false;
          rec.interimResults = true;

          rec.onresult = (event) => {
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              transcript += event.results[i][0].transcript;
            }
            if (transcript) {
              setManualText(transcript);
              setSpeechStatus(`Heard: "${transcript}"`);
            }
          };

          rec.onerror = () => {
            setIsListening(false);
            setSpeechStatus('Speak or type your expense below');
          };

          rec.onend = () => {
            setIsListening(false);
          };

          rec.start();
          webRecognitionRef.current = rec;
          return;
        } catch (e) {}
      }
    }

    setIsListening(false);
    setSpeechStatus('Type your expense (e.g. "500 rupees biryani")');
  };

  const stopVoiceRecognition = () => {
    setIsListening(false);

    if (ExpoSpeechRecognitionModule) {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch (e) {}
    }

    if (webRecognitionRef.current) {
      try {
        webRecognitionRef.current.stop();
      } catch (e) {}
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopVoiceRecognition();
      setSpeechStatus('Stopped listening. Tap mic or type below.');
    } else {
      startVoiceRecognition();
    }
  };

  const handleSubmit = () => {
    const text = manualText.trim();
    if (!text) {
      Alert.alert('Empty Input', 'Please speak or type your expense (e.g. "500 rupees biryani" or "1200 petrol").');
      return;
    }
    stopVoiceRecognition();
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {}
    const parsed = parseExpenseFromText(text);
    setParsedExpense(parsed);
    setStep('confirm');
  };

  const confirmExpense = () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {}
    if (parsedExpense) {
      onExpenseParsed(parsedExpense);
    }
    onClose();
  };

  const restart = () => {
    setStep('listening');
    setManualText('');
    setParsedExpense(null);
    startVoiceRecognition();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Animated.View entering={FadeIn.duration(200)} style={styles.container}>
          <LinearGradient
            colors={[colors.bgCard, colors.bgLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.gradient}
          >
            {step === 'listening' && (
              <View style={styles.content}>
                <TouchableOpacity activeOpacity={0.8} onPress={toggleListening} style={styles.micCircle}>
                  <LinearGradient
                    colors={isListening ? [colors.primary, colors.primaryDark] : ['#4B5563', '#374151']}
                    style={styles.micGradient}
                  >
                    <Ionicons name={isListening ? "mic" : "mic-outline"} size={32} color="#fff" />
                  </LinearGradient>
                </TouchableOpacity>

                <Text style={styles.statusTitle}>
                  {isListening ? 'Listening...' : 'Voice Expense'}
                </Text>
                <Text style={styles.hint}>{speechStatus}</Text>

                <TextInput
                  style={styles.textInput}
                  placeholder='e.g. "500 rupay biryani" or "1200 petrol"'
                  placeholderTextColor={colors.textMuted}
                  value={manualText}
                  onChangeText={setManualText}
                />

                <View style={styles.confirmActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                    <Text style={styles.cancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.addBtn} onPress={handleSubmit}>
                    <LinearGradient
                      colors={[colors.primary, colors.primaryDark]}
                      style={styles.addBtnGrad}
                    >
                      <Ionicons name="flash" size={18} color="#fff" />
                      <Text style={styles.addText}>Parse Expense</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {step === 'confirm' && parsedExpense && (
              <View style={styles.content}>
                <Animated.View entering={BounceIn.springify().damping(12)}>
                  <Ionicons name="checkmark-circle" size={50} color={colors.secondary} />
                </Animated.View>
                <Text style={styles.confirmTitle}>Confirm Expense</Text>

                <Animated.View entering={BounceIn.springify()} style={styles.parsedCard}>
                  <View style={styles.parsedRow}>
                    <Text style={styles.parsedLabel}>Title</Text>
                    <Text style={styles.parsedValue}>{parsedExpense.title}</Text>
                  </View>
                  <View style={styles.parsedRow}>
                    <Text style={styles.parsedLabel}>Amount</Text>
                    <Text style={styles.parsedAmount}>
                      Rs {parsedExpense.amount.toLocaleString('en-PK')}
                    </Text>
                  </View>
                  <View style={styles.parsedRow}>
                    <Text style={styles.parsedLabel}>Category</Text>
                    <View style={[styles.categoryBadge, { backgroundColor: getCategoryColor(parsedExpense.category) + '25' }]}>
                      <Text style={[styles.categoryText, { color: getCategoryColor(parsedExpense.category) }]}>
                        {parsedExpense.category}
                      </Text>
                    </View>
                  </View>
                </Animated.View>

                <View style={styles.confirmActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={restart}>
                    <Ionicons name="create-outline" size={16} color={colors.textSecondary} />
                    <Text style={styles.cancelText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.addBtn} onPress={confirmExpense}>
                    <LinearGradient
                      colors={[colors.primary, colors.primaryDark]}
                      style={styles.addBtnGrad}
                    >
                      <Ionicons name="wallet" size={18} color="#fff" />
                      <Text style={styles.addText}>Save Expense</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

function getCategoryColor(category) {
  const colorsMap = {
    Food: '#FB8B24', Transport: '#3B82F6', Shopping: '#EC4899',
    Bills: '#8B5CF6', Entertainment: '#06D6A0', Health: '#EF4444',
    Education: '#F59E0B', Grocery: '#10B981', Salary: '#22C55E',
  };
  return colorsMap[category] || '#6B7280';
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  container: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    overflow: 'hidden',
    ...shadows.glow,
  },
  gradient: {
    padding: 22,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: 24,
  },
  content: {
    alignItems: 'center',
    gap: 14,
  },
  micCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    overflow: 'hidden',
    ...shadows.glow,
  },
  micGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
  textInput: {
    width: '100%',
    backgroundColor: colors.bgLight,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  parsedCard: {
    width: '100%',
    backgroundColor: colors.bgLight,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  parsedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  parsedLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  parsedValue: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  parsedAmount: {
    fontSize: 17,
    color: colors.danger,
    fontWeight: '800',
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryText: {
    fontWeight: '600',
    fontSize: 12,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
    width: '100%',
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelText: {
    color: colors.textSecondary,
    fontWeight: '600',
    fontSize: 14,
  },
  addBtn: {
    flex: 1.4,
    borderRadius: 12,
    overflow: 'hidden',
  },
  addBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  addText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
});
