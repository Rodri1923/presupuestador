import { supabase } from './supabase';
import { fechaLocal } from './fechas';
import { aFila, aItems, type Borrador, type Fila, type Item } from './cuentas';

/** Lo que se muestra de cada presupuesto en la lista de Inicio. */
export interface ResumenPresupuesto {
  id: string;
  numero: number;
  fecha: string;
  cliente_nombre: string;
  descripcion: string | null;
  /** Total con IVA */
  total: number;
}

interface Renglon {
  cantidad: number | string;
  precio_unitario: number | string;
  /** Solo en mano de obra; en el resto viene vacío y cuenta como 1 */
  personas?: number | string | null;
}

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Suma de los renglones (personas × cantidad × precio), redondeada a centésimos. */
export function subtotal(renglones: Renglon[]): number {
  return redondear(renglones.reduce(
    (s, r) => s + Number(r.personas ?? 1) * Number(r.cantidad) * Number(r.precio_unitario), 0));
}

/** Total con IVA: 1.000 con 22 % → 1.220 */
export function totalConIva(renglones: Renglon[], ivaPct: number): number {
  return redondear(subtotal(renglones) * (1 + ivaPct / 100));
}

/** 1 → "0001" */
export function formatearNumero(n: number): string {
  return String(n).padStart(4, '0');
}

export async function listarPresupuestos(empresaId: string): Promise<ResumenPresupuesto[]> {
  const { data, error } = await supabase.from('presupuestos')
    .select('id, numero, fecha, cliente_nombre, descripcion, iva_pct, presupuesto_items(cantidad, precio_unitario, personas)')
    .eq('empresa_id', empresaId)
    .order('numero', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(({ presupuesto_items, iva_pct, ...p }) => ({
    ...p,
    total: totalConIva(presupuesto_items ?? [], Number(iva_pct)),
  }));
}

/** Crea el presupuesto vacío y devuelve su id y el número que le tocó. */
export async function crearPresupuesto(empresaId: string, copiaDe?: string): Promise<{ id: string; numero: number }> {
  // La fecha va desde acá: la base está en UTC y de noche daría el día siguiente
  const { data, error } = await supabase.from('presupuestos')
    .insert({ empresa_id: empresaId, fecha: fechaLocal(), copia_de: copiaDe ?? null })
    .select('id, numero').single();
  if (error) throw error;
  return data;
}

/** Guarda los datos y todos los renglones juntos (función guardar_presupuesto en la base). */
export async function guardarPresupuesto(id: string, b: Borrador): Promise<void> {
  const { error } = await supabase.rpc('guardar_presupuesto', { p_id: id, p_datos: aFila(b), p_items: aItems(b) });
  if (error) throw error;
}

export interface Guardado { numero: number; fila: Fila; items: Item[] }

export async function cargarPresupuesto(id: string): Promise<Guardado> {
  const { data, error } = await supabase.from('presupuestos')
    .select('numero, fecha, cliente_nombre, cliente_telefono, cliente_direccion, descripcion, condiciones, ' +
      'iva_pct, validez_dias, presupuesto_items(tipo, descripcion, unidad, cantidad, precio_unitario, material_id, personas, orden)')
    .eq('id', id).single();
  if (error) throw error;
  const { numero, presupuesto_items, ...fila } = data as unknown as Fila & { numero: number; presupuesto_items: Item[] };
  return { numero, fila, items: presupuesto_items ?? [] };
}
