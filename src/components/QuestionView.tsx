import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ExternalLink, XCircle } from 'lucide-react'
import { THEORY, topicById, type Question } from '../content'
import { Badge, Button, cx } from './ui'

export const DIFF_LABEL = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' } as const

const IMG_RE = /!\[([^\]]*)\]\(([^)\s]+)\)/g
const bold = (s: string) =>
  s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.length > 4 && p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p))

/** Texto de questão: quebras de linha, **negrito** e figuras em linha própria (![figura](/questions/<id>/1.png)). */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts: React.ReactNode[] = []
  let last = 0
  const pushText = (s: string) => {
    const t = s.replace(/^\n+|\n+$/g, '')
    if (t.trim()) parts.push(<div key={parts.length} className="whitespace-pre-line">{bold(t)}</div>)
  }
  for (const m of text.matchAll(IMG_RE)) {
    pushText(text.slice(last, m.index))
    parts.push(<img key={parts.length} src={m[2]} alt={m[1] || 'figura'} loading="lazy" className="my-3 block h-auto max-h-[30rem] max-w-full rounded-lg border border-slate-200 bg-white" />)
    last = (m.index ?? 0) + m[0].length
  }
  pushText(text.slice(last))
  return <div className={cx('space-y-2', className)}>{parts}</div>
}

/** Conteúdo de uma alternativa: texto e/ou imagem. */
export function OptionBody({ o }: { o: { text: string; image?: string } }) {
  return (
    <span className="min-w-0 flex-1">
      {o.text ? <RichText text={o.text} /> : null}
      {o.image ? <img src={o.image} alt="alternativa" loading="lazy" className="mt-1 block h-auto max-h-64 max-w-full rounded border border-slate-200 bg-white" /> : null}
    </span>
  )
}

export function SourceLine({ q }: { q: Question }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <Badge>{q.institution} · {q.exam_year}</Badge>
      <Badge>{DIFF_LABEL[q.difficulty]}</Badge>
      <span>{q.source_name}</span>
      <a href={q.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-indigo-600 hover:underline">fonte <ExternalLink size={12} /></a>
    </div>
  )
}

/**
 * Mostra uma questão real e devolve o resultado (acertou?, resposta, tempo em segundos).
 * Múltipla escolha: correção automática. Aberta ou só-link: o estudante compara com a resolução e autoavalia.
 */
export function QuestionView({ q, onAnswered }: { q: Question; onAnswered: (correct: boolean, selected: string | null, seconds: number) => void }) {
  const [selected, setSelected] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [result, setResult] = useState<boolean | null>(null)
  const t0 = useRef(Date.now())
  useEffect(() => { setSelected(null); setRevealed(false); setResult(null); t0.current = Date.now() }, [q.id])

  const secs = () => Math.round((Date.now() - t0.current) / 1000)
  const auto = q.type === 'multipla' && q.reproduction === 'integral'

  function confirm() {
    if (!selected) return
    const ok = selected === q.correct_answer
    setResult(ok); setRevealed(true)
    onAnswered(ok, selected, secs())
  }
  function selfAssess(ok: boolean) { setResult(ok); onAnswered(ok, null, secs()) }

  const theory = THEORY[q.topic_id]
  return (
    <div className="space-y-4">
      <SourceLine q={q} />
      {q.reproduction === 'integral' ? (
        <RichText text={q.statement} className="leading-relaxed" />
      ) : (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          O enunciado desta questão não pode ser reproduzido aqui. Abre a <a className="underline" href={q.source_url} target="_blank" rel="noreferrer">fonte original</a>, resolve, e depois compara com a resolução.
        </p>
      )}

      {auto && q.options && (
        <div className="space-y-2">
          {q.options.map((o) => {
            const isCorrect = revealed && o.label === q.correct_answer
            const isWrong = revealed && o.label === selected && o.label !== q.correct_answer
            return (
              <button key={o.label} disabled={revealed} onClick={() => setSelected(o.label)}
                className={cx('flex w-full items-start gap-3 rounded-xl border p-3 text-left text-sm transition-colors',
                  isCorrect ? 'border-emerald-400 bg-emerald-50' : isWrong ? 'border-rose-400 bg-rose-50' : selected === o.label ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50')}>
                <span className="font-semibold">{o.label})</span><OptionBody o={o} />
              </button>
            )
          })}
          {!revealed && <Button onClick={confirm} disabled={!selected}>Confirmar resposta</Button>}
        </div>
      )}

      {!auto && !revealed && <Button variant="outline" onClick={() => setRevealed(true)}>Ver resposta e resolução</Button>}

      {revealed && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          {result !== null && auto && (
            <div className={cx('flex items-center gap-2 font-medium', result ? 'text-emerald-700' : 'text-rose-700')}>
              {result ? <CheckCircle2 size={18} /> : <XCircle size={18} />} {result ? 'Correto!' : `Errado. A resposta certa é ${q.correct_answer}.`}
            </div>
          )}
          {!auto && <div><span className="font-medium">Resposta:</span> {q.correct_answer}</div>}
          <div><div className="mb-1 font-medium">Resolução comentada</div><RichText text={q.explanation} className="leading-relaxed" /></div>
          {theory && (
            <div className="text-xs text-slate-500">
              Fórmulas do assunto: {theory.formulas.map((f) => f.expr).join('  ·  ')} — <a className="text-indigo-600 hover:underline" href={`#/estudar/${q.topic_id}`}>rever {topicById(q.topic_id)?.title}</a>
            </div>
          )}
          {!auto && result === null && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => selfAssess(true)}>Acertei</Button>
              <Button variant="outline" onClick={() => selfAssess(false)}>Errei</Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
