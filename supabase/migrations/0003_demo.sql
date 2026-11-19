-- Demo para probar sin cuenta (ej.: quien mira el portfolio).
-- Cada visitante entra como usuario anónimo y recibe su propia copia de una
-- sanitaria de ejemplo; nadie ve ni toca la de otro (misma RLS por empresa).
-- Las copias se borran solas al día siguiente.
-- Requiere activar "Anonymous sign-ins" en Authentication → Sign In / Providers.

create function public.crear_demo() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eid uuid;
  hoy date := (now() at time zone 'America/Montevideo')::date;
begin
  if (select auth.uid()) is null then raise exception 'Sin sesión'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) is not true then
    raise exception 'La demo es solo para usuarios sin cuenta';
  end if;

  -- Si ya tiene su demo, se devuelve la misma
  select m.empresa_id into eid from public.miembros m where m.user_id = (select auth.uid()) limit 1;
  if eid is not null then return eid; end if;

  insert into public.empresas (
    nombre, telefono, direccion,
    oficial_dia, oficial_hora, medio_oficial_dia, medio_oficial_hora, peon_dia, peon_hora,
    precio_km, precio_comida, iva_pct, validez_dias, condiciones
  ) values (
    'Sanitaria Ejemplo', '099 123 456', 'Calle Falsa 123, Canelones',
    3200, 400, 2600, 325, 2000, 250,
    25, 450, 22, 15,
    '50% al comenzar la obra y 50% al terminar. Los materiales los compra la empresa.'
  ) returning id into eid;

  insert into public.miembros (empresa_id, user_id, rol) values (eid, (select auth.uid()), 'dueno');

  -- Algunos precios con más de 3 meses, para que se vea el aviso en naranja
  insert into public.materiales (empresa_id, nombre, unidad, precio, donde_se_compra, actualizado_en)
  select eid, v.nombre, v.unidad, v.precio, v.donde, hoy - v.dias
  from (values
    ('Caño PVC 110',              'tira',   1250::numeric, 'Barraca del Centro', 12),
    ('Caño PVC 50',               'tira',    520,          'Barraca del Centro', 12),
    ('Codo PVC 110 a 90°',        'unidad',  145,          'Barraca del Centro', 40),
    ('Caño termofusión 20 mm',    'tira',    310,          'Ferretería La Esquina', 5),
    ('Caño termofusión 20 mm',    'm',        80,          'Ferretería La Esquina', 5),
    ('Codo termofusión 20 mm',    'unidad',   22,          'Ferretería La Esquina', 130),
    ('Llave de paso 3/4',         'unidad',  690,          null, 150),
    ('Pegamento para PVC',        'unidad',  320,          null, 20),
    ('Cinta de teflón',           'rollo',    45,          null, 200),
    ('Grifería monocomando',      'unidad', 4900,          'Sanitarios del Este', 60),
    ('Calefón 60 litros',         'unidad', 12500,         'Sanitarios del Este', 95),
    ('Portland',                  'bolsa',   450,          'Barraca del Centro', 30)
  ) as v(nombre, unidad, precio, donde, dias);

  return eid;
end;
$$;
revoke execute on function public.crear_demo() from anon, public;
grant execute on function public.crear_demo() to authenticated;

-- Borra las demos de más de un día (empresa, materiales y presupuestos van en cascada)
create function public.limpiar_demos() returns void
language sql security definer set search_path = '' as $$
  delete from public.empresas e
  where exists (select 1 from public.miembros m where m.empresa_id = e.id)
    and not exists (
      select 1 from public.miembros m join auth.users u on u.id = m.user_id
      where m.empresa_id = e.id
        and (u.is_anonymous is not true or u.created_at > now() - interval '1 day')
    );
  delete from auth.users where is_anonymous and created_at < now() - interval '1 day';
$$;
revoke execute on function public.limpiar_demos() from anon, authenticated, public;

-- Todos los días a las 4 de la mañana de Uruguay (7 UTC)
create extension if not exists pg_cron;
select cron.schedule('limpiar-demos', '0 7 * * *', 'select public.limpiar_demos()');
