'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Mail, Lock, ShieldCheck, Users, Building2, BarChart3 } from 'lucide-react'
import { login } from '@/lib/auth'
import { Logo, LogoMark } from '@/components/brand/Logo'

const FEATURES = [
  { icon: Users, text: 'সদস্য, বিনিয়োগ ও ঋণের স্বচ্ছ হিসাব' },
  { icon: Building2, text: 'ব্যবসা, জমি ও প্রজেক্টের সম্পূর্ণ তথ্য' },
  { icon: BarChart3, text: 'আয়-ব্যয়, হিসাব ও প্রতিবেদন এক জায়গায়' },
]

const fieldCls = 'w-full pl-11 pr-4 py-3 rounded-xl border border-[#dfe4ee] bg-white text-[#0b1f45] placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-[#0f2d5e]/10 focus:border-[#0f2d5e] transition'

const loginSchema = z.object({
  email: z.string().email('সঠিক ইমেইল দিন'),
  password: z.string().min(1, 'পাসওয়ার্ড দিন'),
  totpCode: z.string().optional(),
})

type LoginForm = z.infer<typeof loginSchema>

export default function LoginPage() {
  const router = useRouter()
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')

  // পাসওয়ার্ড বদলের পরে এখানে পাঠালে (?changed=1) বার্তা — useSearchParams নয়, কারণ তাতে Suspense লাগে
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('changed') === '1') setNotice('পাসওয়ার্ড বদলানো হয়েছে — নতুন পাসওয়ার্ড দিয়ে লগইন করুন।')
  }, [])

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginForm) => {
    setError('')
    setLoading(true)
    try {
      const result = await login(data)
      if (result.requiresTwoFactor) {
        setRequiresTwoFactor(true)
        setLoading(false)
        return
      }
      router.push('/dashboard')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { messageBn?: string; message?: string } } })?.response?.data?.messageBn
        ?? (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        ?? 'লগইন ব্যর্থ হয়েছে'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr]">
      {/* ব্র্যান্ডের অংশ — বড় পর্দায় বাঁ পাশে */}
      <section className="yk-sidebar relative hidden lg:flex flex-col justify-between p-12 xl:p-16 text-white overflow-hidden">
        <LogoMark size={560} className="absolute -right-40 -bottom-40 opacity-[0.07] pointer-events-none" />
        <div className="relative"><Logo tone="dark" size="lg" /></div>
        <div className="relative max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#e6bf6a]/30 bg-white/5 text-[#e6bf6a] text-xs font-bengali mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-[#e6bf6a]" /> ব্যবসা ব্যবস্থাপনা সিস্টেম
          </div>
          <h2 className="text-4xl xl:text-[44px] font-bold leading-[1.25] font-bengali">
            বিশ্বাসে অটল,<br /><span className="bg-gradient-to-r from-[#f7dc92] to-[#d9a84a] bg-clip-text text-transparent">সমৃদ্ধিতে একতাবদ্ধ</span>
          </h2>
          <p className="mt-4 text-white/65 leading-relaxed font-bengali">ইয়াকিন গ্রুপের সদস্য, বিনিয়োগ, ব্যবসা ও সম্পদের সব তথ্য — নিরাপদে, এক জায়গায়।</p>
          <ul className="mt-8 space-y-3.5">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 font-bengali text-white/85">
                <span className="w-9 h-9 rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center flex-shrink-0">
                  <Icon size={17} className="text-[#e6bf6a]" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">© {new Date().getFullYear()} Yakin Group · সকল অধিকার সংরক্ষিত</p>
      </section>

      {/* লগইন ফর্ম */}
      <section className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden flex justify-center mb-8"><Logo tone="light" size="md" /></div>

          <div className="bg-white rounded-2xl ring-1 ring-[#e7ebf2] shadow-lift p-7 sm:p-9">
          <h1 className="text-2xl font-bold text-[#0b1f45] font-bengali">স্বাগতম</h1>
          <p className="text-sm text-[#5b6780] mt-1 mb-7 font-bengali">আপনার অ্যাকাউন্টে লগইন করুন</p>

          {notice && !error && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-sm font-bengali" role="status">{notice}</div>
          )}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-bengali">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#0e1523] mb-1.5 font-bengali">
                ইমেইল ঠিকানা
              </label>
              <div className="relative">
                <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  {...register('email')}
                  type="email"
                  autoComplete="email"
                  placeholder="admin@yakingroup.com"
                  className={fieldCls}
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-600 font-bengali">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0e1523] mb-1.5 font-bengali">পাসওয়ার্ড</label>
              <div className="relative">
                <Lock size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className={`${fieldCls} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#0f2d5e] transition"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600 font-bengali">{errors.password.message}</p>}
            </div>

            {requiresTwoFactor && (
              <div>
                <label className="block text-sm font-medium text-[#0e1523] mb-1.5 font-bengali">
                  দুই-ধাপ যাচাই কোড
                </label>
                <input
                  {...register('totpCode')}
                  type="text"
                  maxLength={6}
                  placeholder="000000"
                  className="w-full px-4 py-3 rounded-xl border border-[#0f2d5e] text-[#0b1f45] placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-[#0f2d5e]/10 transition text-center text-lg tracking-widest tabular"
                />
                <p className="mt-1 text-xs text-[#4a5568] font-bengali">অথেনটিকেটর অ্যাপ থেকে ৬ সংখ্যার কোড দিন</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-[#0f2d5e] text-white rounded-xl font-semibold font-bengali text-[15px] focus:outline-none focus:ring-4 focus:ring-[#0f2d5e]/20 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? 'অপেক্ষা করুন...' : 'লগইন করুন'}
            </button>
          </form>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-xs text-[#8a96a8] mt-6 font-bengali">
            <ShieldCheck size={14} className="text-[#0d7c5f]" /> সকল তথ্য এনক্রিপ্ট করে সুরক্ষিত রাখা হয়
          </p>
        </div>
      </section>
    </div>
  )
}
