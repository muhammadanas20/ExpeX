import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  Alert,
  StyleSheet,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  FadeIn,
  BounceIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { colors, shadows } from '../constants/colors';
import TroubleshootingModal from './TroubleshootingModal';

// Supported languages - order matters, EN default is most reliable
const SUPPORTED_LANGS = [
  { code: 'en-US', label: 'English', short: 'EN' },
  { code: 'en-PK', label: 'EN-PK', short: 'EN-PK' },
  { code: 'ur-PK', label: 'اردو', short: 'UR' },
  { code: 'hi-IN', label: 'हिन्दी', short: 'HI' },
];

// Word to number maps for parsing
const EN_NUMBERS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  hundred: 100, thousand: 1000,
};
const UR_ROMAN_NUMBERS = {
  ek: 1, aik:1, do:2, teen:3, tin:3, char:4, chaar:4, paanch:5, panch:5,
  che:6, chey:6, chay:6, saat:7, sat:7, aath:8, ath:8, nau:9, no:9,
  das:10, bees:20, tees:30, chalees:40, pachaas:50, pachas:50,
  saath:60, sattar:70, assi:80, nabbe:90,
  sau:100, so:100, hazar:1000, hazaar:1000,
};
const ALL_WORD_NUMS = { ...EN_NUMBERS, ...UR_ROMAN_NUMBERS };

function parseWordsToNumber(text) {
  const tokens = text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  let total = 0, current = 0, found = false;
  for (const t of tokens) {
    const v = ALL_WORD_NUMS[t];
    if (v === undefined) continue;
    found = true;
    if (v < 100) current += v;
    else if (v === 100) { if (current === 0) current = 1; current *= 100; }
    else if (v === 1000) { if (current === 0) current = 1; current *= 1000; total += current; current = 0; }
  }
  total += current;
  return found && total > 0 ? total : null;
}

function parseExpenseFromText(text) {
  if (!text) return { title: 'Expense', amount: 0, category: 'Other', rawText: '' };
  const lower = text.toLowerCase().trim();
  let amount = null;
  let amountMatchStr = null;
  const m = lower.match(/(\d[\d,]*\.?\d*)\s*(rs|rupees|rupay|rupe|rupaye|pkr|\$)?/i);
  if (m) {
    const num = parseFloat(m[1].replace(/,/g, ''));
    if (!isNaN(num) && num > 0) { amount = num; amountMatchStr = m[0]; }
  }
  if (amount === null) {
    const wn = parseWordsToNumber(lower);
    if (wn) amount = wn;
  }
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
  }
  title = title.replace(/^(spent|paid|spend|kharacha|kharcha|expenses|expense)\s+/i, '').trim();
  if (!title) title = 'Expense';
  title = title.charAt(0).toUpperCase() + title.slice(1);

  const categoryKeywords = {
    Food: ['food','eat','lunch','dinner','breakfast','restaurant','pizza','burger','biryani','tea','chai','chaay','coffee','kfc','cafe','khana','roti','samosa','mithai','nashta','salan','juice','cold drink','water','snack','paratha','anda'],
    Transport: ['transport','fuel','petrol','diesel','cab','uber','careem','indrive','taxi','bus','train','auto','ride','rickshaw','rikshaw','kiraya','fare','bike','travel','safar'],
    Shopping: ['shopping','cloth','kapde','kapray','dress','shoe','joota','gadget','mobile','watch','shirt','pant','clothes','suit','buy','kharid'],
    Bills: ['bill','electricity','water','gas','internet','phone','utility','wifi','recharge','bijli','paani','load','light'],
    Entertainment: ['movie','cinema','game','concert','netflix','music','gaming','match','film','fun','party'],
    Health: ['medicine','doctor','hospital','clinic','health','checkup','pharmacy','tabs','dawa','dawai','sehat','tablet'],
    Education: ['fee','fees','school','college','university','course','book','stationery','tuition','tution','copy','kitab','pen'],
    Grocery: ['grocery','vegetable','subzi','sabzi','fruit','meat','gosht','chicken','mutton','store','mart','supermarket','sauda','rashan','ration','milk','doodh','bread','atta','cheeni','oil','ghee'],
    Salary: ['salary','income','tankh','kamai'],
  };
  let category = 'Other';
  for (const [cat, keywords] of Object.entries(categoryKeywords)) {
    if (keywords.some(k => lower.includes(k))) { category = cat; break; }
  }
  return { title: title.length>40?title.substring(0,40):title, amount: amount||0, category, rawText: text };
}

