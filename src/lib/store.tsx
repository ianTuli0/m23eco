import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { createEmptyCard, fsrs, Rating, type Card as FsrsCard, type Grade } from 'ts-fsrs'
import { supabase } from './supabase'

export type Status = 'planned' | 'started' | 'completed' | 'review'
export interface Profile { id: string; name: string | null; email: string | null; avatar_url: string | null; hours_per_day: number; study_days_per_week: number; exam_date: string; created_at: string }
export interface Progress { topic_id: string; status: Status; planned_date: string | null; marked_difficult: boolean; time_spent_seconds: number; started_at: string | null; completed_at: string | null }
export interface Answer { question_id: string; topic_id: string; selected_answer: string | null; is_correct: boolean; response_time: number | null; context: 'fixacao' | 'revisao' | 'simulado'; answered_at: string }
export interface ReviewState { item_id: string; topic_id: string; card: FsrsCard; due: string; reps: number; lapses: number; last_reviewed_at: string | null }
export interface ReviewLog { item_id: string; topic_id: string; rating: number; reviewed_at: string }
export interface SimAnswer { question_id: string; topic_id: string; difficulty: string; selected: string | null; is_correct: boolean; flagged: boolean }
export interface Simulation { id?: number; title: string; mode: 'assunto' | 'misto' | 'geral'; total_questions: number; correct: number; wrong: number; blank: number; score: number; time_limit_seconds: number | null; duration_seconds: number; answers: SimAnswer[]; started_at: string; completed_at: string }

const scheduler = fsrs({ enable_fuzz: true })

interface Store {
  session: Session | null
  loading: boolean
  error: string | null
  profile: Profile | null
  progress: Record<string, Progress>
  answers: Answer[]
  reviews: Record<string, ReviewState>
  logs: ReviewLog[]
  simulations: Simulation[]
  updateProfile: (p: Partial<Profile>) => Promise<void>
  setProgress: (topicId: string, p: Partial<Progress>) => Promise<void>
  addTime: (topicId: string, seconds: number) => Promise<void>
  recordAnswer: (a: Omit<Answer, 'answered_at'>) => Promise<void>
  rate: (itemId: string, topicId: string, rating: Grade) => Promise<void>
  saveSimulation: (s: Simulation) => Promise<void>
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider em falta')
  return s
}

const defaultProgress = (topic_id: string): Progress => ({ topic_id, status: 'planned', planned_date: null, marked_difficult: false, time_spent_seconds: 0, started_at: null, completed_at: null })
export const getProgress = (p: Record<string, Progress>, id: string) => p[id] ?? defaultProgress(id)

