-- Cuatro Huellas — Migración 13
-- Bloqueo de días POR PELUQUERA: cada funcionaria puede marcar los días que
-- NO está disponible, sin cerrar el local para las demás.
-- (El bloqueo global del local sigue en la tabla blocked_dates, sin cambios.)
-- Ejecuta TODO este archivo en el SQL Editor de Supabase. Es aditivo: no
-- modifica ninguna tabla ni función existente.

create table if not exists staff_blocked_dates (
  id           uuid primary key default gen_random_uuid(),
  staff_id     uuid not null references staff(id) on delete cascade,
  blocked_date date not null,
  reason       text,
  created_at   timestamptz not null default now(),
  unique (staff_id, blocked_date)
);

create index if not exists sbd_staff_date_idx on staff_blocked_dates(staff_id, blocked_date);

-- RLS: lectura pública (la reserva online la consulta como anónimo),
-- escritura solo staff autenticado.
alter table staff_blocked_dates enable row level security;

create policy "sbd_public_read" on staff_blocked_dates for select to anon using (true);
create policy "sbd_auth_all"    on staff_blocked_dates for all to authenticated using (true) with check (true);
