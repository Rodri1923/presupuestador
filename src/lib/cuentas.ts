import type { Empresa } from './empresa';

/**
 * Un presupuesto mientras se arma. Las cuentas viven acá (sin base de datos)
 * para poder probarlas y para que la vista previa y la lista den lo mismo.
 */

export const CATEGORIAS = [
  { clave: 'oficial', nombre: 'Oficial' },
  { clave: 'medio_oficial', nombre: 'Medio oficial' },
  { clave: 'peon', nombre: 'Peón' },
] as const;

export type ClaveCategoria = (typeof CATEGORIAS)[number]['clave'];
export type Por = 'dia' | 'hora';

export interface RenglonMaterial {
  /** Identificador local del renglón (para React y para enfocar campos) */
  clave: string;
  material_id: string | null;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precio: number;
}

export interface ManoDeObra {
  personas: number;
  /** Días u horas, según `por` */
  cantidad: number;
  por: Por;
  precio: number;
}

export interface Borrador {
  fecha: string;
  cliente_nombre: string;
  cliente_telefono: string;
  cliente_direccion: string;
  descripcion: string;
  materiales: RenglonMaterial[];
  mano: Record<ClaveCategoria, ManoDeObra>;
  con_viaticos: boolean;
  km: number;
  precio_km: number;
  comidas: number;
  precio_comida: number;
  /** 0 = sin IVA */
  iva_pct: number;
  validez_dias: number;
  condiciones: string;
}

export type Tarifas = Pick<Empresa,
  'oficial_dia' | 'oficial_hora' | 'medio_oficial_dia' | 'medio_oficial_hora' | 'peon_dia' | 'peon_hora' |
  'precio_km' | 'precio_comida'>;

export const redondear = (n: number) => Math.round(n * 100) / 100;

/** Campo de Configuración que guarda la tarifa de una categoría: oficial + hora → 'oficial_hora' */
export const campoTarifa = (c: ClaveCategoria, por: Por) => `${c}_${por}` as const;

let contador = 0;
export const nuevaClave = () => `r${Date.now().toString(36)}${(contador++).toString(36)}`;

export function nuevoBorrador(empresa: Empresa, hoy: string): Borrador {
  const mano = (c: ClaveCategoria, personas: number): ManoDeObra =>
    ({ personas, cantidad: 0, por: 'dia', precio: empresa[campoTarifa(c, 'dia')] });
  return {
    fecha: hoy,
    cliente_nombre: '', cliente_telefono: '', cliente_direccion: '', descripcion: '',
    materiales: [],
    mano: { oficial: mano('oficial', 1), medio_oficial: mano('medio_oficial', 0), peon: mano('peon', 0) },
    con_viaticos: false,
    km: 0, precio_km: empresa.precio_km, comidas: 0, precio_comida: empresa.precio_comida,
    iva_pct: empresa.iva_pct,
    validez_dias: empresa.validez_dias,
    condiciones: empresa.condiciones ?? '',
  };
}

export const importeMano = (m: ManoDeObra) => redondear(m.personas * m.cantidad * m.precio);

export function totales(b: Borrador) {
  const materiales = redondear(b.materiales.reduce((s, r) => s + r.cantidad * r.precio, 0));
  const mano = redondear(CATEGORIAS.reduce((s, c) => s + importeMano(b.mano[c.clave]), 0));
  const viaticos = b.con_viaticos ? redondear(b.km * b.precio_km + b.comidas * b.precio_comida) : 0;
  const subtotal = redondear(materiales + mano + viaticos);
  const iva = redondear(subtotal * b.iva_pct / 100);
  return { materiales, mano, viaticos, subtotal, iva, total: redondear(subtotal + iva) };
}

/** Renglón tal cual se guarda en presupuesto_items */
export interface Item {
  tipo: 'material' | 'mano_obra' | 'viatico';
  descripcion: string;
  unidad: string;
  cantidad: number;
  precio_unitario: number;
  material_id: string | null;
  personas: number | null;
  orden: number;
}

const UNIDAD_POR: Record<Por, string> = { dia: 'día', hora: 'hora' };

/** Pasa el borrador a renglones para guardar. La mano de obra sin personas ni días no se guarda. */
export function aItems(b: Borrador): Item[] {
  const items: Omit<Item, 'orden'>[] = [
    ...b.materiales.map((r) => ({
      tipo: 'material' as const, descripcion: r.descripcion.trim(), unidad: r.unidad.trim() || 'unidad',
      cantidad: r.cantidad, precio_unitario: r.precio, material_id: r.material_id, personas: null,
    })),
    ...CATEGORIAS.filter((c) => b.mano[c.clave].personas > 0 || b.mano[c.clave].cantidad > 0).map((c) => {
      const m = b.mano[c.clave];
      return {
        tipo: 'mano_obra' as const, descripcion: c.nombre, unidad: UNIDAD_POR[m.por],
        cantidad: m.cantidad, precio_unitario: m.precio, material_id: null, personas: m.personas,
      };
    }),
    ...(b.con_viaticos ? [
      { tipo: 'viatico' as const, descripcion: 'Traslado', unidad: 'km', cantidad: b.km,
        precio_unitario: b.precio_km, material_id: null, personas: null },
      { tipo: 'viatico' as const, descripcion: 'Comidas', unidad: 'comida', cantidad: b.comidas,
        precio_unitario: b.precio_comida, material_id: null, personas: null },
    ] : []),
  ];
  return items.map((it, orden) => ({ ...it, orden }));
}

