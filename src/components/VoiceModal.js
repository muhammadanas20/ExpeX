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
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSpring,
  withSequence,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSpeechRecognitionEvent, ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { colors, shadows } from '../constants/colors';
import TroubleshootingModal from './TroubleshootingModal';

function parseExpenseFromText(text) {
  if (!text) return { title: 'Expense', amount: 0, category: 'Other', rawText: '' };
  const lower = text.toLowerCase().trim();

  // 1. Extract amount from numbers
  let amount = null;
  const amountMatch = lower.match(/(\d[\d,]*)\s*(rs|rupees|rupay|rupe|pkr)?/i);
  if (amountMatch) {
    amount = parseFloat(amountMatch[1].replace(/,/g, ''));
  }

  // 2. Extract clean title
  let title = 'Expense';
  if (amountMatch) {
    const after = text.substring(amountMatch.index + amountMatch[0].length).trim();
    const cleanedAfter = after.replace(/^(rs|rupees|rupay|rupe|pkr|ka|ki|ke|ko|for|on|par|in|at)\s*/i, '').trim();
    if (cleanedAfter.length > 0) {
      title = cleanedAfter;
    } else {
      const before = text.substring(0, amountMatch.index).trim();
      const cleanedBefore = before.replace(/(rs|rupees|rupay|rupe|pkr|ka|ki|ke|ko|for|on|par|in|at)\s*$/i, '').trim();
      title = cleanedBefore.length > 0 ? cleanedBefore : 'Expense';
    }
  } else {
    title = text.trim();
  }

  title = title.charAt(0).toUpperCase() + title.slice(1);

  // 3. Match categories
  const categoryKeywords = {
    Food: ['food', 'eat', 'lunch', 'dinner', 'breakfast', 'restaurant', 'pizza', 'burger', 'biryani', 'tea', 'chai', 'coffee', 'kfc', 'cafe', 'khana', 'roti', 'samosa', 'mithai', 'nashta', 'salan', 'juice', 'cold drink', 'water', 'snack'],
    Transport: ['transport', 'fuel', 'petrol', 'diesel', 'cab', 'uber', 'careem', 'indrive', 'taxi', 'bus', 'train', 'auto', 'ride', 'rickshaw', 'rikshaw', 'kiraya', 'fare', 'bike', 'travel'],
    Shopping: ['shopping', 'cloth', 'kapde', 'kapray', 'dress', 'shoe', 'joota', 'gadget', 'mobile', 'watch', 'shirt', 'pant', 'clothes', 'suit', 'buy'],
    Bills: ['bill', 'electricity', 'water', 'gas', 'internet', 'phone', 'utility', 'wifi', 'recharge', 'bijli', 'paani', 'panay', 'load', 'light'],
    Entertainment: ['movie', 'cinema', 'game', 'concert', 'netflix', 'music', 'gaming', 'match', 'film', 'fun', 'party'],
    Health: ['medicine', 'doctor', 'hospital', 'clinic', 'health', 'checkup', 'pharmacy', 'tabs', 'dawa', 'dawae', 'sehat', 'tablet'],
    Education: ['fee', 'fees', 'school', 'college', 'university', 'course', 'book', 'stationery', 'tuition', 'tution', 'copy', 'kitab', 'kitaab', 'pen'],
    Grocery: ['grocery', 'vegetable', 'subzi', 'sabzi', 'fruit', 'phool', 'meat', 'gosht', 'chicken', 'mutton', 'store', 'mart', 'supermarket', 'sauda', 'soda', 'rashan', 'ration', 'milk', 'doodh', 'bread'],
  };

  let category = 'Other';
  for (const [cat, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(k => lower.includes(k))) {
      category = cat;
      break;
    }
  }

  return {
    title: title.length > 35 ? title.substring(0, 35) : title,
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
  const [useRgbTheme, setUseRgbTheme] = useState(true);
  const [showTroubleshoot, setShowTroubleshoot] = useState(false);

  const webRecognitionRef = useRef(null);
  const startTimeoutRef = useRef(null);

  // Gemini Animated RGB Shared Values
  const rotation = useSharedValue(0);
  const volumeLevel = useSharedValue(0.2);
  const pulseScale = useSharedValue(1);

  // Equalizer bar heights
  const bar1 = useSharedValue(8);
  const bar2 = useSharedValue(16);
  const bar3 = useSharedValue(24);
  const bar4 = useSharedValue(12);
  const bar5 = useSharedValue(18);

  useEffect(() => {
    // Start continuous rotation for RGB lighting
    rotation.value = withRepeat(
      withTiming(360, { duration: 5000, easing: Easing.linear }),
      -1,
      false
    );
  }, []);

  // Native Speech Recognition Event Handlers
  useSpeechRecognitionEvent('start', () => {
    setIsListening(true);
    setSpeechStatus('Listening... Speak your expense');
    if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
  });

  useSpeechRecognitionEvent('speechstart', () => {
    setSpeechStatus('Speaking detected... Listening');
  });

  useSpeechRecognitionEvent('volumechange', (event) => {
    const rawVal = event?.value ?? 0;
    // Normalize volume to 0.1 - 1.0 range
    const norm = Math.min(Math.max((rawVal + 20) / 30, 0.1), 1.0);
    volumeLevel.value = withSpring(norm, { damping: 10, stiffness: 120 });

    // Dynamic wave animation for equalizer bars
    bar1.value = withSpring(8 + norm * 24, { damping: 8 });
    bar2.value = withSpring(14 + norm * 34, { damping: 6 });
    bar3.value = withSpring(20 + norm * 40, { damping: 5 });
    bar4.value = withSpring(12 + norm * 30, { damping: 7 });
    bar5.value = withSpring(16 + norm * 26, { damping: 8 });
  });

  useSpeechRecognitionEvent('result', (event) => {
    const transcript = event.results?.[0]?.transcript;
    if (transcript) {
      setManualText(transcript);
      setSpeechStatus(`Heard: "${transcript}"`);
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    console.log('Speech recognition error event:', event?.error, event?.message);
    setIsListening(false);
    if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);

    if (event?.error === 'no-match') {
      setSpeechStatus('Could not hear clearly. Tap mic to try again.');
    } else if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
      setSpeechStatus('Mic permission missing. Tap "?" icon to fix.');
    } else {
      setSpeechStatus('Tap mic to speak or type expense below');
    }
  });

  useSpeechRecognitionEvent('end', () => {
    setIsListening(false);
    if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
  });

  useEffect(() => {
    if (visible) {
      setStep('listening');
      setManualText('');
      setParsedExpense(null);
      setSpeechStatus('Initializing voice listener...');

      // Delay start by 250ms so modal entrance animation doesn't lag
      const timer = setTimeout(() => {
        startVoiceRecognition();
      }, 250);

      return () => clearTimeout(timer);
    } else {
      stopVoiceRecognition();
    }
  }, [visible]);

  const startVoiceRecognition = async () => {
    stopVoiceRecognition();

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) {}

    setIsListening(true);
    setSpeechStatus('Listening... Speak now (e.g. "500 rs biryani")');

    // Watchdog safety timeout (3.5 sec) to prevent hanging if native engine fails
    if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);
    startTimeoutRef.current = setTimeout(() => {
      if (isListening && !manualText) {
        setSpeechStatus('Listening active. Speak now or tap mic to restart.');
      }
    }, 3500);

    // 1. Check Native Expo Speech Recognition
    if (ExpoSpeechRecognitionModule) {
      try {
        const isAvailable = await ExpoSpeechRecognitionModule.isRecognitionAvailable().catch(() => false);
        if (isAvailable) {
          const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => ({ granted: false }));
          if (perm.granted) {
            try {
              await ExpoSpeechRecognitionModule.start({
                lang: 'en-US',
                interimResults: true,
                maxAlternatives: 1,
                addsPunctuation: false,
              });
              return;
            } catch (startErr) {
              // Try fallback without specifying language
              try {
                await ExpoSpeechRecognitionModule.start({
                  interimResults: true,
                });
                return;
              } catch (fallbackErr) {
                console.log('ExpoSpeechRecognitionModule start fallback error:', fallbackErr);
              }
            }
          } else {
            setIsListening(false);
            setSpeechStatus('Microphone permission required. Tap "?" for help.');
            return;
          }
        }
      } catch (nativeErr) {
        console.log('Native speech recognition check error:', nativeErr);
      }
    }

    // 2. Fallback to Web Speech API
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

          rec.onerror = (err) => {
            console.log('Web speech error:', err);
            setIsListening(false);
            setSpeechStatus('Speak or type your expense below');
          };

          rec.onend = () => {
            setIsListening(false);
          };

          rec.start();
          webRecognitionRef.current = rec;
          return;
        } catch (webErr) {
          console.log('Web speech start error:', webErr);
        }
      }
    }

    // If native speech engine isn't available
    setIsListening(false);
    setSpeechStatus('Type your expense (e.g. "500 rupees biryani")');
  };

  const stopVoiceRecognition = () => {
    setIsListening(false);
    if (startTimeoutRef.current) clearTimeout(startTimeoutRef.current);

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
      setSpeechStatus('Stopped listening. Tap mic to speak again.');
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

  // Gemini Animated RGB Border Style
  const animatedRgbStyle = useAnimatedStyle(() => {
    return {
      transform: [{ rotate: `${rotation.value}deg` }],
      opacity: isListening ? interpolate(volumeLevel.value, [0.1, 1], [0.8, 1]) : 0.3,
    };
  });

  const animatedEqualizer1 = useAnimatedStyle(() => ({ height: bar1.value }));
  const animatedEqualizer2 = useAnimatedStyle(() => ({ height: bar2.value }));
  const animatedEqualizer3 = useAnimatedStyle(() => ({ height: bar3.value }));
  const animatedEqualizer4 = useAnimatedStyle(() => ({ height: bar4.value }));
  const animatedEqualizer5 = useAnimatedStyle(() => ({ height: bar5.value }));

  // Color palettes
  const rgbGradientColors = ['#00F5D4', '#7C3AED', '#EC4899', '#3B82F6', '#F59E0B', '#06D6A0', '#00F5D4'];
  const themeGradientColors = [colors.primary, colors.secondary, colors.accent, colors.primaryLight, colors.primary];

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <View style={styles.overlay}>
          <Animated.View entering={FadeIn.duration(200)} style={styles.container}>

            {/* Gemini Dynamic RGB Lighting Border Container */}
            <View style={styles.rgbBorderWrapper}>
              <Animated.View style={[styles.rgbGradientBackground, animatedRgbStyle]}>
                <LinearGradient
                  colors={useRgbTheme ? rgbGradientColors : themeGradientColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.fullGradient}
                />
              </Animated.View>

              {/* Inner Card */}
              <LinearGradient
                colors={[colors.bgCard, colors.bgLight]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.cardGradient}
              >
                {/* Header Toolbar */}
                <View style={styles.topToolbar}>
                  <TouchableOpacity
                    style={styles.rgbToggleBtn}
                    onPress={() => setUseRgbTheme(!useRgbTheme)}
                  >
                    <Ionicons
                      name="color-palette"
                      size={15}
                      color={useRgbTheme ? '#00F5D4' : colors.primaryLight}
                    />
                    <Text style={[styles.rgbToggleText, { color: useRgbTheme ? '#00F5D4' : colors.primaryLight }]}>
                      {useRgbTheme ? 'Gemini RGB' : 'App Theme'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.helpBtn}
                    onPress={() => setShowTroubleshoot(true)}
                  >
                    <Ionicons name="help-circle-outline" size={20} color={colors.textSecondary} />
                    <Text style={styles.helpText}>Fix Mic</Text>
                  </TouchableOpacity>
                </View>

                {step === 'listening' && (
                  <View style={styles.content}>
                    {/* Gemini Glowing Mic Button */}
                    <TouchableOpacity activeOpacity={0.8} onPress={toggleListening} style={styles.micTouchable}>
                      <View style={styles.micOuterCircle}>
                        <Animated.View style={[styles.micRgbGlow, animatedRgbStyle]}>
                          <LinearGradient
                            colors={useRgbTheme ? rgbGradientColors : themeGradientColors}
                            style={styles.fullGradient}
                          />
                        </Animated.View>
                        <LinearGradient
                          colors={isListening ? [colors.primary, colors.primaryDark] : ['#374151', '#1F2937']}
                          style={styles.micInnerGradient}
                        >
                          <Ionicons name={isListening ? "mic" : "mic-outline"} size={34} color="#fff" />
                        </LinearGradient>
                      </View>
                    </TouchableOpacity>

                    {/* Gemini Audio Equalizer / Waveform */}
                    {isListening && (
                      <View style={styles.equalizerContainer}>
                        <Animated.View style={[styles.eqBar, animatedEqualizer1, { backgroundColor: useRgbTheme ? '#00F5D4' : colors.primaryLight }]} />
                        <Animated.View style={[styles.eqBar, animatedEqualizer2, { backgroundColor: useRgbTheme ? '#7C3AED' : colors.secondary }]} />
                        <Animated.View style={[styles.eqBar, animatedEqualizer3, { backgroundColor: useRgbTheme ? '#EC4899' : colors.accent }]} />
                        <Animated.View style={[styles.eqBar, animatedEqualizer4, { backgroundColor: useRgbTheme ? '#3B82F6' : colors.primaryLight }]} />
                        <Animated.View style={[styles.eqBar, animatedEqualizer5, { backgroundColor: useRgbTheme ? '#F59E0B' : colors.secondary }]} />
                      </View>
                    )}

                    <Text style={styles.statusTitle}>
                      {isListening ? 'Gemini Voice Listening...' : 'Voice Expense Tracker'}
                    </Text>
                    <Text style={styles.hint}>{speechStatus}</Text>

                    {/* Speech / Text Input */}
                    <TextInput
                      style={styles.textInput}
                      placeholder='e.g. "500 rs biryani" or "1200 petrol"'
                      placeholderTextColor={colors.textMuted}
                      value={manualText}
                      onChangeText={setManualText}
                    />

                    {/* Action Buttons */}
                    <View style={styles.confirmActions}>
                      <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                        <Text style={styles.cancelText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.addBtn} onPress={handleSubmit}>
                        <LinearGradient
                          colors={useRgbTheme ? ['#7C3AED', '#EC4899'] : [colors.primary, colors.primaryDark]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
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
                      <Ionicons name="checkmark-circle" size={54} color={colors.secondary} />
                    </Animated.View>
                    <Text style={styles.confirmTitle}>Confirm Parsed Expense</Text>

                    <Animated.View entering={BounceIn.springify()} style={styles.parsedCard}>
                      <View style={styles.parsedRow}>
                        <Text style={styles.parsedLabel}>Expense Title</Text>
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
                        <Text style={styles.cancelText}>Re-speak</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.addBtn} onPress={confirmExpense}>
                        <LinearGradient
                          colors={[colors.secondary, '#059669']}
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
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* Embedded Settings & Mic Troubleshooting Guide Modal */}
      <TroubleshootingModal
        visible={showTroubleshoot}
        onClose={() => setShowTroubleshoot(false)}
      />
    </>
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
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  container: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 26,
  },
  rgbBorderWrapper: {
    width: '100%',
    borderRadius: 26,
    padding: 2.5,
    overflow: 'hidden',
    position: 'relative',
    ...shadows.glow,
  },
  rgbGradientBackground: {
    position: 'absolute',
    top: '-100%',
    left: '-100%',
    right: '-100%',
    bottom: '-100%',
    width: '300%',
    height: '300%',
  },
  fullGradient: {
    flex: 1,
  },
  cardGradient: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: colors.bgCard,
  },
  topToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  rgbToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.bgLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rgbToggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  helpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bgLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  helpText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  content: {
    alignItems: 'center',
    gap: 12,
  },
  micTouchable: {
    marginTop: 4,
  },
  micOuterCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
    padding: 3,
    ...shadows.glow,
  },
  micRgbGlow: {
    position: 'absolute',
    width: '250%',
    height: '250%',
  },
  micInnerGradient: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
  },
  equalizerContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 5,
    height: 44,
    marginVertical: 4,
  },
  eqBar: {
    width: 5,
    borderRadius: 3,
  },
  statusTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  confirmTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
  },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 10,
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
    backgroundColor: colors.bgLight,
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
