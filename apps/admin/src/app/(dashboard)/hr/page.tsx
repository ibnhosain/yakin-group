'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { EmployeeListItem } from '@yakin/types'
import { formatTaka, formatDate, toBengaliNumber } from '@yakin/utils'
import { UserCheck, Search, Plus, Eye, Loader2, X, CheckCircle2, XCircle, Banknote, CalendarCheck } from 'lucide-react'
import Link from 'next/link'

interface AttendanceRecord {
  id: string; employeeId: string; employeeName: string
  date: string; status: string; method: string
  checkIn: string | null; checkOut: string | null; lateMinutes: number; note: string | null
}

interface LeaveRequest {
  id: string; employeeId: string; employeeName: string
  leaveTypeName: string; isPaid: boolean
  fromDate: string; toDate: string; totalDays: number
  reason: string; status: string; createdAt: string
}
interface PayrollRecord {
  id: string; employeeId: string; employeeName: string; department: string
  month: number; year: number
  basicSalary: number; allowances: number; deductions: number; netSalary: number
  status: string; paidAt: string | null
}
interface LeaveType { id: string; name: string; nameBn?: string; isPaid: boolean }

const MONTHS_BN = ['', 'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const inputCls = 'w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30 focus:border-[#0f2d5e] font-bengali'

export default function HRPage() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'employees' | 'payroll' | 'leaves' | 'attendance'>('employees')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  // Payroll state
  const [payrollMonth, setPayrollMonth] = useState(String(new Date().getMonth() + 1))
  const [payrollYear, setPayrollYear] = useState(String(new Date().getFullYear()))
  const [showPayrollForm, setShowPayrollForm] = useState(false)
  const [payrollForm, setPayrollForm] = useState({ employeeId: '', workingDays: '26', presentDays: '26', leaveDays: '0', allowances: '', deductions: '', paymentMethod: 'BANK_TRANSFER' })
  const [payrollError, setPayrollError] = useState('')

  // Attendance state
  const [attEmpId, setAttEmpId] = useState('')
  const [attFrom, setAttFrom] = useState('')
  const [attTo, setAttTo] = useState('')
  const [showAttForm, setShowAttForm] = useState(false)
  const [attForm, setAttForm] = useState({ employeeId: '', date: new Date().toISOString().slice(0, 10), status: 'PRESENT', checkIn: '', checkOut: '', note: '' })
  const [attError, setAttError] = useState('')

  // Leave state
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('')
  const [showLeaveForm, setShowLeaveForm] = useState(false)
  const [leaveForm, setLeaveForm] = useState({ employeeId: '', leaveTypeId: '', fromDate: '', toDate: '', reason: '' })
  const [leaveError, setLeaveError] = useState('')

  const { data: empData, isLoading: empLoading } = useQuery({
    queryKey: ['employees', search, page],
    queryFn: () => api.get<{ data: EmployeeListItem[]; pagination: { total: number; pages: number } }>(`/api/hr/employees?search=${search}&page=${page}&limit=20`).then(r => r.data),
    enabled: tab === 'employees',
  })

  const { data: allEmployees } = useQuery({
    queryKey: ['employees-all'],
    queryFn: () => api.get<{ data: EmployeeListItem[] }>('/api/hr/employees?limit=200').then(r => r.data.data),
    enabled: tab === 'payroll' || tab === 'leaves' || tab === 'attendance',
  })

  const { data: attData, isLoading: attLoading, refetch: refetchAtt } = useQuery({
    queryKey: ['attendance', attEmpId, attFrom, attTo],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '100' })
      if (attEmpId) params.set('employeeId', attEmpId)
      if (attFrom) params.set('from', attFrom)
      if (attTo) params.set('to', attTo)
      return api.get<{ data: AttendanceRecord[] }>(`/api/hr/attendance?${params}`).then(r => r.data.data)
    },
    enabled: tab === 'attendance',
  })

  const { data: payrollData, isLoading: payrollLoading } = useQuery({
    queryKey: ['payroll', payrollMonth, payrollYear],
    queryFn: () => api.get<{ data: PayrollRecord[] }>(`/api/hr/payroll?month=${payrollMonth}&year=${payrollYear}&limit=100`).then(r => r.data.data),
    enabled: tab === 'payroll',
  })

  const { data: leaveData, isLoading: leaveLoading } = useQuery({
    queryKey: ['leave-requests', leaveStatusFilter],
    queryFn: () => api.get<{ data: LeaveRequest[] }>(`/api/hr/leave-requests?limit=50${leaveStatusFilter ? '&status=' + leaveStatusFilter : ''}`).then(r => r.data.data),
    enabled: tab === 'leaves',
  })

  const { data: leaveTypes } = useQuery({
    queryKey: ['leave-types'],
    queryFn: () => api.get<{ data: LeaveType[] }>('/api/hr/leave-types').then(r => r.data.data),
    enabled: tab === 'leaves',
  })

  const payrollMutation = useMutation({
    mutationFn: () => api.post('/api/hr/payroll', {
      employeeId: payrollForm.employeeId,
      month: parseInt(payrollMonth),
      year: parseInt(payrollYear),
      workingDays: parseInt(payrollForm.workingDays),
      presentDays: parseInt(payrollForm.presentDays),
      leaveDays: parseInt(payrollForm.leaveDays),
      allowances: payrollForm.allowances ? Math.round(parseFloat(payrollForm.allowances) * 100) : 0,
      deductions: payrollForm.deductions ? Math.round(parseFloat(payrollForm.deductions) * 100) : 0,
      paymentMethod: payrollForm.paymentMethod,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['payroll'] }); setShowPayrollForm(false); setPayrollError('') },
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setPayrollError(e.response?.data?.messageBn ?? 'ত্রুটি হয়েছে'),
  })

  const payMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/api/hr/payroll/${id}/pay`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll'] }),
  })

  const leaveMutation = useMutation({
    mutationFn: () => api.post('/api/hr/leave-requests', leaveForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['leave-requests'] }); setShowLeaveForm(false); setLeaveError('') },
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setLeaveError(e.response?.data?.messageBn ?? 'ত্রুটি হয়েছে'),
  })

  const leaveStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/api/hr/leave-requests/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leave-requests'] }),
  })

  const attMutation = useMutation({
    mutationFn: () => api.post('/api/hr/attendance', {
      employeeId: attForm.employeeId,
      date: attForm.date,
      status: attForm.status,
      checkIn: attForm.checkIn || undefined,
      checkOut: attForm.checkOut || undefined,
      note: attForm.note || undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] })
      setShowAttForm(false)
      setAttError('')
      setAttForm({ employeeId: '', date: new Date().toISOString().slice(0, 10), status: 'PRESENT', checkIn: '', checkOut: '', note: '' })
    },
    onError: (e: { response?: { data?: { messageBn?: string } } }) => setAttError(e.response?.data?.messageBn ?? 'ত্রুটি হয়েছে'),
  })

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0e1523] font-bengali">মানবসম্পদ ব্যবস্থাপনা</h1>
          <p className="text-sm text-gray-500 font-bengali mt-0.5">কর্মী, বেতন ও ছুটি ব্যবস্থাপনা</p>
        </div>
        {tab === 'employees' && (
          <Link href="/hr/new" className="flex items-center gap-2 px-4 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] transition">
            <Plus size={16} /> নতুন কর্মী
          </Link>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {([['employees', 'কর্মীগণ'], ['payroll', 'বেতন'], ['leaves', 'ছুটি'], ['attendance', 'উপস্থিতি']] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold font-bengali transition ${tab === t ? 'bg-white shadow-sm text-[#0f2d5e]' : 'text-gray-500 hover:text-gray-700'}`}>
            {label}
          </button>
        ))}
      </div>

      {/* Employees Tab */}
      {tab === 'employees' && (
        <>
          <div className="relative w-72">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}
              placeholder="নাম বা আইডি দিয়ে খুঁজুন..." className="pl-9 pr-4 py-2 w-full border border-gray-200 rounded-lg text-sm font-bengali focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/20" />
          </div>
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    {['কর্মী আইডি', 'নাম', 'বিভাগ', 'পদবি', 'বেতন', 'স্ট্যাটাস', ''].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase font-bengali">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {empLoading ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>{Array.from({ length: 7 }).map((_, j) => <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td>)}</tr>
                  )) : (empData?.data ?? []).length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-16 text-center"><UserCheck size={32} className="mx-auto text-gray-200 mb-3" /><p className="text-gray-400 font-bengali">কোনো কর্মী পাওয়া যায়নি</p></td></tr>
                  ) : (empData?.data ?? []).map(emp => (
                    <tr key={emp.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">{emp.employeeNo}</td>
                      <td className="px-4 py-3"><div className="font-medium text-[#0e1523]">{emp.fullName}</div><div className="text-xs text-gray-400 font-bengali">{emp.fullNameBn}</div></td>
                      <td className="px-4 py-3 text-gray-700 font-bengali">{emp.department}</td>
                      <td className="px-4 py-3 text-gray-700 font-bengali">{emp.designation}</td>
                      <td className="px-4 py-3 font-semibold text-[#0f2d5e] font-bengali">{formatTaka(emp.basicSalary)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold font-bengali ${emp.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : emp.status === 'ON_LEAVE' ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-500'}`}>
                          {emp.status === 'ACTIVE' ? 'কর্মরত' : emp.status === 'ON_LEAVE' ? 'ছুটিতে' : emp.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Link href={`/hr/detail?id=${emp.id}`} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 inline-flex"><Eye size={15} /></Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Payroll Tab */}
      {tab === 'payroll' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-end gap-3 flex-wrap">
            <div>
              <label className="text-xs text-gray-500 font-bengali block mb-1">মাস</label>
              <select className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30 font-bengali" value={payrollMonth} onChange={e => setPayrollMonth(e.target.value)}>
                {MONTHS_BN.slice(1).map((m, i) => <option key={i + 1} value={String(i + 1)}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 font-bengali block mb-1">বছর</label>
              <input type="number" className="w-24 px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30" value={payrollYear} onChange={e => setPayrollYear(e.target.value)} />
            </div>
            <button onClick={() => setShowPayrollForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] transition">
              <Plus size={14} /> বেতন তৈরি করুন
            </button>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    {['কর্মী', 'বিভাগ', 'মূল বেতন', 'ভাতা', 'কর্তন', 'নিট বেতন', 'স্ট্যাটাস', ''].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase font-bengali">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {payrollLoading ? (
                    Array.from({ length: 5 }).map((_, i) => <tr key={i}>{Array.from({ length: 8 }).map((_, j) => <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td>)}</tr>)
                  ) : (payrollData ?? []).length === 0 ? (
                    <tr><td colSpan={8} className="py-12 text-center"><p className="text-gray-400 font-bengali text-sm">এই মাসে কোনো বেতন রেকর্ড নেই</p></td></tr>
                  ) : (payrollData ?? []).map(rec => (
                    <tr key={rec.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-bengali text-[#0e1523]">{rec.employeeName}</td>
                      <td className="px-4 py-3 text-gray-500 font-bengali text-xs">{rec.department}</td>
                      <td className="px-4 py-3 font-bengali text-gray-700">{formatTaka(rec.basicSalary)}</td>
                      <td className="px-4 py-3 font-bengali text-emerald-700">{formatTaka(rec.allowances)}</td>
                      <td className="px-4 py-3 font-bengali text-red-600">{formatTaka(rec.deductions)}</td>
                      <td className="px-4 py-3 font-bold text-[#0f2d5e] font-bengali">{formatTaka(rec.netSalary)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold font-bengali ${rec.status === 'PAID' ? 'bg-emerald-50 text-emerald-700' : rec.status === 'DRAFT' ? 'bg-gray-100 text-gray-500' : rec.status === 'CANCELLED' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-700'}`}>
                          {rec.status === 'PAID' ? 'পরিশোধিত' : rec.status === 'DRAFT' ? 'খসড়া' : rec.status === 'CANCELLED' ? 'বাতিল' : 'অনুমোদিত'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {rec.status === 'DRAFT' && (
                          <button onClick={() => payMutation.mutate(rec.id)} disabled={payMutation.isPending}
                            className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bengali transition">
                            {payMutation.isPending ? <Loader2 size={11} className="animate-spin" /> : <Banknote size={11} />} পরিশোধ
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Leave Tab */}
      {tab === 'leaves' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex gap-2">
              {[['', 'সব'], ['PENDING', 'মুলতুবি'], ['APPROVED', 'অনুমোদিত'], ['REJECTED', 'প্রত্যাখ্যাত']].map(([v, l]) => (
                <button key={v} onClick={() => setLeaveStatusFilter(v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-bengali transition ${leaveStatusFilter === v ? 'bg-[#0f2d5e] text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                  {l}
                </button>
              ))}
            </div>
            <button onClick={() => setShowLeaveForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] transition">
              <Plus size={14} /> ছুটির আবেদন
            </button>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    {['কর্মী', 'ছুটির ধরন', 'শুরু', 'শেষ', 'দিন', 'কারণ', 'স্ট্যাটাস', ''].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase font-bengali">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {leaveLoading ? (
                    Array.from({ length: 5 }).map((_, i) => <tr key={i}>{Array.from({ length: 8 }).map((_, j) => <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td>)}</tr>)
                  ) : (leaveData ?? []).length === 0 ? (
                    <tr><td colSpan={8} className="py-12 text-center"><p className="text-gray-400 font-bengali text-sm">কোনো ছুটির আবেদন নেই</p></td></tr>
                  ) : (leaveData ?? []).map(req => (
                    <tr key={req.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-bengali text-[#0e1523]">{req.employeeName}</td>
                      <td className="px-4 py-3 text-xs font-bengali text-gray-600">{req.leaveTypeName} {req.isPaid ? '' : '(অবৈতনিক)'}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDate(req.fromDate)}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDate(req.toDate)}</td>
                      <td className="px-4 py-3 text-xs font-bold text-[#0f2d5e] font-bengali">{toBengaliNumber(req.totalDays)}</td>
                      <td className="px-4 py-3 text-xs text-gray-500 font-bengali max-w-xs truncate">{req.reason}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold font-bengali ${req.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : req.status === 'PENDING' ? 'bg-amber-50 text-amber-700' : req.status === 'REJECTED' ? 'bg-red-50 text-red-600' : 'bg-gray-100 text-gray-500'}`}>
                          {req.status === 'APPROVED' ? 'অনুমোদিত' : req.status === 'PENDING' ? 'মুলতুবি' : req.status === 'REJECTED' ? 'প্রত্যাখ্যাত' : 'বাতিল'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {req.status === 'PENDING' && (
                          <div className="flex gap-1">
                            <button onClick={() => leaveStatusMutation.mutate({ id: req.id, status: 'APPROVED' })} disabled={leaveStatusMutation.isPending}
                              className="p-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition" title="অনুমোদন">
                              <CheckCircle2 size={14} />
                            </button>
                            <button onClick={() => leaveStatusMutation.mutate({ id: req.id, status: 'REJECTED' })} disabled={leaveStatusMutation.isPending}
                              className="p-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition" title="প্রত্যাখ্যান">
                              <XCircle size={14} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Tab */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-end gap-3 flex-wrap">
            <div>
              <label className="text-xs text-gray-500 font-bengali block mb-1">কর্মী</label>
              <select className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30 font-bengali" value={attEmpId} onChange={e => setAttEmpId(e.target.value)}>
                <option value="">সকল কর্মী</option>
                {(allEmployees ?? []).map(e => <option key={e.id} value={e.id}>{e.fullNameBn ?? e.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 font-bengali block mb-1">শুরু</label>
              <input type="date" className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30" value={attFrom} onChange={e => setAttFrom(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-gray-500 font-bengali block mb-1">শেষ</label>
              <input type="date" className="px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30" value={attTo} onChange={e => setAttTo(e.target.value)} />
            </div>
            <button onClick={() => setShowAttForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali hover:bg-[#1a3f7a] transition">
              <Plus size={14} /> উপস্থিতি যোগ
            </button>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    {['কর্মী', 'তারিখ', 'স্ট্যাটাস', 'ইন', 'আউট', 'বিলম্ব', 'পদ্ধতি'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase font-bengali">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {attLoading ? (
                    Array.from({ length: 5 }).map((_, i) => <tr key={i}>{Array.from({ length: 7 }).map((_, j) => <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td>)}</tr>)
                  ) : (attData ?? []).length === 0 ? (
                    <tr><td colSpan={7} className="py-12 text-center">
                      <CalendarCheck size={32} className="mx-auto text-gray-200 mb-3" />
                      <p className="text-gray-400 font-bengali text-sm">কোনো উপস্থিতি রেকর্ড নেই</p>
                    </td></tr>
                  ) : (attData ?? []).map(rec => (
                    <tr key={rec.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-bengali text-[#0e1523]">{rec.employeeName}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{formatDate(rec.date)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold font-bengali ${rec.status === 'PRESENT' ? 'bg-emerald-50 text-emerald-700' : rec.status === 'ABSENT' ? 'bg-red-50 text-red-600' : rec.status === 'LATE' ? 'bg-amber-50 text-amber-700' : rec.status === 'HALF_DAY' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                          {rec.status === 'PRESENT' ? 'উপস্থিত' : rec.status === 'ABSENT' ? 'অনুপস্থিত' : rec.status === 'LATE' ? 'বিলম্বিত' : rec.status === 'HALF_DAY' ? 'অর্ধদিন' : rec.status === 'HOLIDAY' ? 'ছুটি' : rec.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 font-mono">{rec.checkIn ?? '—'}</td>
                      <td className="px-4 py-3 text-xs text-gray-500 font-mono">{rec.checkOut ?? '—'}</td>
                      <td className="px-4 py-3 text-xs text-gray-500 font-bengali">{rec.lateMinutes > 0 ? `${toBengaliNumber(rec.lateMinutes)} মি.` : '—'}</td>
                      <td className="px-4 py-3 text-xs text-gray-400 font-bengali">{rec.method === 'MANUAL' ? 'ম্যানুয়াল' : rec.method === 'BIOMETRIC' ? 'বায়োমেট্রিক' : rec.method}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Payroll Form Modal */}
      {showPayrollForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-[#0e1523] font-bengali">বেতন তৈরি — {MONTHS_BN[parseInt(payrollMonth)]} {payrollYear}</h3>
              <button onClick={() => { setShowPayrollForm(false); setPayrollError('') }} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={16} /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {payrollError && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg font-bengali">{payrollError}</p>}
              <div>
                <label className="text-xs text-gray-500 font-bengali block mb-1">কর্মী *</label>
                <select className={inputCls} value={payrollForm.employeeId} onChange={e => setPayrollForm(f => ({ ...f, employeeId: e.target.value }))}>
                  <option value="">— বেছে নিন —</option>
                  {(allEmployees ?? []).map(e => <option key={e.id} value={e.id}>{e.fullNameBn ?? e.fullName} ({e.employeeNo})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">কর্মদিন *</label><input type="number" className={inputCls} value={payrollForm.workingDays} onChange={e => setPayrollForm(f => ({ ...f, workingDays: e.target.value }))} /></div>
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">উপস্থিত *</label><input type="number" className={inputCls} value={payrollForm.presentDays} onChange={e => setPayrollForm(f => ({ ...f, presentDays: e.target.value }))} /></div>
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">ছুটি</label><input type="number" className={inputCls} value={payrollForm.leaveDays} onChange={e => setPayrollForm(f => ({ ...f, leaveDays: e.target.value }))} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">ভাতা (৳)</label><input type="number" min="0" step="0.01" className={inputCls} placeholder="০.০০" value={payrollForm.allowances} onChange={e => setPayrollForm(f => ({ ...f, allowances: e.target.value }))} /></div>
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">কর্তন (৳)</label><input type="number" min="0" step="0.01" className={inputCls} placeholder="০.০০" value={payrollForm.deductions} onChange={e => setPayrollForm(f => ({ ...f, deductions: e.target.value }))} /></div>
              </div>
              <div>
                <label className="text-xs text-gray-500 font-bengali block mb-1">পরিশোধ পদ্ধতি</label>
                <select className={inputCls} value={payrollForm.paymentMethod} onChange={e => setPayrollForm(f => ({ ...f, paymentMethod: e.target.value }))}>
                  <option value="BANK_TRANSFER">ব্যাংক ট্রান্সফার</option>
                  <option value="CASH">নগদ</option>
                  <option value="CHEQUE">চেক</option>
                  <option value="MOBILE_BANKING">মোবাইল ব্যাংকিং</option>
                </select>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
              <button onClick={() => { setShowPayrollForm(false); setPayrollError('') }} className="px-4 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 font-bengali">বাতিল</button>
              <button onClick={() => payrollMutation.mutate()} disabled={payrollMutation.isPending || !payrollForm.employeeId}
                className="flex items-center gap-2 px-5 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali disabled:opacity-50 hover:bg-[#1a3f7a] transition">
                {payrollMutation.isPending && <Loader2 size={14} className="animate-spin" />} তৈরি করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Form Modal */}
      {showAttForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-[#0e1523] font-bengali">উপস্থিতি যোগ করুন</h3>
              <button onClick={() => { setShowAttForm(false); setAttError('') }} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={16} /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {attError && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg font-bengali">{attError}</p>}
              <div>
                <label className="text-xs text-gray-500 font-bengali block mb-1">কর্মী *</label>
                <select className={inputCls} value={attForm.employeeId} onChange={e => setAttForm(f => ({ ...f, employeeId: e.target.value }))}>
                  <option value="">— বেছে নিন —</option>
                  {(allEmployees ?? []).map(e => <option key={e.id} value={e.id}>{e.fullNameBn ?? e.fullName} ({e.employeeNo})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-500 font-bengali block mb-1">তারিখ *</label>
                  <input type="date" className={inputCls} value={attForm.date} onChange={e => setAttForm(f => ({ ...f, date: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-bengali block mb-1">স্ট্যাটাস *</label>
                  <select className={inputCls} value={attForm.status} onChange={e => setAttForm(f => ({ ...f, status: e.target.value }))}>
                    <option value="PRESENT">উপস্থিত</option>
                    <option value="ABSENT">অনুপস্থিত</option>
                    <option value="LATE">বিলম্বিত</option>
                    <option value="HALF_DAY">অর্ধদিন</option>
                    <option value="HOLIDAY">ছুটি</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">চেক-ইন</label><input type="time" className={inputCls} value={attForm.checkIn} onChange={e => setAttForm(f => ({ ...f, checkIn: e.target.value }))} /></div>
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">চেক-আউট</label><input type="time" className={inputCls} value={attForm.checkOut} onChange={e => setAttForm(f => ({ ...f, checkOut: e.target.value }))} /></div>
              </div>
              <div>
                <label className="text-xs text-gray-500 font-bengali block mb-1">নোট</label>
                <input type="text" className={inputCls} value={attForm.note} onChange={e => setAttForm(f => ({ ...f, note: e.target.value }))} placeholder="ঐচ্ছিক মন্তব্য..." />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
              <button onClick={() => { setShowAttForm(false); setAttError('') }} className="px-4 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 font-bengali">বাতিল</button>
              <button onClick={() => attMutation.mutate()} disabled={attMutation.isPending || !attForm.employeeId || !attForm.date}
                className="flex items-center gap-2 px-5 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali disabled:opacity-50 hover:bg-[#1a3f7a] transition">
                {attMutation.isPending && <Loader2 size={14} className="animate-spin" />} সংরক্ষণ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Leave Form Modal */}
      {showLeaveForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-[#0e1523] font-bengali">ছুটির আবেদন</h3>
              <button onClick={() => { setShowLeaveForm(false); setLeaveError('') }} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X size={16} /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {leaveError && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg font-bengali">{leaveError}</p>}
              <div>
                <label className="text-xs text-gray-500 font-bengali block mb-1">কর্মী *</label>
                <select className={inputCls} value={leaveForm.employeeId} onChange={e => setLeaveForm(f => ({ ...f, employeeId: e.target.value }))}>
                  <option value="">— বেছে নিন —</option>
                  {(allEmployees ?? []).map(e => <option key={e.id} value={e.id}>{e.fullNameBn ?? e.fullName}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 font-bengali block mb-1">ছুটির ধরন *</label>
                <select className={inputCls} value={leaveForm.leaveTypeId} onChange={e => setLeaveForm(f => ({ ...f, leaveTypeId: e.target.value }))}>
                  <option value="">— বেছে নিন —</option>
                  {(leaveTypes ?? []).map(t => <option key={t.id} value={t.id}>{t.nameBn ?? t.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">শুরু *</label><input type="date" className={inputCls} value={leaveForm.fromDate} onChange={e => setLeaveForm(f => ({ ...f, fromDate: e.target.value }))} /></div>
                <div><label className="text-xs text-gray-500 font-bengali block mb-1">শেষ *</label><input type="date" className={inputCls} value={leaveForm.toDate} onChange={e => setLeaveForm(f => ({ ...f, toDate: e.target.value }))} /></div>
              </div>
              <div>
                <label className="text-xs text-gray-500 font-bengali block mb-1">কারণ *</label>
                <textarea className={inputCls} rows={2} value={leaveForm.reason} onChange={e => setLeaveForm(f => ({ ...f, reason: e.target.value }))} placeholder="ছুটির কারণ লিখুন..." />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
              <button onClick={() => { setShowLeaveForm(false); setLeaveError('') }} className="px-4 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100 font-bengali">বাতিল</button>
              <button onClick={() => leaveMutation.mutate()} disabled={leaveMutation.isPending || !leaveForm.employeeId || !leaveForm.leaveTypeId || !leaveForm.fromDate || !leaveForm.toDate || !leaveForm.reason}
                className="flex items-center gap-2 px-5 py-2 bg-[#0f2d5e] text-white rounded-lg text-sm font-bengali disabled:opacity-50 hover:bg-[#1a3f7a] transition">
                {leaveMutation.isPending && <Loader2 size={14} className="animate-spin" />} জমা দিন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
