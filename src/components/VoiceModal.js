import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
  Platform,
  ScrollView,
} from 'react-native';
import Animated, {
  FadeIn,
  BounceIn,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSpeechRecognitionEvent, ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { colors, shadows } from '../constants/colors';
import TroubleshootingModal from './TroubleshootingModal';

// ---------- Supported Languages ----------
const SUPPORTED_LANGS = [
  { code: 'en-US', label: 'English', short: 'EN', flag: '🇺🇸' },
  { code: 'en-PK', label: 'English PK', short: 'EN-PK', flag: '🇵🇰' },
  { code: 'ur-PK', label: 'اردو', short: 'UR', flag: '🇵🇰' },
  { code: 'hi-IN', label: 'हिन्दी', short: 'HI', flag: '🇮🇳' },
];

// ---------- Word to Number Maps ----------
const EN_NUMBERS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  hundred: 100, thousand: 1000,
};
const UR_ROMAN_NUMBERS = {
  ek: 1, aik:1, do:2, teen:3, tin:3, char:4, chaar:4, paanch:5, panch:5,
  che:6, chey:6, chay:6, saat:7, sat:7, aath:8, ath:8, nau:9, no:9,
  das:10, bees:20, bees:20, tees:30, chalees:40, pachaas:50, pachaas:50, pachas:50,
  saath:60, sattar:70, assi:80, nabbe:90,
  sau:100, so:100, hazar:1000, hazaar:1000,
};

const ALL_WORD_NUMS = { ...EN_NUMBERS, ...UR_ROMAN_NUMBERS };

function parseWordsToNumber(text) {
  const tokens = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  let total = 0;
  let current = 0;
  let found = false;
  for (const t of tokens) {
    const v = ALL_WORD_NUMS[t];
    if (v === undefined) continue;
    found = true;
    if (v < 100) {
      current += v;
    } else if (v === 100) {
      if (current === 0) current = 1;
      current *= 100;
    } else if (v === 1000) {
      if (current === 0) current = 1;
      current *= 1000;
      total += current;
      current = 0;
    }
  }
  total += current;
  return found && total > 0 ? total : null;
}

