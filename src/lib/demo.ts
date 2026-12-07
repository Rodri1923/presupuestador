/**
 * Modo demo sin servidor: imita la parte de Supabase que usa la app, con los datos
 * guardados en el navegador. Así el link del portfolio funciona aunque el proyecto
 * de Supabase esté pausado, y cada visitante tiene su propia sanitaria de ejemplo.
 *
 * Solo implementa lo que la app usa (select/insert/update/delete con eq, order,
 * limit, single y maybeSingle; relaciones presupuesto_items(...); y las funciones
 * guardar_presupuesto y crear_demo). Si la app empieza a usar algo nuevo de
 * Supabase, hay que agregarlo acá.
 */

type Fila = Record<string, unknown>;
type Tabla = 'empresas' | 'miembros' | 'materiales' | 'presupuestos' | 'presupuesto_items';

export interface DatosDemo {
  creada: number;
  empresas: Fila[];
  miembros: Fila[];
  materiales: Fila[];
  presupuestos: Fila[];
  presupuesto_items: Fila[];
}

/** Dónde se guarda: en el navegador del visitante, o en memoria (tests) */
export interface Almacen { leer(): DatosDemo | null; guardar(d: DatosDemo): void; borrar(): void }

export const USUARIO_DEMO = '00000000-0000-4000-8000-000000000000';
const UN_DIA = 24 * 60 * 60 * 1000;

const id = () => crypto.randomUUID();
const dosDigitos = (n: number) => String(n).padStart(2, '0');
function haceDias(dias: number, hoy = new Date()): string {
  const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dias);
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

