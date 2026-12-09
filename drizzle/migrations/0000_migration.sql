
create type public.app_role as enum ('admin','employee');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  employee_id text unique,
  email text,
  phone text,
  department text,
  designation text,
  joining_date date,
  skills text[] not null default '{}',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create policy "read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "admins manage roles" on public.user_roles for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create policy "profiles readable by signed-in" on public.profiles for select to authenticated using (true);
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid() or public.has_role(auth.uid(),'admin')) with check (id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());

-- sessions
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  login_time timestamptz not null default now(),
  logout_time timestamptz,
  duration_seconds integer,
  logout_reason text
);
grant select, insert, update on public.sessions to authenticated;
grant all on public.sessions to service_role;
alter table public.sessions enable row level security;
create policy "own sessions select" on public.sessions for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "own sessions insert" on public.sessions for insert to authenticated with check (user_id = auth.uid());
create policy "own sessions update" on public.sessions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.compute_session_duration()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.logout_time is not null then
    new.duration_seconds := greatest(0, extract(epoch from (new.logout_time - new.login_time))::int);
  end if;
  return new;
end $$;
create trigger trg_session_duration before update on public.sessions for each row execute function public.compute_session_duration();

-- tasks
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  title text not null,
  description text,
  deadline timestamptz,
  points integer not null default 10,
  assigned_to uuid,
  created_by uuid,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.tasks to authenticated;
grant all on public.tasks to service_role;
alter table public.tasks enable row level security;
create policy "tasks visible" on public.tasks for select to authenticated using (assigned_to is null or assigned_to = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "admins manage tasks" on public.tasks for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.task_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null,
  status text not null default 'submitted',
  content text,
  score integer,
  submitted_at timestamptz not null default now(),
  unique (task_id, user_id)
);
grant select, insert, update, delete on public.task_submissions to authenticated;
grant all on public.task_submissions to service_role;
alter table public.task_submissions enable row level security;
create policy "subs select" on public.task_submissions for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "subs insert" on public.task_submissions for insert to authenticated with check (user_id = auth.uid());
create policy "subs update own or admin" on public.task_submissions for update to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "subs admin delete" on public.task_submissions for delete to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.time_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  log_date date not null default current_date,
  hours numeric(5,2) not null default 0,
  note text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.time_logs to authenticated;
grant all on public.time_logs to service_role;
alter table public.time_logs enable row level security;
create policy "time select" on public.time_logs for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "time insert" on public.time_logs for insert to authenticated with check (user_id = auth.uid());
create policy "time update" on public.time_logs for update to authenticated using (user_id = auth.uid());
create policy "time delete" on public.time_logs for delete to authenticated using (user_id = auth.uid());

create table public.points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  points integer not null,
  reason text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.points_ledger to authenticated;
grant all on public.points_ledger to service_role;
alter table public.points_ledger enable row level security;
create policy "points select" on public.points_ledger for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "points admin" on public.points_ledger for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  description text,
  target_date date,
  progress integer not null default 0,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.goals to authenticated;
grant all on public.goals to service_role;
alter table public.goals enable row level security;
create policy "goals own" on public.goals for all to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin')) with check (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

