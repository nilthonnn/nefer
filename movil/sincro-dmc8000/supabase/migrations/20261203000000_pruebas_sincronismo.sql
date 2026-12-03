-- Pruebas de sincronismo sincronizadas desde la app (que guarda primero en el teléfono).
-- Cada usuario solo ve y escribe sus filas (RLS). No hay política de borrado:
-- un registro hecho por error se anula, no se borra. Reversión: ../reversion/.

create table if not exists public.pruebas_sincronismo (
  id            uuid primary key,
  owner         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sistema       text not null check (sistema in ('dmc8000', 'deepsea')),
  tag           text not null check (length(tag) between 1 and 64),
  fecha         timestamptz not null,
  medidas       jsonb not null,
  resultado     jsonb not null,
  checklist     jsonb not null default '{}'::jsonb,
  observaciones text not null default '',
  anulada       jsonb,
  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now()
);

create index if not exists pruebas_sincronismo_owner_tag on public.pruebas_sincronismo (owner, tag);
create index if not exists pruebas_sincronismo_owner_actualizado on public.pruebas_sincronismo (owner, actualizado);

-- Inmutable salvo la anulación (una sola vez); actualiza la marca de tiempo.
create or replace function public.pruebas_sincronismo_antes_de_actualizar()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.id, new.owner, new.sistema, new.tag, new.fecha, new.medidas, new.resultado, new.checklist, new.observaciones)
     is distinct from
     (old.id, old.owner, old.sistema, old.tag, old.fecha, old.medidas, old.resultado, old.checklist, old.observaciones) then
    raise exception 'Una prueba registrada no se modifica: solo se puede anular';
  end if;
  if old.anulada is not null and new.anulada is distinct from old.anulada then
    raise exception 'La prueba ya está anulada';
  end if;
  new.actualizado := now();
  return new;
end $$;

drop trigger if exists pruebas_sincronismo_antes_de_actualizar on public.pruebas_sincronismo;
create trigger pruebas_sincronismo_antes_de_actualizar
  before update on public.pruebas_sincronismo
  for each row execute function public.pruebas_sincronismo_antes_de_actualizar();

alter table public.pruebas_sincronismo enable row level security;

create policy "leer las propias" on public.pruebas_sincronismo
  for select to authenticated using (owner = (select auth.uid()));
create policy "crear las propias" on public.pruebas_sincronismo
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "anular las propias" on public.pruebas_sincronismo
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
-- Sin política de delete: nadie borra desde la API.