function parseExpenseFromText(text) {
  if (!text) return { title: 'Expense', amount: 0, category: 'Other', rawText: '' };
  const lower = text.toLowerCase().trim();
  const rawLower = lower;

  // 1. Extract amount - numeric first
  let amount = null;
  let amountMatchStr = null;
  const amountRegex = /(\d[\d,]*\.?\d*)\s*(rs|rupees|rupay|rupe|rupaye|ruppe|pkr|\$)?/i;
  const m = lower.match(amountRegex);
  if (m) {
    const num = parseFloat(m[1].replace(/,/g, ''));
    if (!isNaN(num) && num > 0) {
      amount = num;
      amountMatchStr = m[0];
    }
  }

  // fallback to word numbers
  if (amount === null) {
    const wordsNum = parseWordsToNumber(lower);
    if (wordsNum) amount = wordsNum;
  }

  // 2. Extract title: remove amount substring and currency words
  let title = text.trim();
  if (amountMatchStr) {
    const idx = lower.indexOf(amountMatchStr.toLowerCase());
    if (idx !== -1) {
      const before = text.substring(0, idx).trim();
      const after = text.substring(idx + amountMatchStr.length).trim();
      const cleanedAfter = after.replace(/^(rs|rupees|rupay|rupe|rupaye|pkr|ka|ki|ke|ko|for|on|par|in|at|my|mera|meri)\s*/i, '').trim();
      if (cleanedAfter.length > 2) title = cleanedAfter;
      else {
        const cleanedBefore = before.replace(/(rs|rupees|rupay|rupe|rupaye|pkr|ka|ki|ke|ko|for|on|par|in|at|my|mera|meri)\s*$/i, '').trim();
        if (cleanedBefore.length > 0) title = cleanedBefore;
      }
    }
  } else if (amount !== null) {
    // if amount came from words, try to remove those words from title
    let tmp = title;
    Object.keys(ALL_WORD_NUMS).forEach(w => {
      const re = new RegExp(`\\b${w}\\b`, 'gi');
      tmp = tmp.replace(re, '');
    });
    tmp = tmp.replace(/\b(rs|rupees|rupay|pkr)\b/gi, '').trim().replace(/\s+/g, ' ');
    if (tmp.length > 2) title = tmp;
  }

  // remove common filler prefixes
  title = title.replace(/^(spent|paid|spend|kharacha|kharcha|expenses|expense)\s+/i, '').trim();
  if (!title) title = 'Expense';
  title = title.charAt(0).toUpperCase() + title.slice(1);

  // 3. Category detection - expanded multilingual
  const categoryKeywords = {
    Food: ['food', 'eat', 'lunch', 'dinner', 'breakfast', 'restaurant', 'pizza', 'burger', 'biryani', 'tea', 'chai', 'chaay', 'coffee', 'kfc', 'cafe', 'khana', 'roti', 'samosa', 'mithai', 'nashta', 'salan', 'juice', 'cold drink', 'water', 'snack', 'paratha', 'anda', 'biryani'],
    Transport: ['transport', 'fuel', 'petrol', 'diesel', 'cab', 'uber', 'careem', 'indrive', 'taxi', 'bus', 'train', 'auto', 'ride', 'rickshaw', 'rikshaw', 'kiraya', 'fare', 'bike', 'travel', 'safar', 'petrol'],
    Shopping: ['shopping', 'cloth', 'kapde', 'kapray', 'dress', 'shoe', 'joota', 'gadget', 'mobile', 'watch', 'shirt', 'pant', 'clothes', 'suit', 'buy', 'kharid', 'shopping'],
    Bills: ['bill', 'electricity', 'water', 'gas', 'internet', 'phone', 'utility', 'wifi', 'recharge', 'bijli', 'paani', 'load', 'light', 'gas'],
    Entertainment: ['movie', 'cinema', 'game', 'concert', 'netflix', 'music', 'gaming', 'match', 'film', 'fun', 'party', 'masti'],
    Health: ['medicine', 'doctor', 'hospital', 'clinic', 'health', 'checkup', 'pharmacy', 'tabs', 'dawa', 'dawae', 'sehat', 'tablet', 'dawai'],
    Education: ['fee', 'fees', 'school', 'college', 'university', 'course', 'book', 'stationery', 'tuition', 'tution', 'copy', 'kitab', 'kitaab', 'pen', 'fees'],
    Grocery: ['grocery', 'vegetable', 'subzi', 'sabzi', 'fruit', 'phool', 'meat', 'gosht', 'chicken', 'mutton', 'store', 'mart', 'supermarket', 'sauda', 'soda', 'rashan', 'ration', 'milk', 'doodh', 'bread', 'atta', 'cheeni', 'oil', 'ghee'],
    Salary: ['salary', 'income', 'tankh', 'salary', 'kamai'],
  };

  let category = 'Other';
  for (const [cat, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(k => rawLower.includes(k))) {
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

// ---------- Main Component ----------
export default function VoiceModal({ visible, onClose, onExpenseParsed }) {
  const [manualText, setManualText] = useState('');
  const [parsedExpense, setParsedExpense] = useState(null);
  const [step, setStep] = useState('listening'); // listening | confirm
  const [isListening, setIsListening] = useState(false);
  const [speechStatus, setSpeechStatus] = useState('Tap mic to speak');
  const [selectedLang, setSelectedLang] = useState(SUPPORTED_LANGS[0]);
  const [showTroubleshoot, setShowTroubleshoot] = useState(false);
  const [hasPermission, setHasPermission] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const webRecognitionRef = useRef(null);
  const overallTimeoutRef = useRef(null);
  const silenceTimeoutRef = useRef(null);
  const lastVolumeUpdate = useRef(0);
  const isMountedRef = useRef(true);

  // Animation values - simplified for performance
  const pulseScale = useSharedValue(1);
  const volumeLevel = useSharedValue(0.2);
  const bar1 = useSharedValue(8);
  const bar2 = useSharedValue(16);
  const bar3 = useSharedValue(24);
  const bar4 = useSharedValue(12);
  const bar5 = useSharedValue(18);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cleanupAll();
    };
  }, []);

  const cleanupAll = useCallback(() => {
    if (overallTimeoutRef.current) {
      clearTimeout(overallTimeoutRef.current);
      overallTimeoutRef.current = null;
    }
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
    try {
      ExpoSpeechRecognitionModule?.abort?.();
    } catch {}
    try {
      ExpoSpeechRecognitionModule?.stop?.();
    } catch {}
    if (webRecognitionRef.current) {
      try {
        webRecognitionRef.current.stop();
      } catch {}
      webRecognitionRef.current = null;
    }
  }, []);

  // Animated styles
  useEffect(() => {
    pulseScale.value = withRepeat(
      withTiming(1.08, { duration: 900, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const animatedMic = useAnimatedStyle(() => ({
    transform: [{ scale: isListening ? pulseScale.value : 1 }],
  }));

  const animatedBar1 = useAnimatedStyle(() => ({ height: bar1.value }));
  const animatedBar2 = useAnimatedStyle(() => ({ height: bar2.value }));
  const animatedBar3 = useAnimatedStyle(() => ({ height: bar3.value }));
  const animatedBar4 = useAnimatedStyle(() => ({ height: bar4.value }));
  const animatedBar5 = useAnimatedStyle(() => ({ height: bar5.value }));

  // ------------ Event Listeners ------------
  useSpeechRecognitionEvent('start', () => {
    if (!isMountedRef.current) return;
    setIsListening(true);
    setSpeechStatus(`Listening in ${selectedLang.label}... Speak now`);
    setErrorMsg('');
    // overall timeout 12 sec to prevent hang
    if (overallTimeoutRef.current) clearTimeout(overallTimeoutRef.current);
    overallTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        handleTimeout('overall');
      }
    }, 12000);
    // silence timeout 7 sec
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
    silenceTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current && !manualText) {
        setSpeechStatus('Still listening... Say e.g. "500 biryani"');
      }
    }, 7000);
  });

  useSpeechRecognitionEvent('speechstart', () => {
    if (!isMountedRef.current) return;
    setSpeechStatus('Heard you... keep speaking');
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
  });

  useSpeechRecognitionEvent('speechend', () => {
    if (!isMountedRef.current) return;
    setSpeechStatus('Processing your speech...');
  });

  useSpeechRecognitionEvent('volumechange', (event) => {
    if (!isMountedRef.current) return;
    const now = Date.now();
    if (now - lastVolumeUpdate.current < 120) return; // throttle
    lastVolumeUpdate.current = now;
    const raw = event?.value ?? 0;
    const norm = Math.min(Math.max((raw + 10) / 20, 0.15), 1.0);
    volumeLevel.value = withTiming(norm, { duration: 200 });
    bar1.value = withTiming(6 + norm * 22, { duration: 180 });
    bar2.value = withTiming(10 + norm * 30, { duration: 160 });
    bar3.value = withTiming(14 + norm * 36, { duration: 140 });
    bar4.value = withTiming(8 + norm * 28, { duration: 170 });
    bar5.value = withTiming(10 + norm * 26, { duration: 190 });
  });

  useSpeechRecognitionEvent('result', (event) => {
    if (!isMountedRef.current) return;
    const transcript = event.results?.[0]?.transcript || event.results?.[0]?.[0]?.transcript;
    const isFinal = event.results?.[0]?.isFinal;
    if (transcript) {
      setManualText(transcript);
      setSpeechStatus(isFinal ? `Got: "${transcript}"` : `Hearing: "${transcript}"`);
      if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
      // if final, auto stop after short delay to avoid hanging
      if (isFinal) {
        if (overallTimeoutRef.current) {
          clearTimeout(overallTimeoutRef.current);
          overallTimeoutRef.current = null;
        }
        setTimeout(() => {
          if (isMountedRef.current) {
            stopVoiceRecognition();
          }
        }, 600);
      }
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (!isMountedRef.current) return;
    console.log('SpeechRecognition error:', event.error, event.message, event.code);
    setIsListening(false);
    if (overallTimeoutRef.current) {
      clearTimeout(overallTimeoutRef.current);
      overallTimeoutRef.current = null;
    }
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }

    switch (event.error) {
      case 'not-allowed':
      case 'service-not-allowed':
      case 'permission':
        setHasPermission(false);
        setSpeechStatus('Microphone permission denied');
        setErrorMsg('Please allow microphone in settings. Tap Fix Mic button.');
        break;
      case 'no-speech':
      case 'no-match':
        setSpeechStatus('No speech detected. Tap mic to retry or type below.');
        setErrorMsg('Try speaking louder or closer to mic.');
        break;
      case 'network':
        setSpeechStatus('Network error - check internet');
        setErrorMsg('Speech needs internet on some devices. You can type instead.');
        break;
      case 'audio-capture':
        setSpeechStatus('Microphone busy - another app using it');
        setErrorMsg('Close other voice apps and retry.');
        break;
      case 'aborted':
        setSpeechStatus('Stopped. Tap mic to speak again.');
        break;
      default:
        setSpeechStatus('Tap mic to try again or type below');
        if (event.message) setErrorMsg(event.message);
        break;
    }
  });

  useSpeechRecognitionEvent('end', () => {
    if (!isMountedRef.current) return;
    setIsListening(false);
    if (overallTimeoutRef.current) {
      clearTimeout(overallTimeoutRef.current);
      overallTimeoutRef.current = null;
    }
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
    if (!manualText) {
      setSpeechStatus(prev => prev.includes('Got') ? prev : 'Tap mic to speak or type below');
    }
  });

  // Handle visible change
  useEffect(() => {
    if (visible) {
      setStep('listening');
      setManualText('');
      setParsedExpense(null);
      setErrorMsg('');
      setSpeechStatus('Initializing...');
      setIsListening(false);
      // slight delay for modal animation
      const t = setTimeout(() => {
        startVoiceRecognition();
      }, 400);
      return () => clearTimeout(t);
    } else {
      cleanupAll();
      setIsListening(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Update status when language changes while listening
  useEffect(() => {
    if (isListening) {
      setSpeechStatus(`Listening in ${selectedLang.label}...`);
    }
  }, [selectedLang]);

  const handleTimeout = (type) => {
    if (type === 'overall') {
      stopVoiceRecognition();
      if (!manualText) {
        setSpeechStatus('Listening timed out. Tap mic to retry or type.');
        setErrorMsg('No speech detected for 12 sec. Ensure mic works.');
      }
    }
  };

  const ensurePermission = async () => {
    try {
      if (!ExpoSpeechRecognitionModule) return false;
      const avail = await ExpoSpeechRecognitionModule.isRecognitionAvailable?.().catch(() => true);
      if (avail === false) {
        setErrorMsg('Speech engine not available on this device.');
        return false;
      }
      const permCheck = await ExpoSpeechRecognitionModule.getPermissionsAsync().catch(() => null);
      if (permCheck?.granted) {
        setHasPermission(true);
        return true;
      }
      const req = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => ({ granted: false }));
      const granted = !!req.granted;
      setHasPermission(granted);
      return granted;
    } catch (e) {
      console.log('Permission check error', e);
      return false;
    }
  };

  const stopVoiceRecognition = useCallback(() => {
    setIsListening(false);
    if (overallTimeoutRef.current) {
      clearTimeout(overallTimeoutRef.current);
      overallTimeoutRef.current = null;
    }
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
    if (ExpoSpeechRecognitionModule) {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {}
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {}
    }
    if (webRecognitionRef.current) {
      try {
        webRecognitionRef.current.stop();
      } catch {}
      webRecognitionRef.current = null;
    }
  }, []);

  const startVoiceRecognition = useCallback(async () => {
    // abort previous to prevent hang
    stopVoiceRecognition();
    setErrorMsg('');
    setIsListening(true);
    setSpeechStatus('Checking microphone permission...');

    try {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {}

      // 1. Native check
      if (ExpoSpeechRecognitionModule) {
        const granted = await ensurePermission();
        if (!granted) {
          setIsListening(false);
          setSpeechStatus('Microphone permission needed. Tap Fix Mic.');
          return;
        }

        // extra safety - abort again
        try {
          ExpoSpeechRecognitionModule.abort();
        } catch {}

        await new Promise(r => setTimeout(r, 150));

        try {
          await ExpoSpeechRecognitionModule.start({
            lang: selectedLang.code,
            interimResults: true,
            continuous: false,
            addsPunctuation: true,
            contextualStrings: [
              'expense', 'rupees', 'pkr', 'biryani', 'petrol', 'food', 'bill', 'shopping',
              'grocery', 'transport', 'chai', 'khana', 'sabzi', 'gosht', 'doodh', 'bill'
            ],
            // Android extended options to avoid quick cut-off
            androidIntentOptions: {
              EXTRA_LANGUAGE_MODEL: 'free_form',
              EXTRA_PARTIAL_RESULTS: true,
              EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 5000,
              EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 3000,
              EXTRA_MASK_OFFENSIVE_WORDS: false,
            },
            iosTaskHint: 'dictation',
          });
          return; // success, will be handled by events
        } catch (nativeStartErr) {
          console.log('native start error', nativeStartErr);
          // Try fallback without lang (some devices don't support ur-PK)
          if (selectedLang.code !== 'en-US') {
            try {
              await ExpoSpeechRecognitionModule.start({
                lang: 'en-US',
                interimResults: true,
                continuous: false,
                androidIntentOptions: {
                  EXTRA_LANGUAGE_MODEL: 'free_form',
                }
              });
              setSpeechStatus('Urdu model not found, using English. Speak now');
              return;
            } catch {}
          }
          // fall through to web fallback
        }
      }

      // 2. Web fallback
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
          setSpeechStatus('Listening via Web Speech...');
          const rec = new SpeechRecognition();
          rec.continuous = false;
          rec.interimResults = true;
          rec.lang = selectedLang.code || 'en-US';
          rec.onresult = (event) => {
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              transcript += event.results[i][0].transcript;
            }
            if (transcript) {
              setManualText(transcript);
              setSpeechStatus(`Got: "${transcript}"`);
            }
          };
          rec.onerror = (err) => {
            console.log('web speech error', err);
            setIsListening(false);
            setSpeechStatus('Web speech error. Type your expense below');
          };
          rec.onend = () => setIsListening(false);
          rec.start();
          webRecognitionRef.current = rec;
          return;
        }
      }

      // 3. If no engine
      setIsListening(false);
      setSpeechStatus('Voice engine not available. Type your expense');
      setErrorMsg('On this device, please type. Example: "500 biryani"');

    } catch (e) {
      console.log('startVoice err', e);
      setIsListening(false);
      setSpeechStatus('Unable to start mic. Type your expense');
    }
  }, [selectedLang.code, stopVoiceRecognition]);

  const toggleListening = () => {
    if (isListening) {
      stopVoiceRecognition();
      setSpeechStatus('Stopped. Tap mic to speak again.');
    } else {
      setManualText('');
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
    } catch {}
    const parsed = parseExpenseFromText(text);
    setParsedExpense(parsed);
    setStep('confirm');
  };

  const confirmExpense = () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    if (parsedExpense) {
      onExpenseParsed(parsedExpense);
    }
    onClose();
  };

  const restart = () => {
    setStep('listening');
    setManualText('');
    setParsedExpense(null);
    setErrorMsg('');
    startVoiceRecognition();
  };

  // helpers
  const getCategoryColor = (category) => {
    const map = {
      Food: '#FB8B24', Transport: '#3B82F6', Shopping: '#EC4899',
      Bills: '#8B5CF6', Entertainment: '#06D6A0', Health: '#EF4444',
      Education: '#F59E0B', Grocery: '#10B981', Salary: '#22C55E',
    };
    return map[category] || '#6B7280';
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <Animated.View entering={FadeIn.duration(200)} style={styles.container}>

            <View style={styles.cardWrapper}>
              <LinearGradient
                colors={[colors.bgCard, colors.bgLight]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.card}
              >
                {/* Header */}
                <View style={styles.topToolbar}>
                  <View style={styles.langRow}>
                    {SUPPORTED_LANGS.map(l => (
                      <TouchableOpacity
                        key={l.code}
                        style={[styles.langChip, selectedLang.code === l.code && styles.langChipActive]}
                        onPress={() => setSelectedLang(l)}
                      >
                        <Text style={[styles.langText, selectedLang.code === l.code && styles.langTextActive]}>
                          {l.short}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <TouchableOpacity style={styles.helpBtn} onPress={() => setShowTroubleshoot(true)}>
                    <Ionicons name="help-circle-outline" size={18} color={colors.textSecondary} />
                    <Text style={styles.helpText}>Fix Mic</Text>
                  </TouchableOpacity>
                </View>

                {step === 'listening' && (
                  <View style={styles.content}>
                    {/* Mic Button with pulse */}
                    <TouchableOpacity activeOpacity={0.8} onPress={toggleListening} style={styles.micTouchable}>
                      <Animated.View style={[styles.micOuter, animatedMic]}>
                        <LinearGradient
                          colors={isListening ? [colors.primary, colors.primaryDark] : ['#374151', '#1F2937']}
                          style={styles.micInner}
                        >
                          <Ionicons name={isListening ? 'mic' : 'mic-outline'} size={32} color="#fff" />
                        </LinearGradient>
                      </Animated.View>
                      {isListening && <View style={styles.pulseRing} />}
                    </TouchableOpacity>

                    {/* Equalizer */}
                    {isListening && (
                      <View style={styles.equalizerContainer}>
                        <Animated.View style={[styles.eqBar, animatedBar1, { backgroundColor: colors.primaryLight }]} />
                        <Animated.View style={[styles.eqBar, animatedBar2, { backgroundColor: colors.secondary }]} />
                        <Animated.View style={[styles.eqBar, animatedBar3, { backgroundColor: colors.accent }]} />
                        <Animated.View style={[styles.eqBar, animatedBar4, { backgroundColor: colors.primaryLight }]} />
                        <Animated.View style={[styles.eqBar, animatedBar5, { backgroundColor: colors.secondary }]} />
                      </View>
                    )}

                    <Text style={styles.statusTitle}>
                      {isListening ? `Listening (${selectedLang.short})...` : 'Voice Expense'}
                    </Text>
                    <Text style={styles.hint}>{speechStatus}</Text>
                    {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

                    {/* Language hint examples */}
                    <View style={styles.exampleBox}>
                      <Text style={styles.exampleTitle}>Try saying:</Text>
                      <Text style={styles.exampleText}>
                        {selectedLang.code === 'ur-PK' ? '"500 rupay biryani" • "1200 petrol"' :
                         selectedLang.code === 'hi-IN' ? '"500 rupay samosa" • "1000 petrol"' :
                         '"500 rs biryani" • "1200 petrol" • "300 chai"'}
                      </Text>
                    </View>

                    <TextInput
                      style={styles.textInput}
                      placeholder='e.g. "500 rs biryani" or "1200 petrol"'
                      placeholderTextColor={colors.textMuted}
                      value={manualText}
                      onChangeText={setManualText}
                      multiline
                      autoFocus={false}
                    />

                    <View style={styles.confirmActions}>
                      <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                        <Text style={styles.cancelText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.addBtn} onPress={handleSubmit}>
                        <LinearGradient colors={[colors.primary, colors.primaryDark]} style={styles.addBtnGrad}>
                          <Ionicons name="flash" size={16} color="#fff" />
                          <Text style={styles.addText}>Parse Expense</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>

                    {/* Manual typing hint when not listening */}
                    {!isListening && !manualText ? (
                      <Text style={styles.fallbackHint}>
                        If mic doesn't work, just type above and tap Parse. Ensure permission is granted in phone settings.
                      </Text>
                    ) : null}
                  </View>
                )}

                {step === 'confirm' && parsedExpense && (
                  <View style={styles.content}>
                    <Animated.View entering={BounceIn.springify().damping(12)}>
                      <Ionicons name="checkmark-circle" size={54} color={colors.secondary} />
                    </Animated.View>
                    <Text style={styles.confirmTitle}>Confirm Parsed Expense</Text>

                    <View style={styles.parsedCard}>
                      <View style={styles.parsedRow}>
                        <Text style={styles.parsedLabel}>Title</Text>
                        <Text style={styles.parsedValue}>{parsedExpense.title}</Text>
                      </View>
                      <View style={styles.parsedRow}>
                        <Text style={styles.parsedLabel}>Amount</Text>
                        <Text style={styles.parsedAmount}>Rs {parsedExpense.amount.toLocaleString('en-PK')}</Text>
                      </View>
                      <View style={styles.parsedRow}>
                        <Text style={styles.parsedLabel}>Category</Text>
                        <View style={[styles.categoryBadge, { backgroundColor: getCategoryColor(parsedExpense.category) + '25' }]}>
                          <Text style={[styles.categoryText, { color: getCategoryColor(parsedExpense.category) }]}>{parsedExpense.category}</Text>
                        </View>
                      </View>
                      <View style={styles.rawRow}>
                        <Text style={styles.rawLabel}>Heard:</Text>
                        <Text style={styles.rawText}>"{parsedExpense.rawText}"</Text>
                      </View>
                    </View>

                    {/* Edit amount inline - quick fix */}
                    {parsedExpense.amount === 0 && (
                      <Text style={styles.warnText}>⚠️ No amount detected. You can edit after saving or re-speak with amount.</Text>
                    )}

                    <View style={styles.confirmActions}>
                      <TouchableOpacity style={styles.cancelBtn} onPress={restart}>
                        <Ionicons name="refresh" size={14} color={colors.textSecondary} />
                        <Text style={styles.cancelText}>Re-speak</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.addBtn} onPress={confirmExpense}>
                        <LinearGradient colors={[colors.secondary, '#059669']} style={styles.addBtnGrad}>
                          <Ionicons name="wallet" size={16} color="#fff" />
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

      <TroubleshootingModal visible={showTroubleshoot} onClose={() => setShowTroubleshoot(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.82)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  container: { width: '100%', maxWidth: 400, borderRadius: 26 },
  cardWrapper: { width: '100%', borderRadius: 26, padding: 2, backgroundColor: colors.primary + '40', ...shadows.glow },
  card: { padding: 20, borderRadius: 24, borderWidth: 1, borderColor: colors.glassBorder },
  topToolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  langRow: { flexDirection: 'row', gap: 6 },
  langChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: colors.bgLight, borderWidth: 1, borderColor: colors.border },
  langChipActive: { backgroundColor: colors.primary + '30', borderColor: colors.primary },
  langText: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  langTextActive: { color: colors.primaryLight },
  helpBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.bgLight, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  helpText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  content: { alignItems: 'center', gap: 12 },
  micTouchable: { marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  micOuter: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', padding: 3, ...shadows.glow, backgroundColor: colors.bgLight },
  micInner: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center' },
  pulseRing: { position: 'absolute', width: 90, height: 90, borderRadius: 45, borderWidth: 2, borderColor: colors.primary + '50', opacity: 0.6 },
  equalizerContainer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 5, height: 36, marginVertical: 2 },
  eqBar: { width: 5, borderRadius: 3 },
  statusTitle: { fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' },
  confirmTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  hint: { fontSize: 12, color: colors.textMuted, textAlign: 'center', lineHeight: 16, paddingHorizontal: 10 },
  errorText: { fontSize: 11, color: colors.dangerLight, textAlign: 'center', backgroundColor: colors.danger + '15', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: colors.danger + '30' },
  exampleBox: { backgroundColor: colors.bgLight, borderRadius: 10, padding: 8, width: '100%', borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  exampleTitle: { fontSize: 10, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase' },
  exampleText: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  textInput: { width: '100%', backgroundColor: colors.bgLight, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, color: colors.text, fontSize: 15, borderWidth: 1, borderColor: colors.border, minHeight: 48, textAlignVertical: 'top' },
  parsedCard: { width: '100%', backgroundColor: colors.bgLight, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 10 },
  parsedRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  parsedLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: '500' },
  parsedValue: { fontSize: 14, color: colors.text, fontWeight: '600', flex: 1, textAlign: 'right', marginLeft: 10 },
  parsedAmount: { fontSize: 17, color: colors.danger, fontWeight: '800' },
  categoryBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6 },
  categoryText: { fontWeight: '600', fontSize: 12 },
  rawRow: { marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', gap: 6 },
  rawLabel: { fontSize: 11, color: colors.textMuted },
  rawText: { fontSize: 11, color: colors.textSecondary, flex: 1, fontStyle: 'italic' },
  warnText: { fontSize: 11, color: '#FBBF24', textAlign: 'center' },
  confirmActions: { flexDirection: 'row', gap: 10, marginTop: 4, width: '100%' },
  cancelBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgLight },
  cancelText: { color: colors.textSecondary, fontWeight: '600', fontSize: 13 },
  addBtn: { flex: 1.4, borderRadius: 12, overflow: 'hidden' },
  addBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12 },
  addText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  fallbackHint: { fontSize: 10, color: colors.textMuted, textAlign: 'center', lineHeight: 14, paddingHorizontal: 8 },
});
