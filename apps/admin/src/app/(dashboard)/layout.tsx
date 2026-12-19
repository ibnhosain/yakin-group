'use client'
import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { getMe, isAuthenticated, logout } from '@/lib/auth'
import { Logo, LogoMark } from '@/components/brand/Logo'
import {
  LayoutDashboard, Users, TrendingUp, Building2, MapPin, FolderKanban,
  Calculator, UserCheck, FileText, Bell, CalendarDays, CheckSquare,
  Settings, LogOut, Menu, X, BarChart2, Landmark, KeyRound
} from 'lucide-react'

const NAV_ITEMS = [
  { href: '/dashboard',      label: 'ড্যাশবোর্ড',     icon: LayoutDashboard, permission: 'dashboard:read' },
  { href: '/members',        label: 'সদস্য',           icon: Users,           permission: 'members:read' },
  { href: '/investors',      label: 'বিনিয়োগকারী',    icon: TrendingUp,      permission: 'investors:read' },
  { href: '/businesses',     label: 'ব্যবসা',          icon: Building2,       permission: 'businesses:read' },
  { href: '/properties',     label: 'জমি ও সম্পত্তি',  icon: MapPin,          permission: 'properties:read' },
  { href: '/projects',       label: 'প্রজেক্ট',        icon: FolderKanban,    permission: 'projects:read' },
  { href: '/accounting',     label: 'হিসাব',           icon: Calculator,      permission: 'accounting:read' },
  { href: '/hr',             label: 'এইচআর',           icon: UserCheck,       permission: 'employees:read' },
  { href: '/loans',          label: 'ঋণ',              icon: Landmark,        permission: 'loans:read' },
  { href: '/documents',      label: 'দলিলপত্র',        icon: FileText,        permission: 'documents:read' },
  { href: '/meetings',       label: 'সভা',             icon: CalendarDays,    permission: 'meetings:read' },
  { href: '/notifications',  label: 'বিজ্ঞপ্তি',      icon: Bell,            permission: 'notifications:read' },
  { href: '/approvals',      label: 'অনুমোদন',        icon: CheckSquare,     permission: 'approvals:read' },
  { href: '/reports',        label: 'রিপোর্ট',         icon: BarChart2,       permission: 'dashboard:read' },
  { href: '/settings',       label: 'সেটিংস',         icon: Settings,        permission: 'settings:read' },
  { href: '/account/password', label: 'পাসওয়ার্ড বদলান', icon: KeyRound,      permission: '' },
]

// মেনু ভাগ করে — একই ধরনের কাজ পাশাপাশি
const NAV_GROUPS: { title: string; hrefs: string[] }[] = [
  { title: 'প্রধান',              hrefs: ['/dashboard', '/approvals', '/notifications'] },
  { title: 'সদস্য ও বিনিয়োগ',     hrefs: ['/members', '/investors', '/loans'] },
  { title: 'ব্যবসা ও সম্পদ',      hrefs: ['/businesses', '/properties', '/projects'] },
  { title: 'অর্থ ও প্রশাসন',      hrefs: ['/accounting', '/hr', '/documents', '/meetings', '/reports'] },
  { title: 'সিস্টেম',             hrefs: ['/settings', '/account/password'] },
]

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  admin: 'অ্যাডমিন',
  member: 'সদস্য',
  investor: 'বিনিয়োগকারী',
  employee: 'কর্মী',
}

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + '/')

