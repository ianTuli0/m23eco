-- M23 Matemática UAlg — esquema de dados pessoais.
-- O conteúdo (assuntos, teoria, fórmulas, cartões, questões) é versionado no código em src/content.
-- Aqui fica tudo o que é do estudante: progresso, respostas, revisões e simulados.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  avatar_url text,
  hours_per_day numeric not null default 2 check (hours_per_day > 0 and hours_per_day <= 12),
  study_days_per_week int not null default 6 check (study_days_per_week between 1 and 7),
  exam_date date not null default '2027-04-15',
  created_at timestamptz not null default now()
);

create table if not exists public.topic_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  topic_id text not null,
  status text not null default 'planned' check (status in ('planned','started','completed','review')),
  planned_date date,                -- ajuste manual do estudante (opcional)
  marked_difficult boolean not null default false,
  time_spent_seconds int not null default 0,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

create table if not exists public.user_answers (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  topic_id text not null,
  selected_answer text,
  is_correct boolean not null,
  response_time int,                -- segundos
  context text not null check (context in ('fixacao','revisao','simulado')),
  answered_at timestamptz not null default now()
);
create index if not exists user_answers_user_topic on public.user_answers(user_id, topic_id);

-- Estado FSRS de cada item de revisão (cartão de fórmula 'card:<id>' ou questão 'q:<id>')
create table if not exists public.review_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  topic_id text not null,
  card jsonb not null,              -- cartão ts-fsrs serializado (stability, difficulty, state, ...)
  due timestamptz not null,
  reps int not null default 0,
  lapses int not null default 0,
  last_reviewed_at timestamptz,
  primary key (user_id, item_id)
);
create index if not exists review_state_due on public.review_state(user_id, due);

create table if not exists public.review_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  topic_id text not null,
  rating int not null check (rating between 1 and 4),  -- 1 Novamente, 2 Difícil, 3 Bom, 4 Fácil
  scheduled_days int,
  reviewed_at timestamptz not null default now()
);
create index if not exists review_logs_user on public.review_logs(user_id, reviewed_at);

create table if not exists public.simulations (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  mode text not null check (mode in ('assunto','misto','geral')),
  total_questions int not null,
  correct int not null default 0,
  wrong int not null default 0,
  blank int not null default 0,
  score numeric not null default 0,        -- 0..20
  time_limit_seconds int,
  duration_seconds int,
  answers jsonb not null default '[]',     -- [{question_id, topic_id, difficulty, selected, is_correct, flagged}]
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

-- RLS: cada utilizador só vê os seus dados
alter table public.profiles enable row level security;
alter table public.topic_progress enable row level security;
alter table public.user_answers enable row level security;
alter table public.review_state enable row level security;
alter table public.review_logs enable row level security;
alter table public.simulations enable row level security;

create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own progress" on public.topic_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own answers" on public.user_answers for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own review" on public.review_state for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own logs" on public.review_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own sims" on public.simulations for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Cria o perfil automaticamente no registo
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
