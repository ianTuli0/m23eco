import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { TOPICS } from '../content'
import { fmtDuration, pct } from '../lib/analytics'
import { supabase } from '../lib/supabase'
import { getProgress, useStore } from '../lib/store'
import { Button, Card, Empty, MiniBars, PageTitle, Stat } from '../components/ui'
import { monthlyAccuracy, weeklyAccuracy } from './Performance'

export default function Profile() {
  const { profile, updateProfile, progress, answers, simulations, logs } = useStore()
  const p = profile!
  const [name, setName] = useState(p.name ?? '')
  const [avatar, setAvatar] = useState(p.avatar_url ?? '')
  const [exam, setExam] = useState(p.exam_date)
  const [saved, setSaved] = useState(false)

  const done = TOPICS.filter((t) => ['completed', 'review'].includes(getProgress(progress, t.id).status)).length
  const correct = answers.filter((a) => a.is_correct).length
  const time = Object.values(progress).reduce((s, x) => s + x.time_spent_seconds, 0) + simulations.reduce((s, x) => s + (x.duration_seconds ?? 0), 0)
  const reviewsByDay = new Map<string, number>()
  for (const l of logs) { const d = l.reviewed_at.slice(0, 10); reviewsByDay.set(d, (reviewsByDay.get(d) ?? 0) + 1) }

  async function save() {
    await updateProfile({ name: name || null, avatar_url: avatar || null, exam_date: exam })
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="space-y-6">
      <PageTitle title="Perfil" />
      <Card className="flex flex-wrap items-center gap-5">
        {p.avatar_url ? <img src={p.avatar_url} alt="" className="h-16 w-16 rounded-full object-cover" /> : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 text-2xl font-semibold text-indigo-700">{(p.name ?? '?')[0]?.toUpperCase()}</div>}
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold">{p.name}</div>
          <div className="text-sm text-slate-500">{p.email} · desde {new Date(p.created_at).toLocaleDateString('pt-PT')}</div>
        </div>
        <Button variant="outline" onClick={() => supabase.auth.signOut()}><LogOut size={16} /> Sair</Button>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Tempo de estudo" value={fmtDuration(time)} />
        <Stat label="Aulas concluídas" value={`${done}/${TOPICS.length}`} />
        <Stat label="Respondidas" value={answers.length} />
        <Stat label="Acertadas" value={correct} />
        <Stat label="Aproveitamento" value={pct(answers.length ? correct / answers.length : null)} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">Evolução semanal</h2>{answers.length ? <MiniBars data={weeklyAccuracy(answers, 8)} /> : <Empty>Sem dados.</Empty>}</Card>
        <Card><h2 className="mb-3 font-semibold">Evolução mensal</h2>{answers.length ? <MiniBars data={monthlyAccuracy(answers)} /> : <Empty>Sem dados.</Empty>}</Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">Histórico de simulados</h2>
          {simulations.length ? [...simulations].reverse().slice(0, 10).map((s, k) => (
            <div key={s.id ?? k} className="flex justify-between py-1 text-sm"><span>{s.title} <span className="text-xs text-slate-400">{new Date(s.started_at).toLocaleDateString('pt-PT')}</span></span><b>{Number(s.score).toFixed(1)}/20</b></div>
          )) : <Empty>Sem simulados.</Empty>}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">Histórico de revisões</h2>
          {reviewsByDay.size ? [...reviewsByDay.entries()].reverse().slice(0, 10).map(([d, n]) => (
            <div key={d} className="flex justify-between py-1 text-sm"><span>{new Date(d + 'T12:00:00').toLocaleDateString('pt-PT')}</span><span>{n} itens</span></div>
          )) : <Empty>Sem revisões.</Empty>}
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="font-semibold">Preferências</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Nome<input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5" /></label>
          <label className="text-sm">URL do avatar<input value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="https://…" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5" /></label>
          <label className="text-sm">Data da prova<input type="date" value={exam} min="2027-04-01" max="2027-04-30" onChange={(e) => setExam(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5" /></label>
        </div>
        <p className="text-xs text-slate-500">Horas de estudo por dia e dias por semana ajustam-se no <a className="text-indigo-600 underline" href="#/calendario">Calendário</a>.</p>
        <Button onClick={save}>{saved ? 'Guardado ✓' : 'Guardar'}</Button>
      </Card>
    </div>
  )
}
