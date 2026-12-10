import { useMemo } from 'react'
import { ArrowRight, Brain, Target } from 'lucide-react'
import { TOPICS, THEORY } from '../content'
import { buildPlan, fmtDuration, MASTERY_COLOR, MASTERY_LABEL, pct, topicStats } from '../lib/analytics'
import { getProgress, useStore } from '../lib/store'
import { Badge, Bar, Card, Empty, MiniBars, PageTitle, Stat } from '../components/ui'
import { weeklyAccuracy } from './Performance'

export default function Dashboard() {
  const { profile, progress, answers, logs, reviews, simulations } = useStore()
  const stats = useMemo(() => topicStats(answers, logs, progress), [answers, logs, progress])
  const plan = useMemo(() => buildPlan(profile!, progress), [profile, progress])

  const now = new Date()
  const hour = now.getHours()
  const greet = hour < 12 ? 'Bom dia' : hour < 20 ? 'Boa tarde' : 'Boa noite'
  const done = TOPICS.filter((t) => ['completed', 'review'].includes(getProgress(progress, t.id).status)).length
  const correct = answers.filter((a) => a.is_correct).length
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const overdue = Object.values(reviews).filter((r) => new Date(r.due) < startToday).length
  const dueToday = Object.values(reviews).filter((r) => new Date(r.due) <= now).length - overdue
  const studySeconds = Object.values(progress).reduce((s, p) => s + p.time_spent_seconds, 0) + simulations.reduce((s, x) => s + (x.duration_seconds ?? 0), 0)
    + answers.filter((a) => a.context === 'revisao').reduce((s, a) => s + (a.response_time ?? 0), 0)

  // próximo assunto do plano e último acedido
  const nextItem = plan.items.find((i) => i.status !== 'completed' && i.status !== 'review')
  const last = Object.values(progress).filter((p) => p.started_at).sort((a, b) => (b.started_at! > a.started_at! ? 1 : -1))[0]
  const lastTopic = last ? TOPICS.find((t) => t.id === last.topic_id) : null
  const focus = stats.filter((s) => s.mastery === 'critica' || s.mastery === 'dificuldade').sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1))
  const daysToExam = Math.ceil((new Date(profile!.exam_date + 'T00:00:00').getTime() - now.getTime()) / 864e5)

  return (
    <div className="space-y-6">
      <PageTitle title={`${greet}, ${profile!.name ?? 'estudante'}`} subtitle={`${now.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · faltam ${daysToExam} dias para a prova`} />

      <Card className="border-indigo-200 bg-gradient-to-br from-indigo-50 to-white">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-indigo-700"><Target size={16} /> Seu foco de hoje</h2>
        {focus.length ? (
          <div className="space-y-2 text-sm">
            <p>O teu maior ponto de dificuldade atualmente é <b>{focus[0].topic.title}</b>. O teu aproveitamento está em <b>{pct(focus[0].accuracy)}</b>. Recomendamos rever: {THEORY[focus[0].topic.id].objectives.join('; ').toLowerCase()}.</p>
            <div className="flex flex-wrap gap-2">
              {focus.slice(0, 4).map((f) => <a key={f.topic.id} href={`#/estudar/${f.topic.id}`}><Badge className={MASTERY_COLOR[f.mastery]}>{f.topic.title} · {pct(f.accuracy)}</Badge></a>)}
            </div>
          </div>
        ) : nextItem ? (
          <p className="text-sm">Sem dificuldades detetadas ainda. Hoje o plano sugere: <a className="font-semibold text-indigo-700 hover:underline" href={`#/estudar/${nextItem.topic.id}`}>{nextItem.topic.title}</a>{nextItem.late && ' (atrasado face ao calendário de referência)'}.</p>
        ) : <p className="text-sm">Todo o conteúdo novo está concluído. Foco em revisões e simulados!</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {(lastTopic ?? nextItem?.topic) && (
            <a href={`#/estudar/${(lastTopic && getProgress(progress, lastTopic.id).status === 'started' ? lastTopic : nextItem?.topic ?? lastTopic)!.id}`} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              Continuar a estudar <ArrowRight size={16} />
            </a>
          )}
          {overdue + dueToday > 0 && <a href="#/revisao" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium hover:bg-slate-50"><Brain size={16} /> {overdue + dueToday} revisões pendentes</a>}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Progresso geral" value={pct(done / TOPICS.length)} hint={`${done}/${TOPICS.length} assuntos`} />
        <Stat label="Aproveitamento" value={pct(answers.length ? correct / answers.length : null)} hint={`${correct}/${answers.length} questões certas`} />
        <Stat label="Revisões" value={dueToday} hint={overdue ? `+ ${overdue} atrasadas` : 'para hoje'} />
        <Stat label="Tempo de estudo" value={fmtDuration(studySeconds)} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-1 font-semibold">Progresso da trilha</h2>
          <p className="mb-3 text-xs text-slate-500">{plan.fits ? `Ao ritmo atual: conteúdo novo concluído a ${plan.finish.toLocaleDateString('pt-PT')}` : `Atenção: precisas de ~${plan.neededHoursPerDay.toFixed(1)} h/dia para acabar até 31 de março`}</p>
          <Bar value={done / TOPICS.length} className="bg-emerald-500" />
          <div className="mt-4 space-y-1.5">
            {lastTopic && <div className="text-sm">Última aula: <a className="text-indigo-600 hover:underline" href={`#/estudar/${lastTopic.id}`}>{lastTopic.title}</a></div>}
            {plan.items.filter((i) => i.status !== 'completed' && i.status !== 'review').slice(0, 4).map((i) => (
              <div key={i.topic.id} className="flex justify-between text-sm"><span>{i.topic.title}</span><span className="text-xs text-slate-500">{i.start.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })}</span></div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Desempenho semanal</h2>
          {answers.length ? <MiniBars data={weeklyAccuracy(answers, 8)} /> : <Empty>Responde a questões para veres a evolução.</Empty>}
        </Card>
      </div>

      {stats.some((s) => s.mastery !== 'sem-dados') && (
        <Card>
          <h2 className="mb-3 font-semibold">Domínio por assunto</h2>
          <div className="flex flex-wrap gap-1.5">
            {stats.filter((s) => s.mastery !== 'sem-dados').map((s) => <Badge key={s.topic.id} className={MASTERY_COLOR[s.mastery]}>{s.topic.title} · {MASTERY_LABEL[s.mastery]}</Badge>)}
          </div>
        </Card>
      )}
    </div>
  )
}
