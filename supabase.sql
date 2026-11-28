-- Banco do app Estoque da Jacque.
-- Cole tudo no Supabase em: SQL Editor > New query > Run.

create table if not exists public.itens (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  colecao text not null check (colecao in ('produtos', 'clientes', 'ciclos', 'vendas')),
  dados jsonb not null,
  atualizado timestamptz not null default now()
);

create index if not exists itens_user_idx on public.itens (user_id);

alter table public.itens enable row level security;

-- Cada pessoa só vê e mexe nos próprios dados.
drop policy if exists "ler os meus" on public.itens;
drop policy if exists "criar os meus" on public.itens;
drop policy if exists "mudar os meus" on public.itens;
drop policy if exists "apagar os meus" on public.itens;

create policy "ler os meus" on public.itens for select to authenticated using (user_id = (select auth.uid()));
create policy "criar os meus" on public.itens for insert to authenticated with check (user_id = (select auth.uid()));
create policy "mudar os meus" on public.itens for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "apagar os meus" on public.itens for delete to authenticated using (user_id = (select auth.uid()));
