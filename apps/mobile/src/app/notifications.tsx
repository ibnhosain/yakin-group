import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { api } from '@/lib/api'
import { Bell, ArrowLeft, CheckCheck, Info, AlertCircle, CheckCircle2, Banknote, Users } from 'lucide-react-native'

interface Notification {
  id: string
  type: string
  title: string
  titleBn?: string
  body?: string
  bodyBn?: string
  isRead: boolean
  createdAt: string
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'এইমাত্র'
  if (mins < 60) return `${mins} মিনিট আগে`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} ঘণ্টা আগে`
  const days = Math.floor(hrs / 24)
  return `${days} দিন আগে`
}

function NotifIcon({ type }: { type: string }) {
  const iconProps = { size: 18, strokeWidth: 2 }
  if (type.includes('PAYROLL')) return <Banknote {...iconProps} color="#0d7c5f" />
  if (type.includes('LEAVE')) return <CheckCircle2 {...iconProps} color="#c9902a" />
  if (type.includes('MEMBER')) return <Users {...iconProps} color="#0f2d5e" />
  if (type.includes('ALERT') || type.includes('WARNING')) return <AlertCircle {...iconProps} color="#dc2626" />
  return <Info {...iconProps} color="#64748b" />
}

function iconBg(type: string): string {
  if (type.includes('PAYROLL')) return '#ecfdf5'
  if (type.includes('LEAVE')) return '#fffbeb'
  if (type.includes('MEMBER')) return '#eff6ff'
  if (type.includes('ALERT') || type.includes('WARNING')) return '#fef2f2'
  return '#f8fafc'
}

export default function NotificationsScreen() {
  const qc = useQueryClient()

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['notifications-mobile'],
    queryFn: () => api.get<{ data: Notification[] }>('/api/notifications?limit=50').then(r => r.data.data),
  })

  const readMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/api/notifications/${id}/read`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications-mobile'] }),
  })

  const readAllMutation = useMutation({
    mutationFn: () => api.patch('/api/notifications/mark-all-read', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications-mobile'] }),
  })

  const notifications = data ?? []
  const unreadCount = notifications.filter(n => !n.isRead).length

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8f9fb' }} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#0e1523" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>বিজ্ঞপ্তি</Text>
        {unreadCount > 0 ? (
          <TouchableOpacity
            onPress={() => readAllMutation.mutate()}
            disabled={readAllMutation.isPending}
            style={styles.markAllBtn}
          >
            {readAllMutation.isPending
              ? <ActivityIndicator size="small" color="#0f2d5e" />
              : <CheckCheck size={18} color="#0f2d5e" />}
          </TouchableOpacity>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      {unreadCount > 0 && (
        <View style={styles.unreadBanner}>
          <Bell size={13} color="#0f2d5e" />
          <Text style={styles.unreadText}>{unreadCount}টি অপঠিত বিজ্ঞপ্তি</Text>
          <TouchableOpacity onPress={() => readAllMutation.mutate()}>
            <Text style={styles.unreadAction}>সব পঠিত করুন</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#0f2d5e" />}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <View style={styles.center}><ActivityIndicator size="large" color="#0f2d5e" /></View>
        ) : notifications.length === 0 ? (
          <View style={styles.center}>
            <Bell size={48} color="#e2e8f0" />
            <Text style={styles.emptyTitle}>কোনো বিজ্ঞপ্তি নেই</Text>
            <Text style={styles.emptyText}>নতুন কিছু হলে এখানে দেখাবে</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {notifications.map(n => (
              <TouchableOpacity
                key={n.id}
                style={[styles.item, !n.isRead && styles.itemUnread]}
                onPress={() => { if (!n.isRead) readMutation.mutate(n.id) }}
                activeOpacity={0.7}
              >
                <View style={[styles.iconWrap, { backgroundColor: iconBg(n.type) }]}>
                  <NotifIcon type={n.type} />
                </View>
                <View style={styles.itemBody}>
                  <Text style={[styles.itemTitle, !n.isRead && styles.itemTitleUnread]}>
                    {n.titleBn ?? n.title}
                  </Text>
                  {(n.bodyBn ?? n.body) ? (
                    <Text style={styles.itemDesc} numberOfLines={2}>{n.bodyBn ?? n.body}</Text>
                  ) : null}
                  <Text style={styles.itemTime}>{timeAgo(n.createdAt)}</Text>
                </View>
                {!n.isRead && <View style={styles.dot} />}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#0e1523' },
  markAllBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center' },
  unreadBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#eff6ff', paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#dbeafe',
  },
  unreadText: { flex: 1, fontSize: 12, color: '#0f2d5e', fontWeight: '600' },
  unreadAction: { fontSize: 12, color: '#0f2d5e', fontWeight: '700', textDecorationLine: 'underline' },
  center: { paddingTop: 80, alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#94a3b8', marginTop: 8 },
  emptyText: { fontSize: 13, color: '#cbd5e1' },
  list: { paddingVertical: 8 },
  item: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f8fafc',
  },
  itemUnread: { backgroundColor: '#fafcff' },
  iconWrap: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  itemBody: { flex: 1 },
  itemTitle: { fontSize: 14, fontWeight: '500', color: '#475569', marginBottom: 3, lineHeight: 20 },
  itemTitleUnread: { fontWeight: '700', color: '#0e1523' },
  itemDesc: { fontSize: 12, color: '#94a3b8', lineHeight: 17, marginBottom: 4 },
  itemTime: { fontSize: 11, color: '#cbd5e1' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#0f2d5e', marginTop: 6, flexShrink: 0 },
})
