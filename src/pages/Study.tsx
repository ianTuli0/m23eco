import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, CheckCircle2, Circle, ExternalLink, PlayCircle, RotateCcw, Star } from 'lucide-react'
import { MODULES, QUESTIONS, THEORY, VIDEOS, searchLinks, topicById } from '../content'
import { getProgress, Rating, useStore, type Status } from '../lib/store'
import { MASTERY_COLOR, MASTERY_LABEL, pct, topicStats } from '../lib/analytics'
import { Badge, Bar, Button, Card, Empty, PageTitle, cx } from '../components/ui'
import { QuestionView } from '../components/QuestionView'

export const STATUS_LABEL: Record<Status, string> = { planned: 'Planeado', started: 'Iniciado', completed: 'Concluído', review: 'Em revisão' }
export const STATUS_COLOR: Record<Status, string> = { planned: 'bg-slate-100 text-slate-600', started: 'bg-sky-100 text-sky-700', completed: 'bg-emerald-100 text-emerald-700', review: 'bg-violet-100 text-violet-700' }

export default function Study({ topicId }: { topicId?: string }) {
  return topicId && topicById(topicId) ? <TopicPage topicId={topicId} /> : <Trail />
}

function Trail() {
  const { progress, answers, logs } = useStore()
  const stats = Object.fromEntries(topicStats(answers, logs, progress).map((s) => [s.topic.id, s]))
  return (
    <div>
      <PageTitle title="Estudar" subtitle="Matemática · M23 Economia UAlg — trilha completa por módulos" />
      <div className="space-y-6">
        {MODULES.map((m) => {
          const done = m.topics.filter((t) => ['completed', 'review'].includes(getProgress(progress, t.id).status)).length
          return (
            <Card key={m.id}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium uppercase text-indigo-600">Módulo {m.order_index}</div>
                  <h2 className="text-lg font-semibold">{m.title}</h2>
                  <p className="text-sm text-slate-500">{m.description}</p>
                </div>
                <div className="w-40 text-right text-xs text-slate-500">{done}/{m.topics.length} concluídos<Bar value={done / m.topics.length} className="bg-emerald-500" /></div>
              </div>
              <div className="divide-y divide-slate-100">
                {m.topics.map((t) => {
                  const p = getProgress(progress, t.id)
                  const s = stats[t.id]
                  const nq = QUESTIONS.filter((q) => q.topic_id === t.id).length
                  const nv = VIDEOS[t.id]?.length ?? 0
                  return (
                    <a key={t.id} href={`#/estudar/${t.id}`} className="flex items-center gap-3 py-3 hover:bg-slate-50">
                      {p.status === 'completed' || p.status === 'review' ? <CheckCircle2 className="shrink-0 text-emerald-500" size={20} /> : <Circle className={cx('shrink-0', p.status === 'started' ? 'text-sky-500' : 'text-slate-300')} size={20} />}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{t.title}</div>
                        <div className="truncate text-xs text-slate-500">{t.description}</div>
                      </div>
                      <div className="hidden gap-1.5 sm:flex">
                        <Badge className={STATUS_COLOR[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                        {s.mastery !== 'sem-dados' && <Badge className={MASTERY_COLOR[s.mastery]}>{pct(s.accuracy)}</Badge>}
                        {nv > 0 && <Badge>{nv} vídeos</Badge>}
                        <Badge>{nq} questões</Badge>
                      </div>
                    </a>
                  )
                })}
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-2"><h3 className="font-semibold">{title}</h3>{children}</section>
}

/** Player do YouTube com a lista de videoaulas do assunto (teoria primeiro, depois exercícios). */
function VideoPlayer({ topicId, nQuestions }: { topicId: string; nQuestions: number }) {
  const videos = VIDEOS[topicId] ?? []
  const [vi, setVi] = useState(0)
  if (!videos.length) {
    return (
      <Section title="Videoaula">
        <div className="space-y-2 text-sm">
          <p className="flex items-center gap-2 text-amber-700"><AlertTriangle size={16} /> Ainda não há videoaula verificada para este assunto.</p>
          {searchLinks(topicId).map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-indigo-600 hover:underline"><ExternalLink size={14} /> {l.title}</a>
          ))}
        </div>
      </Section>
    )
  }
  const v = videos[Math.min(vi, videos.length - 1)]
  return (
    <Section title={videos.length > 1 ? `Videoaulas (${videos.length})` : 'Videoaula'}>
      <p className="text-xs text-slate-500">
        Vê a aula, lê a teoria e depois resolve os exercícios.{' '}
        {nQuestions > 0 && <button className="text-indigo-600 hover:underline" onClick={() => document.getElementById('exercicios')?.scrollIntoView({ behavior: 'smooth' })}>Ir para os {nQuestions} exercícios ↓</button>}
      </p>
      {v.youtubeId ? (
        <div className="aspect-video overflow-hidden rounded-xl bg-black">
          <iframe key={v.youtubeId} className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}?rel=0`} title={v.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <PlayCircle size={16} className="text-indigo-600" /><span className="font-medium">{v.title}</span>
        <span className="text-slate-500">· {v.instructor}{v.duration ? ` · ${v.duration}` : ''}</span>
        <a href={v.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-indigo-600 hover:underline">abrir no YouTube <ExternalLink size={12} /></a>
      </div>
      {v.description && <p className="text-xs text-slate-500">{v.description}</p>}
      {videos.length > 1 && (
        <div className="grid gap-2 pt-1 sm:grid-cols-2">
          {videos.map((x, i) => (
            <button key={x.url} onClick={() => setVi(i)} className={cx('flex items-center gap-3 rounded-xl border p-2 text-left', i === vi ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50')}>
              {x.youtubeId && <img src={`https://i.ytimg.com/vi/${x.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" className="h-14 w-24 shrink-0 rounded-md bg-slate-100 object-cover" />}
              <div className="min-w-0">
                <div className="line-clamp-2 text-xs font-medium">{i + 1}. {x.title}</div>
                <div className="text-[11px] text-slate-500">{x.instructor}{x.duration ? ` · ${x.duration}` : ''}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </Section>
  )
}

function TopicPage({ topicId }: { topicId: string }) {
  const { progress, setProgress, addTime, recordAnswer, rate, answers, logs } = useStore()
  const topic = topicById(topicId)!
  const th = THEORY[topicId]
  const p = getProgress(progress, topicId)
  const stats = topicStats(answers, logs, progress).find((s) => s.topic.id === topicId)!
  const questions = QUESTIONS.filter((q) => q.topic_id === topicId)
  const [qi, setQi] = useState(0)
  const [answered, setAnswered] = useState<Record<string, boolean>>({})

  // contabiliza o tempo passado na aula
  const enter = useRef(Date.now())
  const addTimeRef = useRef(addTime)
  addTimeRef.current = addTime
  useEffect(() => {
    enter.current = Date.now()
    return () => { addTimeRef.current(topicId, Math.round((Date.now() - enter.current) / 1000)) }
  }, [topicId])

  // ao abrir pela primeira vez, marca como iniciado
  useEffect(() => { if (p.status === 'planned') setProgress(topicId, { status: 'started' }) }, [topicId]) // eslint-disable-line react-hooks/exhaustive-deps

  async function onAnswered(qid: string, ok: boolean, selected: string | null, seconds: number) {
    setAnswered((a) => ({ ...a, [qid]: ok }))
    await recordAnswer({ question_id: qid, topic_id: topicId, selected_answer: selected, is_correct: ok, response_time: seconds, context: 'fixacao' })
    await rate(`q:${qid}`, topicId, ok ? Rating.Good : Rating.Again)
  }

  const correctCount = Object.values(answered).filter(Boolean).length
  return (
    <div className="space-y-6">
      <a href="#/estudar" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={16} /> Trilha</a>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium uppercase text-indigo-600">{topic.moduleTitle}</div>
          <h1 className="text-2xl font-semibold tracking-tight">{topic.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{topic.description}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge className={STATUS_COLOR[p.status]}>{STATUS_LABEL[p.status]}</Badge>
            <Badge className={MASTERY_COLOR[stats.mastery]}>{MASTERY_LABEL[stats.mastery]} {stats.accuracy != null && `· ${pct(stats.accuracy)}`}</Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.status !== 'completed' && <Button onClick={() => setProgress(topicId, { status: 'completed' })}><CheckCircle2 size={16} /> Marcar concluído</Button>}
          {p.status === 'completed' && <Button variant="outline" onClick={() => setProgress(topicId, { status: 'review' })}><RotateCcw size={16} /> Pôr em revisão</Button>}
          <Button variant="outline" onClick={() => setProgress(topicId, { marked_difficult: !p.marked_difficult })}>
            <Star size={16} className={p.marked_difficult ? 'fill-amber-400 text-amber-400' : ''} /> {p.marked_difficult ? 'Marcado difícil' : 'Marcar difícil'}
          </Button>
        </div>
      </div>

      <Card>
        <Section title="Objetivos">
          <ul className="list-disc space-y-1 pl-5 text-sm">{th.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
        </Section>
      </Card>

      <Card>
        <VideoPlayer key={topicId} topicId={topicId} nQuestions={questions.length} />
      </Card>

      <Card className="space-y-6 leading-relaxed">
        <Section title="Introdução"><p className="text-sm">{th.intro}</p></Section>
        <Section title="Conceitos fundamentais"><ul className="list-disc space-y-1.5 pl-5 text-sm">{th.concepts.map((c) => <li key={c}>{c}</li>)}</ul></Section>
        <Section title="Fórmulas e significado">
          <div className="grid gap-2 sm:grid-cols-2">
            {th.formulas.map((f) => (
              <div key={f.expr} className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
                <div className="font-mono text-base font-semibold text-indigo-900">{f.expr}</div>
                <div className="mt-1 text-xs text-slate-600">{f.meaning}</div>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Passo a passo"><ol className="list-decimal space-y-1.5 pl-5 text-sm">{th.steps.map((s) => <li key={s}>{s}</li>)}</ol></Section>
        <Section title="Exemplos resolvidos">
          <div className="space-y-3">
            {th.examples.map((e) => (
              <div key={e.problem} className="rounded-xl border border-slate-200 p-3 text-sm">
                <div className="font-medium">{e.problem}</div>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700">{e.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Aplicações práticas"><p className="text-sm">{th.applications}</p></Section>
        <Section title="Erros comuns"><ul className="list-disc space-y-1 pl-5 text-sm text-rose-800">{th.errors.map((e) => <li key={e}>{e}</li>)}</ul></Section>
        <Section title="Resumo"><p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{th.summary}</p></Section>
        <Section title="Materiais complementares">
          {searchLinks(topicId).map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm text-indigo-600 hover:underline"><ExternalLink size={14} /> {l.title} <span className="text-slate-400">({l.source})</span></a>
          ))}
        </Section>
      </Card>

      <Card>
        <div id="exercicios" className="scroll-mt-4" />
        <Section title={`Exercícios de fixação (${questions.length} questões reais)`}>
          {questions.length === 0 ? (
            <Empty>Ainda não existem questões reais verificadas cadastradas para este assunto. As questões nunca são inventadas — ver <code>content/QUESTOES.md</code> para adicionar.</Empty>
          ) : (
            <div className="space-y-4">
              {questions.length < 10 && <p className="text-xs text-amber-700">Só existem {questions.length} questões reais verificadas para este assunto (meta: 10).</p>}
              <div className="flex flex-wrap gap-1.5">
                {questions.map((q, i) => (
                  <button key={q.id} onClick={() => setQi(i)} className={cx('h-8 w-8 rounded-lg text-xs font-medium', i === qi ? 'ring-2 ring-indigo-500' : '', answered[q.id] === true ? 'bg-emerald-100 text-emerald-700' : answered[q.id] === false ? 'bg-rose-100 text-rose-700' : 'bg-slate-100')}>{i + 1}</button>
                ))}
              </div>
              <QuestionView key={`${questions[qi].id}-${answered[questions[qi].id] === undefined}`} q={questions[qi]} onAnswered={(ok, sel, s) => onAnswered(questions[qi].id, ok, sel, s)} />
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-slate-500">{Object.keys(answered).length}/{questions.length} respondidas · {correctCount} certas</span>
                <div className="flex gap-2">
                  {answered[questions[qi].id] !== undefined && <Button variant="outline" onClick={() => setAnswered((a) => { const b = { ...a }; delete b[questions[qi].id]; return b })}><RotateCcw size={14} /> Refazer</Button>}
                  {qi < questions.length - 1 && <Button onClick={() => setQi(qi + 1)}>Próxima</Button>}
                </div>
              </div>
            </div>
          )}
        </Section>
      </Card>
    </div>
  )
}
