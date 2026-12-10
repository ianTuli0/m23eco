import { useMemo, useState } from 'react'
import { Brain, Clock, Flame, Layers } from 'lucide-react'
import type { Grade } from 'ts-fsrs'
import { CARDS, QUESTIONS, THEORY, topicById } from '../content'
import { buildReviewQueue, MASTERY_COLOR, MASTERY_LABEL, pct, topicStats, type ReviewItem } from '../lib/analytics'
import { Rating, useStore } from '../lib/store'
import { Badge, Bar, Button, Card, Empty, PageTitle, Stat } from '../components/ui'
import { QuestionView } from '../components/QuestionView'

const RATINGS: { r: Grade; label: string; cls: string }[] = [
  { r: Rating.Again, label: 'Novamente', cls: 'bg-rose-600 hover:bg-rose-700' },
  { r: Rating.Hard, label: 'Difícil', cls: 'bg-amber-500 hover:bg-amber-600' },
  { r: Rating.Good, label: 'Bom', cls: 'bg-emerald-600 hover:bg-emerald-700' },
  { r: Rating.Easy, label: 'Fácil', cls: 'bg-sky-600 hover:bg-sky-700' },
]

export default function Review() {
  const { reviews, progress, answers, logs } = useStore()
  const [session, setSession] = useState<ReviewItem[] | null>(null)
  const stats = useMemo(() => topicStats(answers, logs, progress), [answers, logs, progress])

  if (session) return <Session items={session} onExit={() => setSession(null)} />

  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const endToday = new Date(startToday.getTime() + 864e5)
  const all = Object.values(reviews)
  const overdue = all.filter((r) => new Date(r.due) < startToday).length
  const today = all.filter((r) => { const d = new Date(r.due); return d >= startToday && d < endToday }).length
  const studied = new Set(Object.values(progress).filter((p) => p.status !== 'planned').map((p) => p.topic_id))
  const pendingNew = CARDS.filter((c) => studied.has(c.topicId) && !reviews[`card:${c.id}`]).length + QUESTIONS.filter((q) => studied.has(q.topic_id) && !reviews[`q:${q.id}`]).length
  const memorized = CARDS.filter((c) => (reviews[`card:${c.id}`]?.card.stability ?? 0) >= 21).length
  const hardest = stats.filter((s) => s.mastery !== 'sem-dados').sort((a, b) => b.weight - a.weight).slice(0, 5)
  const weakCards = CARDS.filter((c) => { const r = reviews[`card:${c.id}`]; return r && (r.lapses > 0 || r.card.stability < 7) }).slice(0, 6)

  return (
    <div className="space-y-6">
      <PageTitle title="Revisão" subtitle="Repetição espaçada (algoritmo FSRS, o mesmo do Anki moderno). Os assuntos mais difíceis aparecem mais vezes." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Atrasadas" value={overdue} />
        <Stat label="Para hoje" value={today} />
        <Stat label="Novas disponíveis" value={pendingNew} hint="de assuntos já iniciados" />
        <Stat label="Fórmulas memorizadas" value={`${memorized}/${CARDS.length}`} hint="estabilidade ≥ 21 dias" />
      </div>

      <Card>
        <h2 className="mb-3 font-semibold">Iniciar sessão</h2>
        <div className="flex flex-wrap gap-2">
          {[5, 10, 15, 20].map((n) => (
            <Button key={n} onClick={() => setSession(buildReviewQueue(n, reviews, progress, stats))} disabled={overdue + today + pendingNew === 0}>
              <Brain size={16} /> {n} itens
            </Button>
          ))}
        </div>
        {overdue + today + pendingNew === 0 && <p className="mt-3 text-sm text-slate-500">Nada para rever agora. Começa um assunto em <a className="text-indigo-600 underline" href="#/estudar">Estudar</a> para desbloquear os cartões de fórmulas.</p>}
        <div className="mt-4"><div className="mb-1 text-xs text-slate-500">Progresso de memorização</div><Bar value={memorized / CARDS.length} className="bg-violet-500" /></div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Flame size={18} className="text-rose-500" /> Assuntos mais difíceis</h2>
          {hardest.length ? (
            <div className="space-y-2">
              {hardest.map((s) => (
                <a key={s.topic.id} href={`#/estudar/${s.topic.id}`} className="flex items-center justify-between gap-2 text-sm hover:underline">
                  <span>{s.topic.title}</span><Badge className={MASTERY_COLOR[s.mastery]}>{MASTERY_LABEL[s.mastery]} · {pct(s.accuracy)}</Badge>
                </a>
              ))}
            </div>
          ) : <Empty>Ainda sem dados suficientes.</Empty>}
        </Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Layers size={18} className="text-violet-500" /> Fórmulas para memorizar</h2>
          {weakCards.length ? (
            <div className="space-y-2">
              {weakCards.map((c) => (
                <div key={c.id} className="rounded-lg bg-slate-50 p-2 text-sm"><div className="font-mono font-medium">{c.back}</div><div className="text-xs text-slate-500">{c.front}</div></div>
              ))}
            </div>
          ) : <Empty>As fórmulas com mais dificuldade aparecem aqui.</Empty>}
        </Card>
      </div>
    </div>
  )
}

