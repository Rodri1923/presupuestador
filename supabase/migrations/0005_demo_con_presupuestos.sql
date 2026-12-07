-- Demo: además de los materiales, la sanitaria de ejemplo trae tres presupuestos
-- (uno con precios viejos, uno completo con viáticos y uno sin IVA), para que quien
-- prueba sin cuenta vea la lista, la hoja y las descargas sin cargar nada.
-- Requiere la 0004 (columna personas).

create or replace function public.crear_demo() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eid uuid;
  pid uuid;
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


  -- Tres presupuestos de ejemplo, para que la lista no arranque vacía.
  -- El más viejo tiene precios distintos a los de hoy: así se ve "Ver precios de hoy".

  insert into public.presupuestos (empresa_id, fecha, cliente_nombre, cliente_direccion, descripcion, condiciones, iva_pct, validez_dias)
  values (eid, hoy - 40, 'Colegio San José', 'Br. Artigas 1180', 'Destape y cambio de cámara de inspección',
          'Contado al terminar el trabajo.', 22, 15)
  returning id into pid;
  insert into public.presupuesto_items (presupuesto_id, tipo, descripcion, unidad, cantidad, precio_unitario, personas, orden, material_id)
  select pid, v.tipo, v.descripcion, v.unidad, v.cantidad, v.precio, v.personas, v.orden,
         (select m.id from public.materiales m where m.empresa_id = eid and m.nombre = v.descripcion and m.unidad = v.unidad)
  from (values
    ('material',  'Caño PVC 110',       'tira',   2::numeric, 1150::numeric, null::int, 0),
    ('material',  'Codo PVC 110 a 90°', 'unidad', 2,           145,          null,      1),
    ('material',  'Portland',           'bolsa',  2,           450,          null,      2),
    ('mano_obra', 'Oficial',            'día',    1,          3200,          1,         3),
    ('mano_obra', 'Peón',               'día',    1,          1800,          1,         4)
  ) as v(tipo, descripcion, unidad, cantidad, precio, personas, orden);

  insert into public.presupuestos (empresa_id, fecha, cliente_nombre, cliente_telefono, cliente_direccion, descripcion, condiciones, iva_pct, validez_dias)
  values (eid, hoy - 12, 'Laura Fernández', '098 765 432', 'Av. Italia 3421, apto 2', 'Reforma de baño',
          '50% al comenzar la obra y 50% al terminar. No incluye albañilería ni revestimientos.', 22, 15)
  returning id into pid;
  insert into public.presupuesto_items (presupuesto_id, tipo, descripcion, unidad, cantidad, precio_unitario, personas, orden, material_id)
  select pid, v.tipo, v.descripcion, v.unidad, v.cantidad, v.precio, v.personas, v.orden,
         (select m.id from public.materiales m where m.empresa_id = eid and m.nombre = v.descripcion and m.unidad = v.unidad)
  from (values
    ('material',  'Caño termofusión 20 mm', 'tira',   6::numeric, 310::numeric, null::int, 0),
    ('material',  'Codo termofusión 20 mm', 'unidad', 12,          22,          null,      1),
    ('material',  'Llave de paso 3/4',      'unidad', 2,          690,          null,      2),
    ('material',  'Grifería monocomando',   'unidad', 1,         4900,          null,      3),
    ('material',  'Cinta de teflón',        'rollo',  2,           45,          null,      4),
    ('mano_obra', 'Oficial',                'día',    4,         3200,          1,         5),
    ('mano_obra', 'Medio oficial',          'día',    4,         2600,          1,         6),
    ('viatico',   'Traslado',               'km',     40,          25,          null,      7),
    ('viatico',   'Comidas',                'comida', 4,          450,          null,      8)
  ) as v(tipo, descripcion, unidad, cantidad, precio, personas, orden);

  insert into public.presupuestos (empresa_id, fecha, cliente_nombre, cliente_direccion, descripcion, condiciones, iva_pct, validez_dias)
  values (eid, hoy - 2, 'Martín Suárez', 'Rivera 2456', 'Instalación de calefón', null, 0, 10)
  returning id into pid;
  insert into public.presupuesto_items (presupuesto_id, tipo, descripcion, unidad, cantidad, precio_unitario, personas, orden, material_id)
  select pid, v.tipo, v.descripcion, v.unidad, v.cantidad, v.precio, v.personas, v.orden,
         (select m.id from public.materiales m where m.empresa_id = eid and m.nombre = v.descripcion and m.unidad = v.unidad)
  from (values
    ('material',  'Calefón 60 litros',       'unidad', 1::numeric, 12500::numeric, null::int, 0),
    ('material',  'Llave de paso 3/4',       'unidad', 2,            690,          null,      1),
    ('material',  'Caño termofusión 20 mm',  'm',      3,             80,          null,      2),
    ('mano_obra', 'Oficial',                 'hora',   5,            400,          1,         3)
  ) as v(tipo, descripcion, unidad, cantidad, precio, personas, orden);

  return eid;
end;
$$;
