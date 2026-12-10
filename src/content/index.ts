import topicsJson from '../../content/topics.json'
import questionsJson from '../../content/questions.json'
import videosJson from '../../content/videos.json'
import { THEORY } from './theory'

export interface Topic { id: string; title: string; description: string; order_index: number; moduleId: string; moduleTitle: string; referencePeriod: string; hours: number }
export interface Module { id: string; title: string; description: string; order_index: number; reference_period: string; topics: Topic[] }

export type Difficulty = 'facil' | 'medio' | 'dificil'
/** Questão real, com fonte verificável. Ver content/QUESTOES.md. */
export interface Question {
  id: string
  topic_id: string
  type: 'multipla' | 'aberta'
  statement: string            // enunciado (vazio se reproduction = 'link')
  options?: { label: string; text: string; image?: string }[] // image: /questions/<id>/<letra>.png
  // statement e explanation aceitam figuras em linha própria: ![figura](/questions/<id>/1.png)
  correct_answer: string       // letra (múltipla) ou resposta esperada (aberta)
  explanation: string          // resolução comentada
  source_name: string          // ex.: "Prova Final de Matemática 3.º Ciclo, 1.ª fase"
  institution: string          // ex.: "IAVE"
  exam_year: number
  source_url: string
  difficulty: Difficulty
  reproduction: 'integral' | 'link'
  verified_at: string          // AAAA-MM-DD
}
export interface Video { title: string; instructor: string; platform: string; url: string; youtubeId?: string; duration?: string; description?: string; is_free: boolean; verified_at: string }
export interface Card { id: string; topicId: string; front: string; back: string; type: 'formula' }

// Horas estimadas por assunto (para o plano adaptativo)
const HOURS: Record<string, number> = {
  fracoes: 6, potencias: 4, raizes: 4, percentagens: 5, 'equacoes-1-grau': 5, 'equacoes-2-grau': 6,
  'sistemas-equacoes': 5, 'funcao-quadratica': 6, 'funcao-afim': 5, probabilidades: 5,
  'trigonometria-triangulo-retangulo': 5, 'circulo-trigonometrico': 5, 'funcoes-trigonometricas': 6,
}

export const MODULES: Module[] = topicsJson.modules.map((m) => ({
  ...m,
  topics: m.topics.map((t) => ({ ...t, moduleId: m.id, moduleTitle: m.title, referencePeriod: m.reference_period, hours: HOURS[t.id] ?? 4 })),
}))
export const TOPICS: Topic[] = MODULES.flatMap((m) => m.topics)
export const topicById = (id: string) => TOPICS.find((t) => t.id === id)
export const REVIEW_PHASES = topicsJson.review_phases
export const TRACK = topicsJson.track
export { THEORY }

export const QUESTIONS = questionsJson as Question[]
export const VIDEOS = videosJson as Record<string, Video[]>

/** Cartões de revisão gerados a partir das fórmulas do conteúdo teórico. */
export const CARDS: Card[] = TOPICS.flatMap((t) =>
  (THEORY[t.id]?.formulas ?? []).map((f, i) => ({ id: `${t.id}-${i}`, topicId: t.id, front: f.meaning, back: f.expr, type: 'formula' as const })),
)

export const searchLinks = (topicId: string) => {
  const q = THEORY[topicId]?.searchTerm ?? topicById(topicId)?.title ?? ''
  return [
    { title: `Procurar "${q}" no canal do Professor Ferretto`, source: 'YouTube · Professor Ferretto', url: `https://www.youtube.com/@professorferretto/search?query=${encodeURIComponent(q)}` },
    { title: `Procurar "${q}" na Khan Academy (PT)`, source: 'Khan Academy', url: `https://pt.khanacademy.org/search?page_search_query=${encodeURIComponent(q)}` },
  ]
}
