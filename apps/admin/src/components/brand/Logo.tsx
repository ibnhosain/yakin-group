import { useId } from 'react'

// ইয়াকিন গ্রুপের লোগো — নীল ষড়ভুজ (দৃঢ়তা ও আস্থা), সোনালি কিনারা, ভাঁজ-করা সোনালি "Y" (একতা ও উন্নতি),
// ওপরে চার কোণা তারা ("ইয়াকিন" = দৃঢ় বিশ্বাস, পথনির্দেশ)। public/brand/-এর ফাইলগুলোও এই একই নকশা।
const HEX = (r: number) =>
  [-90, -30, 30, 90, 150, 210]
    .map((a) => {
      const t = (a * Math.PI) / 180
      return `${(100 + r * Math.cos(t)).toFixed(1)},${(100 + r * Math.sin(t)).toFixed(1)}`
    })
    .join(' ')

export function LogoMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '')
  const U = { gradientUnits: 'userSpaceOnUse' as const }
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} role="img" aria-label="ইয়াকিন গ্রুপের লোগো">
      <defs>
        <linearGradient id={`${id}n`} {...U} x1="30" y1="10" x2="170" y2="190">
          <stop offset="0" stopColor="#1b4a8f" />
          <stop offset=".5" stopColor="#0e2b5c" />
          <stop offset="1" stopColor="#07173a" />
        </linearGradient>
        <linearGradient id={`${id}a`} {...U} x1="54" y1="50" x2="100" y2="152">
          <stop offset="0" stopColor="#fff0bd" />
          <stop offset=".5" stopColor="#eac063" />
          <stop offset="1" stopColor="#c8922e" />
        </linearGradient>
        <linearGradient id={`${id}b`} {...U} x1="146" y1="50" x2="100" y2="152">
          <stop offset="0" stopColor="#e3ad48" />
          <stop offset=".55" stopColor="#b98323" />
          <stop offset="1" stopColor="#8a5c10" />
        </linearGradient>
        <linearGradient id={`${id}r`} {...U} x1="20" y1="20" x2="180" y2="180">
          <stop offset="0" stopColor="#f7dc92" />
          <stop offset=".5" stopColor="#c99536" />
          <stop offset="1" stopColor="#f0cf7a" />
        </linearGradient>
        <linearGradient id={`${id}s`} {...U} x1="0" y1="10" x2="0" y2="110">
          <stop offset="0" stopColor="#fff" stopOpacity=".13" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={HEX(84)} fill={`url(#${id}n)`} stroke={`url(#${id}n)`} strokeWidth="18" strokeLinejoin="round" />
      <path d="M100 8 L179.7 54 L179.7 70 Q100 40 20.3 70 L20.3 54 Z" fill={`url(#${id}s)`} />
      <polygon points={HEX(86)} fill="none" stroke={`url(#${id}r)`} strokeWidth="5" strokeLinejoin="round" />
      <polygon points="54,62 77,62 100,95 100,152 88,152 88,110" fill={`url(#${id}a)`} />
      <polygon points="146,62 123,62 100,95 100,152 112,152 112,110" fill={`url(#${id}b)`} />
      <path d="M100 35 Q101.9 45.1 112 47 Q101.9 48.9 100 59 Q98.1 48.9 88 47 Q98.1 45.1 100 35Z" fill="#fbe39c" />
    </svg>
  )
}

// পূর্ণ লোগো — চিহ্ন + "YAKIN GROUP" + বাংলা নাম; tone: পটের রং (light = সাদা পট, dark = নীল পট)
export function Logo({
  tone = 'light',
  size = 'md',
  subtitle = 'ইয়াকিন গ্রুপ',
}: {
  tone?: 'light' | 'dark'
  size?: 'sm' | 'md' | 'lg'
  subtitle?: string
}) {
  const s = { sm: { mark: 38, en: 'text-[15px]', bn: 'text-[11.5px]' }, md: { mark: 46, en: 'text-lg', bn: 'text-[13px]' }, lg: { mark: 72, en: 'text-[28px]', bn: 'text-lg' } }[size]
  const dark = tone === 'dark'
  return (
    <div className="flex items-center gap-3 select-none">
      <LogoMark size={s.mark} className="flex-shrink-0 drop-shadow-[0_6px_14px_rgba(4,14,36,0.35)]" />
      <div className="min-w-0 leading-none">
        <div className={`font-brand font-bold tracking-[0.16em] whitespace-nowrap ${s.en} ${dark ? 'text-white' : 'text-[#0d2a5a]'}`}>
          YAKIN <span className={`font-semibold tracking-[0.2em] ${dark ? 'text-[#e6bf6a]' : 'text-[#b8862b]'}`}>GROUP</span>
        </div>
        <div className={`h-px my-1.5 ${dark ? 'bg-gradient-to-r from-[#e6bf6a]/70 to-transparent' : 'bg-gradient-to-r from-[#c99536]/70 to-transparent'}`} />
        <div className={`font-bengali font-semibold truncate ${s.bn} ${dark ? 'text-white/70' : 'text-[#3b4a63]'}`}>{subtitle}</div>
      </div>
    </div>
  )
}
