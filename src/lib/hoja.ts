import type { Empresa } from './empresa';
import { CATEGORIAS, importeMano, redondear, totales, type Borrador } from './cuentas';
import { formatearFecha } from './fechas';
import { formatearPesos } from './numeros';
import { formatearNumero } from './presupuestos';

/**
 * Lo que dice la hoja del presupuesto, ya con los textos armados.
 * La misma hoja sale en pantalla, en PDF y en Word: así no pueden dar distinto.
 */

export interface FilaHoja { descripcion: string; cantidad: string; unidad: string; precio: string; importe: string }
export interface SeccionHoja { titulo: string; filas: FilaHoja[] }

export interface Hoja {
  empresa: { nombre: string; datos: string; direccion: string };
  numero: string;
  fecha: string;
  cliente: { nombre: string; detalle: string };
  secciones: SeccionHoja[];
  totales: { texto: string; importe: string; total?: boolean }[];
  pie: string[];
}

const cant = (n: number) => n.toLocaleString('es-UY', { maximumFractionDigits: 3 });
const pesos = (n: number) => `$ ${formatearPesos(n)}`;
const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

const fila = (descripcion: string, cantidad: number, unidad: string, precio: number, importe: number): FilaHoja =>
  ({ descripcion, cantidad: cant(cantidad), unidad, precio: pesos(precio), importe: pesos(importe) });

export function armarHoja(b: Borrador, empresa: Empresa, numero?: number): Hoja {
  const t = totales(b);

  const materiales = b.materiales.filter((r) => r.cantidad > 0)
    .map((r) => fila(r.descripcion.trim(), r.cantidad, r.unidad, r.precio, redondear(r.cantidad * r.precio)));

  const mano = CATEGORIAS.filter((c) => importeMano(b.mano[c.clave]) > 0).map((c) => {
    const m = b.mano[c.clave];
    const tiempo = m.por === 'hora' ? plural(m.cantidad, 'hora', 'horas') : plural(m.cantidad, 'día', 'días');
    return fila(`${c.nombre} (${m.personas} ${plural(m.personas, 'persona', 'personas')} × ${cant(m.cantidad)} ${tiempo})`,
      redondear(m.personas * m.cantidad), m.por === 'hora' ? 'hora' : 'jornal', m.precio, importeMano(m));
  });

  const viaticos = !b.con_viaticos ? [] : [
    b.km > 0 && fila('Traslado', b.km, 'km', b.precio_km, redondear(b.km * b.precio_km)),
    b.comidas > 0 && fila('Comidas', b.comidas, plural(b.comidas, 'comida', 'comidas'), b.precio_comida,
      redondear(b.comidas * b.precio_comida)),
  ].filter((f): f is FilaHoja => !!f);

  return {
    empresa: {
      nombre: empresa.nombre,
      datos: [empresa.rut && `RUT ${empresa.rut}`, empresa.telefono && `Tel. ${empresa.telefono}`, empresa.email]
        .filter(Boolean).join(' · '),
      direccion: empresa.direccion ?? '',
    },
    numero: numero ? formatearNumero(numero) : '',
    fecha: formatearFecha(b.fecha),
    cliente: {
      nombre: [b.cliente_nombre.trim(), b.cliente_telefono.trim() && `Tel. ${b.cliente_telefono.trim()}`]
        .filter(Boolean).join(' · '),
      detalle: [b.descripcion.trim(), b.cliente_direccion.trim()].filter(Boolean).join(' — '),
    },
    secciones: [
      { titulo: 'Materiales', filas: materiales },
      { titulo: 'Mano de obra', filas: mano },
      { titulo: 'Viáticos', filas: viaticos },
    ].filter((s) => s.filas.length > 0),
    totales: [
      { texto: 'Subtotal', importe: pesos(t.subtotal) },
      ...(b.iva_pct > 0 ? [{ texto: `IVA ${b.iva_pct.toLocaleString('es-UY')} %`, importe: pesos(t.iva) }] : []),
      { texto: 'TOTAL', importe: pesos(t.total), total: true },
    ],
    pie: [
      `Validez: ${b.validez_dias} ${plural(b.validez_dias, 'día', 'días')}.${b.iva_pct === 0 ? ' Precios sin IVA.' : ''}`,
      ...(b.condiciones.trim() ? [b.condiciones.trim()] : []),
    ],
  };
}

/** "Presupuesto 0002 - Laura Fernández" (sin caracteres que algunos sistemas no aceptan en nombres de archivo) */
export function nombreArchivo(h: Hoja): string {
  const cliente = h.cliente.nombre.split(' · ')[0].replace(/[\\/:*?"<>|#&'.]/g, '').trim();
  return ['Presupuesto', h.numero, cliente && `- ${cliente}`].filter(Boolean).join(' ');
}
