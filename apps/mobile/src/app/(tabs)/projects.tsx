import { useState } from 'react'
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatTaka, formatDate } from '@yakin/utils'
import { Briefcase, CheckSquare, Target, Calendar, TrendingUp } from 'lucide-react-native'

interface Project {
  id: string
  name: string
  nameBn?: string
  description?: string
  status: string
  budget: number
  spent: number
  startDate?: string
  endDate?: string
  taskCount: number
  completedTaskCount: number
  milestoneCount: number
  completedMilestoneCount: number
}

const STATUS_BN: Record<string, string> = {
  PLANNING: 'পরিকল্পনা', ACTIVE: 'চলমান', ON_HOLD: 'স্থগিত',
  COMPLETED: 'সম্পন্ন', CANCELLED: 'বাতিল',
}
const STATUS_COLOR: Record<string, string> = {
  PLANNING: '#7c3aed', ACTIVE: '#0d7c5f', ON_HOLD: '#c9902a',
  COMPLETED: '#0f2d5e', CANCELLED: '#94a3b8',
}

function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${pct}%` as `${number}%`, backgroundColor: color }]} />
    </View>
  )
}

export default function ProjectsScreen() {
  const [statusFilter, setStatusFilter] = useState('')

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['projects-mobile', statusFilter],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '50' })
      if (statusFilter) params.set('status', statusFilter)
      return api.get<{ data: Project[] }>(`/api/projects?${params}`).then(r => r.data.data)
    },
  })

  const projects = data ?? []
  const active = projects.filter(p => p.status === 'ACTIVE').length

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8f9fb' }} edges={['top']}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0f2d5e" />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Briefcase size={20} color="#fff" strokeWidth={2} style={{ marginBottom: 6 }} />
          <Text style={styles.headerTitle}>প্রজেক্ট ব্যবস্থাপনা</Text>
          <Text style={styles.headerSub}>চলমান: {active} • মোট: {projects.length}</Text>
        </View>

        <View style={styles.content}>
          {/* Status filter chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
            {[['', 'সব'], ['ACTIVE', 'চলমান'], ['PLANNING', 'পরিকল্পনা'], ['ON_HOLD', 'স্থগিত'], ['COMPLETED', 'সম্পন্ন']].map(([v, l]) => (
              <TouchableOpacity
                key={v}
                onPress={() => setStatusFilter(v)}
                style={[styles.chip, statusFilter === v && styles.chipActive]}
              >
                <Text style={[styles.chipText, statusFilter === v && styles.chipTextActive]}>{l}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {isLoading ? (
            <View style={styles.center}><ActivityIndicator size="large" color="#0f2d5e" /></View>
          ) : projects.length === 0 ? (
            <View style={styles.center}>
              <Briefcase size={40} color="#e2e8f0" />
              <Text style={styles.emptyText}>কোনো প্রজেক্ট পাওয়া যায়নি</Text>
            </View>
          ) : projects.map(p => {
            const budgetUsedPct = p.budget > 0 ? Math.round((p.spent / p.budget) * 100) : 0
            const taskPct = p.taskCount > 0 ? Math.round((p.completedTaskCount / p.taskCount) * 100) : 0

            return (
              <View key={p.id} style={styles.card}>
                {/* Title row */}
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardName}>{p.nameBn ?? p.name}</Text>
                    {p.description ? <Text style={styles.cardDesc} numberOfLines={2}>{p.description}</Text> : null}
                  </View>
                  <View style={[styles.badge, { backgroundColor: STATUS_COLOR[p.status] + '18' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLOR[p.status] ?? '#64748b' }]}>
                      {STATUS_BN[p.status] ?? p.status}
                    </Text>
                  </View>
                </View>

                {/* Dates */}
                {(p.startDate || p.endDate) && (
                  <View style={styles.datesRow}>
                    <Calendar size={12} color="#94a3b8" />
                    <Text style={styles.datesText}>
                      {p.startDate ? formatDate(p.startDate) : '—'}
                      {p.endDate ? ` → ${formatDate(p.endDate)}` : ''}
                    </Text>
                  </View>
                )}

                {/* Task progress */}
                {p.taskCount > 0 && (
                  <View style={styles.progressSection}>
                    <View style={styles.progressHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <CheckSquare size={12} color="#0f2d5e" />
                        <Text style={styles.progressLabel}>টাস্ক অগ্রগতি</Text>
                      </View>
                      <Text style={styles.progressPct}>{p.completedTaskCount}/{p.taskCount}</Text>
                    </View>
                    <ProgressBar value={p.completedTaskCount} max={p.taskCount} color="#0f2d5e" />
                  </View>
                )}

                {/* Budget */}
                {p.budget > 0 && (
                  <View style={styles.progressSection}>
                    <View style={styles.progressHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <TrendingUp size={12} color="#c9902a" />
                        <Text style={styles.progressLabel}>বাজেট ব্যবহার ({budgetUsedPct}%)</Text>
                      </View>
                      <Text style={styles.progressPct}>{formatTaka(p.spent)} / {formatTaka(p.budget)}</Text>
                    </View>
                    <ProgressBar value={p.spent} max={p.budget} color={budgetUsedPct > 90 ? '#dc2626' : '#c9902a'} />
                  </View>
                )}

                {/* Milestone count */}
                {p.milestoneCount > 0 && (
                  <View style={styles.milestonePill}>
                    <Target size={11} color="#7c3aed" />
                    <Text style={styles.milestoneTxt}>{p.completedMilestoneCount}/{p.milestoneCount} মাইলস্টোন</Text>
                  </View>
                )}
              </View>
            )
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  header: { backgroundColor: '#0f2d5e', paddingTop: 20, paddingBottom: 24, paddingHorizontal: 20 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 4 },
  headerSub: { color: 'rgba(255,255,255,0.65)', fontSize: 13 },
  content: { padding: 16 },
  filterScroll: { marginBottom: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', marginRight: 8 },
  chipActive: { backgroundColor: '#0f2d5e', borderColor: '#0f2d5e' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  chipTextActive: { color: '#fff' },
  center: { paddingVertical: 48, alignItems: 'center', gap: 10 },
  emptyText: { fontSize: 14, color: '#94a3b8' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  cardName: { fontSize: 15, fontWeight: '700', color: '#0e1523', marginBottom: 3 },
  cardDesc: { fontSize: 12, color: '#64748b', lineHeight: 17 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  datesRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 10 },
  datesText: { fontSize: 11, color: '#94a3b8' },
  progressSection: { marginTop: 10 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  progressLabel: { fontSize: 11, color: '#64748b' },
  progressPct: { fontSize: 11, color: '#64748b' },
  progressTrack: { height: 6, backgroundColor: '#f1f5f9', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  milestonePill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, backgroundColor: '#f5f3ff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, alignSelf: 'flex-start' },
  milestoneTxt: { fontSize: 11, color: '#7c3aed', fontWeight: '600' },
})
