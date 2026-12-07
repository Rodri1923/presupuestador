import { useCallback, useEffect, useRef, useState } from 'react';
import HojaPresupuesto from '../componentes/HojaPresupuesto';
import BuscarMaterial from '../componentes/BuscarMaterial';
import CampoNumero from '../componentes/CampoNumero';
import NumeroEnLinea, { Cantidad } from '../componentes/NumeroEnLinea';
import PreguntaPrecio, { type Pregunta } from '../componentes/PreguntaPrecio';
import { cargarEmpresa, guardarTarifa, type Empresa } from '../lib/empresa';
import { UNIDADES, actualizarMaterial, crearMaterial, listarMateriales, ordenarMateriales, type Material } from '../lib/materiales';
import {
  CATEGORIAS, aFila, aItems, buscarEnLista, campoTarifa, copiaConPreciosDeHoy, desdeGuardado, diferencias,
  importeMano, nuevaClave, nuevoBorrador, tieneAlgo, totales,
  type Borrador, type ClaveCategoria, type Diferencia, type Por,
} from '../lib/cuentas';
import { cargarPresupuesto, crearPresupuesto, formatearNumero, guardarPresupuesto } from '../lib/presupuestos';
import { fechaLocal, formatearFecha } from '../lib/fechas';
import { formatearPesos } from '../lib/numeros';
import { mensajeDeError } from '../lib/errores';
import { armarHoja, nombreArchivo } from '../lib/hoja';
import { iniciales } from '../lib/iniciales';
import { bajarArchivo } from '../lib/descargar';

/** Cómo se abre: uno guardado, uno nuevo, o la copia con precios de hoy de otro */
export type Apertura = { id: string } | { nuevo: true } | { copia: Borrador; copiaDe: string };

const PASOS = ['Cliente', 'Materiales', 'Mano de obra', 'Viáticos', 'Condiciones'];
const PREGUNTAS = [
  '¿Para quién es el presupuesto?',
  '¿Qué materiales lleva?',
  '¿Quién trabaja y cuánto tiempo?',
  '¿Hay viáticos?',
  'Últimos detalles',
];
const AYUDAS = [
  'Con el nombre alcanza. Lo demás es opcional.',
  'Escribí y elegilo de la lista. Si cambiás un precio, te pregunta si es para siempre o solo para este presupuesto.',
  'Elegí si se cobra por día o por hora. Podés escribir los números o usar − y +.',
  'Si el trabajo es cerca, dejá “No hay viáticos” y seguí.',
  'Vienen cargados desde Configuración. Cambialos solo si este trabajo es distinto.',
];

type Estado = 'sin-cambios' | 'guardando' | 'guardado' | 'error';

/** Foto de lo que se guarda, para no guardar dos veces lo mismo */
const foto = (b: Borrador) => JSON.stringify([aFila(b), aItems(b)]);

interface Props {
  empresaId: string;
  apertura: Apertura;
  alVolver: () => void;
  alAbrirCopia: (copia: Borrador, copiaDe: string) => void;
}