export default function VoiceModal({ visible, onClose, onExpenseParsed }) {
  const [manualText, setManualText] = useState('');
  const [parsedExpense, setParsedExpense] = useState(null);
  const [step, setStep] = useState('listening');
  const [isListening, setIsListening] = useState(false);
  const [speechStatus, setSpeechStatus] = useState('Tap mic to speak');
  const [selectedLang, setSelectedLang] = useState(SUPPORTED_LANGS[0]); // default EN - most stable
  const [showTroubleshoot, setShowTroubleshoot] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasTriedFallback, setHasTriedFallback] = useState(false);

  const webRecognitionRef = useRef(null);
  const overallTimeoutRef = useRef(null);
  const silenceTimeoutRef = useRef(null);
  const lastVolumeUpdate = useRef(0);
  const isMountedRef = useRef(true);
  const isStartingRef = useRef(false);
  const retryCountRef = useRef(0);

  const pulseScale = useSharedValue(1);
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
    if (overallTimeoutRef.current) { clearTimeout(overallTimeoutRef.current); overallTimeoutRef.current = null; }
    if (silenceTimeoutRef.current) { clearTimeout(silenceTimeoutRef.current); silenceTimeoutRef.current = null; }
    try { ExpoSpeechRecognitionModule?.abort?.(); } catch {}
    try { ExpoSpeechRecognitionModule?.stop?.(); } catch {}
    if (webRecognitionRef.current) {
      try { webRecognitionRef.current.stop(); } catch {}
      webRecognitionRef.current = null;
    }
    isStartingRef.current = false;
  }, []);

  useEffect(() => {
    pulseScale.value = withRepeat(withTiming(1.08, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, []);

  const animatedMic = useAnimatedStyle(() => ({
    transform: [{ scale: isListening ? pulseScale.value : 1 }],
  }));
  const animatedBar1 = useAnimatedStyle(() => ({ height: bar1.value }));
  const animatedBar2 = useAnimatedStyle(() => ({ height: bar2.value }));
  const animatedBar3 = useAnimatedStyle(() => ({ height: bar3.value }));
  const animatedBar4 = useAnimatedStyle(() => ({ height: bar4.value }));
  const animatedBar5 = useAnimatedStyle(() => ({ height: bar5.value }));

  // ----------- Events -----------
  useSpeechRecognitionEvent('start', () => {
    if (!isMountedRef.current) return;
    console.log('SR: start');
    isStartingRef.current = false;
    retryCountRef.current = 0;
    setIsListening(true);
    setSpeechStatus(`Listening (${selectedLang.short})... Speak now`);
    setErrorMsg('');
    // overall 15 sec safety
    if (overallTimeoutRef.current) clearTimeout(overallTimeoutRef.current);
    overallTimeoutRef.current = setTimeout(() => handleTimeout(), 15000);
    // silence hint 8 sec
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
    silenceTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current && !manualText) {
        setSpeechStatus(`Still listening (${selectedLang.short})... Say e.g. "500 biryani"`);
      }
    }, 8000);
  });

  useSpeechRecognitionEvent('audiostart', () => {
    console.log('SR: audiostart');
  });

  useSpeechRecognitionEvent('speechstart', () => {
    if (!isMountedRef.current) return;
    console.log('SR: speechstart');
    setSpeechStatus('Heard you... keep speaking');
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
  });

  useSpeechRecognitionEvent('speechend', () => {
    if (!isMountedRef.current) return;
    console.log('SR: speechend');
    setSpeechStatus('Processing...');
  });

  useSpeechRecognitionEvent('nomatch', () => {
    if (!isMountedRef.current) return;
    console.log('SR: nomatch');
    setSpeechStatus('Could not understand. Try again or type.');
    setErrorMsg('No match – speak clearer or try English');
  });

  useSpeechRecognitionEvent('volumechange', (event) => {
    if (!isMountedRef.current) return;
    const now = Date.now();
    if (now - lastVolumeUpdate.current < 150) return;
    lastVolumeUpdate.current = now;
    const raw = event?.value ?? 0;
    const norm = Math.min(Math.max((raw + 10) / 25, 0.12), 1.0);
    bar1.value = withTiming(6 + norm * 20, { duration: 200 });
    bar2.value = withTiming(10 + norm * 28, { duration: 180 });
    bar3.value = withTiming(14 + norm * 34, { duration: 160 });
    bar4.value = withTiming(8 + norm * 26, { duration: 190 });
    bar5.value = withTiming(10 + norm * 24, { duration: 200 });
  });

  useSpeechRecognitionEvent('result', (event) => {
    if (!isMountedRef.current) return;
    const transcript = event.results?.[0]?.transcript;
    const isFinal = event.results?.[0]?.isFinal;
    console.log('SR result:', transcript, 'final:', isFinal);
    if (transcript) {
      setManualText(transcript);
      setSpeechStatus(isFinal ? `Got: "${transcript}"` : `Hearing: "${transcript}"`);
      if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
      if (isFinal) {
        // with continuous true, we manually stop after final to avoid endless listening
        if (overallTimeoutRef.current) { clearTimeout(overallTimeoutRef.current); overallTimeoutRef.current = null; }
        setTimeout(() => {
          if (isMountedRef.current) {
            stopVoiceRecognition();
          }
        }, 700);
      }
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (!isMountedRef.current) return;
    console.log('SR error:', event.error, event.message);
    isStartingRef.current = false;
    if (overallTimeoutRef.current) { clearTimeout(overallTimeoutRef.current); overallTimeoutRef.current = null; }
    if (silenceTimeoutRef.current) { clearTimeout(silenceTimeoutRef.current); silenceTimeoutRef.current = null; }

    const err = event.error;

    // Auto fallback for language not supported
    if (err === 'language-not-supported' && !hasTriedFallback && selectedLang.code !== 'en-US') {
      setHasTriedFallback(true);
      setErrorMsg(` ${selectedLang.label} not supported on this device, switching to English...`);
      setSpeechStatus(`Retrying with English...`);
      setTimeout(() => {
        if (isMountedRef.current) {
          setSelectedLang(SUPPORTED_LANGS[0]);
          // small delay then retry
          setTimeout(() => startVoiceRecognitionWithLang('en-US'), 600);
        }
      }, 200);
      return;
    }

    // Handle busy – retry after abort
    if (err === 'busy') {
      if (retryCountRef.current < 2) {
        retryCountRef.current += 1;
        setSpeechStatus('Mic busy, retrying...');
        cleanupAll();
        setTimeout(() => {
          if (isMountedRef.current) startVoiceRecognitionWithLang(selectedLang.code);
        }, 800);
        return;
      }
    }

    setIsListening(false);
    switch (err) {
      case 'not-allowed':
      case 'service-not-allowed':
        setSpeechStatus('Permission denied – allow mic');
        setErrorMsg('Go to phone Settings → Apps → ExpeX → Allow Microphone, then tap Fix Mic → Request Permission');
        break;
      case 'no-speech':
      case 'speech-timeout':
        setSpeechStatus('No speech heard. Tap mic again and speak louder');
        setErrorMsg('Ensure mic not blocked, speak close, try English (EN) for best results');
        break;
      case 'no-match':
        setSpeechStatus('Did not understand – try again or type');
        setErrorMsg('Try: "500 biryani" or "1200 petrol" in English');
        break;
      case 'network':
        setSpeechStatus('Network error – needs internet for some devices');
        setErrorMsg('Check internet or download offline speech model. You can type instead.');
        break;
      case 'audio-capture':
        setSpeechStatus('Mic in use by another app');
        setErrorMsg('Close other voice apps (recorder, assistant) and retry');
        break;
      case 'language-not-supported':
        setSpeechStatus(`Language ${selectedLang.label} not supported`);
        setErrorMsg('This device lacks Urdu/Hindi model. Switched to English. Tap mic to try EN.');
        break;
      case 'aborted':
        setSpeechStatus('Stopped. Tap mic to speak again');
        break;
      case 'client':
      case 'unknown':
        setSpeechStatus('Speech engine glitch – tap mic to retry');
        setErrorMsg(event.message || 'Try restart app or use typing');
        break;
      default:
        setSpeechStatus('Tap mic to retry or type below');
        if (event.message) setErrorMsg(event.message);
        break;
    }
  });

  useSpeechRecognitionEvent('end', () => {
    if (!isMountedRef.current) return;
    console.log('SR: end');
    isStartingRef.current = false;
    setIsListening(false);
    if (overallTimeoutRef.current) { clearTimeout(overallTimeoutRef.current); overallTimeoutRef.current = null; }
    if (silenceTimeoutRef.current) { clearTimeout(silenceTimeoutRef.current); silenceTimeoutRef.current = null; }
    // if we have transcript, keep it, else show idle
    if (!manualText) {
      // Don't override if error already set meaningful message
      setSpeechStatus(current => {
        if (current.includes('Permission') || current.includes('not supported') || current.includes('Network') || current.includes('busy')) return current;
        return 'Tap mic to speak or type below';
      });
    }
  });

  // Visible handling – auto start with slight delay
  useEffect(() => {
    if (visible) {
      setStep('listening');
      setManualText('');
      setParsedExpense(null);
      setErrorMsg('');
      setHasTriedFallback(false);
      retryCountRef.current = 0;
      setSpeechStatus('Tap mic to start or wait for auto start');
      setIsListening(false);
      const t = setTimeout(() => {
        startVoiceRecognitionWithLang(selectedLang.code);
      }, 500);
      return () => clearTimeout(t);
    } else {
      cleanupAll();
      setIsListening(false);
    }
  }, [visible]);

  const handleTimeout = () => {
    console.log('SR timeout');
    stopVoiceRecognition();
    if (!manualText) {
      setSpeechStatus('Listening timed out. Tap mic to retry or type.');
      setErrorMsg('No speech for 15 sec. Check mic, speak close, try EN language');
    }
  };

  const ensurePermission = async () => {
    try {
      if (!ExpoSpeechRecognitionModule) {
        setErrorMsg('Speech module not loaded');
        return false;
      }
      // Check availability
      const avail = await ExpoSpeechRecognitionModule.isRecognitionAvailable?.();
      console.log('isRecognitionAvailable', avail);
      if (avail === false) {
        setErrorMsg('Speech engine not available – install Google app & Speech Services');
        return false;
      }

      // Check mic + speech permissions – use combined and individual APIs
      try {
        const micPerm = await ExpoSpeechRecognitionModule.getMicrophonePermissionsAsync?.().catch(() => null) || 
                        await ExpoSpeechRecognitionModule.getPermissionsAsync?.().catch(() => null);
        const speechPerm = await ExpoSpeechRecognitionModule.getSpeechRecognizerPermissionsAsync?.().catch(() => null);
        console.log('micPerm', micPerm, 'speechPerm', speechPerm);
        if (micPerm?.granted === false && micPerm?.canAskAgain === false) {
          // permanently denied
          return false;
        }
        if (speechPerm?.granted === false && speechPerm?.canAskAgain === false) {
          return false;
        }
        if (micPerm?.granted && (speechPerm?.granted || !speechPerm)) {
          return true;
        }
      } catch (e) {
        console.log('perm check error', e);
      }

      // Request
      let granted = false;
      try {
        const req = await ExpoSpeechRecognitionModule.requestPermissionsAsync?.();
        console.log('requestPermissionsAsync result', req);
        granted = !!req?.granted;
        if (granted) return true;
      } catch {}

      try {
        const micReq = await ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync?.();
        console.log('micReq', micReq);
        const speechReq = await ExpoSpeechRecognitionModule.requestSpeechRecognizerPermissionsAsync?.();
        console.log('speechReq', speechReq);
        granted = !!micReq?.granted && (!speechReq || !!speechReq?.granted);
        return granted;
      } catch {}

      return granted;
    } catch (e) {
      console.log('ensurePermission error', e);
      return false;
    }
  };

  const stopVoiceRecognition = useCallback(() => {
    setIsListening(false);
    isStartingRef.current = false;
    if (overallTimeoutRef.current) { clearTimeout(overallTimeoutRef.current); overallTimeoutRef.current = null; }
    if (silenceTimeoutRef.current) { clearTimeout(silenceTimeoutRef.current); silenceTimeoutRef.current = null; }
    try { ExpoSpeechRecognitionModule?.stop(); } catch {}
    try { ExpoSpeechRecognitionModule?.abort(); } catch {}
    if (webRecognitionRef.current) {
      try { webRecognitionRef.current.stop(); } catch {}
      webRecognitionRef.current = null;
    }
  }, []);

  const startVoiceRecognitionWithLang = async (langCode) => {
    const targetLang = langCode || selectedLang.code;
    console.log('Starting SR with lang', targetLang, 'isStarting', isStartingRef.current);
    if (isStartingRef.current) {
      console.log('Already starting, skip');
      return;
    }
    isStartingRef.current = true;

    cleanupAll();
    setErrorMsg('');
    setSpeechStatus('Checking microphone...');

    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}

    // Ensure permission first – only then set listening true
    const granted = await ensurePermission();
    if (!granted) {
      isStartingRef.current = false;
      setIsListening(false);
      setSpeechStatus('Mic permission needed – tap Fix Mic');
      setErrorMsg('Permission denied. Tap Fix Mic → Request Permission → Allow, then Open Settings if permanently denied');
      return;
    }

    // Permission ok – now mark listening and start
    setIsListening(true);
    setSpeechStatus(`Starting ${targetLang}... Speak after beep`);

    // Extra abort + delay to avoid busy
    try { ExpoSpeechRecognitionModule.abort(); } catch {}
    await new Promise(r => setTimeout(r, 300));

    try {
      // For Android continuous true prevents quick timeout blink; for iOS false
      const isAndroid = Platform.OS === 'android';
      await ExpoSpeechRecognitionModule.start({
        lang: targetLang,
        interimResults: true,
        continuous: isAndroid ? true : false,
        addsPunctuation: false,
        maxAlternatives: 1,
        requiresOnDeviceRecognition: false, // allow network fallback
        contextualStrings: ['expense','rupees','pkr','biryani','petrol','food','bill','shopping','grocery','transport','chai','khana','sabzi','gosht','doodh'],
        androidIntentOptions: {
          EXTRA_LANGUAGE_MODEL: 'free_form',
          EXTRA_PARTIAL_RESULTS: true,
          EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 10000,
          EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 5000,
          EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS: 1500,
          EXTRA_MASK_OFFENSIVE_WORDS: false,
        },
        iosTaskHint: 'dictation',
        androidRecognitionServicePackage: undefined, // let system choose best
      });
      console.log('SR start called success');
      // start event will set isListening true and timers – if it fails, catch will handle
      return;
    } catch (nativeErr) {
      console.log('SR start throw', nativeErr);
      isStartingRef.current = false;
      setIsListening(false);
      // If lang not supported, fallback handled via error event, but also handle throw
      if (`${nativeErr}`.includes('language') || `${nativeErr}`.toLowerCase().includes('not supported')) {
        if (targetLang !== 'en-US' && !hasTriedFallback) {
          setHasTriedFallback(true);
          setErrorMsg(`${targetLang} not supported, retrying EN...`);
          setTimeout(() => startVoiceRecognitionWithLang('en-US'), 700);
          return;
        }
      }
      setSpeechStatus('Failed to start mic – tap to retry or type');
      setErrorMsg(`${nativeErr?.message || nativeErr}. Try EN language or type manually. If persists, restart app.`);
    }
  };

  const startVoiceRecognition = useCallback(() => {
    return startVoiceRecognitionWithLang(selectedLang.code);
  }, [selectedLang.code]);

  const toggleListening = () => {
    if (isListening) {
      stopVoiceRecognition();
      setSpeechStatus('Stopped. Tap mic to speak again.');
    } else {
      setManualText('');
      setHasTriedFallback(false);
      startVoiceRecognitionWithLang(selectedLang.code);
    }
  };

  const handleSubmit = () => {
    const text = manualText.trim();
    if (!text) {
      Alert.alert('Empty', 'Speak or type e.g. "500 rupees biryani" or "1200 petrol"');
      return;
    }
    stopVoiceRecognition();
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    const parsed = parseExpenseFromText(text);
    setParsedExpense(parsed);
    setStep('confirm');
  };

  const confirmExpense = () => {
    try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
    if (parsedExpense) onExpenseParsed(parsedExpense);
    onClose();
  };

  const restart = () => {
    setStep('listening');
    setManualText('');
    setParsedExpense(null);
    setErrorMsg('');
    setHasTriedFallback(false);
    startVoiceRecognitionWithLang(selectedLang.code);
  };

  const getCategoryColor = (c) => {
    const map = { Food:'#FB8B24', Transport:'#3B82F6', Shopping:'#EC4899', Bills:'#8B5CF6', Entertainment:'#06D6A0', Health:'#EF4444', Education:'#F59E0B', Grocery:'#10B981', Salary:'#22C55E' };
    return map[c] || '#6B7280';
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <Animated.View entering={FadeIn.duration(200)} style={styles.container}>
            <View style={styles.cardWrapper}>
              <LinearGradient colors={[colors.bgCard, colors.bgLight]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.card}>
                <View style={styles.topToolbar}>
                  <View style={styles.langRow}>
                    {SUPPORTED_LANGS.map(l => (
                      <TouchableOpacity key={l.code} style={[styles.langChip, selectedLang.code===l.code && styles.langChipActive]} onPress={()=>{ setSelectedLang(l); setHasTriedFallback(false); }}>
                        <Text style={[styles.langText, selectedLang.code===l.code && styles.langTextActive]}>{l.short}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity style={styles.helpBtn} onPress={()=>setShowTroubleshoot(true)}>
                    <Ionicons name="help-circle-outline" size={18} color={colors.textSecondary} />
                    <Text style={styles.helpText}>Fix Mic</Text>
                  </TouchableOpacity>
                </View>

                {step==='listening' && (
                  <View style={styles.content}>
                    <TouchableOpacity activeOpacity={0.8} onPress={toggleListening} style={styles.micTouchable}>
                      <Animated.View style={[styles.micOuter, animatedMic]}>
                        <LinearGradient colors={isListening ? [colors.primary, colors.primaryDark] : ['#374151','#1F2937']} style={styles.micInner}>
                          <Ionicons name={isListening ? 'mic' : 'mic-outline'} size={32} color="#fff" />
                        </LinearGradient>
                      </Animated.View>
                      {isListening && <View style={styles.pulseRing} />}
                    </TouchableOpacity>

                    {isListening && (
                      <View style={styles.equalizerContainer}>
                        <Animated.View style={[styles.eqBar, animatedBar1, {backgroundColor: colors.primaryLight}]} />
                        <Animated.View style={[styles.eqBar, animatedBar2, {backgroundColor: colors.secondary}]} />
                        <Animated.View style={[styles.eqBar, animatedBar3, {backgroundColor: colors.accent}]} />
                        <Animated.View style={[styles.eqBar, animatedBar4, {backgroundColor: colors.primaryLight}]} />
                        <Animated.View style={[styles.eqBar, animatedBar5, {backgroundColor: colors.secondary}]} />
                      </View>
                    )}

                    <Text style={styles.statusTitle}>{isListening ? `Listening (${selectedLang.short})...` : 'Voice Expense'}</Text>
                    <Text style={styles.hint}>{speechStatus}</Text>
                    {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

                    <View style={styles.exampleBox}>
                      <Text style={styles.exampleTitle}>Try saying:</Text>
                      <Text style={styles.exampleText}>
                        {selectedLang.code==='ur-PK' ? '"500 rupay biryani" • "1200 petrol" (if fails, use EN)' : selectedLang.code==='hi-IN' ? '"500 rupay samosa" • "1000 petrol" (try EN if fails)' : '"500 rs biryani" • "1200 petrol" • "300 chai"'}
                      </Text>
                    </View>

                    <TextInput
                      style={styles.textInput}
                      placeholder='e.g. "500 rs biryani" or "1200 petrol"'
                      placeholderTextColor={colors.textMuted}
                      value={manualText}
                      onChangeText={setManualText}
                      multiline
                    />

                    <View style={styles.confirmActions}>
                      <TouchableOpacity style={styles.cancelBtn} onPress={onClose}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
                      <TouchableOpacity style={styles.addBtn} onPress={handleSubmit}>
                        <LinearGradient colors={[colors.primary, colors.primaryDark]} style={styles.addBtnGrad}>
                          <Ionicons name="flash" size={16} color="#fff" />
                          <Text style={styles.addText}>Parse Expense</Text>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>

                    {!isListening && !manualText ? (
                      <Text style={styles.fallbackHint}>If mic blinks and disappears: 1) Select EN language, 2) Tap Fix Mic → Request Permission, 3) Update Google app & Speech Services, 4) Restart app. You can always type above.</Text>
                    ) : null}
                  </View>
                )}

                {step==='confirm' && parsedExpense && (
                  <View style={styles.content}>
                    <Animated.View entering={BounceIn.springify().damping(12)}><Ionicons name="checkmark-circle" size={54} color={colors.secondary} /></Animated.View>
                    <Text style={styles.confirmTitle}>Confirm Parsed Expense</Text>
                    <View style={styles.parsedCard}>
                      <View style={styles.parsedRow}><Text style={styles.parsedLabel}>Title</Text><Text style={styles.parsedValue}>{parsedExpense.title}</Text></View>
                      <View style={styles.parsedRow}><Text style={styles.parsedLabel}>Amount</Text><Text style={styles.parsedAmount}>Rs {parsedExpense.amount.toLocaleString('en-PK')}</Text></View>
                      <View style={styles.parsedRow}><Text style={styles.parsedLabel}>Category</Text><View style={[styles.categoryBadge, {backgroundColor: getCategoryColor(parsedExpense.category)+'25'}]}><Text style={[styles.categoryText, {color: getCategoryColor(parsedExpense.category)}]}>{parsedExpense.category}</Text></View></View>
                      <View style={styles.rawRow}><Text style={styles.rawLabel}>Heard:</Text><Text style={styles.rawText}>"{parsedExpense.rawText}"</Text></View>
                    </View>
                    {parsedExpense.amount===0 && <Text style={styles.warnText}>⚠️ No amount detected. Speak like "500 biryani" or edit after saving.</Text>}
                    <View style={styles.confirmActions}>
                      <TouchableOpacity style={styles.cancelBtn} onPress={restart}><Ionicons name="refresh" size={14} color={colors.textSecondary} /><Text style={styles.cancelText}>Re-speak</Text></TouchableOpacity>
                      <TouchableOpacity style={styles.addBtn} onPress={confirmExpense}><LinearGradient colors={[colors.secondary, '#059669']} style={styles.addBtnGrad}><Ionicons name="wallet" size={16} color="#fff" /><Text style={styles.addText}>Save</Text></LinearGradient></TouchableOpacity>
                    </View>
                  </View>
                )}
              </LinearGradient>
            </View>
          </Animated.View>
        </View>
      </Modal>
      <TroubleshootingModal visible={showTroubleshoot} onClose={()=>setShowTroubleshoot(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { flex:1, backgroundColor:'rgba(0,0,0,0.82)', justifyContent:'center', alignItems:'center', paddingHorizontal:16 },
  container: { width:'100%', maxWidth:400, borderRadius:26 },
  cardWrapper: { width:'100%', borderRadius:26, padding:2, backgroundColor: colors.primary+'40', ...shadows.glow },
  card: { padding:20, borderRadius:24, borderWidth:1, borderColor: colors.glassBorder },
  topToolbar: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:10 },
  langRow: { flexDirection:'row', gap:6 },
  langChip: { paddingHorizontal:10, paddingVertical:5, borderRadius:8, backgroundColor: colors.bgLight, borderWidth:1, borderColor: colors.border },
  langChipActive: { backgroundColor: colors.primary+'30', borderColor: colors.primary },
  langText: { fontSize:11, fontWeight:'700', color: colors.textMuted },
  langTextActive: { color: colors.primaryLight },
  helpBtn: { flexDirection:'row', alignItems:'center', gap:4, backgroundColor: colors.bgLight, paddingHorizontal:10, paddingVertical:5, borderRadius:12, borderWidth:1, borderColor: colors.border },
  helpText: { fontSize:11, fontWeight:'600', color: colors.textSecondary },
  content: { alignItems:'center', gap:12 },
  micTouchable: { marginTop:4, alignItems:'center', justifyContent:'center' },
  micOuter: { width:76, height:76, borderRadius:38, alignItems:'center', justifyContent:'center', padding:3, ...shadows.glow, backgroundColor: colors.bgLight },
  micInner: { width:70, height:70, borderRadius:35, alignItems:'center', justifyContent:'center' },
  pulseRing: { position:'absolute', width:90, height:90, borderRadius:45, borderWidth:2, borderColor: colors.primary+'50', opacity:0.6 },
  equalizerContainer: { flexDirection:'row', alignItems:'flex-end', justifyContent:'center', gap:5, height:36, marginVertical:2 },
  eqBar: { width:5, borderRadius:3 },
  statusTitle: { fontSize:18, fontWeight:'700', color: colors.text, textAlign:'center' },
  confirmTitle: { fontSize:18, fontWeight:'700', color: colors.text },
  hint: { fontSize:12, color: colors.textMuted, textAlign:'center', lineHeight:16, paddingHorizontal:10 },
  errorText: { fontSize:11, color: colors.dangerLight, textAlign:'center', backgroundColor: colors.danger+'15', paddingHorizontal:10, paddingVertical:5, borderRadius:8, borderWidth:1, borderColor: colors.danger+'30' },
  exampleBox: { backgroundColor: colors.bgLight, borderRadius:10, padding:8, width:'100%', borderWidth:1, borderColor: colors.border, borderStyle:'dashed' },
  exampleTitle: { fontSize:10, color: colors.textMuted, fontWeight:'700', textTransform:'uppercase' },
  exampleText: { fontSize:12, color: colors.textSecondary, marginTop:2 },
  textInput: { width:'100%', backgroundColor: colors.bgLight, borderRadius:14, paddingHorizontal:14, paddingVertical:12, color: colors.text, fontSize:15, borderWidth:1, borderColor: colors.border, minHeight:48 },
  parsedCard: { width:'100%', backgroundColor: colors.bgLight, borderRadius:16, padding:14, borderWidth:1, borderColor: colors.border, gap:10 },
  parsedRow: { flexDirection:'row', justifyContent:'space-between', alignItems:'center' },
  parsedLabel: { fontSize:13, color: colors.textSecondary, fontWeight:'500' },
  parsedValue: { fontSize:14, color: colors.text, fontWeight:'600', flex:1, textAlign:'right', marginLeft:10 },
  parsedAmount: { fontSize:17, color: colors.danger, fontWeight:'800' },
  categoryBadge: { paddingHorizontal:10, paddingVertical:3, borderRadius:6 },
  categoryText: { fontWeight:'600', fontSize:12 },
  rawRow: { marginTop:4, paddingTop:8, borderTopWidth:1, borderTopColor: colors.border, flexDirection:'row', gap:6 },
  rawLabel: { fontSize:11, color: colors.textMuted },
  rawText: { fontSize:11, color: colors.textSecondary, flex:1, fontStyle:'italic' },
  warnText: { fontSize:11, color:'#FBBF24', textAlign:'center' },
  confirmActions: { flexDirection:'row', gap:10, marginTop:4, width:'100%' },
  cancelBtn: { flexDirection:'row', alignItems:'center', justifyContent:'center', gap:4, flex:1, paddingVertical:12, borderRadius:12, borderWidth:1, borderColor: colors.border, backgroundColor: colors.bgLight },
  cancelText: { color: colors.textSecondary, fontWeight:'600', fontSize:13 },
  addBtn: { flex:1.4, borderRadius:12, overflow:'hidden' },
  addBtnGrad: { flexDirection:'row', alignItems:'center', justifyContent:'center', gap:6, paddingVertical:12 },
  addText: { color:'#fff', fontWeight:'700', fontSize:13 },
  fallbackHint: { fontSize:10, color: colors.textMuted, textAlign:'center', lineHeight:14, paddingHorizontal:8 },
});
