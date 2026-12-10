# M23 Matemática · Economia UAlg

Plataforma pessoal de estudo de Matemática para a prova M23 (Maiores de 23) de Economia da Universidade do Algarve, abril de 2027.

Stack: React 18, TypeScript, Vite, Tailwind CSS 4, lucide-react, Supabase (Auth + Postgres), ts-fsrs. Publicação na Vercel.

## Instalar e correr

1. `npm install`
2. Criar um projeto em [supabase.com](https://supabase.com) (o plano gratuito chega).
3. No Supabase, abrir **SQL Editor**, colar `supabase/migrations/001_init.sql` e executar.
4. Em **Authentication > Providers > Email**, desativar "Confirm email" se não quiseres confirmar por email (uso pessoal).
5. Copiar `.env.example` para `.env.local` e preencher com **Project Settings > API**: URL e a chave **anon** (nunca a `service_role`).
6. `npm run dev` e abrir http://localhost:5173. Criar a conta no ecrã de entrada.

## Publicar na Vercel

1. Pôr o projeto num repositório Git (GitHub).
2. Na Vercel: **Add New > Project**, importar o repositório (Framework: Vite).
3. Em **Environment Variables**, adicionar `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
4. Deploy. O `vercel.json` já trata do encaminhamento das rotas.
5. No Supabase, em **Authentication > URL Configuration**, pôr o domínio da Vercel como Site URL.

## Organização

```
content/topics.json        trilha: 5 módulos, 23 assuntos, fases de revisão
content/questions.json     banco de questões reais (ver content/QUESTOES.md)
content/videos.json        videoaulas verificadas por assunto
src/content/theory.ts      teoria, fórmulas, exemplos, erros comuns de cada assunto
src/lib/store.tsx          dados do utilizador (Supabase) + FSRS
src/lib/analytics.ts       domínio por assunto, plano adaptativo, fila de revisão, seleção de simulados
src/pages/                 Dashboard, Estudar, Calendário, Revisão, Simulados, Desempenho, Perfil
supabase/migrations/       esquema SQL com RLS
```

Decisão técnica: o conteúdo pedagógico (teoria, fórmulas, questões) é versionado no código. Assim é revisto em Git e publicado com o app. No Supabase ficam todos os dados do estudante: progresso, respostas, estado de revisão, simulados e preferências. Nada importante fica só no browser.

## Sistema de revisão

- **Algoritmo**: FSRS (biblioteca `ts-fsrs`, o mesmo algoritmo do Anki moderno). Cada item guarda estabilidade, dificuldade, próxima revisão, repetições e lapsos (tabela `review_state`). Cada avaliação fica em `review_logs`.
- **Itens**:
  - 62 cartões de fórmulas, gerados automaticamente a partir das fórmulas da teoria;
  - todas as questões reais já respondidas. Erros entram como "Novamente" e voltam cedo.
- **Avaliação**: Novamente, Difícil, Bom ou Fácil. Numa questão errada, só "Novamente" fica disponível.
- **Prioridade**: o aproveitamento por assunto combina 70% questões e 30% revisões, e as últimas 20 respostas contam a dobrar. Classificação:

  | Nível | Aproveitamento |
  |---|---|
  | Domínio alto | ≥ 85% |
  | Domínio intermédio | ≥ 65% |
  | Dificuldade | ≥ 45% |
  | Dificuldade crítica | < 45% |

  Marcar um assunto como difícil desce-o um nível. O peso de cada assunto é 1 − aproveitamento, mais bónus por "difícil" e por erros recentes. Os itens vencidos são ordenados por peso × atraso, e os novos são sorteados com probabilidade proporcional ao peso. Num teste, frações com 35% saíram cerca de 3× mais do que potências com 95%. Assuntos dominados continuam a aparecer, com intervalos maiores.
- **Novos cartões**: só aparecem os dos assuntos já iniciados.

## Plano adaptativo

Os conteúdos seguem a ordem pedagógica do calendário de referência (set 2026 – abr 2027). As datas das imagens são apenas de referência.

- **Data a partir de hoje**: cada assunto não concluído recebe uma data calculada a partir de hoje, com as horas/dia e os dias/semana do perfil.
- **Divisão do tempo**: 70% do tempo diário vai para conteúdo novo e 30% para revisões.
- **Festas**: de 24/dez a 1/jan a carga cai para 40%, mas as revisões continuam.
- **Prazo**: o conteúdo novo tem de acabar até 31 de março; abril é só reta final. Se não couber, o app diz quantas horas por dia são precisas.
- **Estados**: planeado, iniciado, concluído e em revisão. "Atrasado" quer dizer que o mês de referência já passou e o assunto ainda não foi concluído. Uma aula nunca fica concluída só porque a data passou.
- **Reagendar**: cada assunto pode ser reagendado manualmente.

## Estado do conteúdo

| Item | Estado |
|---|---|
| Teoria dos 23 assuntos | Escrita e auditada: todas as contas foram refeitas em Node e foram corrigidas 23 imprecisões |
| Cartões de fórmulas | 62, gerados a partir da teoria |
| Videoaulas | Nenhuma verificada ainda. Cada assunto mostra links de pesquisa reais no canal do Professor Ferretto e na Khan Academy. Para fixar um vídeo, acrescentar em `content/videos.json` (campos: title, instructor, platform, url, youtubeId, duration, is_free, verified_at) |
| Questões reais | Nenhuma cadastrada ainda. Exercícios e simulados mostram o aviso "sem questões". Ver `content/QUESTOES.md` |
