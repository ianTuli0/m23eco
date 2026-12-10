import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, CheckCircle2, Flag } from 'lucide-react'
import { REVIEW_PHASES } from '../content'
import { buildPlan } from '../lib/analytics'
import { getProgress, useStore, type Status } from '../lib/store'
import { Badge, Button, Card, PageTitle, cx } from '../components/ui'
import { STATUS_COLOR, STATUS_LABEL } from './Study'

const MONTHS = ['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04']
const monthName = (ym: string) => new Date(ym + '-15').toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })
const fmt = (d: Date) => d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })
const ymRaw = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
/** Mês do calendário (datas fora do período ficam no primeiro/último mês). */
const ymOf = (d: Date) => { const k = ymRaw(d); return k < MONTHS[0] ? MONTHS[0] : k > MONTHS[MONTHS.length - 1] ? MONTHS[MONTHS.length - 1] : k }
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export default function Calendar() {
  const { profile, progress, setProgress, updateProfile } = useStore()
  const plan = useMemo(() => buildPlan(profile!, progress), [profile, progress])
  const [hours, setHours] = useState(String(profile!.hours_per_day))
  const [days, setDays] = useState(String(profile!.study_days_per_week))
  const [editing, setEditing] = useState<string | null>(null)

  const late = plan.items.filter((i) => i.late && i.status !== 'completed' && i.status !== 'review')

  return (
    <div className="space-y-6">
      <PageTitle title="Calendário" subtitle="Plano adaptativo de setembro 2026 a abril 2027. Conteúdo novo até 31 de março; abril é reta final." />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">Horas de estudo por dia
            <input type="number" step="0.5" min="0.5" max="12" value={hours} onChange={(e) => setHours(e.target.value)} className="mt-1 block w-28 rounded-lg border border-slate-300 px-3 py-1.5" />
          </label>
          <label className="text-sm">Dias por semana
            <input type="number" min="1" max="7" value={days} onChange={(e) => setDays(e.target.value)} className="mt-1 block w-28 rounded-lg border border-slate-300 px-3 py-1.5" />
          </label>
          <Button onClick={() => updateProfile({ hours_per_day: Math.min(12, Math.max(0.5, Number(hours) || 1)), study_days_per_week: Math.min(7, Math.max(1, Number(days) || 6)) })}>Recalcular plano</Button>
        </div>
        <p className="text-xs text-slate-500">70% do tempo diário é para conteúdo novo e 30% para revisões. A semana do Natal (24 dez – 1 jan) é mais leve (40%) mas as revisões continuam.</p>
        {plan.fits ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 size={16} /> Ao ritmo atual terminas o conteúdo novo a {fmt(plan.finish)} — antes da reta final de abril.</p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-rose-700"><AlertTriangle size={16} /> Ao ritmo atual só terminas a {fmt(plan.finish)}. Precisas de cerca de {plan.neededHoursPerDay.toFixed(1)} h/dia para acabar até 31 de março.</p>
        )}
        {late.length > 0 && <p className="text-sm text-amber-700">{late.length} assunto(s) atrasado(s) em relação ao calendário de referência. O plano já os redistribuiu a partir de hoje, mantendo a ordem pedagógica.</p>}
      </Card>

      {MONTHS.map((ym) => {
        const items = plan.items.filter((i) => ymOf(i.status === 'completed' || i.status === 'review' ? i.end : i.start) === ym)
        const phases = REVIEW_PHASES.filter((p) => p.reference_period === ym)
        const ms = plan.milestones.filter((m) => ymOf(m.date) === ym)
        if (!items.length && !phases.length && !ms.length) return null
        return (
          <Card key={ym}>
            <h2 className="mb-3 text-lg font-semibold capitalize">{monthName(ym)}</h2>
            <div className="space-y-2">
              {items.map((i) => {
                const p = getProgress(progress, i.topic.id)
                return (
                  <div key={i.topic.id} className={cx('flex flex-wrap items-center gap-3 rounded-xl border p-3', i.late && p.status !== 'completed' && p.status !== 'review' ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200')}>
                    <div className="w-28 text-xs text-slate-500">{i.status === 'completed' || i.status === 'review' ? `feito ${fmt(i.end)}` : `${fmt(i.start)} → ${fmt(i.end)}`}</div>
                    <a href={`#/estudar/${i.topic.id}`} className="min-w-0 flex-1 text-sm font-medium hover:underline">{i.topic.title}<span className="ml-2 text-xs font-normal text-slate-400">{i.topic.moduleTitle} · ~{i.topic.hours} h</span></a>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {i.late && p.status !== 'completed' && p.status !== 'review' && <Badge className="bg-amber-100 text-amber-800">Atrasado</Badge>}
                      <select value={p.status} onChange={(e) => setProgress(i.topic.id, { status: e.target.value as Status })} className={cx('rounded-full px-2 py-0.5 text-xs font-medium', STATUS_COLOR[p.status])}>
                        {(Object.keys(STATUS_LABEL) as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                      </select>
                      {p.status !== 'completed' && p.status !== 'review' && (editing === i.topic.id ? (
                        <input type="date" autoFocus defaultValue={p.planned_date ?? iso(i.start)} min="2026-09-01" max="2027-03-31"
                          onBlur={(e) => { setEditing(null); setProgress(i.topic.id, { planned_date: e.target.value || null }) }}
                          className="rounded-lg border border-slate-300 px-2 py-0.5 text-xs" />
                      ) : (
                        <button onClick={() => setEditing(i.topic.id)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" title="Reagendar"><CalendarClock size={16} /></button>
                      ))}
                      {p.planned_date && p.status !== 'completed' && <button className="text-xs text-slate-400 hover:underline" onClick={() => setProgress(i.topic.id, { planned_date: null })}>auto</button>}
                    </div>
                  </div>
                )
              })}
              {phases.map((ph) => (
                <div key={ph.id} className="rounded-xl bg-violet-50 p-3 text-sm text-violet-900"><span className="font-medium">Revisão:</span> {ph.title}{'note' in ph && ph.note ? <span className="block text-xs text-violet-700">{ph.note}</span> : null}</div>
              ))}
              {ms.map((m) => (
                <div key={m.title} className="flex items-center gap-2 text-sm text-indigo-800"><Flag size={14} /> {fmt(m.date)} — {m.title}</div>
              ))}
            </div>
          </Card>
        )
      })}
    </div>
  )
}
