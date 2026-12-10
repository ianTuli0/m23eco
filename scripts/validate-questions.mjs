// Valida o banco de questões. Uso: node scripts/validate-questions.mjs [ficheiro.json ...]
// Sem argumentos valida content/questions.json. Sai com código 1 se houver erros.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const topics = JSON.parse(fs.readFileSync(path.join(root, 'content/topics.json'), 'utf8'))
const TOPIC_IDS = new Set(topics.modules.flatMap((m) => m.topics.map((t) => t.id)))
const files = process.argv.slice(2).length ? process.argv.slice(2) : [path.join(root, 'content/questions.json')]

const errors = []
const ids = new Map()
const sources = new Map()
const statements = new Map()
const perTopic = {}
const err = (id, m) => errors.push(`${id}: ${m}`)
const norm = (s) => s.toLowerCase().replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/[^a-z0-9à-ú]+/g, ' ').trim().slice(0, 160)
const imgExists = (src) => src.startsWith('/') && fs.existsSync(path.join(root, 'public', src))
// restos de LaTeX/KaTeX que não devem aparecer no texto final
const BAD = [/​/, /\\frac/, /\\sqrt/, /\^\{/, /_\{/, /\\cdot/, /\\times/, /\\left/, /\\right/, /\\text/]

for (const f of files) {
  let arr
  try { arr = JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { errors.push(`${f}: JSON inválido — ${e.message}`); continue }
  if (!Array.isArray(arr)) { errors.push(`${f}: tem de ser um array`); continue }
  for (const q of arr) {
    const id = q.id ?? '(sem id)'
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) err(id, 'id inválido (minúsculas, números e hífens)')
    if (ids.has(id)) err(id, `id duplicado (também em ${ids.get(id)})`)
    ids.set(id, f)
    if (!TOPIC_IDS.has(q.topic_id)) err(id, `topic_id desconhecido: ${q.topic_id}`)
    if (!['multipla', 'aberta'].includes(q.type)) err(id, 'type tem de ser multipla ou aberta')
    if (!['facil', 'medio', 'dificil'].includes(q.difficulty)) err(id, 'difficulty inválida')
    if (!['integral', 'link'].includes(q.reproduction)) err(id, 'reproduction inválida')
    for (const k of ['source_name', 'institution', 'source_url', 'explanation', 'correct_answer', 'verified_at']) {
      if (typeof q[k] !== 'string' || !q[k].trim()) err(id, `campo ${k} em falta`)
    }
    if (typeof q.statement !== 'string') err(id, 'statement tem de ser string')
    if (q.reproduction === 'integral' && !q.statement?.trim()) err(id, 'statement vazio com reproduction=integral')
    if (!Number.isInteger(q.exam_year) || q.exam_year < 1990 || q.exam_year > 2026) err(id, 'exam_year inválido')
    if (!/^https:\/\//.test(q.source_url ?? '')) err(id, 'source_url tem de começar por https://')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(q.verified_at ?? '')) err(id, 'verified_at tem de ser AAAA-MM-DD')
    if ((q.explanation ?? '').length < 60) err(id, 'explanation demasiado curta (passo a passo, mín. 60 caracteres)')
    if (q.type === 'multipla') {
      if (!Array.isArray(q.options) || q.options.length < 2) err(id, 'multipla precisa de options')
      else {
        const labels = q.options.map((o) => o.label)
        if (new Set(labels).size !== labels.length) err(id, 'labels repetidas')
        if (!labels.includes(q.correct_answer)) err(id, `correct_answer ${q.correct_answer} não está nas opções`)
        for (const o of q.options) {
          if (!(o.text?.trim() || o.image)) err(id, `opção ${o.label} sem texto nem imagem`)
          if (o.image && !imgExists(o.image)) err(id, `imagem da opção ${o.label} não existe: public${o.image}`)
        }
      }
    }
    const text = [q.statement, q.explanation, ...(q.options ?? []).map((o) => o.text ?? '')].join('\n')
    for (const m of text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
      if (!imgExists(m[1])) err(id, `imagem não existe: public${m[1]} (usar caminho /questions/<id>/<n>.png)`)
    }
    for (const re of BAD) if (re.test(text)) { err(id, `resto de LaTeX/KaTeX no texto (${re}) — escrever em texto simples com Unicode (x², √, ⁻¹, ·, ÷)`); break }
    if (/\$/.test(text.replace(/(R|US)\$/g, ''))) err(id, 'símbolo $ fora de R$/US$ (resto de LaTeX?)')
    const src = `${q.institution}|${q.exam_year}|${q.source_name}`
    if (sources.has(src)) err(id, `mesma fonte que ${sources.get(src)} (questão duplicada?)`)
    sources.set(src, id)
    const n = norm(q.statement ?? '')
    if (n.length > 40) {
      if (statements.has(n)) err(id, `enunciado igual a ${statements.get(n)}`)
      statements.set(n, id)
    }
    perTopic[q.topic_id] = (perTopic[q.topic_id] ?? 0) + 1
  }
}
for (const e of errors) console.log('ERRO   ' + e)
console.log(`\n${ids.size} questões · ${errors.length} erros · por assunto:`)
for (const t of TOPIC_IDS) console.log(`  ${String(perTopic[t] ?? 0).padStart(3)}  ${t}`)
process.exit(errors.length ? 1 : 0)
