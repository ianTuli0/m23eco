import { CARDS, QUESTIONS, TOPICS, type Difficulty, type Question, type Topic } from '../content'
import { getProgress, type Answer, type Profile, type Progress, type ReviewLog, type ReviewState } from './store'

// ---------- Domínio por assunto ----------
export type Mastery = 'sem-dados' | 'alto' | 'intermedio' | 'dificuldade' | 'critica'
export const MASTERY_LABEL: Record<Mastery, string> = { 'sem-dados': 'Sem dados', alto: 'Domínio alto', intermedio: 'Domínio intermédio', dificuldade: 'Dificuldade', critica: 'Dificuldade crítica' }
export const MASTERY_COLOR: Record<Mastery, string> = { 'sem-dados': 'bg-slate-100 text-slate-500', alto: 'bg-emerald-100 text-emerald-700', intermedio: 'bg-sky-100 text-sky-700', dificuldade: 'bg-amber-100 text-amber-700', critica: 'bg-rose-100 text-rose-700' }
export const PRIORITY_LABEL: Record<Mastery, string> = { 'sem-dados': '—', alto: 'Baixa', intermedio: 'Média', dificuldade: 'Alta', critica: 'Muito alta' }

export interface TopicStats {
  topic: Topic
  attempts: number
  correct: number
  accuracy: number | null      // 0..1, combina questões e revisões de cartões
  avgTime: number | null       // segundos por questão
  reviewSuccess: number | null // fração de revisões com nota ≥ Bom
  recentErrors: number         // erros nos últimos 14 dias
  mastery: Mastery
  weight: number               // peso de prioridade para revisões (maior = mais frequente)
}

export function topicStats(answers: Answer[], logs: ReviewLog[], progress: Record<string, Progress>): TopicStats[] {
  const now = Date.now()
  return TOPICS.map((topic) => {
    const ans = answers.filter((a) => a.topic_id === topic.id)
    // dá mais peso às respostas recentes: as últimas 20 contam a dobrar
    const recent = ans.slice(-20)
    const correct = ans.filter((a) => a.is_correct).length
    const qAcc = ans.length ? (correct + recent.filter((a) => a.is_correct).length) / (ans.length + recent.length) : null
    const tl = logs.filter((l) => l.topic_id === topic.id).slice(-30)
    const reviewSuccess = tl.length ? tl.filter((l) => l.rating >= 3).length / tl.length : null
    let accuracy: number | null = null
    if (qAcc !== null && reviewSuccess !== null) accuracy = qAcc * 0.7 + reviewSuccess * 0.3
    else accuracy = qAcc ?? reviewSuccess
    const times = ans.map((a) => a.response_time).filter((t): t is number => t != null)
    const recentErrors = ans.filter((a) => !a.is_correct && now - new Date(a.answered_at).getTime() < 14 * 864e5).length
    const marked = getProgress(progress, topic.id).marked_difficult
    let mastery: Mastery = 'sem-dados'
    if (accuracy !== null) mastery = accuracy >= 0.85 ? 'alto' : accuracy >= 0.65 ? 'intermedio' : accuracy >= 0.45 ? 'dificuldade' : 'critica'
    if (marked) mastery = mastery === 'alto' ? 'intermedio' : mastery === 'intermedio' || mastery === 'sem-dados' ? 'dificuldade' : 'critica'
    const weight = (accuracy === null ? 0.5 : 1 - accuracy) + (marked ? 0.3 : 0) + Math.min(recentErrors, 5) * 0.05 + 0.1
    return { topic, attempts: ans.length, correct, accuracy, avgTime: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null, reviewSuccess, recentErrors, mastery, weight }
  })
}

export const pct = (x: number | null | undefined) => (x == null ? '—' : `${Math.round(x * 100)}%`)

// ---------- Plano adaptativo ----------
export interface PlanItem { topic: Topic; status: Progress['status']; start: Date; end: Date; late: boolean; referenceEnd: Date }
export interface Milestone { title: string; date: Date }
export interface Plan { items: PlanItem[]; finish: Date; deadline: Date; fits: boolean; neededHoursPerDay: number; milestones: Milestone[] }

const DEADLINE = new Date('2027-03-31T23:59:59')
const isHoliday = (d: Date) => (d.getMonth() === 11 && d.getDate() >= 24) || (d.getMonth() === 0 && d.getDate() <= 1)
const monthEnd = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0, 23, 59, 59) }
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Capacidade de estudo de conteúdo novo num dia (horas). 30% do tempo fica reservado para revisões. */
function capacity(d: Date, profile: Profile) {
  const dow = d.getDay() // 0 = domingo
  const restDays = 7 - profile.study_days_per_week
  const isRest = restDays >= 1 && (dow === 0 || (restDays >= 2 && dow === 6) || (restDays >= 3 && dow === 3))
  if (isRest) return 0
  const h = profile.hours_per_day * 0.7
  return isHoliday(d) ? h * 0.4 : h // semana mais leve nas festas
}

