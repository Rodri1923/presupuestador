import { supabase } from './supabase';

export interface Material {
  id: string;
  nombre: string;
  unidad: string;
  precio: number;
  donde_se_compra: string | null;
  /** Fecha del último cambio de precio, 'AAAA-MM-DD' */
  actualizado_en: string;
}

export type DatosMaterial = Pick<Material, 'nombre' | 'unidad' | 'precio' | 'donde_se_compra'>;

/** Unidades que se ofrecen; también se puede escribir otra. */
export const UNIDADES = ['unidad', 'm', 'tira', 'rollo', 'bobina', 'kg', 'litro', 'caja', 'bolsa', 'juego'];

/** Fecha de hoy en la hora local (no UTC): 'AAAA-MM-DD'. */
export function fechaLocal(d = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** '2026-11-18' → '18/11/2026' */
export function formatearFecha(f: string): string {
  const [a, m, d] = f.split('-');
  return `${d}/${m}/${a}`;
}

/** ¿El precio es de hace más de 3 meses? */
export function precioViejo(actualizado: string, hoy: string): boolean {
  const [a, m, d] = hoy.split('-').map(Number);
  const mes = m - 1 - 3; // tres meses antes (base 0, puede ser negativo)
  const ultimoDia = new Date(Date.UTC(a, mes + 1, 0)).getUTCDate();
  const limite = new Date(Date.UTC(a, mes, Math.min(d, ultimoDia))).toISOString().slice(0, 10);
  return actualizado < limite;
}

const normalizar = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ');

/** Mismo nombre y misma unidad (sin importar mayúsculas ni espacios de más). */
export function mismoMaterial(a: Pick<Material, 'nombre' | 'unidad'>, b: Pick<Material, 'nombre' | 'unidad'>) {
  return normalizar(a.nombre) === normalizar(b.nombre) && normalizar(a.unidad) === normalizar(b.unidad);
}

export function ordenarMateriales(lista: Material[]): Material[] {
  return [...lista].sort((x, y) =>
    x.nombre.localeCompare(y.nombre, 'es', { sensitivity: 'base' }) || x.unidad.localeCompare(y.unidad, 'es'));
}

const COLUMNAS = 'id, nombre, unidad, precio, donde_se_compra, actualizado_en';

// Postgres devuelve los numeric como texto
const leer = (fila: Record<string, unknown>): Material =>
  ({ ...(fila as unknown as Material), precio: Number(fila.precio ?? 0) });

const limpiar = (d: DatosMaterial) => ({
  nombre: d.nombre.trim().replace(/\s+/g, ' '),
  unidad: d.unidad.trim() || 'unidad',
  precio: d.precio,
  donde_se_compra: d.donde_se_compra?.trim() || null,
});

export async function listarMateriales(empresaId: string): Promise<Material[]> {
  const { data, error } = await supabase.from('materiales').select(COLUMNAS).eq('empresa_id', empresaId);
  if (error) throw error;
  return ordenarMateriales((data ?? []).map(leer));
}

export async function crearMaterial(empresaId: string, datos: DatosMaterial): Promise<Material> {
  const { data, error } = await supabase.from('materiales')
    .insert({ ...limpiar(datos), empresa_id: empresaId, actualizado_en: fechaLocal() })
    .select(COLUMNAS).single();
  if (error) throw error;
  return leer(data);
}

/** Si cambió el precio, la fecha pasa a hoy; si no, queda la que tenía. */
export async function actualizarMaterial(anterior: Material, datos: DatosMaterial): Promise<Material> {
  const cambios = {
    ...limpiar(datos),
    ...(datos.precio !== anterior.precio && { actualizado_en: fechaLocal() }),
  };
  const { data, error } = await supabase.from('materiales')
    .update(cambios).eq('id', anterior.id).select(COLUMNAS).single();
  if (error) throw error;
  return leer(data);
}

export async function borrarMaterial(id: string): Promise<void> {
  const { error } = await supabase.from('materiales').delete().eq('id', id);
  if (error) throw error;
}
