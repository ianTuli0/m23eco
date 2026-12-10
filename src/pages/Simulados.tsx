import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Bookmark, Clock, Play } from 'lucide-react'
import { MODULES, QUESTIONS, TOPICS, topicById, type Difficulty, type Question } from '../content'
import { fmtDuration, pct, selectSimQuestions } from '../lib/analytics'
import { Rating, useStore, type SimAnswer, type Simulation } from '../lib/store'
import { Badge, Bar, Button, Card, Empty, PageTitle, Stat, cx } from '../components/ui'
import { DIFF_LABEL, SourceLine } from '../components/QuestionView'

type Mode = 'assunto' | 'misto' | 'geral'
interface Running { title: string; mode: Mode; questions: Question[]; limit: number | null; started: number }

const usable = QUESTIONS.filter((q) => q.type === 'multipla' && q.reproduction === 'integral')

export default function Simulados() {
  const [run, setRun] = useState<Running | null>(null)
  const [result, setResult] = useState<Simulation | null>(null)
  if (run) return <Exam run={run} onFinish={(s) => { setRun(null); setResult(s) }} />
  if (result) return <Result sim={result} onBack={() => setResult(null)} />
  return <Setup onStart={setRun} onOpen={setResult} />
}

function Setup({ onStart, onOpen }: { onStart: (r: Running) => void; onOpen: (s: Simulation) => void }) {
  const { simulations, progress } = useStore()
  const [mode, setMode] = useState<Mode>('misto')
  const [topicIds, setTopicIds] = useState<string[]>([])
  const [dist, setDist] = useState<Record<Difficulty, number>>({ facil: 10, medio: 12, dificil: 8 })
  const [minutes, setMinutes] = useState(90)
  const [msg, setMsg] = useState<string | null>(null)

  const studied = TOPICS.filter((t) => (progress[t.id]?.status ?? 'planned') !== 'planned').map((t) => t.id)
  const chosen = mode === 'geral' ? TOPICS.map((t) => t.id) : mode === 'misto' ? (topicIds.length ? topicIds : studied) : topicIds.slice(0, 1)
  const available = (d: Difficulty) => usable.filter((q) => chosen.includes(q.topic_id) && q.difficulty === d).length
  const total = dist.facil + dist.medio + dist.dificil

  function start(allowSmaller = false) {
    if (!chosen.length) return setMsg('Escolhe pelo menos um assunto.')
    const sel = selectSimQuestions({ topicIds: chosen, dist })
    const miss = sel.missing.facil + sel.missing.medio + sel.missing.dificil
    if (!sel.questions.length) return setMsg('Não existem questões reais cadastradas para esta seleção. Os simulados nunca usam questões inventadas.')
    if (miss > 0 && !allowSmaller) return setMsg(`Só existem ${sel.questions.length} questões reais disponíveis para esta configuração (pediste ${total}). Podes fazer um simulado menor.`)
    const title = mode === 'geral' ? 'Simulado geral' : mode === 'assunto' ? `Simulado: ${topicById(chosen[0])?.title}` : 'Simulado misto'
    onStart({ title, mode, questions: sel.questions, limit: minutes > 0 ? minutes * 60 : null, started: Date.now() })
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Simulados" subtitle={`Provas com questões reais (${usable.length} questões de escolha múltipla no banco).`} />
      <Card className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {(['assunto', 'misto', 'geral'] as Mode[]).map((m) => (
            <Button key={m} variant={mode === m ? 'primary' : 'outline'} onClick={() => { setMode(m); setMsg(null) }}>{{ assunto: 'Por assunto', misto: 'Misto', geral: 'Geral' }[m]}</Button>
          ))}
        </div>
        {mode !== 'geral' && (
          <div>
            <div className="mb-2 text-sm font-medium">{mode === 'assunto' ? 'Assunto' : 'Assuntos (vazio = todos os já iniciados)'}</div>
            <div className="space-y-2">
              {MODULES.map((m) => (
                <div key={m.id} className="flex flex-wrap gap-1.5">
                  {m.topics.map((t) => {
                    const on = topicIds.includes(t.id)
                    const n = usable.filter((q) => q.topic_id === t.id).length
                    return (
                      <button key={t.id} onClick={() => setTopicIds(mode === 'assunto' ? [t.id] : on ? topicIds.filter((x) => x !== t.id) : [...topicIds, t.id])}
                        className={cx('rounded-full border px-2.5 py-1 text-xs', on ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50')}>
                        {t.title} <span className="text-slate-400">({n})</span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-4">
          {(['facil', 'medio', 'dificil'] as Difficulty[]).map((d) => (
            <label key={d} className="text-sm">{DIFF_LABEL[d]} <span className="text-xs text-slate-400">({available(d)} disp.)</span>
              <input type="number" min={0} max={60} value={dist[d]} onChange={(e) => setDist({ ...dist, [d]: Math.max(0, Number(e.target.value) || 0) })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5" />
            </label>
          ))}
          <label className="text-sm">Tempo (min, 0 = sem limite)
            <input type="number" min={0} value={minutes} onChange={(e) => setMinutes(Math.max(0, Number(e.target.value) || 0))} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5" />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => start()} disabled={total === 0}><Play size={16} /> Iniciar ({total} questões)</Button>
          <Button variant="outline" onClick={() => { setDist({ facil: 10, medio: 12, dificil: 8 }); setMinutes(90) }}>Padrão 30 (10/12/8)</Button>
        </div>
        {msg && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle size={16} /> {msg}
            {msg.includes('menor') && <Button variant="outline" onClick={() => start(true)}>Fazer com as disponíveis</Button>}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">Histórico</h2>
        {simulations.length ? (
          <div className="divide-y divide-slate-100">
            {[...simulations].reverse().map((s, k) => (
              <button key={s.id ?? k} onClick={() => onOpen(s)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:bg-slate-50">
                <span>{s.title}<span className="ml-2 text-xs text-slate-400">{new Date(s.started_at).toLocaleDateString('pt-PT')}</span></span>
                <span className="flex items-center gap-2"><Badge>{s.correct}/{s.total_questions}</Badge><span className="font-semibold">{Number(s.score).toFixed(1)}/20</span></span>
              </button>
            ))}
          </div>
        ) : <Empty>Ainda não fizeste nenhum simulado.</Empty>}
      </Card>
    </div>
  )
}

function Exam({ run, onFinish }: { run: Running; onFinish: (s: Simulation) => void }) {
  const { saveSimulation, rate } = useStore()
  const [i, setI] = useState(0)
  const [sel, setSel] = useState<Record<string, string>>({})
  const [flag, setFlag] = useState<Record<string, boolean>>({})
  const [now, setNow] = useState(Date.now())
  const [saving, setSaving] = useState(false)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const elapsed = Math.floor((now - run.started) / 1000)
  const left = run.limit ? run.limit - elapsed : null

  async function finish() {
    if (saving) return
    setSaving(true)
    const answers: SimAnswer[] = run.questions.map((q) => ({ question_id: q.id, topic_id: q.topic_id, difficulty: q.difficulty, selected: sel[q.id] ?? null, is_correct: sel[q.id] === q.correct_answer, flagged: !!flag[q.id] }))
    const correct = answers.filter((a) => a.is_correct).length
    const blank = answers.filter((a) => !a.selected).length
    const sim: Simulation = {
      title: run.title, mode: run.mode, total_questions: run.questions.length, correct, wrong: run.questions.length - correct - blank, blank,
      score: Math.round((correct / run.questions.length) * 200) / 10, time_limit_seconds: run.limit, duration_seconds: Math.min(elapsed, run.limit ?? elapsed), answers,
      started_at: new Date(run.started).toISOString(), completed_at: new Date().toISOString(),
    }
    try {
      await saveSimulation(sim)
      // alimenta a revisão espaçada: erros voltam mais cedo
      for (const a of answers) if (a.selected) await rate(`q:${a.question_id}`, a.topic_id, a.is_correct ? Rating.Good : Rating.Again)
    } finally { onFinish(sim) }
  }
  useEffect(() => { if (left !== null && left <= 0) finish() }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  const q = run.questions[i]
  const answeredN = Object.keys(sel).length
  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/95 px-4 py-2 backdrop-blur">
        <span className="text-sm font-medium">{run.title}</span>
        <span className={cx('flex items-center gap-1 font-mono text-sm', left !== null && left < 300 && 'text-rose-600')}><Clock size={14} /> {left !== null ? fmtClock(Math.max(0, left)) : fmtClock(elapsed)}</span>
        <span className="text-xs text-slate-500">{answeredN}/{run.questions.length} respondidas</span>
        <Button variant="danger" onClick={() => { if (confirm(`Finalizar? ${run.questions.length - answeredN} por responder.`)) finish() }} disabled={saving}>Finalizar</Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {run.questions.map((x, k) => (
          <button key={x.id} onClick={() => setI(k)} className={cx('relative h-8 w-8 rounded-lg text-xs font-medium', k === i && 'ring-2 ring-indigo-500', sel[x.id] ? 'bg-indigo-100 text-indigo-700' : 'bg-white border border-slate-200')}>
            {k + 1}{flag[x.id] && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400" />}
          </button>
        ))}
      </div>
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Questão {i + 1}</span>
          <button onClick={() => setFlag({ ...flag, [q.id]: !flag[q.id] })} className={cx('flex items-center gap-1 text-xs', flag[q.id] ? 'text-amber-600' : 'text-slate-400')}><Bookmark size={14} /> {flag[q.id] ? 'Marcada para rever' : 'Marcar para rever'}</button>
        </div>
        <div className="text-xs text-slate-400">{q.institution} · {q.exam_year}</div>
        <p className="whitespace-pre-line leading-relaxed">{q.statement}</p>
        <div className="space-y-2">
          {q.options?.map((o) => (
            <button key={o.label} onClick={() => setSel({ ...sel, [q.id]: o.label })} className={cx('flex w-full gap-3 rounded-xl border p-3 text-left text-sm', sel[q.id] === o.label ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50')}>
              <span className="font-semibold">{o.label})</span><span className="whitespace-pre-line">{o.text}</span>
            </button>
          ))}
        </div>
        <div className="flex justify-between">
          <Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}>Anterior</Button>
          <Button variant="outline" disabled={i === run.questions.length - 1} onClick={() => setI(i + 1)}>Seguinte</Button>
        </div>
      </Card>
    </div>
  )
}

const fmtClock = (s: number) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

function Result({ sim, onBack }: { sim: Simulation; onBack: () => void }) {
  const { simulations } = useStore()
  const byTopic = useMemo(() => groupAcc(sim.answers, (a) => a.topic_id), [sim])
  const byDiff = useMemo(() => groupAcc(sim.answers, (a) => a.difficulty), [sim])
  const prev = simulations.filter((s) => s.completed_at < sim.completed_at)
  const prevAvg = prev.length ? prev.reduce((a, s) => a + Number(s.score), 0) / prev.length : null
  const qById = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]))
  return (
    <div className="space-y-6">
      <PageTitle title={sim.title} subtitle={new Date(sim.started_at).toLocaleString('pt-PT')}><Button variant="outline" onClick={onBack}>Voltar</Button></PageTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Nota" value={`${Number(sim.score).toFixed(1)}/20`} hint={prevAvg != null ? `média anterior ${prevAvg.toFixed(1)}` : undefined} />
        <Stat label="Acertos" value={pct(sim.correct / sim.total_questions)} hint={`${sim.correct}/${sim.total_questions}`} />
        <Stat label="Erros" value={sim.wrong} />
        <Stat label="Em branco" value={sim.blank} />
        <Stat label="Tempo" value={fmtDuration(sim.duration_seconds)} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">Por assunto</h2>{byTopic.map(([k, v]) => <Row key={k} label={topicById(k)?.title ?? k} c={v.c} n={v.n} />)}</Card>
        <Card><h2 className="mb-3 font-semibold">Por dificuldade</h2>{byDiff.map(([k, v]) => <Row key={k} label={DIFF_LABEL[k as Difficulty] ?? k} c={v.c} n={v.n} />)}</Card>
      </div>
      <Card className="space-y-4">
        <h2 className="font-semibold">Resolução</h2>
        {sim.answers.map((a, k) => {
          const q = qById[a.question_id]
          if (!q) return null
          return (
            <details key={a.question_id} className={cx('rounded-xl border p-3', a.is_correct ? 'border-emerald-200' : a.selected ? 'border-rose-200' : 'border-slate-200')}>
              <summary className="cursor-pointer text-sm"><span className="font-medium">{k + 1}.</span> {a.is_correct ? '✓ Certa' : a.selected ? `✗ Respondeste ${a.selected}, certa ${q.correct_answer}` : `— Em branco, certa ${q.correct_answer}`} <span className="text-xs text-slate-400">· {topicById(q.topic_id)?.title}</span></summary>
              <div className="mt-3 space-y-2 text-sm">
                <SourceLine q={q} />
                <p className="whitespace-pre-line">{q.statement}</p>
                <div className="rounded-lg bg-slate-50 p-3 whitespace-pre-line">{q.explanation}</div>
              </div>
            </details>
          )
        })}
      </Card>
    </div>
  )
}

function groupAcc(answers: SimAnswer[], key: (a: SimAnswer) => string) {
  const m = new Map<string, { c: number; n: number }>()
  for (const a of answers) { const g = m.get(key(a)) ?? { c: 0, n: 0 }; g.n++; if (a.is_correct) g.c++; m.set(key(a), g) }
  return [...m.entries()]
}

function Row({ label, c, n }: { label: string; c: number; n: number }) {
  return (
    <div className="mb-2 text-sm">
      <div className="flex justify-between"><span>{label}</span><span className="text-slate-500">{c}/{n} · {pct(c / n)}</span></div>
      <Bar value={c / n} className={c / n >= 0.65 ? 'bg-emerald-500' : c / n >= 0.45 ? 'bg-amber-500' : 'bg-rose-500'} />
    </div>
  )
}
