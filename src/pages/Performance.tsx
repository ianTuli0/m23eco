import { useMemo } from 'react'
import { MASTERY_COLOR, MASTERY_LABEL, PRIORITY_LABEL, pct, topicStats } from '../lib/analytics'
import { useStore, type Answer } from '../lib/store'
import { Badge, Card, Empty, MiniBars, PageTitle, Stat } from '../components/ui'

/** Aproveitamento por semana (últimas n semanas, segunda a domingo). */
export function weeklyAccuracy(answers: Answer[], n: number) {
  const now = new Date()
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  return Array.from({ length: n }, (_, k) => {
    const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * (n - 1 - k))
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)
    const w = answers.filter((a) => { const d = new Date(a.answered_at); return d >= start && d < end })
    return { label: `${start.getDate()}/${start.getMonth() + 1}`, value: w.length ? w.filter((a) => a.is_correct).length / w.length : null, sub: `${w.length} respostas` }
  })
}

export function monthlyAccuracy(answers: Answer[]) {
  const months = ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04']
  return months.map((ym) => {
    const w = answers.filter((a) => a.answered_at.slice(0, 7) === ym)
    return { label: new Date(ym + '-15').toLocaleDateString('pt-PT', { month: 'short' }), value: w.length ? w.filter((a) => a.is_correct).length / w.length : null, sub: `${w.length} respostas` }
  })
}

export default function Performance() {
  const { answers, logs, progress } = useStore()
  const stats = useMemo(() => topicStats(answers, logs, progress), [answers, logs, progress])
  const correct = answers.filter((a) => a.is_correct).length
  const times = answers.map((a) => a.response_time).filter((t): t is number => t != null)
  const sorted = [...stats].sort((a, b) => b.weight - a.weight)

  return (
    <div className="space-y-6">
      <PageTitle title="Desempenho" subtitle="Calculado a partir das tuas respostas reais e das avaliações nas revisões." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Questões respondidas" value={answers.length} />
        <Stat label="Acertos" value={correct} />
        <Stat label="Aproveitamento" value={pct(answers.length ? correct / answers.length : null)} />
        <Stat label="Tempo médio" value={times.length ? `${Math.round(times.reduce((a, b) => a + b, 0) / times.length)} s` : '—'} hint="por questão" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">Evolução semanal</h2>{answers.length ? <MiniBars data={weeklyAccuracy(answers, 8)} /> : <Empty>Sem respostas ainda.</Empty>}</Card>
        <Card><h2 className="mb-3 font-semibold">Evolução mensal</h2>{answers.length ? <MiniBars data={monthlyAccuracy(answers)} /> : <Empty>Sem respostas ainda.</Empty>}</Card>
      </div>
      <Card>
        <h2 className="mb-3 font-semibold">Assuntos por prioridade</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs uppercase text-slate-500">
              <tr><th className="py-2">Assunto</th><th>Aproveitamento</th><th>Tentativas</th><th>Erros recentes</th><th>Tempo médio</th><th>Nível</th><th>Prioridade</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((s) => (
                <tr key={s.topic.id}>
                  <td className="py-2"><a className="hover:underline" href={`#/estudar/${s.topic.id}`}>{s.topic.title}</a></td>
                  <td>{pct(s.accuracy)}</td>
                  <td>{s.attempts}</td>
                  <td>{s.recentErrors}</td>
                  <td>{s.avgTime != null ? `${Math.round(s.avgTime)} s` : '—'}</td>
                  <td><Badge className={MASTERY_COLOR[s.mastery]}>{MASTERY_LABEL[s.mastery]}</Badge></td>
                  <td>{PRIORITY_LABEL[s.mastery]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">Domínio alto ≥ 85% · intermédio ≥ 65% · dificuldade ≥ 45% · crítica &lt; 45%. Respostas recentes pesam mais; marcar um assunto como difícil desce um nível.</p>
      </Card>
    </div>
  )
}
