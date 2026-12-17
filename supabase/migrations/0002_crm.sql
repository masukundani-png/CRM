-- KME CRM: companies, contacts, deals, tasks and activity, shared by all signed-in staff.
-- Each record keeps its fields in a JSON column, and the database checks the fields that matter
-- (deal stage and value, task status and so on), so a browser cannot save nonsense.

create table if not exists public.crm_profile (
  id text primary key check (id = 'workspace'),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['crm_companies', 'crm_contacts', 'crm_deals', 'crm_tasks', 'crm_activities'] loop
    execute format($f$create table if not exists public.%I (
      id text primary key check (id ~ '^[A-Za-z0-9_-]{1,128}$'),
      owner_id uuid references public.profiles (id),
      data jsonb not null check (jsonb_typeof(data) = 'object'),
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )$f$, t);
  end loop;
end $$;

create or replace function public.crm_text(d jsonb, k text) returns text
language sql immutable as $$ select nullif(trim(coalesce(d ->> k, '')), '') $$;

create or replace function public.crm_record_guard() returns trigger
language plpgsql as
$$
declare d jsonb := new.data; v numeric; p numeric;
begin
  if tg_op = 'INSERT' then
    new.owner_id := auth.uid(); new.created_at := now();
  else
    new.owner_id := old.owner_id; new.created_at := old.created_at; new.id := old.id;
  end if;
  new.updated_at := now();

  case tg_table_name
    when 'crm_companies' then
      if public.crm_text(d, 'name') is null then raise exception 'Company name is required.'; end if;
    when 'crm_contacts' then
      if public.crm_text(d, 'firstName') is null and public.crm_text(d, 'lastName') is null then raise exception 'A contact needs a name.'; end if;
      if d ->> 'status' is not null and d ->> 'status' not in ('Lead', 'Active', 'Customer', 'Inactive') then raise exception 'Unknown contact status.'; end if;
    when 'crm_deals' then
      if public.crm_text(d, 'title') is null then raise exception 'Deal title is required.'; end if;
      if d ->> 'stage' is null or d ->> 'stage' not in ('Lead', 'Qualified', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost') then raise exception 'Unknown deal stage.'; end if;
      v := coalesce(nullif(d ->> 'value', '')::numeric, 0);
      p := coalesce(nullif(d ->> 'probability', '')::numeric, 0);
      if v < 0 then raise exception 'Deal value cannot be negative.'; end if;
      if p < 0 or p > 100 then raise exception 'Probability must be between 0 and 100.'; end if;
      if d ->> 'priority' is not null and d ->> 'priority' not in ('Low', 'Medium', 'High') then raise exception 'Unknown priority.'; end if;
    when 'crm_tasks' then
      if public.crm_text(d, 'title') is null then raise exception 'Task title is required.'; end if;
      if d ->> 'status' is null or d ->> 'status' not in ('Open', 'Completed') then raise exception 'Unknown task status.'; end if;
    when 'crm_activities' then
      if tg_op = 'UPDATE' then raise exception 'Activity records cannot be edited.'; end if;
      if public.crm_text(d, 'summary') is null then raise exception 'Activity summary is required.'; end if;
    else null;
  end case;
  return new;
end
$$;

-- Only the person who made a record, or the Owner, can delete it.
create or replace function public.crm_can_delete(rec_owner uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select public.is_staff() and (rec_owner = auth.uid() or public.is_owner()) $$;

create or replace function public.crm_profile_guard() returns trigger
language plpgsql as
$$
begin
  new.id := 'workspace'; new.updated_at := now();
  if tg_op = 'UPDATE' and not public.is_owner() then raise exception 'Only the Owner can change workspace settings.'; end if;
  if coalesce(new.data ->> 'currency', 'USD') not in ('USD', 'EUR', 'GBP') then raise exception 'Unknown currency.'; end if;
  return new;
end
$$;
drop trigger if exists crm_profile_guard on public.crm_profile;
create trigger crm_profile_guard before insert or update on public.crm_profile for each row execute function public.crm_profile_guard();

do $$
declare t text;
begin
  foreach t in array array['crm_companies', 'crm_contacts', 'crm_deals', 'crm_tasks', 'crm_activities'] loop
    execute format('drop trigger if exists crm_record_guard on public.%I', t);
    execute format('create trigger crm_record_guard before insert or update on public.%I for each row execute function public.crm_record_guard()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "staff read" on public.%I', t);
    execute format('create policy "staff read" on public.%I for select to authenticated using (public.is_staff())', t);
    execute format('drop policy if exists "staff add" on public.%I', t);
    execute format('create policy "staff add" on public.%I for insert to authenticated with check (public.is_staff())', t);
    execute format('drop policy if exists "staff edit" on public.%I', t);
    execute format('create policy "staff edit" on public.%I for update to authenticated using (public.is_staff()) with check (public.is_staff())', t);
    execute format('drop policy if exists "owner or maker deletes" on public.%I', t);
    execute format('create policy "owner or maker deletes" on public.%I for delete to authenticated using (public.crm_can_delete(owner_id))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
alter table public.crm_profile enable row level security;
drop policy if exists "staff read" on public.crm_profile;
create policy "staff read" on public.crm_profile for select to authenticated using (public.is_staff());
drop policy if exists "staff add" on public.crm_profile;
create policy "staff add" on public.crm_profile for insert to authenticated with check (public.is_staff());
drop policy if exists "owner edits" on public.crm_profile;
create policy "owner edits" on public.crm_profile for update to authenticated using (public.is_owner()) with check (public.is_owner());
grant select, insert, update on public.crm_profile to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.crm_companies, public.crm_contacts, public.crm_deals, public.crm_tasks, public.crm_activities;
  end if;
exception when duplicate_object then null;
end $$;
