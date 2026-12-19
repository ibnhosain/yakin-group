'use client'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { DashboardStats, MonthlyFinancial } from '@yakin/types'
import { formatTaka } from '@yakin/utils'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts'
import { TrendingUp, TrendingDown, Users, Briefcase, Building2, Clock, AlertCircle, Wallet, Scale, PiggyBank, Receipt, UserPlus, Calculator, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { getMe } from '@/lib/auth'
import { LogoMark } from '@/components/brand/Logo'

function StatCard({ label, value, sub, color = 'navy', icon: Icon, trend }: {
  label: string; value: string; sub?: string; color?: 'navy' | 'green' | 'gold' | 'red'
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  trend?: 'up' | 'down'
}) {
  // প্রতিটা রঙের কার্ড: উপরে রঙিন দাগ, ডানে রঙিন আইকনের ঘর
  const colors = {
    navy:  { bar: 'from-[#1a4a8f] to-[#0b2350]', text: 'text-[#0d2a5a]',   chip: 'from-[#1a4a8f] to-[#0b2350] text-white' },
    green: { bar: 'from-[#14a37c] to-[#0a6550]', text: 'text-[#0a6550]',   chip: 'from-[#14a37c] to-[#0a6550] text-white' },
    gold:  { bar: 'from-[#f0cf7a] to-[#b8822a]', text: 'text-[#8f6213]',   chip: 'from-[#f3d98f] to-[#c99536] text-[#3d2a06]' },
    red:   { bar: 'from-[#f87171] to-[#b91c1c]', text: 'text-red-700',     chip: 'from-[#f87171] to-[#b91c1c] text-white' },
  }
  const c = colors[color]
  return (
    <div className="relative bg-white rounded-2xl border p-5 overflow-hidden transition-shadow hover:shadow-lift">
      <span className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${c.bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-[#5b6780] font-bengali mb-2.5">{label}</div>
          <div className={`text-[26px] leading-none font-bold tabular tracking-tight ${c.text}`}>{value}</div>
          {sub && <div className="text-xs text-[#5b6780] mt-2 font-bengali">{sub}</div>}
        </div>
        {Icon && (
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${c.chip} flex items-center justify-center flex-shrink-0 shadow-card`}>
            <Icon size={20} />
          </div>
        )}
      </div>
      {trend && (
        <div className={`inline-flex items-center gap-1 mt-3 px-2 py-0.5 rounded-full text-[11px] font-medium ${trend === 'up' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
          {trend === 'up' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
          <span className="font-bengali">{trend === 'up' ? 'বৃদ্ধি পাচ্ছে' : 'হ্রাস পাচ্ছে'}</span>
        </div>
      )}
    </div>
  )
}

// সময় ধরে সম্ভাষণ — "আজ" browser-এর ঘড়ি থেকে (শুধু লেখা, হিসাবে নয়)
function useGreeting() {
  const [text, setText] = useState('আসসালামু আলাইকুম')
  const [date, setDate] = useState('')
  useEffect(() => {
    const now = new Date()
    setDate(now.toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
    const h = now.getHours()
    setText(h < 12 ? 'শুভ সকাল' : h < 17 ? 'শুভ অপরাহ্ন' : 'শুভ সন্ধ্যা')
  }, [])
  return { text, date }
}

const QUICK = [
  { href: '/members/new', label: 'নতুন সদস্য', icon: UserPlus },
  { href: '/investors/new', label: 'নতুন বিনিয়োগকারী', icon: TrendingUp },
  { href: '/accounting', label: 'হিসাব খাতা', icon: Calculator },
]

const TOOLTIP = {
  contentStyle: { borderRadius: 12, border: '1px solid #e7ebf2', boxShadow: '0 12px 28px -12px rgba(11,31,69,.25)', fontFamily: 'Hind Siliguri, sans-serif' },
  labelStyle: { color: '#0b1f45', fontWeight: 600 },
}

function formatMonth(m: string): string {
  const d = new Date(m + '-01')
  return d.toLocaleDateString('bn-BD', { month: 'short' })
}

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => api.get<{ data: DashboardStats }>('/api/dashboard/stats').then(r => r.data.data),
  })

  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getMe, staleTime: 5 * 60 * 1000, retry: false })
  const greeting = useGreeting()

  const { data: monthly } = useQuery({
    queryKey: ['dashboard-monthly'],
    queryFn: () => api.get<{ data: MonthlyFinancial[] }>('/api/dashboard/monthly-financials').then(r => r.data.data),
  })

  if (statsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#0f2d5e] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 text-sm font-bengali">লোড হচ্ছে...</p>
        </div>
      </div>
    )
  }

  const s = stats
  const chartData = monthly?.map(m => ({
    name: formatMonth(String(m.month)),
    আয়: Math.round(m.income / 100),
    ব্যয়: Math.round(m.expense / 100),
    লাভ: Math.round(m.profit / 100),
  })) ?? []

  return (
    <div className="space-y-6">
      {/* স্বাগত অংশ */}
      <section className="yk-sidebar relative overflow-hidden rounded-3xl px-6 py-7 sm:px-9 sm:py-9 text-white shadow-lift">
        <LogoMark size={300} className="absolute -right-16 -top-20 opacity-[0.08] pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div>
            <div className="text-[#e6bf6a] text-sm font-medium font-bengali">{greeting.text}{greeting.date ? ` · ${greeting.date}` : ''}</div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold font-bengali">
              আসসালামু আলাইকুম{me ? `, ${me.fullNameBn || me.fullName}` : ''}
            </h1>
            <p className="mt-2 text-white/65 font-bengali">ইয়াকিন গ্রুপের সামগ্রিক পরিস্থিতি — এক নজরে</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {QUICK.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className="group inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.08] border border-white/15 hover:bg-white/[0.14] hover:border-[#e6bf6a]/50 text-sm font-medium font-bengali transition">
                <Icon size={16} className="text-[#e6bf6a]" />
                {label}
                <ArrowRight size={14} className="opacity-0 -ml-1 group-hover:opacity-100 group-hover:ml-0 transition-all" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        <StatCard label="মোট ব্যবসায়িক মূল্য"    value={formatTaka(s?.totalBusinessValue ?? 0)}   color="navy"  icon={Building2} />
        <StatCard label="মোট বিনিয়োগ"             value={formatTaka(s?.totalInvestment ?? 0)}      color="green" icon={TrendingUp} trend="up" />
        <StatCard label="মোট সম্পদ"               value={formatTaka(s?.totalAssets ?? 0)}          color="navy"  icon={Wallet} />
        <StatCard label="মোট দায়"                 value={formatTaka(s?.totalLiabilities ?? 0)}     color="gold"  icon={Scale} />
        <StatCard label="মোট আয় (চলতি বছর)"      value={formatTaka(s?.totalIncome ?? 0)}          color="green" icon={PiggyBank} trend="up" />
        <StatCard label="মোট ব্যয় (চলতি বছর)"    value={formatTaka(s?.totalExpenses ?? 0)}        color="gold"  icon={Receipt} />
        <StatCard label="নিট লাভ/ক্ষতি"           value={formatTaka(s?.netProfitLoss ?? 0)}        color={(s?.netProfitLoss ?? 0) >= 0 ? 'green' : 'red'} icon={(s?.netProfitLoss ?? 0) >= 0 ? TrendingUp : TrendingDown} />
        <StatCard label="সক্রিয় প্রজেক্ট"        value={String(s?.activeProjects ?? 0)}           color="navy"  icon={Briefcase} />
      </div>

      {/* People KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="মোট সদস্য"              value={String(s?.totalMembers ?? 0)}         sub={`সক্রিয়: ${s?.activeMembers ?? 0}`}   color="navy"  icon={Users} />
        <StatCard label="মোট বিনিয়োগকারী"       value={String(s?.totalInvestors ?? 0)}       sub={`সক্রিয়: ${s?.activeInvestors ?? 0}`} color="green" icon={TrendingUp} />
        <StatCard label="মোট কর্মী"             value={String(s?.totalEmployees ?? 0)}       color="navy"  icon={Users} />
        <StatCard label="অনুমোদন অপেক্ষমান"     value={String(s?.pendingApprovals ?? 0)}     color={s?.pendingApprovals ? 'gold' : 'navy'} icon={Clock} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Monthly Income vs Expense */}
        <div className="bg-white rounded-2xl border p-6">
          <h3 className="text-base font-semibold text-[#0b1f45] font-bengali">মাসিক আয় ও ব্যয়</h3>
          <p className="text-xs text-[#5b6780] font-bengali mb-5">গত ১২ মাস</p>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#5b6780' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#8a96a8' }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                <Tooltip formatter={(v: number) => `৳${v.toLocaleString()}`} {...TOOLTIP} cursor={{ fill: 'rgba(15,45,94,0.04)' }} />
                <Legend />
                <Bar dataKey="আয়" fill="#0d7c5f" radius={[6,6,0,0]} maxBarSize={22} />
                <Bar dataKey="ব্যয়" fill="#d4a040" radius={[6,6,0,0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-52 flex items-center justify-center text-gray-400 text-sm font-bengali">তথ্য নেই</div>
          )}
        </div>

        {/* Profit trend */}
        <div className="bg-white rounded-2xl border p-6">
          <h3 className="text-base font-semibold text-[#0b1f45] font-bengali">লাভ/ক্ষতি প্রবণতা</h3>
          <p className="text-xs text-[#5b6780] font-bengali mb-5">মাস ধরে নিট লাভ</p>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData} margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1a4a8f" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0f2d5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#5b6780' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#8a96a8' }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                <Tooltip formatter={(v: number) => `৳${v.toLocaleString()}`} {...TOOLTIP} cursor={{ fill: 'rgba(15,45,94,0.04)' }} />
                <Area type="monotone" dataKey="লাভ" stroke="#0f2d5e" fill="url(#profitGrad)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-52 flex items-center justify-center text-gray-400 text-sm font-bengali">তথ্য নেই</div>
          )}
        </div>
      </div>

      {/* Alerts */}
      {(s?.pendingApprovals ?? 0) > 0 && (
        <div className="bg-gradient-to-r from-amber-50 to-white border border-amber-200 rounded-2xl p-4 flex items-center gap-3 shadow-card">
          <AlertCircle size={18} className="text-amber-600 flex-shrink-0" />
          <p className="text-sm text-amber-800 font-bengali">
            <strong>{s?.pendingApprovals}</strong> টি অনুমোদন অপেক্ষমান আছে।
          </p>
          <a href="/approvals" className="ml-auto text-xs text-amber-700 underline font-bengali">দেখুন</a>
        </div>
      )}
    </div>
  )
}
