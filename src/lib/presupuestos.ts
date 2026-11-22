import { supabase } from './supabase';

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

interface Renglon { cantidad: number | string; precio_unitario: number | string }

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Suma de los renglones (cantidad × precio), redondeada a centésimos. */
export function subtotal(renglones: Renglon[]): number {
  return redondear(renglones.reduce((s, r) => s + Number(r.cantidad) * Number(r.precio_unitario), 0));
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
    .select('id, numero, fecha, cliente_nombre, descripcion, iva_pct, presupuesto_items(cantidad, precio_unitario)')
    .eq('empresa_id', empresaId)
    .order('numero', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(({ presupuesto_items, iva_pct, ...p }) => ({
    ...p,
    total: totalConIva(presupuesto_items ?? [], Number(iva_pct)),
  }));
}
