'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatTaka, formatDate, toBengaliNumber } from '@yakin/utils'
import { FileText, Printer, Download } from 'lucide-react'

interface MemberListItem {
  id: string; memberNo: string; fullName: string; fullNameBn?: string
  phone: string; categoryName: string; status: string
  totalShares: number; totalInvested: number; membershipDate: string
}
interface PayrollRecord {
  id: string; employeeId: string; employeeName: string; department: string
  month: number; year: number
  basicSalary: number; allowances: number; deductions: number; netSalary: number
  status: string; paidAt: string | null
}

const MONTHS_BN = ['', 'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState<'member-list' | 'payslip' | null>(null)
  const [payrollMonth, setPayrollMonth] = useState(String(new Date().getMonth() + 1))
  const [payrollYear, setPayrollYear] = useState(String(new Date().getFullYear()))

  const { data: members, isLoading: membersLoading } = useQuery({
    queryKey: ['members-report'],
    queryFn: () => api.get<{ data: MemberListItem[] }>('/api/members?limit=500').then(r => r.data.data),
    enabled: activeReport === 'member-list',
  })

  const { data: payroll, isLoading: payrollLoading } = useQuery({
    queryKey: ['payroll-report', payrollMonth, payrollYear],
    queryFn: () => api.get<{ data: PayrollRecord[] }>(`/api/hr/payroll?month=${payrollMonth}&year=${payrollYear}&limit=200`).then(r => r.data.data),
    enabled: activeReport === 'payslip',
  })

  function printReport() {
    window.print()
  }

  function exportCSV(type: 'members' | 'payroll') {
    if (type === 'members' && members) {
      const rows = [
        ['সদস্য নং', 'নাম', 'ফোন', 'ক্যাটাগরি', 'স্ট্যাটাস', 'শেয়ার', 'বিনিয়োগ', 'যোগদান'],
        ...members.map(m => [m.memberNo, m.fullNameBn ?? m.fullName, m.phone, m.categoryName, m.status, String(m.totalShares), String(m.totalInvested / 100), formatDate(m.membershipDate)]),
      ]
      downloadCSV(rows, `members-${new Date().toISOString().slice(0, 10)}.csv`)
    } else if (type === 'payroll' && payroll) {
      const rows = [
        ['কর্মী', 'বিভাগ', 'মাস', 'বছর', 'মূল বেতন', 'ভাতা', 'কর্তন', 'নিট বেতন', 'স্ট্যাটাস'],
        ...payroll.map(r => [r.employeeName, r.department, String(r.month), String(r.year), String(r.basicSalary / 100), String(r.allowances / 100), String(r.deductions / 100), String(r.netSalary / 100), r.status]),
      ]
      downloadCSV(rows, `payroll-${payrollYear}-${payrollMonth}.csv`)
    }
  }

  function downloadCSV(rows: string[][], filename: string) {
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      <style>{`
        @media print {
          body > * { display: none; }
          #print-area { display: block !important; }
          #print-area { position: fixed; top: 0; left: 0; width: 100%; }
        }
      `}</style>

      <div>
        <h1 className="text-xl font-bold text-[#0e1523] font-bengali">রিপোর্ট ও রপ্তানি</h1>
        <p className="text-sm text-gray-500 font-bengali mt-0.5">প্রিন্ট ও CSV এক্সপোর্ট</p>
      </div>

      {/* Report cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`bg-white rounded-xl border p-5 cursor-pointer transition ${activeReport === 'member-list' ? 'border-[#0f2d5e] ring-2 ring-[#0f2d5e]/20' : 'border-gray-100 hover:border-gray-200'}`}
          onClick={() => setActiveReport('member-list')}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center shrink-0">
              <FileText size={20} className="text-blue-600" />
            </div>
            <div>
              <h3 className="font-bold text-[#0e1523] font-bengali">সদস্য তালিকা</h3>
              <p className="text-xs text-gray-500 font-bengali mt-0.5">সব সদস্যের তালিকা প্রিন্ট বা CSV এক্সপোর্ট</p>
            </div>
          </div>
        </div>

        <div className={`bg-white rounded-xl border p-5 cursor-pointer transition ${activeReport === 'payslip' ? 'border-[#0f2d5e] ring-2 ring-[#0f2d5e]/20' : 'border-gray-100 hover:border-gray-200'}`}
          onClick={() => setActiveReport('payslip')}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0">
              <FileText size={20} className="text-emerald-600" />
            </div>
            <div>
              <h3 className="font-bold text-[#0e1523] font-bengali">বেতন শিট</h3>
              <p className="text-xs text-gray-500 font-bengali mt-0.5">মাসিক বেতন রেকর্ড প্রিন্ট বা CSV এক্সপোর্ট</p>
            </div>
          </div>
        </div>
      </div>

      {/* Member list report */}
      {activeReport === 'member-list' && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <button onClick={printReport} className="flex items-center gap-2 px-4 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] transition">
              <Printer size={15} /> প্রিন্ট
            </button>
            <button onClick={() => exportCSV('members')} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bengali hover:bg-emerald-700 transition">
              <Download size={15} /> CSV এক্সপোর্ট
            </button>
          </div>

          <div id="print-area" className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 print:block">
              <h2 className="text-base font-bold text-[#0e1523] font-bengali">ইয়াকিন গ্রুপ — সদস্য তালিকা</h2>
              <p className="text-xs text-gray-400 font-bengali mt-0.5">তারিখ: {formatDate(new Date().toISOString())}</p>
            </div>
            {membersLoading ? (
              <div className="p-8 text-center"><p className="text-gray-400 font-bengali">লোড হচ্ছে...</p></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      {['সদস্য নং', 'নাম', 'ফোন', 'ক্যাটাগরি', 'বিনিয়োগ', 'স্ট্যাটাস', 'যোগদান'].map(h => (
                        <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 font-bengali">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {(members ?? []).map((m, i) => (
                      <tr key={m.id} className={i % 2 === 0 ? '' : 'bg-gray-50/50'}>
                        <td className="px-4 py-2 font-mono text-xs text-gray-500">{m.memberNo}</td>
                        <td className="px-4 py-2 font-bengali text-[#0e1523]">{m.fullNameBn ?? m.fullName}</td>
                        <td className="px-4 py-2 text-xs text-gray-500">{m.phone}</td>
                        <td className="px-4 py-2 font-bengali text-xs text-gray-600">{m.categoryName}</td>
                        <td className="px-4 py-2 font-bold text-[#0f2d5e] font-bengali">{formatTaka(m.totalInvested)}</td>
                        <td className="px-4 py-2">
                          <span className={`text-xs px-1.5 py-0.5 rounded font-bengali ${m.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{m.status === 'ACTIVE' ? 'সক্রিয়' : m.status}</span>
                        </td>
                        <td className="px-4 py-2 text-xs text-gray-400">{formatDate(m.membershipDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-gray-200">
                      <td colSpan={4} className="px-4 py-2.5 font-bold text-sm font-bengali text-[#0e1523]">মোট: {toBengaliNumber((members ?? []).length)} জন</td>
                      <td className="px-4 py-2.5 font-bold text-sm font-bengali text-[#0f2d5e]">
                        {formatTaka((members ?? []).reduce((s, m) => s + m.totalInvested, 0))}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payroll report */}
      {activeReport === 'payslip' && (
        <div className="space-y-3">
          <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-end gap-3 flex-wrap">
            <div>
              <label className="text-xs text-gray-500 font-bengali block mb-1">মাস</label>
              <select className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30 font-bengali" value={payrollMonth} onChange={e => setPayrollMonth(e.target.value)}>
                {MONTHS_BN.slice(1).map((m, i) => <option key={i + 1} value={String(i + 1)}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 font-bengali block mb-1">বছর</label>
              <input type="number" className="w-24 px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none" value={payrollYear} onChange={e => setPayrollYear(e.target.value)} />
            </div>
            <button onClick={printReport} className="flex items-center gap-2 px-4 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] transition">
              <Printer size={15} /> প্রিন্ট
            </button>
            <button onClick={() => exportCSV('payroll')} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-bengali hover:bg-emerald-700 transition">
              <Download size={15} /> CSV এক্সপোর্ট
            </button>
          </div>

          <div id="print-area" className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-base font-bold text-[#0e1523] font-bengali">ইয়াকিন গ্রুপ — বেতন শিট</h2>
              <p className="text-xs text-gray-400 font-bengali mt-0.5">{MONTHS_BN[parseInt(payrollMonth)]} {payrollYear}</p>
            </div>
            {payrollLoading ? (
              <div className="p-8 text-center"><p className="text-gray-400 font-bengali">লোড হচ্ছে...</p></div>
            ) : (payroll ?? []).length === 0 ? (
              <div className="p-10 text-center"><p className="text-gray-400 font-bengali text-sm">এই মাসে কোনো বেতন রেকর্ড নেই</p></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      {['কর্মী', 'বিভাগ', 'মূল বেতন', 'ভাতা', 'কর্তন', 'নিট বেতন', 'স্ট্যাটাস'].map(h => (
                        <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 font-bengali">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {(payroll ?? []).map((r, i) => (
                      <tr key={r.id} className={i % 2 === 0 ? '' : 'bg-gray-50/50'}>
                        <td className="px-4 py-2 font-bengali text-[#0e1523]">{r.employeeName}</td>
                        <td className="px-4 py-2 text-xs text-gray-500 font-bengali">{r.department}</td>
                        <td className="px-4 py-2 font-bengali text-gray-700">{formatTaka(r.basicSalary)}</td>
                        <td className="px-4 py-2 font-bengali text-emerald-700">{formatTaka(r.allowances)}</td>
                        <td className="px-4 py-2 font-bengali text-red-600">{formatTaka(r.deductions)}</td>
                        <td className="px-4 py-2 font-bold text-[#0f2d5e] font-bengali">{formatTaka(r.netSalary)}</td>
                        <td className="px-4 py-2">
                          <span className={`text-xs px-1.5 py-0.5 rounded font-bengali ${r.status === 'PAID' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                            {r.status === 'PAID' ? 'পরিশোধিত' : r.status === 'DRAFT' ? 'খসড়া' : r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-gray-200">
                      <td colSpan={2} className="px-4 py-2.5 font-bold text-sm font-bengali text-[#0e1523]">মোট: {toBengaliNumber((payroll ?? []).length)} জন</td>
                      <td className="px-4 py-2.5 font-bold text-sm font-bengali text-gray-700">{formatTaka((payroll ?? []).reduce((s, r) => s + r.basicSalary, 0))}</td>
                      <td className="px-4 py-2.5 font-bold text-sm font-bengali text-emerald-700">{formatTaka((payroll ?? []).reduce((s, r) => s + r.allowances, 0))}</td>
                      <td className="px-4 py-2.5 font-bold text-sm font-bengali text-red-600">{formatTaka((payroll ?? []).reduce((s, r) => s + r.deductions, 0))}</td>
                      <td className="px-4 py-2.5 font-bold text-sm font-bengali text-[#0f2d5e]">{formatTaka((payroll ?? []).reduce((s, r) => s + r.netSalary, 0))}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
