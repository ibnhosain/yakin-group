import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Render Static Site-এ চলে (ফ্রি, কখনো ঘুমায় না) — `next build` থেকে `out/` ফোল্ডারে সাধারণ HTML/JS
  output: 'export',
  trailingSlash: true,
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  transpilePackages: ['@yakin/types', '@yakin/utils'],
  images: {
    unoptimized: true, // static সাইটে Next-এর ছবি-ছোট-করার server নেই
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
    ],
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001',
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME ?? 'Yakin Group',
  },
}

export default nextConfig
