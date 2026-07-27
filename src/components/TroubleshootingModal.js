import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  Linking,
} from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadows } from '../constants/colors';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

export default function TroubleshootingModal({ visible, onClose }) {
  const [activeTab, setActiveTab] = useState(Platform.OS === 'ios' ? 'ios' : Platform.OS === 'web' ? 'web' : 'android');
  const [diagnostics, setDiagnostics] = useState({
    micPerm: 'Checking...',
    speechService: 'Checking...',
  });

  useEffect(() => {
    if (visible) {
      runDiagnostics();
    }
  }, [visible]);

  const runDiagnostics = async () => {
    let permStatus = 'Unknown';
    let serviceStatus = 'Not Available';

    if (ExpoSpeechRecognitionModule) {
      try {
        const isAvail = await ExpoSpeechRecognitionModule.isRecognitionAvailable().catch(() => false);
        serviceStatus = isAvail ? 'Available' : 'Speech Engine Unavailable';

        const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => null);
        if (perm) {
          permStatus = perm.granted ? 'Granted' : 'Denied / Not Prompted';
        }
      } catch (e) {
        serviceStatus = 'Native Module Error';
      }
    } else if (Platform.OS === 'web') {
      const hasWebSpeech = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
      serviceStatus = hasWebSpeech ? 'Web Speech API Supported' : 'Web Speech Unsupported';
      permStatus = 'Browser Controlled';
    }

    setDiagnostics({
      micPerm: permStatus,
      speechService: serviceStatus,
    });
  };

  const openPhoneSettings = () => {
    if (Platform.OS === 'android' || Platform.OS === 'ios') {
      Linking.openSettings().catch(() => {});
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View entering={FadeIn.duration(200)} style={styles.modalContainer}>
          <LinearGradient
            colors={[colors.bgCard, colors.bgLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.gradient}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <Ionicons name="construct" size={22} color={colors.primaryLight} />
                <Text style={styles.headerTitle}>Speech Troubleshooting</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Diagnostic Card */}
            <View style={styles.diagCard}>
              <Text style={styles.diagTitle}>Device Diagnostics</Text>
              <View style={styles.diagRow}>
                <Text style={styles.diagLabel}>Microphone Permission:</Text>
                <View style={styles.statusBadge}>
                  <View style={[styles.dot, { backgroundColor: diagnostics.micPerm === 'Granted' ? colors.secondary : colors.accent }]} />
                  <Text style={styles.diagValue}>{diagnostics.micPerm}</Text>
                </View>
              </View>
              <View style={styles.diagRow}>
                <Text style={styles.diagLabel}>Speech Engine:</Text>
                <View style={styles.statusBadge}>
                  <View style={[styles.dot, { backgroundColor: diagnostics.speechService.includes('Available') ? colors.secondary : colors.danger }]} />
                  <Text style={styles.diagValue}>{diagnostics.speechService}</Text>
                </View>
              </View>
            </View>

            {/* Platform Selector Tabs */}
            <View style={styles.tabsRow}>
              <TouchableOpacity
                style={[styles.tab, activeTab === 'android' && styles.tabActive]}
                onPress={() => setActiveTab('android')}
              >
                <Ionicons name="logo-android" size={16} color={activeTab === 'android' ? colors.primaryLight : colors.textMuted} />
                <Text style={[styles.tabText, activeTab === 'android' && styles.tabTextActive]}>Android</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tab, activeTab === 'ios' && styles.tabActive]}
                onPress={() => setActiveTab('ios')}
              >
                <Ionicons name="logo-apple" size={16} color={activeTab === 'ios' ? colors.primaryLight : colors.textMuted} />
                <Text style={[styles.tabText, activeTab === 'ios' && styles.tabTextActive]}>iOS</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tab, activeTab === 'web' && styles.tabActive]}
                onPress={() => setActiveTab('web')}
              >
                <Ionicons name="globe-outline" size={16} color={activeTab === 'web' ? colors.primaryLight : colors.textMuted} />
                <Text style={[styles.tabText, activeTab === 'web' && styles.tabTextActive]}>Web</Text>
              </TouchableOpacity>
            </View>

            {/* Instructions Scroll */}
            <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {activeTab === 'android' && (
                <View style={styles.guideContainer}>
                  <Text style={styles.guideHeader}>Android Troubleshooting Checklist:</Text>

                  <View style={styles.stepBox}>
                    <Text style={styles.stepNum}>1</Text>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>Allow Microphone Permission</Text>
                      <Text style={styles.stepDesc}>
                        Go to Phone <Text style={styles.bold}>Settings → Apps → ExpeX → Permissions</Text> and select <Text style={styles.bold}>"Allow only while using the app"</Text>.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepBox}>
                    <Text style={styles.stepNum}>2</Text>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>Enable Google Speech Services</Text>
                      <Text style={styles.stepDesc}>
                        Go to Phone <Text style={styles.bold}>Settings → System → Languages & Input → On-Screen Keyboard → Google Voice Typing</Text> and ensure it is turned ON.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepBox}>
                    <Text style={styles.stepNum}>3</Text>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>Update Google App / Speech Engine</Text>
                      <Text style={styles.stepDesc}>
                        Open Google Play Store, search for <Text style={styles.bold}>"Speech Services by Google"</Text> or <Text style={styles.bold}>"Google App"</Text>, and tap Update.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepBox}>
                    <Text style={styles.stepNum}>4</Text>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>Download Offline Speech Models</Text>
                      <Text style={styles.stepDesc}>
                        Open Google App → Settings → Voice → <Text style={styles.bold}>Offline speech recognition</Text> → Download English / Urdu / Hindi language pack.
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              {activeTab === 'ios' && (
                <View style={styles.guideContainer}>
                  <Text style={styles.guideHeader}>iOS (iPhone/iPad) Checklist:</Text>

                  <View style={styles.stepBox}>
                    <Text style={styles.stepNum}>1</Text>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>Enable Mic & Speech Recognition</Text>
                      <Text style={styles.stepDesc}>
                        Go to iPhone <Text style={styles.bold}>Settings → ExpeX</Text> and turn ON both <Text style={styles.bold}>Microphone</Text> and <Text style={styles.bold}>Speech Recognition</Text>.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepBox}>
                    <Text style={styles.stepNum}>2</Text>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>Enable Keyboard Dictation</Text>
                      <Text style={styles.stepDesc}>
                        Go to <Text style={styles.bold}>Settings → General → Keyboard</Text> and toggle ON <Text style={styles.bold}>"Enable Dictation"</Text>.
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              {activeTab === 'web' && (
                <View style={styles.guideContainer}>
                  <Text style={styles.guideHeader}>Web Browser Checklist:</Text>

                  <View style={styles.stepBox}>
                    <Text style={styles.stepNum}>1</Text>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>Browser Microphone Access</Text>
                      <Text style={styles.stepDesc}>
                        Click the lock icon <Text style={styles.bold}>🔒</Text> in your browser address bar next to the URL → Site settings → <Text style={styles.bold}>Allow Microphone</Text>.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stepBox}>
                    <Text style={styles.stepNum}>2</Text>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>Use Chrome or Edge</Text>
                      <Text style={styles.stepDesc}>
                        Google Chrome, Microsoft Edge, and Safari have full native support for Web Speech API.
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Footer Action */}
            <View style={styles.footer}>
              {(Platform.OS === 'android' || Platform.OS === 'ios') && (
                <TouchableOpacity style={styles.settingsBtn} onPress={openPhoneSettings}>
                  <Ionicons name="settings-outline" size={16} color="#fff" />
                  <Text style={styles.settingsBtnText}>Open Device Settings</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
                <Text style={styles.doneBtnText}>Got it</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    borderRadius: 24,
    overflow: 'hidden',
    ...shadows.glow,
  },
  gradient: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  closeBtn: {
    padding: 4,
  },
  diagCard: {
    backgroundColor: colors.bgLight,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
    gap: 8,
  },
  diagTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  diagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  diagLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bgCard,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  diagValue: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.bgLight,
    borderRadius: 12,
    padding: 3,
    marginBottom: 14,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  tabActive: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: colors.primaryLight,
  },
  scrollContent: {
    maxHeight: 260,
  },
  guideContainer: {
    gap: 10,
    paddingRight: 4,
  },
  guideHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  stepBox: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.bgCardLight + '60',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    color: '#fff',
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 12,
  },
  stepContent: {
    flex: 1,
    gap: 2,
  },
  stepTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  stepDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  bold: {
    fontWeight: '700',
    color: colors.primaryLight,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  settingsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  settingsBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  doneBtn: {
    flex: 0.8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgLight,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  doneBtnText: {
    color: colors.text,
    fontWeight: '600',
    fontSize: 13,
  },
});