/** Misma sanitaria de ejemplo que arma la función crear_demo de la base (migraciones 0003 y 0005). */
export function datosDeEjemplo(hoy = new Date()): DatosDemo {
  const eid = id();
  const empresa: Fila = {
    id: eid, nombre: 'Sanitaria Ejemplo', rut: null, telefono: '099 123 456', email: null,
    direccion: 'Calle Falsa 123, Canelones', logo_url: null,
    oficial_dia: 3200, oficial_hora: 400, medio_oficial_dia: 2600, medio_oficial_hora: 325,
    peon_dia: 2000, peon_hora: 250, precio_km: 25, precio_comida: 450,
    iva_pct: 22, validez_dias: 15,
    condiciones: '50% al comenzar la obra y 50% al terminar. Los materiales los compra la empresa.',
    proximo_numero: 4,
  };
  // [nombre, unidad, precio, dónde se compra, hace cuántos días se actualizó]
  const lista: [string, string, number, string | null, number][] = [
    ['Caño PVC 110', 'tira', 1250, 'Barraca del Centro', 12],
    ['Caño PVC 50', 'tira', 520, 'Barraca del Centro', 12],
    ['Codo PVC 110 a 90°', 'unidad', 145, 'Barraca del Centro', 40],
    ['Caño termofusión 20 mm', 'tira', 310, 'Ferretería La Esquina', 5],
    ['Caño termofusión 20 mm', 'm', 80, 'Ferretería La Esquina', 5],
    ['Codo termofusión 20 mm', 'unidad', 22, 'Ferretería La Esquina', 130],
    ['Llave de paso 3/4', 'unidad', 690, null, 150],
    ['Pegamento para PVC', 'unidad', 320, null, 20],
    ['Cinta de teflón', 'rollo', 45, null, 200],
    ['Grifería monocomando', 'unidad', 4900, 'Sanitarios del Este', 60],
    ['Calefón 60 litros', 'unidad', 12500, 'Sanitarios del Este', 95],
    ['Portland', 'bolsa', 450, 'Barraca del Centro', 30],
  ];
  const materiales: Fila[] = lista.map(([nombre, unidad, precio, donde, dias]) => ({
    id: id(), empresa_id: eid, nombre, unidad, precio, donde_se_compra: donde, actualizado_en: haceDias(dias, hoy),
  }));
  const materialId = (nombre: string, unidad: string) =>
    (materiales.find((m) => m.nombre === nombre && m.unidad === unidad)?.id as string) ?? null;

  const presupuestos: Fila[] = [];
  const items: Fila[] = [];
  // [tipo, descripción, unidad, cantidad, precio, personas]
  type Renglon = [string, string, string, number, number, number | null];
  function presupuesto(numero: number, dias: number, datos: Fila, renglones: Renglon[]) {
    const pid = id();
    presupuestos.push({
      id: pid, empresa_id: eid, numero, fecha: haceDias(dias, hoy), cliente_telefono: null, copia_de: null,
      validez_dias: 15, ...datos,
    });
    renglones.forEach(([tipo, descripcion, unidad, cantidad, precio_unitario, personas], orden) => items.push({
      id: id(), presupuesto_id: pid, tipo, descripcion, unidad, cantidad, precio_unitario, personas, orden,
      material_id: tipo === 'material' ? materialId(descripcion, unidad) : null,
    }));
  }
  presupuesto(1, 40, {
    cliente_nombre: 'Colegio San José', cliente_direccion: 'Br. Artigas 1180',
    descripcion: 'Destape y cambio de cámara de inspección', condiciones: 'Contado al terminar el trabajo.', iva_pct: 22,
  }, [
    ['material', 'Caño PVC 110', 'tira', 2, 1150, null],
    ['material', 'Codo PVC 110 a 90°', 'unidad', 2, 145, null],
    ['material', 'Portland', 'bolsa', 2, 450, null],
    ['mano_obra', 'Oficial', 'día', 1, 3200, 1],
    ['mano_obra', 'Peón', 'día', 1, 1800, 1],
  ]);
  presupuesto(2, 12, {
    cliente_nombre: 'Laura Fernández', cliente_telefono: '098 765 432', cliente_direccion: 'Av. Italia 3421, apto 2',
    descripcion: 'Reforma de baño', iva_pct: 22,
    condiciones: '50% al comenzar la obra y 50% al terminar. No incluye albañilería ni revestimientos.',
  }, [
    ['material', 'Caño termofusión 20 mm', 'tira', 6, 310, null],
    ['material', 'Codo termofusión 20 mm', 'unidad', 12, 22, null],
    ['material', 'Llave de paso 3/4', 'unidad', 2, 690, null],
    ['material', 'Grifería monocomando', 'unidad', 1, 4900, null],
    ['material', 'Cinta de teflón', 'rollo', 2, 45, null],
    ['mano_obra', 'Oficial', 'día', 4, 3200, 1],
    ['mano_obra', 'Medio oficial', 'día', 4, 2600, 1],
    ['viatico', 'Traslado', 'km', 40, 25, null],
    ['viatico', 'Comidas', 'comida', 4, 450, null],
  ]);
  presupuesto(3, 2, {
    cliente_nombre: 'Martín Suárez', cliente_direccion: 'Rivera 2456', descripcion: 'Instalación de calefón',
    condiciones: null, iva_pct: 0, validez_dias: 10,
  }, [
    ['material', 'Calefón 60 litros', 'unidad', 1, 12500, null],
    ['material', 'Llave de paso 3/4', 'unidad', 2, 690, null],
    ['material', 'Caño termofusión 20 mm', 'm', 3, 80, null],
    ['mano_obra', 'Oficial', 'hora', 5, 400, 1],
  ]);

  return {
    creada: hoy.getTime(),
    empresas: [empresa],
    miembros: [{ empresa_id: eid, user_id: USUARIO_DEMO, rol: 'dueno' }],
    materiales,
    presupuestos,
    presupuesto_items: items,
  };
}

// ——— Consultas ———

/** "id, numero, presupuesto_items(cantidad, precio)" → ['id', 'numero', 'presupuesto_items(cantidad, precio)'] */
function partirColumnas(texto: string): string[] {
  const partes: string[] = [];
  let nivel = 0;
  let actual = '';
  for (const c of texto) {
    if (c === '(') nivel++;
    if (c === ')') nivel--;
    if (c === ',' && nivel === 0) { partes.push(actual.trim()); actual = ''; } else actual += c;
  }
  if (actual.trim()) partes.push(actual.trim());
  return partes;
}

class Consulta implements PromiseLike<{ data: unknown; error: Error | null }> {
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private columnas: string | null = null;
  private datos: Fila = {};
  private filtros: [string, unknown][] = [];
  private orden: { columna: string; asc: boolean } | null = null;
  private limite: number | null = null;
  private forma: 'lista' | 'una' | 'una-o-ninguna' = 'lista';

