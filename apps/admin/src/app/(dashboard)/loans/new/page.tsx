'use client'
import { useState, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { formatTaka } from '@yakin/utils'
import { ArrowLeft, Calculator, Loader2 } from 'lucide-react'
import Link from 'next/link'

interface LoanProduct {
  id: string; name: string; nameBn: string
  interestRate: number; interestType: string
  minAmount: number; maxAmount: number | null
  minTenureMonths: number; maxTenureMonths: number
  requiresGuarantor: boolean; description?: string
}
interface MemberItem { id: string; fullName: string; fullNameBn?: string; memberNo: string }

const inputCls = 'w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30 focus:border-[#0f2d5e] font-bengali'

function calcEmi(principal: number, rate: number, tenure: number, type: string) {
  if (!principal || !rate || !tenure) return { emi: 0, totalPayable: 0, totalInterest: 0 }
  if (type === 'FLAT') {
    const monthlyInt = Math.round((principal * rate) / 12 / 100)
    const totalInt = monthlyInt * tenure
    const total = principal + totalInt
    return { emi: Math.round(total / tenure), totalPayable: total, totalInterest: totalInt }
  } else {
    const r = rate / 12 / 100
    const emi = r === 0 ? Math.round(principal / tenure)
      : Math.round((principal * r * Math.pow(1 + r, tenure)) / (Math.pow(1 + r, tenure) - 1))
    const total = emi * tenure
    return { emi, totalPayable: total, totalInterest: total - principal }
  }
}

export default function NewLoanPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    memberId: '', loanProductId: '',
    principalAmount: '', tenureMonths: '',
    purpose: '', collateral: '',
    guarantorName: '', guarantorPhone: '', guarantorNid: '',
  })
  const [error, setError] = useState('')

  const { data: products } = useQuery({
    queryKey: ['loan-products'],
    queryFn: () => api.get<{ data: LoanProduct[] }>('/api/loans/products').then(r => r.data.data),
  })

  const { data: members } = useQuery({
    queryKey: ['members-all-loans'],
    queryFn: () => api.get<{ data: MemberItem[] }>('/api/members?limit=200&status=ACTIVE').then(r => r.data.data),
  })

  const selectedProduct = products?.find(p => p.id === form.loanProductId)
  const principal = Math.round(parseFloat(form.principalAmount || '0') * 100)
  const tenure = parseInt(form.tenureMonths || '0')
  const preview = calcEmi(principal, selectedProduct?.interestRate ?? 0, tenure, selectedProduct?.interestType ?? 'FLAT')

  const mutation = useMutation({
    mutationFn: () => api.post('/api/loans', {
      memberId: form.memberId,
      loanProductId: form.loanProductId,
      principalAmount: principal,
      tenureMonths: tenure,
      purpose: form.purpose || undefined,
      collateral: form.collateral || undefined,
      guarantorName: form.guarantorName || undefined,
      guarantorPhone: form.guarantorPhone || undefined,
      guarantorNid: form.guarantorNid || undefined,
    }),
    onSuccess: (res) => router.push(`/loans/detail?id=${(res.data as { data: { id: string } }).data.id}`),
    onError: (e: { response?: { data?: { messageBn?: string } } }) =>
      setError(e.response?.data?.messageBn ?? 'ত্রুটি হয়েছে'),
  })

  const f = (key: string, val: string) => setForm(prev => ({ ...prev, [key]: val }))
  const canSubmit = form.memberId && form.loanProductId && principal > 0 && tenure > 0

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/loans" className="p-2 hover:bg-gray-100 rounded-lg text-gray-500"><ArrowLeft size={18} /></Link>
        <div>
          <h1 className="text-xl font-bold text-[#0e1523] font-bengali">নতুন ঋণ আবেদন</h1>
          <p className="text-sm text-gray-400 font-bengali">সদস্যের ঋণ আবেদন নথিভুক্ত করুন</p>
        </div>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm font-bengali">{error}</div>}

      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-5">
        {/* Member & Product */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">সদস্য *</label>
            <select className={inputCls} value={form.memberId} onChange={e => f('memberId', e.target.value)}>
              <option value="">— সদস্য বেছে নিন —</option>
              {(members ?? []).map(m => (
                <option key={m.id} value={m.id}>{m.fullNameBn ?? m.fullName} ({m.memberNo})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">ঋণের ধরন *</label>
            <select className={inputCls} value={form.loanProductId} onChange={e => f('loanProductId', e.target.value)}>
              <option value="">— ঋণ পণ্য বেছে নিন —</option>
              {(products ?? []).map(p => (
                <option key={p.id} value={p.id}>{p.nameBn} ({p.interestRate}% · {p.interestType === 'FLAT' ? 'সমান' : 'হ্রাসমান'})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Product info banner */}
        {selectedProduct && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-xs text-blue-800 font-bengali grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div><span className="text-blue-500">সুদ হার</span><div className="font-bold">{selectedProduct.interestRate}%</div></div>
            <div><span className="text-blue-500">ধরন</span><div className="font-bold">{selectedProduct.interestType === 'FLAT' ? 'সমান হার' : 'হ্রাসমান'}</div></div>
            <div><span className="text-blue-500">ন্যূনতম</span><div className="font-bold">{formatTaka(selectedProduct.minAmount)}</div></div>
            <div><span className="text-blue-500">মেয়াদ</span><div className="font-bold">{selectedProduct.minTenureMonths}–{selectedProduct.maxTenureMonths} মাস</div></div>
          </div>
        )}

        {/* Amount & Tenure */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">ঋণের পরিমাণ (টাকা) *</label>
            <input type="number" min="1" step="1" className={inputCls} placeholder="০.০০"
              value={form.principalAmount} onChange={e => f('principalAmount', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">মেয়াদ (মাস) *</label>
            <input type="number" min="1" className={inputCls} placeholder="১২"
              value={form.tenureMonths} onChange={e => f('tenureMonths', e.target.value)} />
          </div>
        </div>

        {/* Live EMI preview */}
        {preview.emi > 0 && (
          <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Calculator size={15} className="text-emerald-700" />
              <span className="text-xs font-semibold text-emerald-700 font-bengali uppercase tracking-wide">কিস্তি হিসাব</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-emerald-600 font-bengali mb-0.5">মাসিক কিস্তি</p>
                <p className="text-lg font-bold text-emerald-800">{formatTaka(preview.emi)}</p>
              </div>
              <div>
                <p className="text-xs text-emerald-600 font-bengali mb-0.5">মোট সুদ</p>
                <p className="text-lg font-bold text-emerald-800">{formatTaka(preview.totalInterest)}</p>
              </div>
              <div>
                <p className="text-xs text-emerald-600 font-bengali mb-0.5">মোট পরিশোধযোগ্য</p>
                <p className="text-lg font-bold text-emerald-800">{formatTaka(preview.totalPayable)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Purpose & Collateral */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">ঋণের উদ্দেশ্য</label>
            <input type="text" className={inputCls} placeholder="ব্যবসা, চিকিৎসা..."
              value={form.purpose} onChange={e => f('purpose', e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">জামানত</label>
            <input type="text" className={inputCls} placeholder="জমির দলিল, গহনা..."
              value={form.collateral} onChange={e => f('collateral', e.target.value)} />
          </div>
        </div>

        {/* Guarantor */}
        {(selectedProduct?.requiresGuarantor || form.guarantorName) && (
          <>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide font-bengali pt-1">জামিনদার</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">নাম</label>
                <input type="text" className={inputCls} value={form.guarantorName} onChange={e => f('guarantorName', e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">ফোন</label>
                <input type="text" className={inputCls} value={form.guarantorPhone} onChange={e => f('guarantorPhone', e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 font-bengali mb-1.5">NID</label>
                <input type="text" className={inputCls} value={form.guarantorNid} onChange={e => f('guarantorNid', e.target.value)} />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="flex justify-end gap-3">
        <Link href="/loans" className="px-5 py-2.5 rounded-lg border border-gray-200 text-sm font-bengali text-gray-600 hover:bg-gray-50">বাতিল</Link>
        <button onClick={() => mutation.mutate()} disabled={mutation.isPending || !canSubmit}
          className="flex items-center gap-2 px-6 py-2.5 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] disabled:opacity-50 transition">
          {mutation.isPending && <Loader2 size={14} className="animate-spin" />}
          আবেদন জমা দিন
        </button>
      </div>
    </div>
  )
}
