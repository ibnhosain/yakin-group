'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatTaka, formatDate } from '@yakin/utils'
import { Landmark, Plus, Eye, Search } from 'lucide-react'
import Link from 'next/link'

interface LoanListItem {
  id: string; loanNo: string; status: string
  memberName: string; memberNameBn?: string; memberPhone?: string
  loanProductName: string; interestType: string
  principalAmount: number; emiAmount: number
  totalPayable: number; paidAmount: number; outstandingAmount: number
  interestRate: number; tenureMonths: number
  disbursedAt: string | null; createdAt: string
}

const STATUS_LABEL: Record<string, string> = {
  APPLIED: 'আবেদনকৃত', UNDER_REVIEW: 'পর্যালোচনাধীন',
  APPROVED: 'অনুমোদিত', DISBURSED: 'চলমান',
  CLOSED: 'পরিশোধিত', REJECTED: 'প্রত্যাখ্যাত', DEFAULTED: 'খেলাপি',
}
const STATUS_COLOR: Record<string, string> = {
  APPLIED: 'bg-blue-50 text-blue-700',
  UNDER_REVIEW: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-purple-50 text-purple-700',
  DISBURSED: 'bg-emerald-50 text-emerald-700',
  CLOSED: 'bg-gray-100 text-gray-500',
  REJECTED: 'bg-red-50 text-red-600',
  DEFAULTED: 'bg-red-100 text-red-800',
}

export default function LoansPage() {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['loans', status, page],
    queryFn: () => api.get<{ data: LoanListItem[]; pagination: { total: number; totalPages: number } }>(
      `/api/loans?page=${page}&limit=20${status ? '&status=' + status : ''}`
    ).then(r => r.data),
  })

  const loans = (data?.data ?? []).filter(l =>
    !search || l.memberName.toLowerCase().includes(search.toLowerCase()) ||
    (l.memberNameBn ?? '').includes(search) || l.loanNo.includes(search)
  )
  const pagination = data?.pagination

  // Summary stats
  const all = data?.data ?? []
  const totalOutstanding = all.filter(l => l.status === 'DISBURSED').reduce((s, l) => s + l.outstandingAmount, 0)
  const totalDisbursed = all.filter(l => ['DISBURSED', 'CLOSED'].includes(l.status)).reduce((s, l) => s + l.principalAmount, 0)
  const pendingCount = all.filter(l => ['APPLIED', 'UNDER_REVIEW', 'APPROVED'].includes(l.status)).length

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0e1523] font-bengali">ঋণ ব্যবস্থাপনা</h1>
          <p className="text-sm text-gray-500 font-bengali mt-0.5">সদস্যদের ঋণ আবেদন ও পরিশোধ ট্র্যাক করুন</p>
        </div>
        <Link href="/loans/new"
          className="flex items-center gap-2 px-4 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] transition">
          <Plus size={15} /> নতুন ঋণ
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'মোট বকেয়া', value: formatTaka(totalOutstanding), color: 'border-[#0f2d5e]' },
          { label: 'মোট বিতরণ', value: formatTaka(totalDisbursed), color: 'border-emerald-500' },
          { label: 'অনিষ্পন্ন আবেদন', value: String(pendingCount), color: 'border-amber-500' },
        ].map(s => (
          <div key={s.label} className={`bg-white rounded-xl border border-gray-100 p-4 border-l-4 ${s.color}`}>
            <p className="text-xs text-gray-400 font-bengali mb-1">{s.label}</p>
            <p className="text-xl font-bold text-[#0e1523]">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="ঋণ নং বা নাম দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/20 font-bengali" />
        </div>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}
          className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/20 font-bengali">
          <option value="">সকল স্ট্যাটাস</option>
          {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                {['ঋণ নং', 'সদস্য', 'পণ্য', 'মূলধন', 'মাসিক কিস্তি', 'বকেয়া', 'স্ট্যাটাস', 'তারিখ', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase font-bengali">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {isLoading ? Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>{Array.from({ length: 9 }).map((_, j) => (
                  <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td>
                ))}</tr>
              )) : loans.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-14 text-center">
                  <Landmark size={36} className="mx-auto text-gray-200 mb-3" />
                  <p className="text-gray-400 font-bengali">কোনো ঋণ পাওয়া যায়নি</p>
                </td></tr>
              ) : loans.map(loan => (
                <tr key={loan.id} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3 font-mono text-xs text-[#0f2d5e] font-semibold">{loan.loanNo}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0e1523] font-bengali">{loan.memberNameBn ?? loan.memberName}</div>
                    {loan.memberPhone && <div className="text-xs text-gray-400">{loan.memberPhone}</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600 font-bengali">
                    <div>{loan.loanProductName}</div>
                    <div className="text-gray-400">{loan.interestRate}% · {loan.interestType === 'FLAT' ? 'সমান' : 'হ্রাসমান'}</div>
                  </td>
                  <td className="px-4 py-3 font-bengali text-gray-700">{formatTaka(loan.principalAmount)}</td>
                  <td className="px-4 py-3 font-bengali text-gray-700">{formatTaka(loan.emiAmount)}</td>
                  <td className="px-4 py-3 font-bold font-bengali text-[#0f2d5e]">{formatTaka(loan.outstandingAmount)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold font-bengali ${STATUS_COLOR[loan.status] ?? 'bg-gray-100 text-gray-500'}`}>
                      {STATUS_LABEL[loan.status] ?? loan.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{formatDate(loan.createdAt)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/loans/detail?id=${loan.id}`} className="p-1.5 hover:bg-gray-100 rounded-lg inline-flex text-gray-500 hover:text-[#0f2d5e]">
                      <Eye size={15} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pagination && pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-500 font-bengali">পৃষ্ঠা {page} / {pagination.totalPages}</p>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 font-bengali">পূর্ববর্তী</button>
              <button onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} disabled={page === pagination.totalPages}
                className="px-3 py-1.5 text-xs rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 font-bengali">পরবর্তী</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
