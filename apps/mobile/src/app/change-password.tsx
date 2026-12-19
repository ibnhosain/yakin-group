import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, setTokens, clearTokens } from '@/lib/api'

// নিজের পাসওয়ার্ড বদলানো — admin-এর /account/password-এর মতোই। নিয়ম server-এর changePasswordSchema-র সাথে হুবহু এক
// (apps/api/src/routes/auth.ts)। server বদলের পরে সব session বন্ধ করে, তাই নতুন পাসওয়ার্ডে আবার লগইন করে নিই।
const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: 'কমপক্ষে ৮ অক্ষর', test: (p) => p.length >= 8 },
  { label: 'বড় হাতের ইংরেজি অক্ষর (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { label: 'ছোট হাতের ইংরেজি অক্ষর (a–z)', test: (p) => /[a-z]/.test(p) },
  { label: 'একটা সংখ্যা (0–9)', test: (p) => /\d/.test(p) },
  { label: 'একটা চিহ্ন: @ $ ! % * ? &', test: (p) => /[@$!%*?&]/.test(p) },
]
const STRENGTH = [
  { label: 'খুব দুর্বল', color: '#ef4444' },
  { label: 'দুর্বল', color: '#f87171' },
  { label: 'মোটামুটি', color: '#f59e0b' },
  { label: 'ভালো', color: '#34d399' },
  { label: 'শক্তিশালী', color: '#059669' },
]

interface Me { email: string; fullName: string; fullNameBn?: string | null }

function PasswordInput({ label, value, onChange, invalid }: { label: string; value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, invalid && styles.inputInvalid]}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          placeholder="••••••••"
          placeholderTextColor="#a0aec0"
        />
        <TouchableOpacity onPress={() => setShow((s) => !s)} style={styles.eye} accessibilityLabel={show ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color="#7b8aa3" />
        </TouchableOpacity>
      </View>
    </View>
  )
}

