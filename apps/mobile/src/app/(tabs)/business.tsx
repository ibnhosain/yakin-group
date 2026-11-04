import { useState } from 'react'
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatTaka } from '@yakin/utils'
import { Building2, TrendingUp, MapPin, ChevronRight } from 'lucide-react-native'

interface Property {
  id: string
  name: string
  nameBn?: string
  type: string
  location?: string
  currentValue: number
  purchasePrice: number
  status: string
}

const PROPERTY_TYPE_BN: Record<string, string> = {
  LAND: 'জমি', BUILDING: 'ভবন', APARTMENT: 'অ্যাপার্টমেন্ট',
  COMMERCIAL: 'বাণিজ্যিক', INDUSTRIAL: 'শিল্প', OTHER: 'অন্যান্য',
}
const STATUS_BN: Record<string, string> = {
  OWNED: 'নিজস্ব', RENTED_OUT: 'ভাড়ায়', UNDER_CONSTRUCTION: 'নির্মাণাধীন',
  FOR_SALE: 'বিক্রয়যোগ্য', SOLD: 'বিক্রিত',
}
const STATUS_COLOR: Record<string, string> = {
  OWNED: '#0d7c5f', RENTED_OUT: '#0f2d5e', UNDER_CONSTRUCTION: '#c9902a',
  FOR_SALE: '#7c3aed', SOLD: '#94a3b8',
}

export default function BusinessScreen() {
  const [typeFilter, setTypeFilter] = useState('')

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['properties-mobile', typeFilter],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '50' })
      if (typeFilter) params.set('type', typeFilter)
      return api.get<{ data: Property[]; pagination: { total: number } }>(`/api/properties?${params}`).then(r => r.data)
    },
  })

  const properties = data?.data ?? []
  const totalValue = properties.reduce((s, p) => s + p.currentValue, 0)

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8f9fb' }} edges={['top']}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0f2d5e" />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Building2 size={20} color="#fff" strokeWidth={2} style={{ marginBottom: 6 }} />
          <Text style={styles.headerTitle}>সম্পত্তি ব্যবস্থাপনা</Text>
          <Text style={styles.headerSub}>মোট সম্পদ মূল্য: {formatTaka(totalValue)}</Text>
        </View>

        <View style={styles.content}>
          {/* Type filter chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
            {[['', 'সব'], ['LAND', 'জমি'], ['BUILDING', 'ভবন'], ['APARTMENT', 'অ্যাপার্টমেন্ট'], ['COMMERCIAL', 'বাণিজ্যিক']].map(([v, l]) => (
              <TouchableOpacity
                key={v}
                onPress={() => setTypeFilter(v)}
                style={[styles.chip, typeFilter === v && styles.chipActive]}
              >
                <Text style={[styles.chipText, typeFilter === v && styles.chipTextActive]}>{l}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* List */}
          {isLoading ? (
            <View style={styles.center}><ActivityIndicator size="large" color="#0f2d5e" /></View>
          ) : properties.length === 0 ? (
            <View style={styles.center}>
              <Building2 size={40} color="#e2e8f0" />
              <Text style={styles.emptyText}>কোনো সম্পত্তি পাওয়া যায়নি</Text>
            </View>
          ) : properties.map(p => {
            const gain = p.currentValue - p.purchasePrice
            return (
              <View key={p.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardName}>{p.nameBn ?? p.name}</Text>
                    <View style={styles.cardMeta}>
                      <Text style={styles.cardType}>{PROPERTY_TYPE_BN[p.type] ?? p.type}</Text>
                      {p.location ? (
                        <View style={styles.locationRow}>
                          <MapPin size={11} color="#94a3b8" />
                          <Text style={styles.locationText}>{p.location}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <View style={[styles.badge, { backgroundColor: STATUS_COLOR[p.status] + '18' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLOR[p.status] ?? '#64748b' }]}>
                      {STATUS_BN[p.status] ?? p.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardValues}>
                  <View style={styles.valueBlock}>
                    <Text style={styles.valueLabel}>বর্তমান মূল্য</Text>
                    <Text style={styles.valueAmount}>{formatTaka(p.currentValue)}</Text>
                  </View>
                  <View style={styles.valueBlock}>
                    <Text style={styles.valueLabel}>ক্রয় মূল্য</Text>
                    <Text style={[styles.valueAmount, { color: '#64748b' }]}>{formatTaka(p.purchasePrice)}</Text>
                  </View>
                  <View style={styles.valueBlock}>
                    <Text style={styles.valueLabel}>লাভ/ক্ষতি</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <TrendingUp size={12} color={gain >= 0 ? '#0d7c5f' : '#dc2626'} />
                      <Text style={[styles.valueAmount, { color: gain >= 0 ? '#0d7c5f' : '#dc2626' }]}>
                        {formatTaka(Math.abs(gain))}
                      </Text>
                    </View>
                  </View>
                </View>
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
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  cardName: { fontSize: 15, fontWeight: '700', color: '#0e1523', marginBottom: 4 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardType: { fontSize: 11, color: '#94a3b8', backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  locationText: { fontSize: 11, color: '#94a3b8' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  cardValues: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 12, gap: 4 },
  valueBlock: { flex: 1 },
  valueLabel: { fontSize: 10, color: '#94a3b8', marginBottom: 3 },
  valueAmount: { fontSize: 13, fontWeight: '700', color: '#0e1523' },
})
