import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { api, clearTokens } from '@/lib/api'
import { User, Mail, Phone, Shield, LogOut, ChevronRight, Bell, Info, KeyRound } from 'lucide-react-native'

interface UserProfile {
  id: string
  email: string
  fullName: string
  fullNameBn?: string
  phone?: string
  // /api/auth/me: role = { name, displayName }, roleName = 'super_admin' …
  role?: { name?: string; displayName?: string } | string
  roleName?: string
  permissions: string[]
  createdAt: string
}

const ROLE_BN: Record<string, string> = {
  SUPER_ADMIN: 'সুপার অ্যাডমিন',
  ADMIN: 'অ্যাডমিন',
  MANAGER: 'ম্যানেজার',
  ACCOUNTANT: 'হিসাবরক্ষক',
  HR_MANAGER: 'এইচআর ম্যানেজার',
  VIEWER: 'পর্যবেক্ষক',
  MEMBER: 'সদস্য',
  INVESTOR: 'বিনিয়োগকারী',
  EMPLOYEE: 'কর্মী',
}

// ভূমিকার নাম — আগে role লেখা হিসেবে আসত, এখন object; লেখা হিসেবে দেখানো যায় এমন কিছুই ফেরত দেয়
function roleLabel(p?: UserProfile): string {
  if (!p) return '—'
  const obj = typeof p.role === 'object' ? p.role : undefined
  const key = (p.roleName ?? obj?.name ?? (typeof p.role === 'string' ? p.role : '')).toUpperCase()
  return ROLE_BN[key] ?? obj?.displayName ?? key ?? '—'
}

export default function ProfileScreen() {
  const { data: profile, isLoading } = useQuery({
    queryKey: ['my-profile'],
    queryFn: () => api.get<{ data: UserProfile }>('/api/auth/me').then(r => r.data.data),
  })

  const handleLogout = () => {
    Alert.alert(
      'লগআউট',
      'আপনি কি নিশ্চিত লগআউট করতে চান?',
      [
        { text: 'না', style: 'cancel' },
        {
          text: 'হ্যাঁ, লগআউট',
          style: 'destructive',
          onPress: async () => {
            try { await api.post('/api/auth/logout', {}) } catch { /* ignore */ }
            await clearTokens()
            router.replace('/(auth)/login')
          },
        },
      ]
    )
  }

  if (isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#f8f9fb' }} edges={['top']}>
        <View style={styles.center}><ActivityIndicator size="large" color="#0f2d5e" /></View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8f9fb' }} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header card */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(profile?.fullNameBn ?? profile?.fullName ?? 'U').charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={styles.name}>{profile?.fullNameBn ?? profile?.fullName ?? '—'}</Text>
          <View style={styles.roleBadge}>
            <Shield size={11} color="#0f2d5e" />
            <Text style={styles.roleText}>{roleLabel(profile)}</Text>
          </View>
        </View>

        <View style={styles.content}>
          {/* Contact info */}
          <Text style={styles.sectionTitle}>যোগাযোগ</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}><Mail size={16} color="#0f2d5e" /></View>
              <View>
                <Text style={styles.infoLabel}>ইমেইল</Text>
                <Text style={styles.infoValue}>{profile?.email ?? '—'}</Text>
              </View>
            </View>
            {profile?.phone && (
              <View style={[styles.infoRow, styles.infoRowBorder]}>
                <View style={styles.infoIcon}><Phone size={16} color="#0f2d5e" /></View>
                <View>
                  <Text style={styles.infoLabel}>ফোন</Text>
                  <Text style={styles.infoValue}>{profile.phone}</Text>
                </View>
              </View>
            )}
          </View>

          {/* নিরাপত্তা — পাসওয়ার্ড বদলান */}
          <Text style={styles.sectionTitle}>নিরাপত্তা</Text>
          <View style={styles.infoCard}>
            <TouchableOpacity style={styles.infoRow} onPress={() => router.push('/change-password')}>
              <View style={[styles.infoIcon, { backgroundColor: '#fdf6e3' }]}><KeyRound size={16} color="#b8862b" /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoValue}>পাসওয়ার্ড বদলান</Text>
                <Text style={styles.infoLabel}>নিজের লগইনের পাসওয়ার্ড</Text>
              </View>
              <ChevronRight size={16} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          {/* Permissions */}
          {(profile?.permissions?.length ?? 0) > 0 && (
            <>
              <Text style={styles.sectionTitle}>অনুমতি</Text>
              <View style={styles.infoCard}>
                <View style={styles.permissionsGrid}>
                  {(profile?.permissions ?? []).slice(0, 8).map(perm => (
                    <View key={perm} style={styles.permBadge}>
                      <Text style={styles.permText}>{perm}</Text>
                    </View>
                  ))}
                  {(profile?.permissions?.length ?? 0) > 8 && (
                    <View style={styles.permBadge}>
                      <Text style={styles.permText}>+{(profile?.permissions?.length ?? 0) - 8} আরো</Text>
                    </View>
                  )}
                </View>
              </View>
            </>
          )}

          {/* App info */}
          <Text style={styles.sectionTitle}>অ্যাপ</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}><Info size={16} color="#0f2d5e" /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>সংস্করণ</Text>
                <Text style={styles.infoValue}>ইয়াকিন গ্রুপ v1.0.0</Text>
              </View>
              <Text style={styles.infoSub}>ব্যবসা ব্যবস্থাপনা</Text>
            </View>
            <TouchableOpacity style={[styles.infoRow, styles.infoRowBorder]}>
              <View style={styles.infoIcon}><Bell size={16} color="#0f2d5e" /></View>
              <Text style={[styles.infoValue, { flex: 1 }]}>বিজ্ঞপ্তি সেটিংস</Text>
              <ChevronRight size={16} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          {/* Logout */}
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <LogOut size={18} color="#dc2626" />
            <Text style={styles.logoutText}>লগআউট করুন</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { backgroundColor: '#0f2d5e', paddingTop: 24, paddingBottom: 32, alignItems: 'center' },
  avatar: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  avatarText: { color: '#fff', fontSize: 28, fontWeight: '800' },
  name: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  roleBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  roleText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  content: { padding: 16 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 8, marginLeft: 4 },
  infoCard: {
    backgroundColor: '#fff', borderRadius: 14,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  infoRowBorder: { borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  infoIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center' },
  infoLabel: { fontSize: 11, color: '#94a3b8', marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#0e1523' },
  infoSub: { fontSize: 11, color: '#94a3b8' },
  permissionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 14 },
  permBadge: { backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  permText: { fontSize: 10, color: '#0f2d5e', fontWeight: '600', fontVariant: ['tabular-nums'] },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    marginTop: 24, marginBottom: 16, padding: 16,
    backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#fecaca',
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: '#dc2626' },
})