function initials(name?: string | null) {
  if (!name) return 'ই'
  const parts = name.trim().split(/\s+/)
  return (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [today, setToday] = useState('')

  useEffect(() => {
    if (!isAuthenticated()) router.push('/login')
  }, [router])

  // তারিখ browser-এ বসে (server-এর সাথে মিল না থাকলে hydration-এর ভুল হতো)
  useEffect(() => {
    setToday(new Date().toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
  }, [])

  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getMe, staleTime: 5 * 60 * 1000, retry: false })
  const name = me?.fullNameBn || me?.fullName
  const role = me ? ROLE_LABELS[me.roleName] ?? me.roleName : ''

  const current = NAV_ITEMS.find((item) => isActive(pathname, item.href))

  const handleLogout = async () => {
    setLoggingOut(true)
    await logout()
    router.push('/login')
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className={`
        yk-sidebar fixed inset-y-0 left-0 z-50 w-[288px] text-white flex flex-col
        shadow-[8px_0_40px_-12px_rgba(4,14,36,0.55)]
        transform transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:relative lg:translate-x-0
      `}>
        {/* Logo */}
        <div className="relative flex items-center justify-between px-5 pt-6 pb-5">
          <Link href="/dashboard" onClick={() => setSidebarOpen(false)} aria-label="ড্যাশবোর্ড">
            <Logo tone="dark" size="sm" />
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-white/60 hover:text-white" aria-label="মেনু বন্ধ">
            <X size={20} />
          </button>
        </div>
        <div className="relative mx-5 h-px bg-gradient-to-r from-transparent via-[#e6bf6a]/40 to-transparent" />

        {/* Nav */}
        <nav className="relative flex-1 overflow-y-auto py-4 px-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="mb-4">
              <div className="flex items-center gap-2 px-3 mb-2 text-[13px] font-bold tracking-wide text-[#f3d58a] font-bengali">
                <span className="w-1.5 h-1.5 rounded-full bg-[#e6bf6a] shadow-[0_0_8px_rgba(230,191,106,0.8)]" />
                {group.title}
              </div>
              {group.hrefs.map((href) => {
                const item = NAV_ITEMS.find((n) => n.href === href)
                if (!item) return null
                const Icon = item.icon
                const active = isActive(pathname, item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`
                      group relative flex items-center gap-3 px-3 py-[11px] rounded-xl mb-1 transition-all font-bengali text-[16px] leading-tight
                      ${active
                        ? 'bg-gradient-to-r from-[#e6bf6a]/30 via-[#e6bf6a]/12 to-transparent text-[#fff4d4] font-bold ring-1 ring-inset ring-[#e6bf6a]/35 shadow-[0_6px_18px_-8px_rgba(230,191,106,0.55)]'
                        : 'text-white/90 font-medium hover:bg-white/[0.08] hover:text-white'}
                    `}
                  >
                    {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-7 w-[4px] rounded-r-full bg-gradient-to-b from-[#f7dc92] to-[#c99536]" />}
                    <Icon size={19} strokeWidth={active ? 2.4 : 2} className={`flex-shrink-0 transition-colors ${active ? 'text-[#f3d58a]' : 'text-[#8fbaf3] group-hover:text-white'}`} />
                    {item.label}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        {/* User + Logout */}
        <div className="relative p-3">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.06] border border-white/[0.08]">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#f7dc92] via-[#e0b04f] to-[#a8721a] text-[#0b1f45] font-bold flex items-center justify-center text-sm flex-shrink-0 font-bengali">
              {initials(name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold truncate font-bengali">{name ?? '…'}</div>
              <div className="text-[11px] text-white/55 truncate font-bengali">{role}</div>
            </div>
            <Link
              href="/account/password"
              onClick={() => setSidebarOpen(false)}
              title="পাসওয়ার্ড বদলান"
              aria-label="পাসওয়ার্ড বদলান"
              className="p-2 rounded-lg text-white/60 hover:bg-white/10 hover:text-[#e6bf6a] transition-colors"
            >
              <KeyRound size={17} />
            </Link>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              title="লগআউট"
              aria-label="লগআউট"
              className="p-2 rounded-lg text-white/60 hover:bg-red-500/20 hover:text-red-300 transition-colors disabled:opacity-50"
            >
              <LogOut size={17} />
            </button>
          </div>
          <p className="mt-2.5 text-center text-[10.5px] text-white/35 tracking-wide">© {new Date().getFullYear()} Yakin Group</p>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-[#071838]/50 backdrop-blur-[2px] lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-[#e7ebf2] px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-gray-100 text-gray-600"
            aria-label="মেনু খুলুন"
          >
            <Menu size={20} />
          </button>
          <LogoMark size={30} className="lg:hidden flex-shrink-0" />
          <div className="min-w-0">
            <div className="text-[17px] font-bold text-[#0b1f45] font-bengali truncate leading-tight">{current?.label ?? (pathname.startsWith('/account') ? 'আমার অ্যাকাউন্ট' : 'ইয়াকিন গ্রুপ')}</div>
            <div className="text-[11.5px] text-gray-500 font-bengali truncate leading-tight hidden sm:block">{today}</div>
          </div>
          <div className="flex-1" />
          <Link
            href="/notifications"
            className="relative p-2.5 rounded-xl hover:bg-[#f1f4f9] text-gray-600 transition-colors"
            aria-label="বিজ্ঞপ্তি"
          >
            <Bell size={18} />
            <span className="absolute top-2 right-2 w-2 h-2 bg-[#c99536] rounded-full ring-2 ring-white" />
          </Link>
          <Link href="/account/password" title="পাসওয়ার্ড বদলান" className="hidden sm:flex items-center gap-2.5 pl-3 ml-1 border-l border-[#e7ebf2] rounded-r-xl hover:opacity-90">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1a4a8f] to-[#0b2350] text-white font-semibold flex items-center justify-center text-sm font-bengali shadow-card">
              {initials(name)}
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold text-[#0b1f45] font-bengali">{name ?? '…'}</div>
              <div className="text-[11px] text-gray-500 font-bengali">{role}</div>
            </div>
          </Link>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div key={pathname} className="yk-page-in max-w-[1440px] mx-auto p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
