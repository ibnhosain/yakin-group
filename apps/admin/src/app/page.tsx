'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// static সাইটে server-এর redirect চলে না — browser-এ ড্যাশবোর্ডে পাঠানো
export default function RootPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/dashboard')
  }, [router])
  return null
}
