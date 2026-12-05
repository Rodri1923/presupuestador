-- Mano de obra: "2 oficiales × 4 días" necesita guardar las personas aparte de los días.
-- En materiales y viáticos queda vacío (cuenta como 1).
alter table public.presupuesto_items add column personas int check (personas >= 0);

-- Guarda los datos del presupuesto y reemplaza todos sus renglones de una sola vez:
-- si algo falla no queda un presupuesto a medias. Corre con los permisos del usuario,
-- así que la RLS sigue decidiendo qué puede tocar.
create function public.guardar_presupuesto(p_id uuid, p_datos jsonb, p_items jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.presupuestos set
    cliente_nombre    = coalesce(p_datos ->> 'cliente_nombre', ''),
    cliente_telefono  = p_datos ->> 'cliente_telefono',
    cliente_direccion = p_datos ->> 'cliente_direccion',
    descripcion       = p_datos ->> 'descripcion',
    condiciones       = p_datos ->> 'condiciones',
    iva_pct           = (p_datos ->> 'iva_pct')::numeric,
    validez_dias      = (p_datos ->> 'validez_dias')::int
  where id = p_id;
  if not found then raise exception 'Presupuesto no encontrado'; end if;

  delete from public.presupuesto_items where presupuesto_id = p_id;

  insert into public.presupuesto_items
    (presupuesto_id, tipo, descripcion, unidad, cantidad, precio_unitario, material_id, personas, orden)
  select p_id, i.tipo, i.descripcion, i.unidad, i.cantidad, i.precio_unitario,
         -- si el material se borró de la lista mientras tanto, el renglón queda igual pero sin vínculo
         (select m.id from public.materiales m where m.id = i.material_id),
         i.personas, i.orden
  from jsonb_to_recordset(p_items) as i(
    tipo text, descripcion text, unidad text, cantidad numeric, precio_unitario numeric,
    material_id uuid, personas int, orden int);
end;
$$;
revoke execute on function public.guardar_presupuesto(uuid, jsonb, jsonb) from anon, public;
grant execute on function public.guardar_presupuesto(uuid, jsonb, jsonb) to authenticated;