function reviveCard(c: FsrsCard): FsrsCard {
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [progress, setProgressMap] = useState<Record<string, Progress>>({})
  const [answers, setAnswers] = useState<Answer[]>([])
  const [reviews, setReviews] = useState<Record<string, ReviewState>>({})
  const [logs, setLogs] = useState<ReviewLog[]>([])
  const [simulations, setSimulations] = useState<Simulation[]>([])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setLoading(false) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = session?.user.id

  useEffect(() => {
    if (!uid) return
    setLoading(true)
    ;(async () => {
      const [pr, tp, ua, rs, rl, sm] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
        supabase.from('topic_progress').select('*'),
        supabase.from('user_answers').select('*').order('answered_at'),
        supabase.from('review_state').select('*'),
        supabase.from('review_logs').select('*').order('reviewed_at'),
        supabase.from('simulations').select('*').order('started_at'),
      ])
      const err = [pr, tp, ua, rs, rl, sm].find((r) => r.error)?.error
      if (err) { setError(err.message); setLoading(false); return }
      let prof = pr.data as Profile | null
      if (!prof) {
        const ins = await supabase.from('profiles').insert({ id: uid, email: session?.user.email, name: session?.user.email?.split('@')[0] }).select().single()
        prof = ins.data as Profile
      }
      setProfile(prof)
      setProgressMap(Object.fromEntries((tp.data as Progress[]).map((p) => [p.topic_id, p])))
      setAnswers(ua.data as Answer[])
      setReviews(Object.fromEntries((rs.data as ReviewState[]).map((r) => [r.item_id, { ...r, card: reviveCard(r.card) }])))
      setLogs(rl.data as ReviewLog[])
      setSimulations(sm.data as Simulation[])
      setLoading(false)
    })()
  }, [uid, session?.user.email])

  const fail = (e: { message: string } | null) => { if (e) { setError(e.message); throw new Error(e.message) } }

  const updateProfile = useCallback(async (p: Partial<Profile>) => {
    if (!uid) return
    const { data, error } = await supabase.from('profiles').update(p).eq('id', uid).select().single()
    fail(error)
    setProfile(data as Profile)
  }, [uid])

  const setProgress = useCallback(async (topicId: string, p: Partial<Progress>) => {
    if (!uid) return
    const current = getProgress(progress, topicId)
    const next: Progress = { ...current, ...p }
    const now = new Date().toISOString()
    if (p.status === 'started' && !next.started_at) next.started_at = now
    if (p.status === 'completed') { next.completed_at = now; next.started_at ??= now }
    if (p.status === 'planned') { next.started_at = null; next.completed_at = null }
    setProgressMap((m) => ({ ...m, [topicId]: next }))
    const { error } = await supabase.from('topic_progress').upsert({ ...next, user_id: uid, updated_at: now })
    fail(error)
  }, [uid, progress])

  const addTime = useCallback(async (topicId: string, seconds: number) => {
    if (!uid || seconds < 5) return
    const cur = getProgress(progress, topicId)
    const add = Math.min(seconds, 3 * 3600) // evita contar a aba esquecida aberta
    const next = { ...cur, time_spent_seconds: cur.time_spent_seconds + add }
    setProgressMap((m) => ({ ...m, [topicId]: next }))
    await supabase.from('topic_progress').upsert({ ...next, user_id: uid, updated_at: new Date().toISOString() })
  }, [uid, progress])

  const rate = useCallback(async (itemId: string, topicId: string, rating: Grade) => {
    if (!uid) return
    const now = new Date()
    const prev = reviews[itemId]?.card ?? createEmptyCard(now)
    const { card } = scheduler.next(prev, now, rating)
    const row: ReviewState = { item_id: itemId, topic_id: topicId, card, due: card.due.toISOString(), reps: card.reps, lapses: card.lapses, last_reviewed_at: now.toISOString() }
    const log: ReviewLog = { item_id: itemId, topic_id: topicId, rating, reviewed_at: now.toISOString() }
    setReviews((r) => ({ ...r, [itemId]: row }))
    setLogs((l) => [...l, log])
    const [a, b] = await Promise.all([
      supabase.from('review_state').upsert({ ...row, user_id: uid }),
      supabase.from('review_logs').insert({ ...log, user_id: uid, scheduled_days: card.scheduled_days }),
    ])
    fail(a.error ?? b.error)
  }, [uid, reviews])

  const recordAnswer = useCallback(async (a: Omit<Answer, 'answered_at'>) => {
    if (!uid) return
    const row = { ...a, answered_at: new Date().toISOString() }
    setAnswers((l) => [...l, row])
    const { error } = await supabase.from('user_answers').insert({ ...row, user_id: uid })
    fail(error)
  }, [uid])

  const saveSimulation = useCallback(async (s: Simulation) => {
    if (!uid) return
    const { data, error } = await supabase.from('simulations').insert({ ...s, user_id: uid }).select().single()
    fail(error)
    setSimulations((l) => [...l, data as Simulation])
    const rows = s.answers.map((a) => ({ user_id: uid, question_id: a.question_id, topic_id: a.topic_id, selected_answer: a.selected, is_correct: a.is_correct, response_time: null, context: 'simulado' as const, answered_at: s.completed_at }))
    if (rows.length) {
      setAnswers((l) => [...l, ...rows])
      await supabase.from('user_answers').insert(rows)
    }
  }, [uid])

  return (
    <Ctx.Provider value={{ session, loading, error, profile, progress, answers, reviews, logs, simulations, updateProfile, setProgress, addTime, recordAnswer, rate, saveSimulation }}>
      {children}
    </Ctx.Provider>
  )
}

export { Rating }
