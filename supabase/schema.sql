-- JIE–PERB Mentorship Portal schema
-- Roles: admin, mentor, mentee. New sign-ups are 'pending' until an admin approves them.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.admin_emails (
  email text primary key
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'mentee' check (role in ('admin','mentor','mentee')),
  status text not null default 'pending' check (status in ('pending','approved','suspended')),
  jie_member_no text,
  discipline text,
  employer text,
  phone text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pairings (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  mentee_id uuid not null references public.profiles(id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index pairings_one_active_mentor on public.pairings(mentee_id) where active;

create table public.competencies (
  user_id uuid not null references public.profiles(id) on delete cascade,
  ec smallint not null check (ec between 1 and 13),
  level smallint not null default 0 check (level between 0 and 3),
  priority boolean not null default false,
  evidence text,
  updated_at timestamptz not null default now(),
  primary key (user_id, ec)
);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  mentee_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete set null,
  met_on date not null default current_date,
  kind text not null default 'Check-in',
  summary text not null default '',
  created_at timestamptz not null default now()
);

create table public.actions (
  id uuid primary key default gen_random_uuid(),
  mentee_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete set null,
  title text not null,
  due_on date,
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text,
  description text,
  category text not null default 'Guide',
  audience text not null default 'all' check (audience in ('all','mentors','mentees')),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  pinned boolean not null default false,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- helper functions (security definer, fixed search_path) ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin' and status = 'approved');
$$;

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and status = 'approved');
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and status = 'approved';
$$;

-- true if the current user may see/work on this mentee's records
create or replace function public.can_access_mentee(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or (target = auth.uid() and public.is_approved())
      or exists(select 1 from public.pairings p
                where p.active and p.mentee_id = target and p.mentor_id = auth.uid()
                  and public.is_approved());
$$;

-- true if the current user is paired (either side) with the other person
create or replace function public.is_paired_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.pairings p where p.active and
    ((p.mentor_id = auth.uid() and p.mentee_id = other) or (p.mentee_id = auth.uid() and p.mentor_id = other)));
$$;

-- ---------- new user -> profile ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := coalesce(new.raw_user_meta_data->>'requested_role','mentee');
  boot boolean := exists(select 1 from public.admin_emails a where lower(a.email) = lower(new.email));
begin
  if wanted not in ('mentor','mentee') then wanted := 'mentee'; end if;
  insert into public.profiles (id, email, full_name, role, status, jie_member_no, discipline, employer, phone)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name',''),
          case when boot then 'admin' else wanted end,
          case when boot then 'approved' else 'pending' end,
          new.raw_user_meta_data->>'jie_member_no',
          new.raw_user_meta_data->>'discipline',
          new.raw_user_meta_data->>'employer',
          new.raw_user_meta_data->>'phone');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- non-admins cannot change their own role/status/email
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    new.role := old.role; new.status := old.status; new.email := old.email; new.id := old.id;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile();

create or replace function public.touch_updated() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger actions_touch before update on public.actions for each row execute function public.touch_updated();
create trigger comp_touch before update on public.competencies for each row execute function public.touch_updated();

-- ---------- RLS ----------
alter table public.admin_emails enable row level security;
alter table public.profiles enable row level security;
alter table public.pairings enable row level security;
alter table public.competencies enable row level security;
alter table public.meetings enable row level security;
alter table public.actions enable row level security;
alter table public.resources enable row level security;
alter table public.announcements enable row level security;

create policy admin_emails_admin on public.admin_emails for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or (public.is_approved() and public.is_paired_with(id)));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy profiles_admin_delete on public.profiles for delete to authenticated
  using (public.is_admin());

create policy pairings_select on public.pairings for select to authenticated
  using (public.is_admin() or (public.is_approved() and (mentor_id = auth.uid() or mentee_id = auth.uid())));
create policy pairings_admin on public.pairings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy comp_select on public.competencies for select to authenticated
  using (public.can_access_mentee(user_id));
create policy comp_write_self on public.competencies for insert to authenticated
  with check (user_id = auth.uid() and public.is_approved());
create policy comp_update_self on public.competencies for update to authenticated
  using (user_id = auth.uid() and public.is_approved()) with check (user_id = auth.uid());

create policy meetings_select on public.meetings for select to authenticated
  using (public.can_access_mentee(mentee_id));
create policy meetings_insert on public.meetings for insert to authenticated
  with check (public.can_access_mentee(mentee_id) and created_by = auth.uid());
create policy meetings_modify on public.meetings for update to authenticated
  using (created_by = auth.uid() or public.is_admin());
create policy meetings_delete on public.meetings for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

create policy actions_select on public.actions for select to authenticated
  using (public.can_access_mentee(mentee_id));
create policy actions_insert on public.actions for insert to authenticated
  with check (public.can_access_mentee(mentee_id) and created_by = auth.uid());
create policy actions_update on public.actions for update to authenticated
  using (public.can_access_mentee(mentee_id)) with check (public.can_access_mentee(mentee_id));
create policy actions_delete on public.actions for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

create policy resources_select on public.resources for select to authenticated
  using (public.is_admin() or (public.is_approved() and (audience = 'all'
         or (audience = 'mentors' and public.my_role() = 'mentor')
         or (audience = 'mentees' and public.my_role() = 'mentee'))));
create policy resources_admin on public.resources for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy ann_select on public.announcements for select to authenticated
  using (public.is_approved());
create policy ann_admin on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- helper functions are only for signed-in users
revoke execute on function public.is_admin(), public.is_approved(), public.my_role(),
  public.can_access_mentee(uuid), public.is_paired_with(uuid) from anon, public;
grant execute on function public.is_admin(), public.is_approved(), public.my_role(),
  public.can_access_mentee(uuid), public.is_paired_with(uuid) to authenticated;

-- ---------- starter content ----------
insert into public.resources (title, url, description, category, audience) values
 ('Competency check-in form', 'https://forms.gle/BvVBwQxq2BHjSUFW7', 'Submit a dated review at intake, midpoint or closeout.', 'Form', 'all'),
 ('Meeting and action log form', 'https://forms.gle/C7fGaHZegWxUPxuN8', 'Record a check-in, add an action or update its status.', 'Form', 'all');
insert into public.announcements (title, body, pinned) values
 ('Welcome to the Cohort Two portal', 'Use this portal to track your competencies, log meetings and actions with your mentor, and find programme resources. Questions? Email jiepartnershipandedu@gmail.com.', true);
