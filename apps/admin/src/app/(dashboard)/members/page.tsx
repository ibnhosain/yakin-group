'use client'
import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { MemberListItem, MemberStatus } from '@yakin/types'
import { formatTaka, formatDate, getStatusLabelBn } from '@yakin/utils'
import { Plus, Search, Eye, Edit2, X, Check, Loader2 } from 'lucide-react'
import Link from 'next/link'

const inputCls = 'w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30 focus:border-[#0f2d5e] font-bengali'

const STATUS_COLORS: Record<MemberStatus, string> = {
  ACTIVE:    'bg-emerald-50 text-emerald-700',
  PENDING:   'bg-amber-50 text-amber-700',
  SUSPENDED: 'bg-red-50 text-red-700',
  EXPIRED:   'bg-gray-100 text-gray-600',
  REJECTED:  'bg-red-100 text-red-800',
}

export default function MembersPage() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [editId, setEditId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState<Record<string, string>>({})
  const [editError, setEditError] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['members', page, search, status],
    queryFn: () => api.get<{ data: MemberListItem[]; pagination: { total: number; totalPages: number } }>(
      `/api/members?page=${page}&limit=20&search=${search}&status=${status}`
    ).then(r => r.data),
  })

  const members = data?.data ?? []
  const pagination = data?.pagination

  // Fetch full member data when editing
  const { data: editRaw, isLoading: editLoading } = useQuery({
    queryKey: ['member-edit', editId],
    queryFn: () => api.get<{ data: Record<string, unknown> }>(`/api/members/${editId}`).then(r => r.data.data),
    enabled: !!editId,
  })

  useEffect(() => {
    if (!editRaw) return
    const m = editRaw as { user: { fullName: string; fullNameBn?: string; phone?: string }; nidNumber?: string; address?: string; permanentAddress?: string; occupation?: string; nomineeName?: string; nomineeRelation?: string; nomineePhone?: string }
    setEditForm({
      fullName: m.user.fullName ?? '', fullNameBn: m.user.fullNameBn ?? '',
      phone: m.user.phone ?? '', nidNumber: m.nidNumber ?? '',
      address: m.address ?? '', permanentAddress: m.permanentAddress ?? '',
      occupation: m.occupation ?? '', nomineeName: m.nomineeName ?? '',
      nomineeRelation: m.nomineeRelation ?? '', nomineePhone: m.nomineePhone ?? '',
    })
  }, [editRaw])

  const editMutation = useMutation({
    mutationFn: (form: Record<string, string>) => api.patch(`/api/members/${editId}`, form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members'] })
      setEditId(null)
      setEditError('')
    },
    onError: (e: { response?: { data?: { messageBn?: string; message?: string } } }) =>
      setEditError(e.response?.data?.messageBn ?? e.response?.data?.message ?? 'ত্রুটি হয়েছে'),
  })

  function openEdit(id: string) {
    setEditId(id)
    setEditForm({})
    setEditError('')
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0e1523] font-bengali">সদস্য ব্যবস্থাপনা</h1>
          <p className="text-sm text-gray-500 font-bengali mt-0.5">
            মোট {pagination?.total ?? 0} জন সদস্য
          </p>
        </div>
        <Link
          href="/members/new"
          className="flex items-center gap-2 px-4 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-medium font-bengali hover:bg-[#0a1c3b] transition"
        >
          <Plus size={15} />
          নতুন সদস্য
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            placeholder="নাম, ফোন বা আইডি দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e] font-bengali"
          />
        </div>
        <select
          value={status}
          onChange={e => { setStatus(e.target.value); setPage(1) }}
          className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e] font-bengali"
        >
          <option value="">সকল স্ট্যাটাস</option>
          <option value="ACTIVE">সক্রিয়</option>
          <option value="PENDING">অপেক্ষমান</option>
          <option value="SUSPENDED">স্থগিত</option>
          <option value="EXPIRED">মেয়াদোত্তীর্ণ</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider font-bengali">সদস্য আইডি</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider font-bengali">নাম</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider font-bengali">ফোন</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider font-bengali">ক্যাটাগরি</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider font-bengali">শেয়ার</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider font-bengali">স্ট্যাটাস</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider font-bengali">যোগদান</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-gray-100 rounded animate-pulse w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-gray-400 font-bengali">
                    কোনো সদস্য পাওয়া যায়নি
                  </td>
                </tr>
              ) : members.map(m => (
                <tr key={m.id} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3 font-mono text-xs text-[#0f2d5e] font-semibold">{m.memberNo}</td>
                  <td className="px-4 py-3 font-medium text-[#0e1523]">{m.fullName}</td>
                  <td className="px-4 py-3 text-gray-600 tabular">{m.phone ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 font-bengali">{m.categoryName}</td>
                  <td className="px-4 py-3 text-right tabular text-gray-700">{m.totalShares.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold font-bengali ${STATUS_COLORS[m.status]}`}>
                      {getStatusLabelBn(m.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(m.membershipDate)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(m.id)} className="p-1.5 hover:bg-gray-100 rounded-lg inline-flex text-gray-500 hover:text-[#0f2d5e]" title="সম্পাদনা">
                        <Edit2 size={14} />
                      </button>
                      <Link href={`/members/detail?id=${m.id}`} className="p-1.5 hover:bg-gray-100 rounded-lg inline-flex text-gray-500 hover:text-[#0f2d5e]" title="বিস্তারিত">
                        <Eye size={15} />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-500 font-bengali">
              পৃষ্ঠা {page} / {pagination.totalPages} (মোট {pagination.total} জন)
            </p>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1}
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 font-bengali">পূর্ববর্তী</button>
              <button onClick={() => setPage(p => Math.min(pagination.totalPages, p+1))} disabled={page === pagination.totalPages}
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 font-bengali">পরবর্তী</button>
            </div>
          </div>
        )}
      </div>
      {/* Edit Modal */}
      {editId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-10 px-4 pb-10 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="text-base font-semibold text-[#0e1523] font-bengali">সদস্য তথ্য সম্পাদনা</h3>
              <button onClick={() => { setEditId(null); setEditError('') }} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={16} /></button>
            </div>
            {editLoading ? (
              <div className="flex items-center justify-center py-16"><Loader2 size={28} className="animate-spin text-[#0f2d5e]" /></div>
            ) : (
              <div className="p-6 space-y-4">
                {editError && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-2 text-sm font-bengali">{editError}</div>}
                <p className="text-xs text-gray-400 font-bengali font-semibold uppercase tracking-wide">ব্যক্তিগত তথ্য</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ['fullName', 'নাম (ইংরেজি)'],
                    ['fullNameBn', 'নাম (বাংলা)'],
                    ['phone', 'ফোন নম্বর'],
                    ['nidNumber', 'NID নম্বর'],
                    ['occupation', 'পেশা'],
                  ].map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-gray-600 font-bengali mb-1">{label}</label>
                      <input className={inputCls} value={editForm[key] ?? ''} onChange={e => setEditForm(f => ({ ...f, [key]: e.target.value }))} />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {[
                    ['address', 'বর্তমান ঠিকানা'],
                    ['permanentAddress', 'স্থায়ী ঠিকানা'],
                  ].map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-gray-600 font-bengali mb-1">{label}</label>
                      <input className={inputCls} value={editForm[key] ?? ''} onChange={e => setEditForm(f => ({ ...f, [key]: e.target.value }))} />
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400 font-bengali font-semibold uppercase tracking-wide pt-1">নমিনি তথ্য</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ['nomineeName', 'নমিনির নাম'],
                    ['nomineeRelation', 'সম্পর্ক'],
                    ['nomineePhone', 'নমিনির ফোন'],
                  ].map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-gray-600 font-bengali mb-1">{label}</label>
                      <input className={inputCls} value={editForm[key] ?? ''} onChange={e => setEditForm(f => ({ ...f, [key]: e.target.value }))} />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-3 justify-end px-6 py-4 border-t border-gray-100">
              <button onClick={() => { setEditId(null); setEditError('') }} className="px-5 py-2 rounded-lg border border-gray-200 text-sm font-bengali text-gray-600 hover:bg-gray-50">বাতিল</button>
              <button
                onClick={() => editMutation.mutate(editForm)}
                disabled={editMutation.isPending || editLoading}
                className="flex items-center gap-2 px-5 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#0a1c3b] disabled:opacity-50"
              >
                {editMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