create table public.links (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  category text,
  created_by uuid,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.links to authenticated;
grant all on public.links to service_role;
alter table public.links enable row level security;
create policy "links read" on public.links for select to authenticated using (true);
create policy "links admin" on public.links for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- performer of month (aggregated, safe to expose)
create or replace function public.performer_of_month()
returns table(user_id uuid, full_name text, designation text, avatar_url text, points bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.designation, p.avatar_url, sum(l.points)::bigint
  from public.points_ledger l join public.profiles p on p.id = l.user_id
  where l.created_at >= date_trunc('month', now())
  group by p.id order by 5 desc limit 1
$$;
grant execute on function public.performer_of_month() to authenticated;

-- signup trigger
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email);
  insert into public.user_roles (user_id, role) values (new.id, 'employee');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- seed demo users
create extension if not exists pgcrypto;
do $$
declare
  u record;
begin
  for u in select * from (values
    ('00000000-0000-4000-a000-000000000001'::uuid,'admin@staffhub.com','Admin@123','Arjun Mehta'),
    ('00000000-0000-4000-a000-000000000002'::uuid,'priya@staffhub.com','Employee@123','Priya Sharma'),
    ('00000000-0000-4000-a000-000000000003'::uuid,'rahul@staffhub.com','Employee@123','Rahul Verma'),
    ('00000000-0000-4000-a000-000000000004'::uuid,'ananya@staffhub.com','Employee@123','Ananya Iyer')
  ) as t(id,email,pw,name) loop
    insert into auth.users (instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',u.id,'authenticated','authenticated',u.email,extensions.crypt(u.pw, extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}',jsonb_build_object('full_name',u.name),now(),now(),'','','','');
    insert into auth.identities (id,user_id,provider_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
    values (gen_random_uuid(),u.id,u.id::text,jsonb_build_object('sub',u.id::text,'email',u.email,'email_verified',true),'email',now(),now(),now());
  end loop;
end $$;

insert into public.user_roles (user_id, role) values ('00000000-0000-4000-a000-000000000001','admin');

update public.profiles set employee_id='SH-001', phone='+91 98100 00001', department='Management', designation='Engineering Manager', joining_date='2021-04-12', skills='{Leadership,Planning,Java}' where id='00000000-0000-4000-a000-000000000001';
update public.profiles set employee_id='SH-102', phone='+91 98100 00102', department='Engineering', designation='Software Engineer', joining_date='2023-01-09', skills='{React,TypeScript,SQL}' where id='00000000-0000-4000-a000-000000000002';
update public.profiles set employee_id='SH-103', phone='+91 98100 00103', department='Engineering', designation='Junior Developer', joining_date='2024-06-03', skills='{Python,C,Git}' where id='00000000-0000-4000-a000-000000000003';
update public.profiles set employee_id='SH-104', phone='+91 98100 00104', department='Quality', designation='QA Engineer', joining_date='2023-08-21', skills='{Testing,Selenium,Java}' where id='00000000-0000-4000-a000-000000000004';

insert into public.tasks (code,title,description,deadline,points,created_by) values
('T01','Hello world','Print Hello World in your language of choice.', now() - interval '10 days', 5,'00000000-0000-4000-a000-000000000001'),
('T02','Sum of two numbers','Read two integers and print their sum.', now() - interval '5 days', 10,'00000000-0000-4000-a000-000000000001'),
('T03','Star pattern','Print a right-angled triangle star pattern for n rows.', now() + interval '2 days', 15,'00000000-0000-4000-a000-000000000001'),
('T04','Even number validator','Write a function that validates whether a number is even.', now() + interval '5 days', 15,'00000000-0000-4000-a000-000000000001'),
('T05','Palindrome checker','Check whether a given string is a palindrome.', now() + interval '9 days', 20,'00000000-0000-4000-a000-000000000001');

insert into public.task_submissions (task_id,user_id,status,score)
select t.id, u.uid, 'completed', t.points from public.tasks t
cross join (values ('00000000-0000-4000-a000-000000000002'::uuid),('00000000-0000-4000-a000-000000000003'::uuid),('00000000-0000-4000-a000-000000000004'::uuid)) u(uid)
where t.code in ('T01','T02');
insert into public.task_submissions (task_id,user_id,status,score)
select id,'00000000-0000-4000-a000-000000000002','completed',points from public.tasks where code='T03';

insert into public.time_logs (user_id,log_date,hours)
select u.uid, current_date - d, round((6 + random()*3)::numeric,1)
from (values ('00000000-0000-4000-a000-000000000002'::uuid),('00000000-0000-4000-a000-000000000003'::uuid),('00000000-0000-4000-a000-000000000004'::uuid),('00000000-0000-4000-a000-000000000001'::uuid)) u(uid)
cross join generate_series(0,13) d
where extract(isodow from current_date - d) < 6;

insert into public.points_ledger (user_id,points,reason) values
('00000000-0000-4000-a000-000000000002',120,'Sprint delivery'),
('00000000-0000-4000-a000-000000000002',30,'T03 : Star pattern'),
('00000000-0000-4000-a000-000000000003',80,'Bug fixes'),
('00000000-0000-4000-a000-000000000004',95,'Test automation'),
('00000000-0000-4000-a000-000000000002',15,'T01 + T02'),
('00000000-0000-4000-a000-000000000003',15,'T01 + T02'),
('00000000-0000-4000-a000-000000000004',15,'T01 + T02');

insert into public.goals (user_id,title,target_date,progress) values
('00000000-0000-4000-a000-000000000002','Complete React certification', current_date + 30, 60),
('00000000-0000-4000-a000-000000000003','Finish Python track', current_date + 45, 35);

insert into public.links (title,url,category) values
('HR Policies','https://example.com/hr','HR'),
('Leave Portal','https://example.com/leave','HR'),
('Engineering Wiki','https://example.com/wiki','Engineering');