export function buildPlan(profile: Profile, progress: Record<string, Progress>, today = new Date()): Plan {
  const t0 = startOfDay(today)
  let cursor = t0
  let remainingToday = capacity(cursor, profile)
  const items: PlanItem[] = []
  let hoursLeft = 0
  for (const topic of TOPICS) {
    const p = getProgress(progress, topic.id)
    const referenceEnd = monthEnd(topic.referencePeriod)
    if (p.status === 'completed' || p.status === 'review') {
      const d = p.completed_at ? new Date(p.completed_at) : t0
      items.push({ topic, status: p.status, start: p.started_at ? new Date(p.started_at) : d, end: d, late: false, referenceEnd })
      continue
    }
    if (p.planned_date) {
      const pd = startOfDay(new Date(p.planned_date + 'T00:00:00'))
      if (pd > cursor) { cursor = pd; remainingToday = capacity(cursor, profile) }
    }
    // tópico iniciado: assume metade já feita se tiver tempo registado
    let need = topic.hours - Math.min(topic.hours * 0.5, p.time_spent_seconds / 3600)
    hoursLeft += need
    let start: Date | null = null
    let guard = 0
    while (need > 0.01 && guard++ < 2000) {
      if (remainingToday <= 0.01) { cursor = addDays(cursor, 1); remainingToday = capacity(cursor, profile); continue }
      start ??= cursor
      const used = Math.min(need, remainingToday)
      need -= used
      remainingToday -= used
    }
    items.push({ topic, status: p.status, start: start ?? cursor, end: cursor, late: referenceEnd < t0, referenceEnd })
  }
  const finish = items.reduce((m, i) => (i.end > m ? i.end : m), t0)
  // horas/dia necessárias para acabar até ao prazo
  let capDays = 0
  for (let d = t0; d <= DEADLINE; d = addDays(d, 1)) capDays += capacity(d, profile) / (profile.hours_per_day * 0.7 || 1)
  const neededHoursPerDay = capDays ? hoursLeft / capDays / 0.7 : Infinity
  const milestones: Milestone[] = [
    { title: '1.º mini-simulado e correção de erros', date: new Date('2027-01-25') },
    { title: 'Teste de revisão de Estatística e Probabilidades', date: new Date('2027-02-26') },
    { title: 'Início da revisão e aprofundamento', date: new Date('2027-03-01') },
    { title: 'Reta final: simulados cronometrados e revisão geral', date: new Date('2027-04-01') },
    { title: 'Prova M23 (data a confirmar)', date: new Date(profile.exam_date + 'T00:00:00') },
  ]
  return { items, finish, deadline: DEADLINE, fits: finish <= DEADLINE, neededHoursPerDay, milestones }
}

// ---------- Fila de revisão ----------
export interface ReviewItem { itemId: string; topicId: string; kind: 'card' | 'question'; due: boolean; isNew: boolean }

/** Seleciona N itens: primeiro os vencidos, depois novos dos assuntos já estudados; ponderado pela dificuldade do assunto. */
export function buildReviewQueue(n: number, reviews: Record<string, ReviewState>, progress: Record<string, Progress>, stats: TopicStats[], now = new Date()): ReviewItem[] {
  const weight = Object.fromEntries(stats.map((s) => [s.topic.id, s.weight]))
  const studied = new Set(TOPICS.filter((t) => getProgress(progress, t.id).status !== 'planned').map((t) => t.id))
  const due = Object.values(reviews)
    .filter((r) => new Date(r.due) <= now)
    .map((r) => ({ itemId: r.item_id, topicId: r.topic_id, kind: r.item_id.startsWith('q:') ? 'question' as const : 'card' as const, due: true, isNew: false, overdue: (now.getTime() - new Date(r.due).getTime()) / 864e5 }))
    .sort((a, b) => (weight[b.topicId] ?? 0) * (1 + b.overdue) - (weight[a.topicId] ?? 0) * (1 + a.overdue))
  const picked: ReviewItem[] = due.slice(0, n)
  if (picked.length < n) {
    const fresh = [
      ...CARDS.filter((c) => studied.has(c.topicId) && !reviews[`card:${c.id}`]).map((c) => ({ itemId: `card:${c.id}`, topicId: c.topicId, kind: 'card' as const })),
      ...QUESTIONS.filter((q) => studied.has(q.topic_id) && !reviews[`q:${q.id}`]).map((q) => ({ itemId: `q:${q.id}`, topicId: q.topic_id, kind: 'question' as const })),
    ]
    // amostragem ponderada: assuntos difíceis aparecem mais
    while (picked.length < n && fresh.length) {
      const total = fresh.reduce((s, f) => s + (weight[f.topicId] ?? 0.5), 0)
      let r = Math.random() * total
      let idx = 0
      for (; idx < fresh.length - 1; idx++) { r -= weight[fresh[idx].topicId] ?? 0.5; if (r <= 0) break }
      const [f] = fresh.splice(idx, 1)
      picked.push({ ...f, due: false, isNew: true })
    }
  }
  return picked
}

// ---------- Seleção de questões para simulados ----------
export interface SimConfig { topicIds: string[]; dist: Record<Difficulty, number> }
export interface SimSelection { questions: Question[]; missing: Record<Difficulty, number> }

function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

/** Escolhe questões reais equilibrando assuntos (round-robin por assunto em cada nível). Nunca inventa nem repete. */
export function selectSimQuestions(cfg: SimConfig): SimSelection {
  const pool = QUESTIONS.filter((q) => cfg.topicIds.includes(q.topic_id) && q.type === 'multipla' && q.reproduction === 'integral')
  const out: Question[] = []
  const missing: Record<Difficulty, number> = { facil: 0, medio: 0, dificil: 0 }
  for (const d of ['facil', 'medio', 'dificil'] as Difficulty[]) {
    const byTopic = new Map<string, Question[]>()
    for (const q of shuffle(pool.filter((q) => q.difficulty === d))) byTopic.set(q.topic_id, [...(byTopic.get(q.topic_id) ?? []), q])
    const queues = shuffle([...byTopic.values()])
    let got = 0
    while (got < cfg.dist[d] && queues.some((q) => q.length)) {
      for (const q of queues) { if (got >= cfg.dist[d]) break; const x = q.shift(); if (x) { out.push(x); got++ } }
    }
    missing[d] = cfg.dist[d] - got
  }
  return { questions: shuffle(out), missing }
}

export function fmtDuration(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60)
  return h ? `${h}h ${m}min` : `${m}min`
}
