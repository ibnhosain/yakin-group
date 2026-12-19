'use client'
import { Suspense } from 'react'
import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { formatTaka, formatDate, toBengaliNumber } from '@yakin/utils'
import Link from 'next/link'
import { ArrowLeft, FolderKanban, CheckCircle2, Clock, AlertCircle, Plus, X, Loader2 } from 'lucide-react'

interface ProjectDetail {
  id: string; name: string; nameBn?: string; description?: string
  status: string; progressPercent: number; category?: string; location?: string
  budget: number; estimatedCost: number; actualExpenses: number
  startDate?: string; expectedEndDate?: string; actualEndDate?: string
  business: { id: string; name: string; nameBn?: string }
  tasks: Array<{ id: string; title: string; status: string; priority: string; dueDate?: string; assignedTo?: { fullName: string } }>
  milestones: Array<{ id: string; title: string; status?: string; targetDate?: string; completedAt?: string }>
}

const STATUS_COLORS: Record<string, string> = {
  PLANNING: 'bg-blue-50 text-blue-700', ACTIVE: 'bg-emerald-50 text-emerald-700',
  ON_HOLD: 'bg-amber-50 text-amber-700', COMPLETED: 'bg-gray-100 text-gray-600', CANCELLED: 'bg-red-50 text-red-600',
}
const STATUS_BN: Record<string, string> = {
  PLANNING: 'পরিকল্পনা', ACTIVE: 'চলমান', ON_HOLD: 'স্থগিত', COMPLETED: 'সম্পন্ন', CANCELLED: 'বাতিল',
}
const TASK_STATUS_BN: Record<string, string> = {
  PENDING: 'করতে হবে', IN_PROGRESS: 'চলমান', COMPLETED: 'সম্পন্ন', CANCELLED: 'বাতিল',
}
const PRIORITY_BN: Record<string, string> = { LOW: 'কম', MEDIUM: 'মাঝারি', HIGH: 'উচ্চ', CRITICAL: 'জরুরি' }

const inputCls = 'w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2d5e]/30 focus:border-[#0f2d5e] font-bengali'

