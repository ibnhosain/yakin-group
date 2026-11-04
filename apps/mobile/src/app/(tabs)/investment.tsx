import { useState } from 'react'
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatTaka, formatDate } from '@yakin/utils'
import { TrendingUp, Users, ArrowUpRight, ArrowDownRight } from 'lucide-react-native'

interface Investment {
  id: string
  investorId: string
  investorName: string
  investorNameBn?: string
  type: string
  amount: number
  returnAmount: number
  returnRate: number
  startDate: string
  endDate?: string
  status: string
  note?: string
}

interface InvestorSummary {
  id: string
  fullName: string
  fullNameBn?: string
  investorNo: string
  totalInvested: number
  totalReturn: number
  activeInvestments: number
  status: string
}

const TYPE_BN: Record<string, string> = {
  EQUITY: 'ইকুইটি', LOAN: 'ঋণ', PARTNERSHIP: 'অংশীদারিত্ব',
  MUDARABA: 'মুদারাবা', MUSHARAKA: 'মুশারাকা', OTHER: 'অন্যান্য',
}
const STATUS_BN: Record<string, string> = {
  ACTIVE: 'চলমান', MATURED: 'পরিপক্ব', CLOSED: 'বন্ধ', PENDING: 'মুলতুবি',
}
const STATUS_COLOR: Record<string, string> = {
  ACTIVE: '#0d7c5f', MATURED: '#c9902a', CLOSED: '#94a3b8', PENDING: '#7c3aed',
}

