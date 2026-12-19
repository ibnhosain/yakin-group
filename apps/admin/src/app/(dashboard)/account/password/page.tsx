'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff, KeyRound, Check, X, ShieldCheck, Loader2 } from 'lucide-react'
import { api } from '@/lib/api'
import { getMe, login, logout } from '@/lib/auth'

// নিজের পাসওয়ার্ড বদলানো — সবাই (যেকোনো ভূমিকা)। নিয়ম server-এর changePasswordSchema-র সাথে হুবহু এক (apps/api/src/routes/auth.ts)।
// server বদলের পরে সব session বন্ধ করে — তাই সাথে সাথে নতুন পাসওয়ার্ড দিয়ে আবার লগইন করে নিই, যাতে এই ব্রাউজারে কাজ চলতে থাকে।
const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: 'কমপক্ষে ৮ অক্ষর', test: (p) => p.length >= 8 },
  { label: 'বড় হাতের ইংরেজি অক্ষর (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { label: 'ছোট হাতের ইংরেজি অক্ষর (a–z)', test: (p) => /[a-z]/.test(p) },
  { label: 'একটা সংখ্যা (0–9)', test: (p) => /\d/.test(p) },
  { label: 'একটা চিহ্ন: @ $ ! % * ? &', test: (p) => /[@$!%*?&]/.test(p) },
]

const STRENGTH = [
  { label: 'খুব দুর্বল', bar: 'bg-red-500' },
  { label: 'দুর্বল', bar: 'bg-red-400' },
  { label: 'মোটামুটি', bar: 'bg-amber-400' },
  { label: 'ভালো', bar: 'bg-emerald-400' },
  { label: 'শক্তিশালী', bar: 'bg-emerald-600' },
]

const fieldCls =
  'w-full pl-4 pr-11 py-3 rounded-xl border border-[#dfe4ee] bg-white text-[#0b1f45] placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-[#0f2d5e]/10 focus:border-[#0f2d5e] transition'