function ProjectDetailPage() {
  const id = useSearchParams().get('id') ?? ''
  const qc = useQueryClient()

  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskForm, setTaskForm] = useState({ title: '', priority: 'MEDIUM', dueDate: '' })
  const [taskError, setTaskError] = useState('')

  const [showMsForm, setShowMsForm] = useState(false)
  const [msForm, setMsForm] = useState({ title: '', targetDate: '' })
  const [msError, setMsError] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['project', id],
    queryFn: () => api.get<{ data: ProjectDetail }>(`/api/projects/${id}`).then(r => r.data.data),
  })

  const taskMutation = useMutation({
    mutationFn: () => api.post(`/api/projects/${id}/tasks`, { ...taskForm, priority: taskForm.priority, dueDate: taskForm.dueDate || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['project', id] }); setShowTaskForm(false); setTaskForm({ title: '', priority: 'MEDIUM', dueDate: '' }); setTaskError('') },
    onError: (e: { response?: { data?: { messageBn?: string; message?: string } } }) => setTaskError(e.response?.data?.messageBn ?? 'ত্রুটি হয়েছে'),
  })

  const taskStatusMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: string }) => api.patch(`/api/projects/${id}/tasks/${taskId}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', id] }),
  })

  const msMutation = useMutation({
    mutationFn: () => api.post(`/api/projects/${id}/milestones`, { ...msForm }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['project', id] }); setShowMsForm(false); setMsForm({ title: '', targetDate: '' }); setMsError('') },
    onError: (e: { response?: { data?: { messageBn?: string; message?: string } } }) => setMsError(e.response?.data?.messageBn ?? 'ত্রুটি হয়েছে'),
  })

  const msCompleteMutation = useMutation({
    mutationFn: (msId: string) => api.patch(`/api/projects/${id}/milestones/${msId}`, { completedAt: new Date().toISOString() }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project', id] }),
  })

  if (isLoading) return (
    <div className="space-y-5">
      <div className="h-8 bg-gray-100 rounded-lg animate-pulse w-1/3" />
      <div className="grid grid-cols-3 gap-4">{[1,2,3].map(i => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />)}</div>
    </div>
  )
  if (!data) return <p className="text-gray-500 font-bengali text-center py-16">প্রজেক্ট পাওয়া যায়নি</p>

  const proj = data
  const spentPercent = proj.budget > 0 ? Math.min(100, Math.round((proj.actualExpenses / proj.budget) * 100)) : 0

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/projects" className="p-2 rounded-lg hover:bg-gray-100 transition text-gray-500"><ArrowLeft size={18} /></Link>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#0e1523] font-bengali">{proj.nameBn || proj.name}</h1>
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold font-bengali ${STATUS_COLORS[proj.status] ?? 'bg-gray-100 text-gray-500'}`}>
              {STATUS_BN[proj.status] ?? proj.status}
            </span>
          </div>
          <p className="text-sm text-gray-500 font-bengali mt-0.5">{proj.business.nameBn || proj.business.name} · {proj.category ?? '—'}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'মোট বাজেট', value: formatTaka(proj.budget), color: 'text-[#0f2d5e]' },
          { label: 'প্রকৃত খরচ', value: formatTaka(proj.actualExpenses), color: 'text-amber-600' },
          { label: 'টাস্ক সংখ্যা', value: toBengaliNumber(proj.tasks.length) + ' টি', color: 'text-gray-700' },
          { label: 'মাইলস্টোন', value: toBengaliNumber(proj.milestones.length) + ' টি', color: 'text-gray-700' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-500 font-bengali mb-1">{s.label}</p>
            <p className={`text-lg font-bold font-bengali ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Progress */}
      <div className="bg-white rounded-xl border border-gray-100 p-5">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-semibold text-gray-700 font-bengali">প্রজেক্টের অগ্রগতি</span>
          <span className="text-sm font-bold text-[#0f2d5e] font-bengali">{toBengaliNumber(proj.progressPercent ?? 0)}%</span>
        </div>
        <div className="h-3 bg-gray-100 rounded-full overflow-hidden mb-4">
          <div className="h-full bg-[#0f2d5e] rounded-full transition-all" style={{ width: `${proj.progressPercent ?? 0}%` }} />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><p className="text-xs text-gray-400 font-bengali">শুরু</p><p className="font-bengali text-gray-700">{proj.startDate ? formatDate(proj.startDate) : '—'}</p></div>
          <div><p className="text-xs text-gray-400 font-bengali">শেষ (প্রত্যাশিত)</p><p className="font-bengali text-gray-700">{proj.expectedEndDate ? formatDate(proj.expectedEndDate) : '—'}</p></div>
          <div><p className="text-xs text-gray-400 font-bengali">অবস্থান</p><p className="font-bengali text-gray-700">{proj.location ?? '—'}</p></div>
          <div><p className="text-xs text-gray-400 font-bengali">বাজেট ব্যয়</p>
            <div className="mt-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${spentPercent > 90 ? 'bg-red-500' : spentPercent > 70 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${spentPercent}%` }} />
            </div>
            <p className="text-xs font-bengali text-gray-500 mt-0.5">{toBengaliNumber(spentPercent)}%</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Tasks */}
        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0e1523] font-bengali">টাস্কসমূহ ({toBengaliNumber(proj.tasks.length)})</h2>
            <button onClick={() => setShowTaskForm(true)} className="flex items-center gap-1 text-xs text-[#0f2d5e] hover:underline font-bengali">
              <Plus size={13} /> নতুন টাস্ক
            </button>
          </div>

          {/* Task add form */}
          {showTaskForm && (
            <div className="px-5 py-4 bg-blue-50 border-b border-blue-100 space-y-3">
              {taskError && <p className="text-xs text-red-600 font-bengali">{taskError}</p>}
              <input className={inputCls} placeholder="টাস্কের শিরোনাম *" value={taskForm.title}
                onChange={e => setTaskForm(f => ({ ...f, title: e.target.value }))} />
              <div className="grid grid-cols-2 gap-2">
                <select className={inputCls} value={taskForm.priority} onChange={e => setTaskForm(f => ({ ...f, priority: e.target.value }))}>
                  <option value="LOW">কম</option>
                  <option value="MEDIUM">মাঝারি</option>
                  <option value="HIGH">উচ্চ</option>
                  <option value="CRITICAL">জরুরি</option>
                </select>
                <input type="date" className={inputCls} value={taskForm.dueDate} onChange={e => setTaskForm(f => ({ ...f, dueDate: e.target.value }))} />
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => { setShowTaskForm(false); setTaskError('') }} className="text-xs text-gray-500 font-bengali px-3 py-1.5 rounded-lg hover:bg-white"><X size={12} /></button>
                <button onClick={() => taskMutation.mutate()} disabled={taskMutation.isPending || !taskForm.title}
                  className="flex items-center gap-1.5 px-4 py-1.5 bg-[#0f2d5e] text-white rounded-lg text-xs font-bengali disabled:opacity-50">
                  {taskMutation.isPending && <Loader2 size={12} className="animate-spin" />} যোগ করুন
                </button>
              </div>
            </div>
          )}

          {proj.tasks.length === 0 && !showTaskForm ? (
            <div className="py-10 text-center"><p className="text-gray-400 font-bengali text-sm">কোনো টাস্ক নেই</p></div>
          ) : (
            <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
              {proj.tasks.map(task => (
                <div key={task.id} className="px-5 py-3 flex items-center gap-3">
                  <button onClick={() => taskStatusMutation.mutate({ taskId: task.id, status: task.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED' })}
                    className="shrink-0 hover:scale-110 transition">
                    {task.status === 'COMPLETED'
                      ? <CheckCircle2 size={16} className="text-emerald-500" />
                      : task.status === 'IN_PROGRESS'
                      ? <Clock size={16} className="text-amber-500" />
                      : <AlertCircle size={16} className="text-gray-300" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium truncate ${task.status === 'COMPLETED' ? 'line-through text-gray-400' : 'text-[#0e1523]'}`}>{task.title}</p>
                    <p className="text-xs text-gray-400 font-bengali">
                      {TASK_STATUS_BN[task.status] ?? task.status}
                      {task.dueDate && ` · ${formatDate(task.dueDate)}`}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bengali ${
                    task.priority === 'CRITICAL' ? 'bg-red-50 text-red-600' :
                    task.priority === 'HIGH' ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-500'
                  }`}>{PRIORITY_BN[task.priority] ?? task.priority}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Milestones + Description */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0e1523] font-bengali">মাইলস্টোন ({toBengaliNumber(proj.milestones.length)})</h2>
              <button onClick={() => setShowMsForm(true)} className="flex items-center gap-1 text-xs text-[#0f2d5e] hover:underline font-bengali">
                <Plus size={13} /> নতুন
              </button>
            </div>

            {/* Milestone add form */}
            {showMsForm && (
              <div className="px-5 py-4 bg-blue-50 border-b border-blue-100 space-y-3">
                {msError && <p className="text-xs text-red-600 font-bengali">{msError}</p>}
                <input className={inputCls} placeholder="মাইলস্টোনের শিরোনাম *" value={msForm.title}
                  onChange={e => setMsForm(f => ({ ...f, title: e.target.value }))} />
                <input type="date" className={inputCls} value={msForm.targetDate}
                  onChange={e => setMsForm(f => ({ ...f, targetDate: e.target.value }))} />
                <div className="flex gap-2 justify-end">
                  <button onClick={() => { setShowMsForm(false); setMsError('') }} className="text-xs text-gray-500 px-3 py-1.5 rounded-lg hover:bg-white"><X size={12} /></button>
                  <button onClick={() => msMutation.mutate()} disabled={msMutation.isPending || !msForm.title || !msForm.targetDate}
                    className="flex items-center gap-1.5 px-4 py-1.5 bg-[#0f2d5e] text-white rounded-lg text-xs font-bengali disabled:opacity-50">
                    {msMutation.isPending && <Loader2 size={12} className="animate-spin" />} যোগ করুন
                  </button>
                </div>
              </div>
            )}

            {proj.milestones.length === 0 && !showMsForm ? (
              <div className="py-8 text-center"><p className="text-gray-400 font-bengali text-sm">কোনো মাইলস্টোন নেই</p></div>
            ) : (
              <div className="divide-y divide-gray-50">
                {proj.milestones.map(ms => (
                  <div key={ms.id} className="px-5 py-3 flex items-center justify-between">
                    <div>
                      <p className={`text-sm font-medium ${ms.completedAt ? 'line-through text-gray-400' : 'text-[#0e1523]'}`}>{ms.title}</p>
                      {ms.targetDate && <p className="text-xs text-gray-400 font-bengali mt-0.5">{formatDate(ms.targetDate)}</p>}
                    </div>
                    {!ms.completedAt ? (
                      <button onClick={() => msCompleteMutation.mutate(ms.id)} disabled={msCompleteMutation.isPending}
                        className="text-xs px-2 py-1 rounded-lg bg-gray-100 text-gray-500 hover:bg-emerald-50 hover:text-emerald-700 font-bengali transition">
                        সম্পন্ন
                      </button>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bengali">সম্পন্ন</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {proj.description && (
            <div className="bg-white rounded-xl border border-gray-100 p-5">
              <h2 className="text-sm font-bold text-[#0e1523] font-bengali mb-2">বিবরণ</h2>
              <p className="text-sm text-gray-600 font-bengali leading-relaxed">{proj.description}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// static সাইট (Render Static Site): ঠিকানা /projects/detail?id=… — useSearchParams-এর জন্য Suspense লাগে
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProjectDetailPage />
    </Suspense>
  )
}