export default function ArmarPresupuesto({ empresaId, apertura, alVolver, alAbrirCopia }: Props) {
  const [empresa, setEmpresa] = useState<Empresa>();
  const [lista, setLista] = useState<Material[]>([]);
  const [b, setB] = useState<Borrador>();
  const [numero, setNumero] = useState<number>();
  const [errorCarga, setErrorCarga] = useState('');
  const [paso, setPaso] = useState(0);
  const [verHoja, setVerHoja] = useState(apertura && 'id' in apertura); // en celular, uno guardado abre en la hoja
  const [estado, setEstado] = useState<Estado>('sin-cambios');
  const [errorGuardar, setErrorGuardar] = useState('');
  const [pregunta, setPregunta] = useState<Pregunta>();
  const [aviso, setAviso] = useState('');
  const [comparando, setComparando] = useState<Diferencia[]>();

  const idRef = useRef<string | null>('id' in apertura ? apertura.id : null);
  const copiaDe = 'copiaDe' in apertura ? apertura.copiaDe : undefined;
  const guardadoRef = useRef('');
  const numeroRef = useRef<number>(undefined); // para descargar justo después de guardar, sin esperar a React
  const cola = useRef<Promise<boolean>>(Promise.resolve(true));

  useEffect(() => {
    const id = 'id' in apertura ? apertura.id : null;
    Promise.all([cargarEmpresa(empresaId), listarMateriales(empresaId), id ? cargarPresupuesto(id) : null])
      .then(([e, l, g]) => {
        setEmpresa(e);
        setLista(l);
        let inicial: Borrador;
        if (g) {
          inicial = desdeGuardado(g.fila, g.items, e);
          setNumero(g.numero);
          numeroRef.current = g.numero;
          guardadoRef.current = foto(inicial);
        } else if ('copia' in apertura) inicial = apertura.copia;
        else inicial = nuevoBorrador(e, fechaLocal());
        setB(inicial);
      })
      .catch((err) => setErrorCarga(mensajeDeError(err)));
  }, [apertura, empresaId]); // cada apertura monta la pantalla de nuevo (key), así que corre una vez

  /** Guarda si hay algo nuevo. Va en fila: nunca dos guardados a la vez (si no, se crearían dos números). */
  const guardar = useCallback((borrador: Borrador): Promise<boolean> => {
    cola.current = cola.current.then(async () => {
      const ahora = foto(borrador);
      if (ahora === guardadoRef.current) return true;
      if (!idRef.current && !tieneAlgo(borrador)) return true; // vacío: no gasta un número
      setEstado('guardando');
      try {
        if (!idRef.current) {
          const nuevo = await crearPresupuesto(empresaId, copiaDe);
          idRef.current = nuevo.id;
          numeroRef.current = nuevo.numero;
          setNumero(nuevo.numero);
        }
        await guardarPresupuesto(idRef.current, borrador);
        guardadoRef.current = ahora;
        setEstado('guardado');
        setErrorGuardar('');
        return true;
      } catch (err) {
        setEstado('error');
        setErrorGuardar(mensajeDeError(err));
        return false;
      }
    });
    return cola.current;
  }, [empresaId, copiaDe]);

  // Se guarda solo, un ratito después del último cambio
  useEffect(() => {
    if (!b) return;
    const t = setTimeout(() => guardar(b), 700);
    return () => clearTimeout(t);
  }, [b, guardar]);

  // Avisos chicos que se van solos
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(''), 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  const [salirIgual, setSalirIgual] = useState(false);
  async function volver() {
    if (b && !(await guardar(b)) && !salirIgual) {
      setSalirIgual(true); // la segunda vez sale aunque no se haya podido guardar
      return;
    }
    alVolver();
  }

  const [descargando, setDescargando] = useState<'PDF' | 'Word'>();
  const [errorDescarga, setErrorDescarga] = useState('');
  async function descargar(tipo: 'PDF' | 'Word') {
    if (!b || !empresa) return;
    setDescargando(tipo);
    setErrorDescarga('');
    try {
      // Primero se guarda, así sale con su número
      if (!(await guardar(b))) {
        setErrorDescarga('No se pudo guardar, así que todavía no se puede descargar. Revisá la conexión.');
        return;
      }
      const hoja = armarHoja(b, empresa, numeroRef.current);
      const archivo = tipo === 'PDF'
        ? await (await import('../lib/pdf')).crearPdf(hoja, iniciales(empresa.nombre))
        : await (await import('../lib/word')).crearWord(hoja);
      bajarArchivo(archivo, `${nombreArchivo(hoja)}.${tipo === 'PDF' ? 'pdf' : 'docx'}`);
    } catch {
      setErrorDescarga(`No se pudo armar el ${tipo}. Probá de nuevo.`);
    } finally {
      setDescargando(undefined);
    }
  }

  if (errorCarga) return <main className="centrado"><div className="aviso error">{errorCarga}</div></main>;
  if (!b || !empresa) return <main className="centrado"><p className="subtitulo">Cargando…</p></main>;

  /** Cambia el borrador sobre una copia (nunca se toca el estado directamente) */
  const cambiar = (fn: (c: Borrador) => void) => setB((prev) => {
    if (!prev) return prev;
    const c = structuredClone(prev);
    fn(c);
    return c;
  });
  const irAPaso = (i: number) => {
    setPaso(i);
    setAviso(''); // los avisos son del paso en que se estaba
    window.scrollTo({ top: 0 });
  };
  const enfocar = (id: string) => setTimeout(() => document.getElementById(id)?.focus(), 0);
  const t = totales(b);
  const hoy = fechaLocal();

  // ——— Precios: "¿Guardar este precio?" ———

  function precioMaterial(clave: string, precio: number) {
    const r = b!.materiales.find((x) => x.clave === clave);
    if (!r) return;
    cambiar((c) => { c.materiales.find((x) => x.clave === clave)!.precio = precio; });
    const enLista = buscarEnLista(lista, r.descripcion, r.unidad);
    if (enLista ? enLista.precio === precio : precio === 0) return;
    setPregunta({
      nombre: `${r.descripcion} (por ${r.unidad})`, antes: enLista?.precio ?? null, ahora: precio,
      paraSiempre: async () => {
        const m = enLista
          ? await actualizarMaterial(enLista, { ...enLista, precio })
          : await crearMaterial(empresaId, { nombre: r.descripcion, unidad: r.unidad, precio, donde_se_compra: null });
        setLista((l) => ordenarMateriales([...l.filter((x) => x.id !== m.id), m]));
        cambiar((c) => {
          const x = c.materiales.find((y) => y.clave === clave);
          if (x) x.material_id = m.id;
        });
      },
    });
  }

  function precioTarifa(campo: Parameters<typeof guardarTarifa>[1], nombre: string, precio: number, poner: (c: Borrador) => void) {
    cambiar(poner);
    if (empresa![campo] === precio) return;
    setPregunta({
      nombre, antes: empresa![campo], ahora: precio,
      paraSiempre: async () => {
        await guardarTarifa(empresaId, campo, precio);
        setEmpresa((e) => (e ? { ...e, [campo]: precio } : e));
      },
    });
  }

  // ——— Materiales ———

  function agregarDeLista(m: Material) {
    const ya = b!.materiales.find((r) => buscarEnLista([m], r.descripcion, r.unidad));
    if (ya) {
      cambiar((c) => { c.materiales.find((r) => r.clave === ya.clave)!.cantidad += 1; });
      setAviso(`Ya estaba: ahora son ${(ya.cantidad + 1).toLocaleString('es-UY')} de «${m.nombre}».`);
      return;
    }
    cambiar((c) => {
      c.materiales.push({ clave: nuevaClave(), material_id: m.id, descripcion: m.nombre, unidad: m.unidad, cantidad: 1, precio: m.precio });
    });
  }

  function agregarNuevo(nombre: string) {
    if (!nombre) return;
    const clave = nuevaClave();
    cambiar((c) => {
      c.materiales.push({ clave, material_id: null, descripcion: nombre, unidad: 'unidad', cantidad: 1, precio: 0 });
    });
    enfocar(`precio-${clave}`);
  }

  function cambiarUnidad(clave: string, texto: string) {
    const r = b!.materiales.find((x) => x.clave === clave);
    const unidad = texto.trim().replace(/\s+/g, ' ') || 'unidad';
    if (!r || unidad === r.unidad) return;
    const enLista = buscarEnLista(lista, r.descripcion, unidad);
    cambiar((c) => {
      const x = c.materiales.find((y) => y.clave === clave)!;
      x.unidad = unidad;
      x.material_id = enLista?.id ?? null;
      x.precio = enLista?.precio ?? 0;
    });
    if (enLista) setAviso(`Precio por ${unidad}: $ ${formatearPesos(enLista.precio)}`);
    else {
      setAviso(`No hay precio por ${unidad} en la lista. Escribilo.`);
      enfocar(`precio-${clave}`);
    }
  }

  // ——— Pasos ———

  const texto = (k: 'cliente_nombre' | 'cliente_telefono' | 'cliente_direccion' | 'descripcion') => ({
    id: k, value: b[k],
    onChange: (e: { target: { value: string } }) => cambiar((c) => { c[k] = e.target.value; }),
  });

  const descargas = (
    <div className="descargas">
      <div className="botones-descarga">
        <button type="button" className="boton secundario" disabled={!!descargando || !tieneAlgo(b)}
          onClick={() => descargar('Word')}>{descargando === 'Word' ? 'Armando…' : 'Descargar Word'}</button>
        <button type="button" className="boton" disabled={!!descargando || !tieneAlgo(b)}
          onClick={() => descargar('PDF')}>{descargando === 'PDF' ? 'Armando…' : 'Descargar PDF'}</button>
      </div>
      {!tieneAlgo(b) && <p className="ayuda">Cargá el nombre del cliente o algún material para poder descargarlo.</p>}
      {errorDescarga && <div className="aviso error" role="alert">{errorDescarga}</div>}
    </div>
  );

  let contenido;
  if (paso === 0) contenido = (
    <>
      <div className="campo">
        <label htmlFor="cliente_nombre">Nombre del cliente</label>
        <input {...texto('cliente_nombre')} placeholder="Ej.: Laura Fernández" autoComplete="off" />
      </div>
      <div className="campo">
        <label htmlFor="descripcion">Trabajo a realizar <span className="opcional">(opcional)</span></label>
        <input {...texto('descripcion')} placeholder="Ej.: Reforma de baño" />
      </div>
      <div className="grilla">
        <div className="campo">
          <label htmlFor="cliente_telefono">Teléfono <span className="opcional">(opcional)</span></label>
          <input {...texto('cliente_telefono')} type="tel" />
        </div>
        <div className="campo">
          <label htmlFor="cliente_direccion">Dirección de la obra <span className="opcional">(opcional)</span></label>
          <input {...texto('cliente_direccion')} />
        </div>
      </div>
    </>
  );
  else if (paso === 1) contenido = (
    <>
      <BuscarMaterial lista={lista} alElegir={agregarDeLista} alAgregarNuevo={agregarNuevo} />
      {b.materiales.length === 0 ? (
        <p className="ayuda vacia">Todavía no agregaste materiales.</p>
      ) : (
        <ul className="renglones">
          {b.materiales.map((r) => (
            <li key={r.clave} className="renglon">
              <div className="renglon-arriba">
                <strong>{r.descripcion}</strong>
                <button type="button" className="quitar" aria-label={`Quitar ${r.descripcion}`}
                  onClick={() => cambiar((c) => { c.materiales = c.materiales.filter((x) => x.clave !== r.clave); })}>×</button>
              </div>
              <div className="renglon-abajo">
                <span className="precio-por">
                  $ <NumeroEnLinea id={`precio-${r.clave}`} etiqueta={`Precio de ${r.descripcion}`} valor={r.precio} importe
                    className="precio" alConfirmar={(n) => precioMaterial(r.clave, n)} />
                  {' por '}
                  <input key={r.unidad} className="unidad" list="unidades-armar" defaultValue={r.unidad}
                    aria-label={`Unidad de ${r.descripcion}`} onFocus={(e) => e.target.select()}
                    onBlur={(e) => cambiarUnidad(r.clave, e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                </span>
                <Cantidad etiqueta={`Cantidad de ${r.descripcion}`} valor={r.cantidad}
                  alCambiar={(n) => cambiar((c) => { c.materiales.find((x) => x.clave === r.clave)!.cantidad = n; })} />
                <strong className="importe">$ {formatearPesos(r.cantidad * r.precio)}</strong>
              </div>
            </li>
          ))}
        </ul>
      )}
      <datalist id="unidades-armar">{UNIDADES.map((u) => <option key={u} value={u} />)}</datalist>
      <div className="subtotal-paso"><span>Total materiales</span><strong>$ {formatearPesos(t.materiales)}</strong></div>
    </>
  );
  else if (paso === 2) contenido = (
    <>
      {CATEGORIAS.map(({ clave, nombre }) => {
        const m = b.mano[clave];
        const ponerPor = (por: Por) => cambiar((c) => {
          c.mano[clave].por = por;
          c.mano[clave].precio = empresa[campoTarifa(clave, por)];
        });
        const poner = (k: 'personas' | 'cantidad') => (n: number) => cambiar((c) => { c.mano[clave][k] = n; });
        return (
          <section key={clave} className="categoria-mano">
            <div className="categoria-arriba">
              <h3>{nombre}</h3>
              <strong className="importe">$ {formatearPesos(importeMano(m))}</strong>
            </div>
            <Segmentos etiqueta={`${nombre}: cómo se cobra`} opciones={[['dia', 'Por día'], ['hora', 'Por hora']]}
              valor={m.por} alElegir={ponerPor} />
            <p className="precio-por">
              $ <NumeroEnLinea etiqueta={`Precio de ${nombre}`} valor={m.precio} importe className="precio"
                alConfirmar={(n) => precioTarifa(campoTarifa(clave, m.por), `${nombre} (por ${m.por === 'dia' ? 'día' : 'hora'})`,
                  n, (c) => { c.mano[clave as ClaveCategoria].precio = n; })} />
              {` por ${m.por === 'dia' ? 'día' : 'hora'}, por persona`}
            </p>
            <div className="par">
              <div><span className="etiqueta">Personas</span>
                <Cantidad etiqueta={`${nombre}: personas`} valor={m.personas} alCambiar={poner('personas')} /></div>
              <div><span className="etiqueta">{m.por === 'dia' ? 'Días' : 'Horas'}</span>
                <Cantidad etiqueta={`${nombre}: ${m.por === 'dia' ? 'días' : 'horas'}`} valor={m.cantidad}
                  alCambiar={poner('cantidad')} /></div>
            </div>
          </section>
        );
      })}
      <div className="subtotal-paso"><span>Total mano de obra</span><strong>$ {formatearPesos(t.mano)}</strong></div>
    </>
  );
  else if (paso === 3) contenido = (
    <>
      <Segmentos etiqueta="Viáticos" opciones={[['no', 'No hay viáticos'], ['si', 'Sí, agregar']]}
        valor={b.con_viaticos ? 'si' : 'no'} alElegir={(v) => cambiar((c) => { c.con_viaticos = v === 'si'; })} />
      {b.con_viaticos && (
        <>
          <section className="categoria-mano">
            <h3>Kilómetros</h3>
            <p className="ayuda">Ida y vuelta, sumando todos los viajes.</p>
            <div className="par">
              <Cantidad etiqueta="Kilómetros" valor={b.km} alCambiar={(n) => cambiar((c) => { c.km = n; })} />
              <span className="precio-por">× $ <NumeroEnLinea etiqueta="Precio por km" valor={b.precio_km} importe className="precio"
                alConfirmar={(n) => precioTarifa('precio_km', 'Viático por km', n, (c) => { c.precio_km = n; })} /> por km</span>
            </div>
          </section>
          <section className="categoria-mano">
            <h3>Comidas</h3>
            <div className="par">
              <Cantidad etiqueta="Comidas" valor={b.comidas} alCambiar={(n) => cambiar((c) => { c.comidas = n; })} />
              <span className="precio-por">× $ <NumeroEnLinea etiqueta="Precio por comida" valor={b.precio_comida} importe
                className="precio" alConfirmar={(n) => precioTarifa('precio_comida', 'Viático por comida', n,
                  (c) => { c.precio_comida = n; })} /> cada una</span>
            </div>
          </section>
        </>
      )}
      <div className="subtotal-paso"><span>Total viáticos</span><strong>$ {formatearPesos(t.viaticos)}</strong></div>
    </>
  );
  else contenido = (
    <>
      <span className="etiqueta">IVA</span>
      <Segmentos etiqueta="IVA" opciones={[['sin', 'Sin IVA'], ['con', `Con IVA (${empresa.iva_pct.toLocaleString('es-UY')} %)`]]}
        valor={b.iva_pct > 0 ? 'con' : 'sin'}
        alElegir={(v) => cambiar((c) => { c.iva_pct = v === 'con' ? empresa.iva_pct : 0; })} />
      <CampoNumero id="validez" etiqueta="Validez del presupuesto" sufijo="días" valor={b.validez_dias}
        alCambiar={(n) => { if (n !== null && Number.isInteger(n) && n >= 0) cambiar((c) => { c.validez_dias = n; }); }} />
      <div className="campo">
        <label htmlFor="condiciones">Condiciones <span className="opcional">(opcional)</span></label>
        <textarea id="condiciones" rows={4} value={b.condiciones}
          onChange={(e) => cambiar((c) => { c.condiciones = e.target.value; })} />
      </div>
      <div className="gran-total"><span>Total del presupuesto</span><strong>$ {formatearPesos(t.total)}</strong></div>
      {descargas}
    </>
  );

  // Uno viejo con precios que hoy son otros: se ofrece una copia con los de hoy
  const difs = b.fecha < hoy && numero ? diferencias(b, lista, empresa) : [];

  const textoEstado = {
    'sin-cambios': 'Se guarda solo',
    guardando: 'Guardando…',
    guardado: 'Guardado',
    error: 'Sin guardar',
  }[estado];

  return (
    <main className="armar-pagina">
      <header className="barra">
        <button type="button" className="volver" onClick={volver} aria-label="Volver a Presupuestos">
          ←<span className="solo-compu"> Presupuestos</span>
        </button>
        <div className="barra-titulo">
          <h1>{numero ? <><span className="solo-compu">Presupuesto </span>N° {formatearNumero(numero)}</> : 'Presupuesto nuevo'}</h1>
          <span className="subtitulo-barra suave">
            {[b.cliente_nombre.trim(), b.descripcion.trim()].filter(Boolean).join(' · ')}
          </span>
        </div>
        <span className={'estado-guardado ' + estado} role="status">{textoEstado}</span>
      </header>

      <div className="pestanas" role="tablist">
        <button type="button" role="tab" aria-selected={!verHoja} onClick={() => setVerHoja(false)}>Armar</button>
        <button type="button" role="tab" aria-selected={verHoja} onClick={() => setVerHoja(true)}>Ver presupuesto</button>
      </div>

      {(errorGuardar || salirIgual) && (
        <div className="aviso error franja-error" role="alert">
          No se pudo guardar: {errorGuardar}{' '}
          <button type="button" className="enlace-chico" onClick={() => guardar(b)}>Probar de nuevo</button>
          {salirIgual && ' · Si salís ahora se pierden los últimos cambios. Tocá “← Presupuestos” otra vez para salir igual.'}
        </div>
      )}

      <div className={'armar' + (verHoja ? ' viendo-hoja' : '')}>
        <section className="armar-izquierda" aria-label="Armar el presupuesto">
          <div className="armar-contenido">
            <nav className="pasos" aria-label="Pasos">
              {PASOS.map((nombre, i) => (
                <button key={nombre} type="button" onClick={() => irAPaso(i)}
                  className={'paso' + (i < paso ? ' hecho' : i === paso ? ' actual' : '')}
                  aria-current={i === paso ? 'step' : undefined} aria-label={`Paso ${i + 1}: ${nombre}`}>{i + 1}</button>
              ))}
              <span className="nombre-paso">{PASOS[paso]}</span>
            </nav>

            {difs.length > 0 && (
              <div className="aviso naranja franja-precios">
                <span>Hay precios distintos desde que se hizo ({formatearFecha(b.fecha)}).</span>
                <button type="button" className="boton secundario" onClick={() => setComparando(difs)}>Ver precios de hoy</button>
              </div>
            )}

            <h2 className="pregunta">{PREGUNTAS[paso]}</h2>
            <p className="ayuda">{AYUDAS[paso]}</p>
            {aviso && <div className="aviso ok" role="status">{aviso}</div>}
            {contenido}
          </div>
          <div className="pie-pasos">
            {paso > 0 && <button type="button" className="boton secundario" onClick={() => irAPaso(paso - 1)}>← Atrás</button>}
            {paso < PASOS.length - 1
              ? <button type="button" className="boton" onClick={() => irAPaso(paso + 1)}>
                  Siguiente<span className="solo-compu">: {PASOS[paso + 1]}</span> →
                </button>
              : <button type="button" className="boton" onClick={volver}>Listo, volver a Inicio</button>}
          </div>
        </section>

        <section className="armar-derecha" aria-label="Vista previa">
          {descargas}
          <p className="etiqueta-hoja">Vista previa · así sale el PDF</p>
          <HojaPresupuesto b={b} empresa={empresa} numero={numero} />
        </section>
      </div>

      {pregunta && <PreguntaPrecio pregunta={pregunta} alCerrar={(texto) => { setPregunta(undefined); setAviso(texto); }} />}
      {comparando && (
        <CompararPrecios difs={comparando} b={b} alCancelar={() => setComparando(undefined)}
          alCrear={async (copia) => {
            if (await guardar(b)) alAbrirCopia(copia, idRef.current!);
          }} hoy={hoy} />
      )}
    </main>
  );
}

function Segmentos<T extends string>({ etiqueta, opciones, valor, alElegir }:
  { etiqueta: string; opciones: [T, string][]; valor: T; alElegir: (v: T) => void }) {
  return (
    <div className="segmentos" role="radiogroup" aria-label={etiqueta}>
      {opciones.map(([v, texto]) => (
        <button key={v} type="button" role="radio" aria-checked={v === valor}
          className={v === valor ? 'elegido' : ''} onClick={() => alElegir(v)}>{texto}</button>
      ))}
    </div>
  );
}

function CompararPrecios({ difs, b, hoy, alCancelar, alCrear }: {
  difs: Diferencia[]; b: Borrador; hoy: string; alCancelar: () => void; alCrear: (copia: Borrador) => Promise<void>;
}) {
  const [ocupado, setOcupado] = useState(false);
  const copia = copiaConPreciosDeHoy(b, difs, hoy);
  return (
    <div className="fondo-dialogo" onKeyDown={(e) => { if (e.key === 'Escape') alCancelar(); }}>
      <div className="dialogo" role="dialog" aria-modal="true" aria-labelledby="titulo-comparar">
        <h2 id="titulo-comparar">Con los precios de hoy cambia esto</h2>
        <div>
          {difs.map((d) => (
            <div key={d.nombre} className="cambio">
              <span>{d.nombre}</span>
              <span className="cambio-precios">
                <span className="suave">$ {formatearPesos(d.antes)}</span> → <strong>$ {formatearPesos(d.ahora)}</strong>
              </span>
            </div>
          ))}
          <div className="cambio total-cambio">
            <span>Total</span>
            <span className="cambio-precios">
              <span className="suave">$ {formatearPesos(totales(b).total)}</span> → <strong>$ {formatearPesos(totales(copia).total)}</strong>
            </span>
          </div>
        </div>
        <p className="ayuda">Se crea una copia nueva con los precios de hoy. Este presupuesto queda igual.</p>
        <div className="botones">
          <button type="button" className="boton secundario" onClick={alCancelar} disabled={ocupado}>Cancelar</button>
          <button type="button" className="boton" disabled={ocupado} autoFocus
            onClick={async () => { setOcupado(true); await alCrear(copia); setOcupado(false); }}>
            {ocupado ? 'Creando…' : 'Crear copia actualizada'}
          </button>
        </div>
      </div>
    </div>
  );
}
