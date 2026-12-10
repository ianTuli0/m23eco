# Banco de questões reais

As questões ficam em `content/questions.json`. **Só entram questões reais, com fonte verificável.** Não se inventam questões, não se repetem para encher e não se atribuem bancas ou anos falsos. Se um assunto tiver poucas questões, o app avisa.

## Formato de cada questão

```json
{
  "id": "iave-pf92-2019-1f-q5",
  "topic_id": "fracoes",
  "type": "multipla",
  "statement": "Enunciado exatamente como na fonte",
  "options": [
    { "label": "A", "text": "..." },
    { "label": "B", "text": "..." }
  ],
  "correct_answer": "B",
  "explanation": "Resolução comentada, passo a passo",
  "source_name": "Prova Final de Matemática 3.º Ciclo (92), 1.ª fase",
  "institution": "IAVE",
  "exam_year": 2019,
  "source_url": "https://... (PDF ou página oficial)",
  "difficulty": "facil",
  "reproduction": "integral",
  "verified_at": "2026-12-10"
}
```

| Campo | Valores |
|---|---|
| `topic_id` | um dos ids de `content/topics.json` |
| `type` | `multipla` (correção automática) ou `aberta` (o estudante vê a resolução e autoavalia-se) |
| `difficulty` | `facil`, `medio` ou `dificil` |
| `reproduction` | `integral` quando o enunciado pode ser reproduzido; `link` quando só se guardam os metadados e o link (o app manda abrir a fonte) |

Questões `aberta` ou `link` aparecem nos exercícios de fixação e na revisão. Nos simulados com correção automática só entram as `multipla` + `integral`.

## Figuras, notação e validação

- **Figuras**: ficam em `public/questions/<id>/` (`1.png`, `2.png`, … no enunciado; `A.png`, `B.png`, … nas alternativas). No `statement` (e na `explanation`), cada figura ocupa uma linha própria com `![figura](/questions/<id>/1.png)`, na posição do original. Uma alternativa só com imagem usa `{ "label": "B", "text": "", "image": "/questions/<id>/B.png" }`.
- **Texto**: parágrafos separados por linha em branco e `**negrito**` quando o original o usa. Matemática em Unicode (x², 10⁻⁸, √2, ·, ≤, π). Nada de LaTeX.
- **Validar** antes de fazer commit: `npm run check:content`. Verifica campos, assuntos, alternativas, gabarito, imagens em falta, restos de LaTeX e duplicados.

## Fontes oficiais usadas

- **ENEM (INEP)**: Caderno 7 (Azul) do 2.º dia, questões 136–180 (Matemática). Os PDFs oficiais estão em `https://download.inep.gov.br/` (página "Provas e Gabaritos" do INEP). A numeração das questões segue esse caderno. O gabarito vem do gabarito oficial do mesmo caderno.
- **IAVE** (GAVE até 2013): Provas Finais do 9.º ano (92), Exames Nacionais do 9.º ano (23), de Matemática A (635) e de MACS (835) e Testes Intermédios, com os Critérios de Classificação. Na recolha de dezembro de 2026 o iave.pt recusava ligações. Por isso os PDFs oficiais vieram de cópias fiéis: Wayback Machine e arquivo.pt (cópias do próprio iave.pt), o arquivo de provas do Departamento de Matemática da Universidade de Coimbra (mat.uc.pt/~mat0616/provas) e examesnacionais.com.pt. O `source_url` aponta para o endereço do iave.pt quando ele é conhecido e, se não, para a cópia usada.

## Antes de cadastrar, confirmar

1. A questão existe na fonte indicada (abrir o PDF ou a página).
2. O enunciado e as alternativas são iguais aos do original.
3. A resposta vem do gabarito ou dos critérios oficiais.
4. A resolução foi refeita e está matematicamente certa.
5. O assunto (`topic_id`) está bem atribuído e a questão não está duplicada.

## Fontes recomendadas

- **UAlg**: provas M23 de anos anteriores, se estiverem publicadas.
- **IAVE (Portugal)**: Provas Finais de Matemática do 9.º ano (código 92), Exames Nacionais de MACS (835) e de Matemática A (635). Têm critérios de classificação oficiais.
- **INEP / ENEM (Brasil)**: provas e gabaritos oficiais.
- **Vestibulares** com gabarito oficial (FUVEST, UNICAMP, UNESP/VUNESP).