export default function ChangePasswordScreen() {
  const qc = useQueryClient()
  const { data: me } = useQuery({
    queryKey: ['my-profile'],
    queryFn: () => api.get<{ data: Me }>('/api/auth/me').then((r) => r.data.data),
  })
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const passed = RULES.map((r) => r.test(next))
  const score = passed.filter(Boolean).length
  const strength = STRENGTH[Math.max(0, score - 1)]
  const matches = next.length > 0 && next === again
  const differs = next.length > 0 && next !== current
  const ready = current.length > 0 && score === RULES.length && matches && differs && !busy

  async function submit() {
    if (!ready) return
    setBusy(true)
    setError('')
    try {
      await api.post('/api/auth/change-password', { currentPassword: current, newPassword: next })
    } catch (err: unknown) {
      const res = (err as { response?: { data?: { messageBn?: string; message?: string } } })?.response?.data
      setError(res?.messageBn ?? res?.message ?? 'পাসওয়ার্ড বদলানো যায়নি — আবার চেষ্টা করুন')
      setBusy(false)
      return
    }
    // বদল হয়েছে — নতুন পাসওয়ার্ডে আবার লগইন (নইলে লগইন পাতায়)
    try {
      if (!me?.email) throw new Error('no email')
      const { data } = await api.post('/api/auth/login', { email: me.email, password: next })
      const tokens = data?.data?.tokens
      if (!tokens || data?.data?.requiresTwoFactor || data?.requiresTwoFactor) throw new Error('relogin')
      await setTokens(tokens.accessToken, tokens.refreshToken)
      qc.invalidateQueries({ queryKey: ['my-profile'] })
      setBusy(false)
      Alert.alert('পাসওয়ার্ড বদলানো হয়েছে', 'এখন থেকে নতুন পাসওয়ার্ড দিয়ে লগইন করবেন। অন্য ফোন বা কম্পিউটার থেকে বের করে দেওয়া হয়েছে।', [
        { text: 'ঠিক আছে', onPress: () => router.back() },
      ])
    } catch {
      await clearTokens()
      setBusy(false)
      Alert.alert('পাসওয়ার্ড বদলানো হয়েছে', 'নতুন পাসওয়ার্ড দিয়ে আবার লগইন করুন।', [
        { text: 'ঠিক আছে', onPress: () => router.replace('/(auth)/login') },
      ])
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient colors={['#1a4a8f', '#0d2a5a', '#071838']} style={styles.header}>
        <SafeAreaView edges={['top']}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => router.back()} style={styles.back} accessibilityLabel="ফিরে যান">
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </TouchableOpacity>
            <View style={styles.keyBadge}>
              <Ionicons name="key-outline" size={22} color="#e6bf6a" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>পাসওয়ার্ড বদলান</Text>
              <Text style={styles.subtitle} numberOfLines={1}>{me ? me.email : 'নিজের অ্যাকাউন্টের পাসওয়ার্ড'}</Text>
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <PasswordInput label="বর্তমান পাসওয়ার্ড" value={current} onChange={setCurrent} />
          <View style={styles.divider} />
          <PasswordInput label="নতুন পাসওয়ার্ড" value={next} onChange={setNext} />

          {next.length > 0 && (
            <View style={{ marginBottom: 10 }}>
              <View style={styles.meter}>
                {RULES.map((_, i) => (
                  <View key={i} style={[styles.meterBar, { backgroundColor: i < score ? strength.color : '#e5e7eb' }]} />
                ))}
              </View>
              <Text style={styles.meterText}>শক্তি: <Text style={{ fontWeight: '700', color: '#0b1f45' }}>{strength.label}</Text></Text>
            </View>
          )}

          <View style={{ marginBottom: 14 }}>
            {RULES.map((r, i) => (
              <View key={r.label} style={styles.rule}>
                <Ionicons name={passed[i] ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={passed[i] ? '#059669' : '#c3cad6'} />
                <Text style={[styles.ruleText, passed[i] && { color: '#047857' }]}>{r.label}</Text>
              </View>
            ))}
            {next.length > 0 && current.length > 0 && !differs && (
              <View style={styles.rule}>
                <Ionicons name="close-circle" size={18} color="#dc2626" />
                <Text style={[styles.ruleText, { color: '#dc2626' }]}>নতুন পাসওয়ার্ড আগেরটার মতো হতে পারবে না</Text>
              </View>
            )}
          </View>

          <PasswordInput label="নতুন পাসওয়ার্ড আবার লিখুন" value={again} onChange={setAgain} invalid={again.length > 0 && !matches} />
          {again.length > 0 && (
            <Text style={[styles.matchText, { color: matches ? '#047857' : '#dc2626' }]}>
              {matches ? '✓ দুটো মিলেছে' : 'দুটো পাসওয়ার্ড মেলেনি'}
            </Text>
          )}

          {error !== '' && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity style={[styles.button, !ready && styles.buttonDisabled]} onPress={submit} disabled={!ready}>
            {busy ? <ActivityIndicator color="#fff" /> : <Ionicons name="key" size={18} color="#fff" />}
            <Text style={styles.buttonText}>{busy ? 'বদলানো হচ্ছে…' : 'পাসওয়ার্ড বদলান'}</Text>
          </TouchableOpacity>
          <Text style={styles.note}>বদলালে অন্য সব ডিভাইস থেকে লগআউট হয়ে যাবে।</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  header: { paddingBottom: 22 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 10 },
  back: { padding: 6, marginLeft: -6 },
  keyBadge: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(230,191,106,0.35)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 20, fontWeight: '800' },
  subtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 2 },
  body: { flex: 1, backgroundColor: '#f4f6fa' },
  bodyContent: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#fff', borderRadius: 18, padding: 18, borderWidth: 1, borderColor: '#e7ebf2',
    shadowColor: '#0b1f45', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2,
  },
  field: { marginBottom: 12 },
  label: { fontSize: 14, fontWeight: '700', color: '#0b1f45', marginBottom: 6 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#dfe4ee', borderRadius: 12, backgroundColor: '#fff' },
  inputInvalid: { borderColor: '#fca5a5' },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#0b1f45' },
  eye: { paddingHorizontal: 12, paddingVertical: 10 },
  divider: { height: 1, backgroundColor: '#eef1f6', marginVertical: 8 },
  meter: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  meterBar: { flex: 1, height: 6, borderRadius: 3 },
  meterText: { fontSize: 12, color: '#5b6780' },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  ruleText: { fontSize: 13.5, color: '#5b6780' },
  matchText: { fontSize: 13, marginTop: -6, marginBottom: 10 },
  errorBox: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', borderRadius: 12, padding: 12, marginBottom: 12 },
  errorText: { color: '#b91c1c', fontSize: 13.5 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#0f2d5e', borderRadius: 14, paddingVertical: 15, marginTop: 4 },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  note: { textAlign: 'center', fontSize: 12, color: '#8a96a8', marginTop: 10 },
})