function PasswordField({ label, value, onChange, autoComplete, invalid }: {
  label: string; value: string; onChange: (v: string) => void; autoComplete: string; invalid?: boolean
}) {
  const [show, setShow] = useState(false)
  return (
    <label className="block">
      <span className="block text-sm font-medium text-[#0b1f45] mb-1.5 font-bengali">{label}</span>
      <span className="relative block">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          className={`${fieldCls} ${invalid ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-[#0f2d5e] transition"
          aria-label={show ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
          tabIndex={-1}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  )
}

export default function ChangePasswordPage() {
  const router = useRouter()
  const qc = useQueryClient()
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getMe, staleTime: 5 * 60 * 1000, retry: false })
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const passed = RULES.map((r) => r.test(next))
  const score = passed.filter(Boolean).length
  const strength = STRENGTH[Math.max(0, score - 1)]
  const matches = next.length > 0 && next === again
  const differs = next.length > 0 && next !== current
  const ready = current.length > 0 && score === RULES.length && matches && differs && !busy

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setError('')
    try {
      await api.post('/api/auth/change-password', { currentPassword: current, newPassword: next })
    } catch (err: unknown) {
      const res = (err as { response?: { data?: { messageBn?: string; message?: string } } })?.response?.data
      setError(res?.messageBn ?? res?.message ?? 'পাসওয়ার্ড বদলানো যায়নি — আবার চেষ্টা করুন')
      setBusy(false)
      return
    }
    // বদল হয়ে গেছে; server সব session বন্ধ করেছে — নতুন পাসওয়ার্ডে আবার লগইন
    try {
      const email = me?.email
      const result = email ? await login({ email, password: next }) : null
      if (!result || result.requiresTwoFactor || !result.tokens) throw new Error('relogin')
      qc.invalidateQueries({ queryKey: ['me'] })
      setDone(true)
      setCurrent('')
      setNext('')
      setAgain('')
    } catch {
      await logout()
      router.push('/login?changed=1')
    }
    setBusy(false)
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1a4a8f] to-[#0b2350] text-[#e6bf6a] flex items-center justify-center shadow-card">
          <KeyRound size={22} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-[#0b1f45] font-bengali">পাসওয়ার্ড বদলান</h1>
          <p className="text-sm text-[#5b6780] font-bengali mt-0.5">
            {me ? `${me.fullNameBn || me.fullName} · ${me.email}` : 'নিজের অ্যাকাউন্টের পাসওয়ার্ড'}
          </p>
        </div>
      </div>

      {done && (
        <div className="flex items-start gap-3 p-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-white shadow-card" role="status">
          <ShieldCheck size={20} className="text-emerald-600 flex-shrink-0 mt-0.5" />
          <div className="font-bengali text-sm text-emerald-900">
            <p className="font-semibold">পাসওয়ার্ড বদলানো হয়েছে।</p>
            <p className="mt-0.5 text-emerald-800">এখন থেকে নতুন পাসওয়ার্ড দিয়ে লগইন করবেন। অন্য ফোন বা কম্পিউটারে যেখানে লগইন ছিল, সেখান থেকে বের করে দেওয়া হয়েছে।</p>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="bg-white rounded-2xl border p-6 sm:p-8 space-y-5">
        <PasswordField label="বর্তমান পাসওয়ার্ড" value={current} onChange={setCurrent} autoComplete="current-password" />

        <div className="h-px bg-[#eef1f6]" />

        <PasswordField label="নতুন পাসওয়ার্ড" value={next} onChange={setNext} autoComplete="new-password" />

        {next.length > 0 && (
          <div className="space-y-1.5" aria-live="polite">
            <div className="flex gap-1.5">
              {RULES.map((_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i < score ? strength.bar : 'bg-gray-200'}`} />
              ))}
            </div>
            <p className="text-xs text-[#5b6780] font-bengali">শক্তি: <span className="font-semibold text-[#0b1f45]">{strength.label}</span></p>
          </div>
        )}

        <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-2">
          {RULES.map((r, i) => (
            <li key={r.label} className={`flex items-center gap-2 text-sm font-bengali ${passed[i] ? 'text-emerald-700' : 'text-[#5b6780]'}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${passed[i] ? 'bg-emerald-100' : 'bg-gray-100'}`}>
                {passed[i] ? <Check size={13} /> : <span className="w-1.5 h-1.5 rounded-full bg-gray-300" />}
              </span>
              {r.label}
            </li>
          ))}
          {next.length > 0 && current.length > 0 && !differs && (
            <li className="flex items-center gap-2 text-sm font-bengali text-red-600 sm:col-span-2">
              <X size={15} /> নতুন পাসওয়ার্ড আগেরটার মতো হতে পারবে না
            </li>
          )}
        </ul>

        <PasswordField
          label="নতুন পাসওয়ার্ড আবার লিখুন"
          value={again}
          onChange={setAgain}
          autoComplete="new-password"
          invalid={again.length > 0 && !matches}
        />
        {again.length > 0 && (
          <p className={`-mt-3 text-xs font-bengali ${matches ? 'text-emerald-700' : 'text-red-600'}`}>
            {matches ? '✓ দুটো মিলেছে' : 'দুটো পাসওয়ার্ড মেলেনি'}
          </p>
        )}

        {error && (
          <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-bengali" role="alert">{error}</div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={!ready}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#0f2d5e] text-white rounded-xl font-semibold font-bengali disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {busy ? <Loader2 size={17} className="animate-spin" /> : <KeyRound size={17} />}
            {busy ? 'বদলানো হচ্ছে…' : 'পাসওয়ার্ড বদলান'}
          </button>
          <p className="text-xs text-[#8a96a8] font-bengali">বদলালে অন্য সব ডিভাইস থেকে লগআউট হয়ে যাবে।</p>
        </div>
      </form>
    </div>
  )
}
