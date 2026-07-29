import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, ScrollView, Platform, Linking } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadows } from '../constants/colors';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

export default function TroubleshootingModal({ visible, onClose }) {
  const [activeTab, setActiveTab] = useState(Platform.OS === 'ios' ? 'ios' : Platform.OS === 'web' ? 'web' : 'android');
  const [diagnostics, setDiagnostics] = useState({ micPerm: 'Checking...', speechService: 'Checking...' });
  const [supportedLocales, setSupportedLocales] = useState([]);

  useEffect(() => {
    if (visible) runDiagnostics();
  }, [visible]);

  const runDiagnostics = async () => {
    let permStatus = 'Unknown';
    let serviceStatus = 'Unknown';

    if (ExpoSpeechRecognitionModule) {
      try {
        const perm = await ExpoSpeechRecognitionModule.getPermissionsAsync().catch(() => null);
        if (perm) permStatus = perm.granted ? 'Granted' : perm.canAskAgain ? 'Can ask again' : 'Denied';
        else permStatus = 'Not checked';
      } catch { permStatus = 'Error checking'; }

      try {
        const isAvail = await ExpoSpeechRecognitionModule.isRecognitionAvailable?.().catch(() => true);
        serviceStatus = isAvail ? 'Available' : 'Unavailable';
      } catch { serviceStatus = 'Error'; }

      try {
        const locales = await ExpoSpeechRecognitionModule.getSupportedLocales?.().catch(() => null);
        if (locales?.locales) setSupportedLocales(locales.locales.slice(0, 20));
      } catch {}
    } else if (Platform.OS === 'web') {
      const hasWebSpeech = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
      serviceStatus = hasWebSpeech ? 'Web API Supported' : 'Web API Unsupported';
      permStatus = 'Browser Controlled';
    } else {
      serviceStatus = 'Native module not loaded';
      permStatus = 'Unknown';
    }

    setDiagnostics({ micPerm: permStatus, speechService: serviceStatus });
  };

  const requestPerm = async () => {
    try {
      const res = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      setDiagnostics(prev => ({ ...prev, micPerm: res.granted ? 'Granted' : 'Denied' }));
    } catch {}
  };

  const openPhoneSettings = () => {
    if (Platform.OS === 'android' || Platform.OS === 'ios') Linking.openSettings().catch(() => {});
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View entering={FadeIn.duration(200)} style={styles.modalContainer}>
          <LinearGradient colors={[colors.bgCard, colors.bgLight]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradient}>
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <Ionicons name="construct" size={20} color={colors.primaryLight} />
                <Text style={styles.headerTitle}>Fix Microphone Issue</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.diagCard}>
              <Text style={styles.diagTitle}>Diagnostics</Text>
              <View style={styles.diagRow}>
                <Text style={styles.diagLabel}>Mic Permission:</Text>
                <View style={styles.statusBadge}>
                  <View style={[styles.dot, { backgroundColor: diagnostics.micPerm === 'Granted' ? colors.secondary : colors.danger }]} />
                  <Text style={styles.diagValue}>{diagnostics.micPerm}</Text>
                </View>
              </View>
              <View style={styles.diagRow}>
                <Text style={styles.diagLabel}>Speech Engine:</Text>
                <View style={styles.statusBadge}>
                  <View style={[styles.dot, { backgroundColor: diagnostics.speechService.includes('Available') || diagnostics.speechService.includes('Supported') ? colors.secondary : colors.danger }]} />
                  <Text style={styles.diagValue}>{diagnostics.speechService}</Text>
                </View>
              </View>
              {supportedLocales.length > 0 && (
                <View style={{ marginTop: 6 }}>
                  <Text style={styles.localeTitle}>Supported Locales (sample):</Text>
                  <Text style={styles.localeText}>{supportedLocales.join(', ')}</Text>
                </View>
              )}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity style={[styles.smallBtn, { backgroundColor: colors.primary }]} onPress={requestPerm}>
                  <Text style={styles.smallBtnText}>Request Permission</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.smallBtn, { backgroundColor: colors.bgCard, borderWidth:1, borderColor: colors.border }]} onPress={runDiagnostics}>
                  <Text style={[styles.smallBtnText, { color: colors.text }]}>Re-check</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.tabsRow}>
              {['android','ios','web'].map(tab => (
                <TouchableOpacity key={tab} style={[styles.tab, activeTab===tab && styles.tabActive]} onPress={()=>setActiveTab(tab)}>
                  <Ionicons name={tab==='android' ? 'logo-android' : tab==='ios' ? 'logo-apple' : 'globe-outline'} size={14} color={activeTab===tab ? colors.primaryLight : colors.textMuted} />
                  <Text style={[styles.tabText, activeTab===tab && styles.tabTextActive]}>{tab[0].toUpperCase()+tab.slice(1)}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {activeTab==='android' && (
                <View style={styles.guideContainer}>
                  <Text style={styles.guideHeader}>Android Checklist – hangs & mic fix:</Text>
                  {[
                    {title:'Allow Microphone Permission', desc:'Settings → Apps → ExpeX → Permissions → Allow microphone while using app.'},
                    {title:'Enable Google Speech', desc:'Settings → System → Languages → Voice Input → Google Voice Typing ON. Also enable in Gboard settings.'},
                    {title:'Update Speech Services', desc:'Play Store → Search "Speech Services by Google" & "Google App" → Update.'},
                    {title:'Download Offline Models', desc:'Google App → Settings → Voice → Offline speech → Download English, Urdu, Hindi.'},
                    {title:'Disable Battery Optimization', desc:'Settings → Battery → Unrestricted for ExpeX to prevent mic cut-off.'},
                    {title:'Close Other Mic Apps', desc:'If mic busy, close other voice recorder / assistant apps.'},
                    {title:'Use Supported Language', desc:'Try English (en-US) if Urdu fails. Some devices lack ur-PK offline model.'},
                  ].map((s,i)=>(
                    <View key={i} style={styles.stepBox}>
                      <Text style={styles.stepNum}>{i+1}</Text>
                      <View style={styles.stepContent}><Text style={styles.stepTitle}>{s.title}</Text><Text style={styles.stepDesc}>{s.desc}</Text></View>
                    </View>
                  ))}
                </View>
              )}
              {activeTab==='ios' && (
                <View style={styles.guideContainer}>
                  <Text style={styles.guideHeader}>iOS Checklist:</Text>
                  {[
                    {title:'Enable Mic & Speech', desc:'Settings → ExpeX → Enable Microphone & Speech Recognition.'},
                    {title:'Enable Dictation', desc:'Settings → General → Keyboard → Enable Dictation ON.'},
                    {title:'Check Screen Time', desc:'Settings → Screen Time → Content & Privacy Restriction → Ensure Speech Recognition allowed.'},
                    {title:'Restart App after permission', desc:'After allowing, force-close and reopen ExpeX.'},
                  ].map((s,i)=>(
                    <View key={i} style={styles.stepBox}><Text style={styles.stepNum}>{i+1}</Text><View style={styles.stepContent}><Text style={styles.stepTitle}>{s.title}</Text><Text style={styles.stepDesc}>{s.desc}</Text></View></View>
                  ))}
                </View>
              )}
              {activeTab==='web' && (
                <View style={styles.guideContainer}>
                  <Text style={styles.guideHeader}>Web Checklist:</Text>
                  {[
                    {title:'Allow Mic in Browser', desc:'Click lock icon 🔒 in address bar → Site Settings → Allow Microphone.'},
                    {title:'Use Chrome/Edge', desc:'Web Speech works best in Chrome, Edge, Safari.'},
                    {title:'HTTPS Required', desc:'Speech API needs secure context (https).'},
                  ].map((s,i)=>(
                    <View key={i} style={styles.stepBox}><Text style={styles.stepNum}>{i+1}</Text><View style={styles.stepContent}><Text style={styles.stepTitle}>{s.title}</Text><Text style={styles.stepDesc}>{s.desc}</Text></View></View>
                  ))}
                </View>
              )}
            </ScrollView>

            <View style={styles.footer}>
              {(Platform.OS==='android' || Platform.OS==='ios') && (
                <TouchableOpacity style={styles.settingsBtn} onPress={openPhoneSettings}>
                  <Ionicons name="settings-outline" size={14} color="#fff" />
                  <Text style={styles.settingsBtnText}>Open Settings</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.doneBtn} onPress={onClose}><Text style={styles.doneBtnText}>Got it</Text></TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex:1, backgroundColor:'rgba(0,0,0,0.84)', justifyContent:'center', alignItems:'center', paddingHorizontal:16 },
  modalContainer: { width:'100%', maxWidth:430, maxHeight:'88%', borderRadius:24, overflow:'hidden', ...shadows.glow },
  gradient: { padding:18, borderRadius:24, borderWidth:1, borderColor: colors.glassBorder },
  header: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:12 },
  headerTitleRow: { flexDirection:'row', alignItems:'center', gap:8 },
  headerTitle: { fontSize:17, fontWeight:'700', color:colors.text },
  closeBtn: { padding:6 },
  diagCard: { backgroundColor:colors.bgLight, borderRadius:14, padding:12, borderWidth:1, borderColor:colors.border, marginBottom:12, gap:6 },
  diagTitle: { fontSize:11, fontWeight:'700', color:colors.textMuted, textTransform:'uppercase' },
  diagRow: { flexDirection:'row', justifyContent:'space-between', alignItems:'center' },
  diagLabel: { fontSize:13, color:colors.textSecondary },
  statusBadge: { flexDirection:'row', alignItems:'center', gap:6, backgroundColor:colors.bgCard, paddingHorizontal:8, paddingVertical:3, borderRadius:6 },
  dot: { width:7, height:7, borderRadius:4 },
  diagValue: { fontSize:12, fontWeight:'600', color:colors.text },
  localeTitle: { fontSize:10, color:colors.textMuted, fontWeight:'700', marginTop:4 },
  localeText: { fontSize:10, color:colors.textSecondary, marginTop:2, lineHeight:14 },
  smallBtn: { flex:1, paddingVertical:8, borderRadius:8, alignItems:'center' },
  smallBtnText: { color:'#fff', fontSize:12, fontWeight:'700' },
  tabsRow: { flexDirection:'row', backgroundColor:colors.bgLight, borderRadius:12, padding:3, marginBottom:12 },
  tab: { flex:1, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:5, paddingVertical:7, borderRadius:9 },
  tabActive: { backgroundColor:colors.bgCard, borderWidth:1, borderColor:colors.glassBorder },
  tabText: { fontSize:12, fontWeight:'600', color:colors.textMuted },
  tabTextActive: { color:colors.primaryLight },
  scrollContent: { maxHeight:300 },
  guideContainer: { gap:8 },
  guideHeader: { fontSize:13, fontWeight:'700', color:colors.text, marginBottom:2 },
  stepBox: { flexDirection:'row', gap:10, backgroundColor:colors.bgCardLight+'90', padding:9, borderRadius:11, borderWidth:1, borderColor:colors.border },
  stepNum: { width:22, height:22, borderRadius:11, backgroundColor:colors.primary, color:'#fff', fontWeight:'700', textAlign:'center', lineHeight:22, fontSize:11 },
  stepContent: { flex:1, gap:2 },
  stepTitle: { fontSize:12, fontWeight:'700', color:colors.text },
  stepDesc: { fontSize:11, color:colors.textSecondary, lineHeight:15 },
  footer: { flexDirection:'row', gap:10, marginTop:14 },
  settingsBtn: { flex:1, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:5, backgroundColor:colors.primary, paddingVertical:11, borderRadius:11 },
  settingsBtnText: { color:'#fff', fontWeight:'700', fontSize:12 },
  doneBtn: { flex:0.7, alignItems:'center', justifyContent:'center', backgroundColor:colors.bgLight, paddingVertical:11, borderRadius:11, borderWidth:1, borderColor:colors.border },
  doneBtnText: { color:colors.text, fontWeight:'600', fontSize:12 },
});