export default function InvestmentScreen() {
  const [view, setView] = useState<'investments' | 'investors'>('investments')

  const { data: invData, isLoading: invLoading, refetch: refetchInv, isRefetching: invRefetching } = useQuery({
    queryKey: ['investments-mobile'],
    queryFn: () => api.get<{ data: Investment[] }>('/api/investments?limit=50').then(r => r.data.data),
    enabled: view === 'investments',
  })

  const { data: investorData, isLoading: investorLoading, refetch: refetchInvestors, isRefetching: investorRefetching } = useQuery({
    queryKey: ['investors-mobile'],
    queryFn: () => api.get<{ data: InvestorSummary[] }>('/api/investors?limit=50').then(r => r.data.data),
    enabled: view === 'investors',
  })

  const investments = invData ?? []
  const totalInvested = investments.reduce((s, i) => s + i.amount, 0)
  const totalReturn = investments.reduce((s, i) => s + i.returnAmount, 0)

  const isLoading = view === 'investments' ? invLoading : investorLoading
  const isRefetching = view === 'investments' ? invRefetching : investorRefetching
  const refetch = view === 'investments' ? refetchInv : refetchInvestors

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8f9fb' }} edges={['top']}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0f2d5e" />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TrendingUp size={20} color="#fff" strokeWidth={2} style={{ marginBottom: 6 }} />
          <Text style={styles.headerTitle}>বিনিয়োগ ব্যবস্থাপনা</Text>
          <View style={styles.headerStats}>
            <View style={styles.headerStat}>
              <Text style={styles.headerStatVal}>{formatTaka(totalInvested)}</Text>
              <Text style={styles.headerStatLabel}>মোট বিনিয়োগ</Text>
            </View>
            <View style={styles.headerDivider} />
            <View style={styles.headerStat}>
              <Text style={styles.headerStatVal}>{formatTaka(totalReturn)}</Text>
              <Text style={styles.headerStatLabel}>মোট রিটার্ন</Text>
            </View>
          </View>
        </View>

        <View style={styles.content}>
          {/* Toggle */}
          <View style={styles.toggle}>
            <TouchableOpacity
              style={[styles.toggleBtn, view === 'investments' && styles.toggleBtnActive]}
              onPress={() => setView('investments')}
            >
              <Text style={[styles.toggleText, view === 'investments' && styles.toggleTextActive]}>বিনিয়োগ</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, view === 'investors' && styles.toggleBtnActive]}
              onPress={() => setView('investors')}
            >
              <Text style={[styles.toggleText, view === 'investors' && styles.toggleTextActive]}>বিনিয়োগকারী</Text>
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <View style={styles.center}><ActivityIndicator size="large" color="#0f2d5e" /></View>
          ) : view === 'investments' ? (
            investments.length === 0 ? (
              <View style={styles.center}>
                <TrendingUp size={40} color="#e2e8f0" />
                <Text style={styles.emptyText}>কোনো বিনিয়োগ নেই</Text>
              </View>
            ) : investments.map(inv => (
              <View key={inv.id} style={styles.card}>
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardName}>{inv.investorNameBn ?? inv.investorName}</Text>
                    <Text style={styles.cardSub}>{TYPE_BN[inv.type] ?? inv.type} • {formatDate(inv.startDate)}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: STATUS_COLOR[inv.status] + '18' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLOR[inv.status] ?? '#64748b' }]}>
                      {STATUS_BN[inv.status] ?? inv.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.amountRow}>
                  <View style={styles.amountBlock}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <ArrowDownRight size={14} color="#0f2d5e" />
                      <Text style={styles.amountLabel}>বিনিয়োগ</Text>
                    </View>
                    <Text style={styles.amountVal}>{formatTaka(inv.amount)}</Text>
                  </View>
                  <View style={styles.amountBlock}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <ArrowUpRight size={14} color="#0d7c5f" />
                      <Text style={styles.amountLabel}>রিটার্ন</Text>
                    </View>
                    <Text style={[styles.amountVal, { color: '#0d7c5f' }]}>{formatTaka(inv.returnAmount)}</Text>
                  </View>
                  <View style={styles.amountBlock}>
                    <Text style={styles.amountLabel}>হার</Text>
                    <Text style={[styles.amountVal, { color: '#c9902a' }]}>{inv.returnRate}%</Text>
                  </View>
                </View>
              </View>
            ))
          ) : (
            (investorData ?? []).length === 0 ? (
              <View style={styles.center}>
                <Users size={40} color="#e2e8f0" />
                <Text style={styles.emptyText}>কোনো বিনিয়োগকারী নেই</Text>
              </View>
            ) : (investorData ?? []).map(inv => (
              <View key={inv.id} style={styles.card}>
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardName}>{inv.fullNameBn ?? inv.fullName}</Text>
                    <Text style={styles.cardSub}>আইডি: {inv.investorNo}</Text>
                  </View>
                  <Text style={[styles.badge, { color: inv.status === 'ACTIVE' ? '#0d7c5f' : '#94a3b8', fontSize: 11, fontWeight: '700' }]}>
                    {inv.status === 'ACTIVE' ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                  </Text>
                </View>
                <View style={styles.amountRow}>
                  <View style={styles.amountBlock}>
                    <Text style={styles.amountLabel}>মোট বিনিয়োগ</Text>
                    <Text style={styles.amountVal}>{formatTaka(inv.totalInvested)}</Text>
                  </View>
                  <View style={styles.amountBlock}>
                    <Text style={styles.amountLabel}>মোট রিটার্ন</Text>
                    <Text style={[styles.amountVal, { color: '#0d7c5f' }]}>{formatTaka(inv.totalReturn)}</Text>
                  </View>
                  <View style={styles.amountBlock}>
                    <Text style={styles.amountLabel}>চলমান</Text>
                    <Text style={[styles.amountVal, { color: '#0f2d5e' }]}>{inv.activeInvestments}</Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  header: { backgroundColor: '#0f2d5e', paddingTop: 20, paddingBottom: 24, paddingHorizontal: 20 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 16 },
  headerStats: { flexDirection: 'row', alignItems: 'center' },
  headerStat: { flex: 1 },
  headerStatVal: { color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 2 },
  headerStatLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
  headerDivider: { width: 1, height: 32, backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: 20 },
  content: { padding: 16 },
  toggle: { flexDirection: 'row', backgroundColor: '#e2e8f0', borderRadius: 10, padding: 3, marginBottom: 16 },
  toggleBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  toggleBtnActive: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  toggleText: { fontSize: 13, fontWeight: '600', color: '#94a3b8' },
  toggleTextActive: { color: '#0f2d5e' },
  center: { paddingVertical: 48, alignItems: 'center', gap: 10 },
  emptyText: { fontSize: 14, color: '#94a3b8' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  cardName: { fontSize: 15, fontWeight: '700', color: '#0e1523', marginBottom: 3 },
  cardSub: { fontSize: 11, color: '#94a3b8' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  amountRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 12, gap: 4 },
  amountBlock: { flex: 1 },
  amountLabel: { fontSize: 10, color: '#94a3b8', marginBottom: 3 },
  amountVal: { fontSize: 13, fontWeight: '700', color: '#0e1523' },
})
