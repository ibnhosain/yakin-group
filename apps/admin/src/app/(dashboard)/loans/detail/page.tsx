'use client'
import { Suspense } from 'react'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams, useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { formatTaka, formatDate } from '@yakin/utils'
import {
  ArrowLeft, CheckCircle, XCircle, Banknote, AlertTriangle,
  ClipboardCheck, Clock, Loader2, Plus, ChevronDown, ChevronUp
} from 'lucide-react'
import Link from 'next/link'

// ─── Types ──────────────────────────────────────────────────────

interface ScheduleRow { no: number; dueDate: string; principal: number; interest: number; emi: number; balance: number }
interface Repayment {
  id: string; installmentNo: number; amount: number; principal: number
  interest: number; balanceAfter: number; paidDate: string; paymentMethod: string; note?: string; referenceNo?: string
}
interface LoanDetail {
  id: string; loanNo: string; status: string
  principalAmount: number; emiAmount: number; totalPayable: number
  paidAmount: number; outstandingAmount: number
  interestRate: number; interestType: string; tenureMonths: number
  purpose?: string; collateral?: string
  guarantorName?: string; guarantorPhone?: string; guarantorNid?: string
  rejectedReason?: string
  disbursedAt?: string; firstEmiDate?: string; closedAt?: string; createdAt: string; approvedAt?: string
  member: { memberNo: string; user: { fullName: string; fullNameBn?: string; phone?: string; email?: string } }
  loanProduct: { name: string; nameBn: string; interestType: string }
  approvedBy?: { fullName: string }
  repayments: Repayment[]
  schedule: ScheduleRow[]
}

// ─── Helpers ────────────────────────────────────────────────────

const STATUS_LABEL: Record<string, string> = {
  APPLIED: 'আবেদনকৃত', UNDER_REVIEW: 'পর্যালোচনাধীন',
  APPROVED: 'অনুমোদিত', DISBURSED: 'চলমান',
  CLOSED: 'পরিশোধিত', REJECTED: 'প্রত্যাখ্যাত', DEFAULTED: 'খেলাপি',
}
const STATUS_COLOR: Record<string, string> = {
  APPLIED: 'bg-blue-50 text-blue-700 border-blue-200',
  UNDER_REVIEW: 'bg-amber-50 text-amber-700 border-amber-200',
  APPROVED: 'bg-purple-50 text-purple-700 border-purple-200',
  DISBURSED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLOSED: 'bg-gray-100 text-gray-500 border-gray-200',
  REJECTED: 'bg-red-50 text-red-600 border-red-200',
  DEFAULTED: 'bg-red-100 text-red-800 border-red-200',
}

const PAYMENT_METHODS: Record<string, string> = {
  CASH: 'নগদ', BANK_TRANSFER: 'ব্যাংক', CHEQUE: 'চেক',
  MOBILE_BANKING: 'মোবাইল ব্যাংকিং', ONLINE: 'অনলাইন', OTHER: 'অন্যান্য',
}

const inputCls = 'w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30 focus:border-[#0f2d5e] font-bengali'

// ─── Page ───────────────────────────────────────────────────────