  private base: BaseDemo;
  private tabla: Tabla;

  constructor(base: BaseDemo, tabla: Tabla) {
    this.base = base;
    this.tabla = tabla;
  }

  select(columnas = '*') { this.columnas = columnas; return this; }
  insert(datos: Fila) { this.op = 'insert'; this.datos = datos; return this; }
  update(datos: Fila) { this.op = 'update'; this.datos = datos; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(columna: string, valor: unknown) { this.filtros.push([columna, valor]); return this; }
  order(columna: string, o?: { ascending?: boolean }) { this.orden = { columna, asc: o?.ascending ?? true }; return this; }
  limit(n: number) { this.limite = n; return this; }
  single() { this.forma = 'una'; return this; }
  maybeSingle() { this.forma = 'una-o-ninguna'; return this; }

  then<A = { data: unknown; error: Error | null }, B = never>(
    ok?: ((r: { data: unknown; error: Error | null }) => A | PromiseLike<A>) | null,
    mal?: ((e: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    let resultado: { data: unknown; error: Error | null };
    try { resultado = { data: this.ejecutar(), error: null }; } catch (e) { resultado = { data: null, error: e as Error }; }
    return Promise.resolve(resultado).then(ok, mal);
  }

  private ejecutar(): unknown {
    const d = this.base.datos();
    const filas = d[this.tabla];
    const cumple = (f: Fila) => this.filtros.every(([k, v]) => f[k] === v);
    let afectadas: Fila[];

    if (this.op === 'insert') {
      const nueva = this.base.completar(this.tabla, { ...this.datos }, d);
      filas.push(nueva);
      afectadas = [nueva];
    } else if (this.op === 'update') {
      afectadas = filas.filter(cumple);
      afectadas.forEach((f) => Object.assign(f, this.datos));
    } else if (this.op === 'delete') {
      afectadas = filas.filter(cumple);
      d[this.tabla] = filas.filter((f) => !cumple(f));
      if (this.tabla === 'materiales') { // como en la base: el renglón queda, sin vínculo
        const borrados = new Set(afectadas.map((f) => f.id));
        d.presupuesto_items.forEach((i) => { if (borrados.has(i.material_id)) i.material_id = null; });
      }
    } else {
      afectadas = filas.filter(cumple);
    }
    if (this.op !== 'select') this.base.guardar(d);
    if (this.op !== 'select' && this.columnas === null) return null;

    if (this.orden) {
      const { columna, asc } = this.orden;
      afectadas = [...afectadas].sort((a, b) => ((a[columna] as number) - (b[columna] as number)) * (asc ? 1 : -1));
    }
    if (this.limite !== null) afectadas = afectadas.slice(0, this.limite);
    const salida = afectadas.map((f) => this.recortar(f, d));

    if (this.forma === 'lista') return salida;
    if (salida.length === 1) return salida[0];
    if (salida.length === 0 && this.forma === 'una-o-ninguna') return null;
    throw new Error('JSON object requested, multiple (or no) rows returned');
  }

  /** Solo las columnas pedidas, con las relaciones del tipo presupuesto_items(...) */
  private recortar(fila: Fila, d: DatosDemo): Fila {
    if (!this.columnas || this.columnas === '*') return structuredClone(fila);
    const out: Fila = {};
    for (const col of partirColumnas(this.columnas)) {
      const rel = col.match(/^(\w+)\((.*)\)$/);
      if (rel) {
        const [, tabla, sub] = rel;
        const subCols = partirColumnas(sub);
        out[tabla] = d[tabla as Tabla].filter((h) => h.presupuesto_id === fila.id)
          .map((h) => Object.fromEntries(subCols.map((c) => [c, h[c] ?? null])));
      } else out[col] = fila[col] ?? null;
    }
    return structuredClone(out);
  }
}

class BaseDemo {
  private actuales: DatosDemo | null = null;

  private almacen: Almacen;
  private ahora: () => Date;

  constructor(almacen: Almacen, ahora: () => Date) {
    this.almacen = almacen;
    this.ahora = ahora;
  }

  /** Los datos actuales; si no hay o tienen más de un día, arranca de nuevo con los de ejemplo */
  datos(): DatosDemo {
    this.actuales ??= this.almacen.leer();
    if (!this.actuales || this.ahora().getTime() - this.actuales.creada >= UN_DIA) {
      this.actuales = datosDeEjemplo(this.ahora());
      this.almacen.guardar(this.actuales);
    }
    return this.actuales;
  }
  guardar(d: DatosDemo) {
    this.actuales = d;
    this.almacen.guardar(d);
  }

  /** Lo que en la base hacen los default y el disparador de numeración */
  completar(tabla: Tabla, fila: Fila, d: DatosDemo): Fila {
    fila.id ??= id();
    if (tabla === 'presupuestos') {
      const empresa = d.empresas.find((e) => e.id === fila.empresa_id);
      if (!empresa) throw new Error('Empresa no encontrada');
      fila.numero = empresa.proximo_numero;
      empresa.proximo_numero = (empresa.proximo_numero as number) + 1;
      Object.assign(fila, {
        cliente_nombre: '', cliente_telefono: null, cliente_direccion: null, descripcion: null,
        condiciones: null, iva_pct: 22, validez_dias: 15, copia_de: null, ...fila,
      });
    }
    if (tabla === 'materiales') fila.donde_se_compra ??= null;
    return fila;
  }

  rpc(funcion: string, args: Fila = {}): { data: unknown; error: Error | null } {
    const d = this.datos();
    if (funcion === 'crear_demo') return { data: d.empresas[0].id, error: null };
    if (funcion === 'guardar_presupuesto') {
      const p = d.presupuestos.find((x) => x.id === args.p_id);
      if (!p) return { data: null, error: new Error('Presupuesto no encontrado') };
      Object.assign(p, args.p_datos);
      d.presupuesto_items = d.presupuesto_items.filter((i) => i.presupuesto_id !== p.id);
      for (const it of args.p_items as Fila[])
        d.presupuesto_items.push({
          ...it, id: id(), presupuesto_id: p.id,
          material_id: d.materiales.some((m) => m.id === it.material_id) ? it.material_id : null,
        });
      this.guardar(d);
      return { data: null, error: null };
    }
    return { data: null, error: new Error('Eso no se puede hacer en la demo.') };
  }
}

const SESION = {
  access_token: 'demo', refresh_token: 'demo', token_type: 'bearer', expires_in: 0, expires_at: 0,
  user: { id: USUARIO_DEMO, is_anonymous: true, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
};

/**
 * Cliente con la misma forma que el de Supabase (la parte que usa la app).
 * `alSalir` se llama con "Salir": la app vuelve al login normal.
 */
export function crearClienteDemo(almacen: Almacen, alSalir: () => void, ahora = () => new Date()) {
  const base = new BaseDemo(almacen, ahora);
  const noEnDemo = async () => ({ data: null, error: new Error('Eso no se puede hacer en la demo.') });
  return {
    from: (tabla: Tabla) => new Consulta(base, tabla),
    rpc: async (funcion: string, args?: Fila) => base.rpc(funcion, args),
    auth: {
      getSession: async () => ({ data: { session: SESION }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => { alSalir(); return { error: null }; },
      signInAnonymously: async () => ({ data: { session: SESION, user: SESION.user }, error: null }),
      signInWithPassword: noEnDemo,
      resetPasswordForEmail: noEnDemo,
      updateUser: noEnDemo,
    },
  };
}

/** Datos en memoria (para los tests) */
export function almacenEnMemoria(): Almacen {
  let d: DatosDemo | null = null;
  return { leer: () => (d ? structuredClone(d) : null), guardar: (x) => { d = structuredClone(x); }, borrar: () => { d = null; } };
}

const CLAVE_DATOS = 'presupuestador-demo-datos';

/** Datos en el navegador del visitante (sobreviven a recargar la página) */
export function almacenEnNavegador(): Almacen {
  return {
    leer: () => {
      try { return JSON.parse(localStorage.getItem(CLAVE_DATOS) ?? 'null'); } catch { return null; }
    },
    guardar: (d) => { try { localStorage.setItem(CLAVE_DATOS, JSON.stringify(d)); } catch { /* sin espacio: sigue en memoria esta vez */ } },
    borrar: () => { try { localStorage.removeItem(CLAVE_DATOS); } catch { /* nada que borrar */ } },
  };
}