/** Datos del presupuesto (sin renglones) tal cual se guardan */
export function aFila(b: Borrador) {
  return {
    cliente_nombre: b.cliente_nombre.trim(),
    cliente_telefono: b.cliente_telefono.trim() || null,
    cliente_direccion: b.cliente_direccion.trim() || null,
    descripcion: b.descripcion.trim() || null,
    condiciones: b.condiciones.trim() || null,
    iva_pct: b.iva_pct,
    validez_dias: b.validez_dias,
  };
}

export type Fila = ReturnType<typeof aFila> & { fecha: string };

/** Arma el borrador desde lo guardado. Lo que falta (ej. una categoría sin usar) sale de Configuración. */
export function desdeGuardado(fila: Fila, items: Item[], empresa: Empresa): Borrador {
  const b = nuevoBorrador(empresa, fila.fecha);
  b.mano.oficial.personas = 0; // en uno guardado, solo lo que se guardó
  const ordenados = [...items].sort((x, y) => x.orden - y.orden);
  for (const it of ordenados) {
    if (it.tipo === 'material') {
      b.materiales.push({
        clave: nuevaClave(), material_id: it.material_id, descripcion: it.descripcion,
        unidad: it.unidad, cantidad: Number(it.cantidad), precio: Number(it.precio_unitario),
      });
    } else if (it.tipo === 'mano_obra') {
      const c = CATEGORIAS.find((x) => x.nombre === it.descripcion);
      if (!c) continue;
      b.mano[c.clave] = {
        personas: Number(it.personas ?? 1), cantidad: Number(it.cantidad),
        por: it.unidad === 'hora' ? 'hora' : 'dia', precio: Number(it.precio_unitario),
      };
    } else {
      b.con_viaticos = true;
      if (it.unidad === 'km') { b.km = Number(it.cantidad); b.precio_km = Number(it.precio_unitario); }
      else { b.comidas = Number(it.cantidad); b.precio_comida = Number(it.precio_unitario); }
    }
  }
  return {
    ...b,
    cliente_nombre: fila.cliente_nombre ?? '',
    cliente_telefono: fila.cliente_telefono ?? '',
    cliente_direccion: fila.cliente_direccion ?? '',
    descripcion: fila.descripcion ?? '',
    condiciones: fila.condiciones ?? '',
    iva_pct: Number(fila.iva_pct),
    validez_dias: Number(fila.validez_dias),
  };
}

/** ¿Vale la pena guardarlo? (para no gastar números en presupuestos que se abrieron y se dejaron vacíos) */
export const tieneAlgo = (b: Borrador) =>
  b.cliente_nombre.trim() !== '' || b.descripcion.trim() !== '' || b.materiales.length > 0;

/** Un precio que cambió desde que se hizo el presupuesto */
export interface Diferencia {
  nombre: string;
  antes: number;
  ahora: number;
  aplicar: (b: Borrador) => void;
}

type MaterialLista = { id: string; nombre: string; unidad: string; precio: number };

const normalizar = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ');
export const buscarEnLista = <M extends MaterialLista>(lista: M[], descripcion: string, unidad: string) =>
  lista.find((m) => normalizar(m.nombre) === normalizar(descripcion) && normalizar(m.unidad) === normalizar(unidad));

/** Precios del presupuesto que hoy son distintos en la lista de materiales o en Configuración. */
export function diferencias(b: Borrador, lista: MaterialLista[], tarifas: Tarifas): Diferencia[] {
  const out: Diferencia[] = [];
  b.materiales.forEach((r, i) => {
    const m = buscarEnLista(lista, r.descripcion, r.unidad);
    if (m && m.precio !== r.precio)
      out.push({ nombre: `${r.descripcion} (por ${r.unidad})`, antes: r.precio, ahora: m.precio,
        aplicar: (c) => { c.materiales[i].precio = m.precio; } });
  });
  for (const c of CATEGORIAS) {
    const m = b.mano[c.clave];
    const hoy = tarifas[campoTarifa(c.clave, m.por)];
    if (importeMano(m) > 0 && hoy !== m.precio)
      out.push({ nombre: `${c.nombre} (por ${UNIDAD_POR[m.por]})`, antes: m.precio, ahora: hoy,
        aplicar: (x) => { x.mano[c.clave].precio = hoy; } });
  }
  if (b.con_viaticos) {
    if (b.km > 0 && b.precio_km !== tarifas.precio_km)
      out.push({ nombre: 'Viático por km', antes: b.precio_km, ahora: tarifas.precio_km,
        aplicar: (x) => { x.precio_km = tarifas.precio_km; } });
    if (b.comidas > 0 && b.precio_comida !== tarifas.precio_comida)
      out.push({ nombre: 'Viático por comida', antes: b.precio_comida, ahora: tarifas.precio_comida,
        aplicar: (x) => { x.precio_comida = tarifas.precio_comida; } });
  }
  return out;
}

/** Copia del presupuesto con los precios de hoy y la fecha de hoy. El original no se toca. */
export function copiaConPreciosDeHoy(b: Borrador, difs: Diferencia[], hoy: string): Borrador {
  const copia: Borrador = structuredClone({ ...b, fecha: hoy });
  copia.materiales = copia.materiales.map((r) => ({ ...r, clave: nuevaClave() }));
  difs.forEach((d) => d.aplicar(copia));
  return copia;
}