function Session({ items, onExit }: { items: ReviewItem[]; onExit: () => void }) {
  const { rate, recordAnswer } = useStore()
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [qResult, setQResult] = useState<boolean | null>(null)
  const [done, setDone] = useState<number[]>([])

  if (i >= items.length) {
    const good = done.filter((r) => r >= 3).length
    return (
      <Card className="mx-auto max-w-lg text-center">
        <h2 className="text-xl font-semibold">Sessão concluída</h2>
        <p className="mt-2 text-sm text-slate-500">{items.length} itens revistos · {good} com "Bom" ou "Fácil"</p>
        <Button className="mt-4" onClick={onExit}>Voltar</Button>
      </Card>
    )
  }

  const it = items[i]
  const next = async (r: Grade) => {
    await rate(it.itemId, it.topicId, r)
    setDone((d) => [...d, r]); setFlipped(false); setQResult(null); setI(i + 1)
  }
  const topic = topicById(it.topicId)
  const card = it.kind === 'card' ? CARDS.find((c) => `card:${c.id}` === it.itemId) : null
  const q = it.kind === 'question' ? QUESTIONS.find((x) => `q:${x.id}` === it.itemId) : null

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>{i + 1} / {items.length} · {topic?.title} {it.isNew && <Badge className="ml-1 bg-sky-100 text-sky-700">novo</Badge>}</span>
        <button onClick={onExit} className="hover:underline">Terminar</button>
      </div>
      <Bar value={i / items.length} />
      <Card className="min-h-64">
        {card && (
          <div className="space-y-4 text-center">
            <div className="text-xs uppercase text-slate-400">Fórmula / regra</div>
            <div className="text-lg">{card.front}</div>
            {flipped ? (
              <>
                <div className="rounded-xl bg-indigo-50 p-4 font-mono text-xl font-semibold text-indigo-900">{card.back}</div>
                <ExampleHint topicId={card.topicId} />
              </>
            ) : <Button onClick={() => setFlipped(true)}>Mostrar resposta</Button>}
          </div>
        )}
        {q && <QuestionView q={q} onAnswered={(ok, sel, s) => { setQResult(ok); recordAnswer({ question_id: q.id, topic_id: q.topic_id, selected_answer: sel, is_correct: ok, response_time: s, context: 'revisao' }) }} />}
        {!card && !q && <Empty>Item já não existe no conteúdo. <button className="underline" onClick={() => setI(i + 1)}>Saltar</button></Empty>}
      </Card>
      {((card && flipped) || (q && qResult !== null)) && (
        <div className="grid grid-cols-4 gap-2">
          {RATINGS.filter((x) => !(q && qResult === false && x.r !== Rating.Again)).map((x) => (
            <button key={x.r} onClick={() => next(x.r)} className={`rounded-lg px-2 py-2.5 text-sm font-medium text-white ${x.cls}`}>{x.label}</button>
          ))}
        </div>
      )}
      <p className="flex items-center gap-1 text-xs text-slate-400"><Clock size={12} /> Novamente = errei · Difícil = acertei com esforço · Bom = acertei · Fácil = muito fácil</p>
    </div>
  )
}

function ExampleHint({ topicId }: { topicId: string }) {
  const ex = THEORY[topicId]?.examples[0]
  if (!ex) return null
  return (
    <details className="text-left text-sm text-slate-600">
      <summary className="cursor-pointer text-xs text-slate-500">Ver exemplo de aplicação</summary>
      <div className="mt-2 font-medium">{ex.problem}</div>
      <ol className="mt-1 list-decimal pl-5">{ex.steps.map((s) => <li key={s}>{s}</li>)}</ol>
    </details>
  )
}