function LoanDetailPage() {
  const id = useSearchParams().get('id') ?? ''
  const router = useRouter()
  const qc = useQueryClient()

  const [showSchedule, setShowSchedule] = useState(false)
  const [modal, setModal] = useState<'repayment' | 'reject' | 'disburse' | null>(null)

  // Repayment form
  const [repForm, setRepForm] = useState({ amount: '', paidDate: '', paymentMethod: 'CASH', referenceNo: '', note: '' })
  // Reject form
  const [rejectReason, setRejectReason] = useState('')
  // Disburse form
  const [disburseForm, setDisburseForm] = useState({ disbursedAt: '', firstEmiDate: '' })

  const [actionError, setActionError] = useState('')

  const { data: loan, isLoading } = useQuery({
    queryKey: ['loan', id],
    queryFn: () => api.get<{ data: LoanDetail }>(`/api/loans/${id}`).then(r => r.data.data),
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['loan', id] })

  const reviewMutation = useMutation({
    mutationFn: () => api.patch(`/api/loans/${id}/review`),
    onSuccess: invalidate,
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setActionError(e.response?.data?.messageBn ?? 'ত্রুটি'),
  })
  const approveMutation = useMutation({
    mutationFn: () => api.patch(`/api/loans/${id}/approve`),
    onSuccess: invalidate,
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setActionError(e.response?.data?.messageBn ?? 'ত্রুটি'),
  })
  const rejectMutation = useMutation({
    mutationFn: () => api.patch(`/api/loans/${id}/reject`, { reason: rejectReason }),
    onSuccess: () => { invalidate(); setModal(null) },
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setActionError(e.response?.data?.messageBn ?? 'ত্রুটি'),
  })
  const disburseMutation = useMutation({
    mutationFn: () => api.patch(`/api/loans/${id}/disburse`, {
      disbursedAt: disburseForm.disbursedAt || undefined,
      firstEmiDate: disburseForm.firstEmiDate || undefined,
    }),
    onSuccess: () => { invalidate(); setModal(null) },
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setActionError(e.response?.data?.messageBn ?? 'ত্রুটি'),
  })
  const repaymentMutation = useMutation({
    mutationFn: () => api.post(`/api/loans/${id}/repayments`, {
      amount: Math.round(parseFloat(repForm.amount || '0') * 100),
      paidDate: repForm.paidDate || undefined,
      paymentMethod: repForm.paymentMethod,
      referenceNo: repForm.referenceNo || undefined,
      note: repForm.note || undefined,
    }),
    onSuccess: () => {
      invalidate()
      setModal(null)
      setRepForm({ amount: '', paidDate: '', paymentMethod: 'CASH', referenceNo: '', note: '' })
    },
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setActionError(e.response?.data?.messageBn ?? 'ত্রুটি'),
  })
  const defaultMutation = useMutation({
    mutationFn: () => api.patch(`/api/loans/${id}/default`),
    onSuccess: invalidate,
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setActionError(e.response?.data?.messageBn ?? 'ত্রুটি'),
  })

  if (isLoading) return (
    <div className="flex items-center justify-center h-64">
      <Loader2 size={28} className="animate-spin text-[#0f2d5e]" />
    </div>
  )
  if (!loan) return (
    <div className="text-center py-24">
      <p className="text-gray-400 font-bengali">ঋণ পাওয়া যায়নি</p>
      <Link href="/loans" className="text-sm text-[#0f2d5e] mt-2 inline-block font-bengali">← ফিরে যান</Link>
    </div>
  )

  const paid = loan.paidAmount / loan.totalPayable * 100

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Link href="/loans" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500"><ArrowLeft size={18} /></Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold text-[#0e1523] font-mono">{loan.loanNo}</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border font-bengali ${STATUS_COLOR[loan.status] ?? 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                {STATUS_LABEL[loan.status] ?? loan.status}
              </span>
            </div>
            <p className="text-sm text-gray-400 font-bengali mt-0.5">
              {loan.member.user.fullNameBn ?? loan.member.user.fullName} · {loan.member.memberNo}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 flex-wrap">
          {loan.status === 'APPLIED' && (
            <button onClick={() => { setActionError(''); reviewMutation.mutate() }}
              disabled={reviewMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 text-white rounded-lg text-sm font-bengali hover:bg-amber-600 disabled:opacity-50">
              {reviewMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <Clock size={13} />}
              পর্যালোচনায় নিন
            </button>
          )}
          {['APPLIED', 'UNDER_REVIEW'].includes(loan.status) && (
            <>
              <button onClick={() => { setActionError(''); approveMutation.mutate() }}
                disabled={approveMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bengali hover:bg-emerald-700 disabled:opacity-50">
                {approveMutation.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
                অনুমোদন করুন
              </button>
              <button onClick={() => { setActionError(''); setModal('reject') }}
                className="flex items-center gap-1.5 px-3 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm font-bengali hover:bg-red-100">
                <XCircle size={13} /> প্রত্যাখ্যান
              </button>
            </>
          )}
          {loan.status === 'APPROVED' && (
            <button onClick={() => { setActionError(''); setModal('disburse') }}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a]">
              <Banknote size={13} /> বিতরণ করুন
            </button>
          )}
          {loan.status === 'DISBURSED' && (
            <>
              <button onClick={() => { setActionError(''); setModal('repayment') }}
                className="flex items-center gap-1.5 px-3 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a]">
                <Plus size={13} /> কিস্তি নেওয়া
              </button>
              <button onClick={() => { setActionError(''); if (confirm('এই ঋণকে খেলাপি হিসেবে চিহ্নিত করবেন?')) defaultMutation.mutate() }}
                disabled={defaultMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm font-bengali hover:bg-red-100 disabled:opacity-50">
                <AlertTriangle size={13} /> খেলাপি
              </button>
            </>
          )}
        </div>
      </div>

      {actionError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-2.5 text-sm font-bengali">{actionError}</div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'মূলধন', value: formatTaka(loan.principalAmount), sub: `${loan.interestRate}% · ${loan.tenureMonths} মাস` },
          { label: 'মাসিক কিস্তি', value: formatTaka(loan.emiAmount), sub: loan.loanProduct.interestType === 'FLAT' ? 'সমান হার' : 'হ্রাসমান' },
          { label: 'পরিশোধিত', value: formatTaka(loan.paidAmount), sub: `${Math.round(paid)}%` },
          { label: 'বকেয়া', value: formatTaka(loan.outstandingAmount), highlight: loan.outstandingAmount > 0 },
        ].map(c => (
          <div key={c.label} className={`bg-white rounded-xl border p-4 ${c.highlight ? 'border-[#0f2d5e]' : 'border-gray-100'}`}>
            <p className="text-xs text-gray-400 font-bengali mb-1">{c.label}</p>
            <p className={`text-lg font-bold ${c.highlight ? 'text-[#0f2d5e]' : 'text-[#0e1523]'}`}>{c.value}</p>
            {c.sub && <p className="text-xs text-gray-400 font-bengali mt-0.5">{c.sub}</p>}
          </div>
        ))}
      </div>

      {/* Progress bar */}
      {loan.status === 'DISBURSED' && (
        <div className="bg-white rounded-xl border border-gray-100 p-4">
          <div className="flex justify-between text-xs text-gray-500 font-bengali mb-1.5">
            <span>পরিশোধের অগ্রগতি</span>
            <span>{Math.round(paid)}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${Math.min(100, paid)}%` }} />
          </div>
        </div>
      )}

      {/* Info cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Member */}
        <div className="bg-white rounded-xl border border-gray-100 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase font-bengali mb-3">সদস্য তথ্য</p>
          <dl className="space-y-2 text-sm">
            <Row label="নাম" value={loan.member.user.fullNameBn ?? loan.member.user.fullName} />
            <Row label="সদস্য নং" value={loan.member.memberNo} mono />
            {loan.member.user.phone && <Row label="ফোন" value={loan.member.user.phone} />}
            {loan.member.user.email && <Row label="ইমেইল" value={loan.member.user.email} />}
          </dl>
        </div>

        {/* Loan */}
        <div className="bg-white rounded-xl border border-gray-100 p-4">
          <p className="text-xs font-semibold text-gray-400 uppercase font-bengali mb-3">ঋণ তথ্য</p>
          <dl className="space-y-2 text-sm">
            <Row label="পণ্য" value={loan.loanProduct.nameBn ?? loan.loanProduct.name} />
            {loan.purpose && <Row label="উদ্দেশ্য" value={loan.purpose} />}
            {loan.collateral && <Row label="জামানত" value={loan.collateral} />}
            <Row label="আবেদন তারিখ" value={formatDate(loan.createdAt)} />
            {loan.approvedAt && <Row label="অনুমোদনের তারিখ" value={formatDate(loan.approvedAt)} />}
            {loan.disbursedAt && <Row label="বিতরণের তারিখ" value={formatDate(loan.disbursedAt)} />}
            {loan.firstEmiDate && <Row label="প্রথম কিস্তি" value={formatDate(loan.firstEmiDate)} />}
            {loan.approvedBy && <Row label="অনুমোদনকারী" value={loan.approvedBy.fullName} />}
            {loan.rejectedReason && <Row label="প্রত্যাখ্যানের কারণ" value={loan.rejectedReason} />}
          </dl>
        </div>

        {/* Guarantor */}
        {loan.guarantorName && (
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs font-semibold text-gray-400 uppercase font-bengali mb-3">জামিনদার</p>
            <dl className="space-y-2 text-sm">
              <Row label="নাম" value={loan.guarantorName} />
              {loan.guarantorPhone && <Row label="ফোন" value={loan.guarantorPhone} />}
              {loan.guarantorNid && <Row label="NID" value={loan.guarantorNid} mono />}
            </dl>
          </div>
        )}
      </div>

      {/* EMI Schedule (collapsible) */}
      {loan.schedule.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <button onClick={() => setShowSchedule(s => !s)}
            className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition">
            <div className="flex items-center gap-2">
              <ClipboardCheck size={15} className="text-[#0f2d5e]" />
              <span className="text-sm font-semibold text-[#0e1523] font-bengali">কিস্তির সময়সূচী</span>
              <span className="text-xs text-gray-400 font-bengali">({loan.tenureMonths} কিস্তি)</span>
            </div>
            {showSchedule ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
          </button>

          {showSchedule && (
            <div className="overflow-x-auto border-t border-gray-100">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    {['কিস্তি', 'তারিখ', 'আসল', 'সুদ', 'মোট', 'বকেয়া'].map(h => (
                      <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 font-bengali">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {loan.schedule.map(row => {
                    const paid = loan.repayments.find(r => r.installmentNo === row.no)
                    return (
                      <tr key={row.no} className={paid ? 'bg-emerald-50/40' : ''}>
                        <td className="px-4 py-2.5 text-xs font-semibold font-bengali text-gray-600">
                          {paid && <span className="inline-block w-1.5 h-1.5 bg-emerald-500 rounded-full mr-1.5 mb-0.5" />}
                          {row.no}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-gray-500">{row.dueDate}</td>
                        <td className="px-4 py-2.5 text-xs text-gray-700 font-bengali">{formatTaka(row.principal)}</td>
                        <td className="px-4 py-2.5 text-xs text-gray-700 font-bengali">{formatTaka(row.interest)}</td>
                        <td className="px-4 py-2.5 text-xs font-semibold font-bengali text-[#0f2d5e]">{formatTaka(row.emi)}</td>
                        <td className="px-4 py-2.5 text-xs text-gray-500 font-bengali">{formatTaka(row.balance)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Repayment history */}
      {loan.repayments.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-100 flex items-center gap-2">
            <Banknote size={15} className="text-[#0f2d5e]" />
            <span className="text-sm font-semibold text-[#0e1523] font-bengali">পরিশোধের ইতিহাস</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  {['কিস্তি', 'তারিখ', 'পরিমাণ', 'আসল', 'সুদ', 'বাকি', 'পদ্ধতি'].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 font-bengali">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {loan.repayments.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 text-xs font-semibold text-gray-600 font-bengali">{r.installmentNo}</td>
                    <td className="px-4 py-2.5 text-xs text-gray-500">{formatDate(r.paidDate)}</td>
                    <td className="px-4 py-2.5 text-xs font-bold text-emerald-700 font-bengali">{formatTaka(r.amount)}</td>
                    <td className="px-4 py-2.5 text-xs text-gray-600 font-bengali">{formatTaka(r.principal)}</td>
                    <td className="px-4 py-2.5 text-xs text-gray-600 font-bengali">{formatTaka(r.interest)}</td>
                    <td className="px-4 py-2.5 text-xs text-gray-500 font-bengali">{formatTaka(r.balanceAfter)}</td>
                    <td className="px-4 py-2.5 text-xs text-gray-500 font-bengali">{PAYMENT_METHODS[r.paymentMethod] ?? r.paymentMethod}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Modals ── */}

      {/* Repayment modal */}
      {modal === 'repayment' && (
        <Modal title="কিস্তি নেওয়া" onClose={() => { setModal(null); setActionError('') }}>
          <div className="space-y-4">
            {actionError && <p className="text-xs text-red-600 font-bengali">{actionError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">পরিমাণ (টাকা) *</label>
                <input type="number" min="1" className={inputCls} placeholder={String(loan.emiAmount / 100)}
                  value={repForm.amount} onChange={e => setRepForm(p => ({ ...p, amount: e.target.value }))} />
                <p className="text-xs text-gray-400 font-bengali mt-1">বকেয়া: {formatTaka(loan.outstandingAmount)}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">তারিখ</label>
                <input type="date" className={inputCls}
                  value={repForm.paidDate} onChange={e => setRepForm(p => ({ ...p, paidDate: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">পরিশোধ পদ্ধতি</label>
                <select className={inputCls} value={repForm.paymentMethod}
                  onChange={e => setRepForm(p => ({ ...p, paymentMethod: e.target.value }))}>
                  {Object.entries(PAYMENT_METHODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">রেফারেন্স নং</label>
                <input type="text" className={inputCls}
                  value={repForm.referenceNo} onChange={e => setRepForm(p => ({ ...p, referenceNo: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">নোট</label>
              <input type="text" className={inputCls}
                value={repForm.note} onChange={e => setRepForm(p => ({ ...p, note: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => { setModal(null); setActionError('') }}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-bengali text-gray-600 hover:bg-gray-50">বাতিল</button>
              <button onClick={() => repaymentMutation.mutate()}
                disabled={repaymentMutation.isPending || !repForm.amount}
                className="flex items-center gap-1.5 px-5 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] disabled:opacity-50">
                {repaymentMutation.isPending && <Loader2 size={13} className="animate-spin" />}
                সংরক্ষণ
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Reject modal */}
      {modal === 'reject' && (
        <Modal title="ঋণ প্রত্যাখ্যান" onClose={() => { setModal(null); setActionError('') }}>
          <div className="space-y-4">
            {actionError && <p className="text-xs text-red-600 font-bengali">{actionError}</p>}
            <div>
              <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">প্রত্যাখ্যানের কারণ</label>
              <textarea rows={3} className={inputCls}
                value={rejectReason} onChange={e => setRejectReason(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => { setModal(null); setActionError('') }}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-bengali text-gray-600 hover:bg-gray-50">বাতিল</button>
              <button onClick={() => rejectMutation.mutate()}
                disabled={rejectMutation.isPending}
                className="flex items-center gap-1.5 px-5 py-2 bg-red-600 text-white rounded-lg text-sm font-bengali hover:bg-red-700 disabled:opacity-50">
                {rejectMutation.isPending && <Loader2 size={13} className="animate-spin" />}
                প্রত্যাখ্যান নিশ্চিত করুন
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Disburse modal */}
      {modal === 'disburse' && (
        <Modal title="ঋণ বিতরণ" onClose={() => { setModal(null); setActionError('') }}>
          <div className="space-y-4">
            {actionError && <p className="text-xs text-red-600 font-bengali">{actionError}</p>}
            <p className="text-sm text-gray-600 font-bengali">
              <span className="font-bold">{formatTaka(loan.principalAmount)}</span> বিতরণ করা হবে। তারিখ নির্ধারণ করুন।
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">বিতরণের তারিখ</label>
                <input type="date" className={inputCls}
                  value={disburseForm.disbursedAt} onChange={e => setDisburseForm(p => ({ ...p, disbursedAt: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">প্রথম কিস্তির তারিখ</label>
                <input type="date" className={inputCls}
                  value={disburseForm.firstEmiDate} onChange={e => setDisburseForm(p => ({ ...p, firstEmiDate: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => { setModal(null); setActionError('') }}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-bengali text-gray-600 hover:bg-gray-50">বাতিল</button>
              <button onClick={() => disburseMutation.mutate()}
                disabled={disburseMutation.isPending}
                className="flex items-center gap-1.5 px-5 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] disabled:opacity-50">
                {disburseMutation.isPending && <Loader2 size={13} className="animate-spin" />}
                বিতরণ নিশ্চিত করুন
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ─── Sub-components ─────────────────────────────────────────────

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-xs text-gray-400 font-bengali flex-shrink-0">{label}</dt>
      <dd className={`text-xs font-medium text-[#0e1523] text-right ${mono ? 'font-mono' : 'font-bengali'}`}>{value}</dd>
    </div>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md p-6"
        onClick={e => e.stopPropagation()}>
        <h2 className="text-base font-bold text-[#0e1523] font-bengali mb-4">{title}</h2>
        {children}
      </div>
    </div>
  )
}

// static সাইট (Render Static Site): ঠিকানা /loans/detail?id=… — useSearchParams-এর জন্য Suspense লাগে
export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoanDetailPage />
    </Suspense>
  )
}
