import { useEffect, useState, type FormEvent } from 'react';
import CampoNumero from './CampoNumero';
import { formatearPesos } from '../lib/numeros';
import { mensajeDeError } from '../lib/errores';
import { fechaLocal, formatearFecha, precioViejo } from '../lib/fechas';
import {
  UNIDADES, actualizarMaterial, borrarMaterial, crearMaterial,
  listarMateriales, mismoMaterial, ordenarMateriales, type DatosMaterial, type Material,
} from '../lib/materiales';

/** A partir de cuántos materiales aparece el buscador */
const CON_BUSCADOR = 6;

export default function ListaMateriales({ empresaId }: { empresaId: string }) {
  const [lista, setLista] = useState<Material[]>();
  const [errorCarga, setErrorCarga] = useState('');
  // id del que se está editando, 'nuevo' o null
  const [editando, setEditando] = useState<string | null>(null);
  const [buscar, setBuscar] = useState('');
  const [soloViejos, setSoloViejos] = useState(false);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    listarMateriales(empresaId).then(setLista).catch((e) => setErrorCarga(mensajeDeError(e)));
  }, [empresaId]);

  const hoy = fechaLocal();

  function alGuardar(m: Material, nuevo: boolean) {
    setLista((l) => ordenarMateriales([...(l ?? []).filter((x) => x.id !== m.id), m]));
    setEditando(null);
    setAviso(nuevo ? `Listo, agregaste «${m.nombre}».` : `Listo, «${m.nombre}» quedó guardado.`);
  }
  function alBorrar(m: Material) {
    setLista((l) => (l ?? []).filter((x) => x.id !== m.id));
    setEditando(null);
    setAviso(`Borraste «${m.nombre}».`);
  }
  const abrir = (id: string) => { setEditando(id); setAviso(''); };

  let contenido;
  if (errorCarga) contenido = <div className="aviso error">{errorCarga}</div>;
  else if (!lista) contenido = <p className="ayuda">Cargando…</p>;
  else {
    const viejos = lista.filter((m) => precioViejo(m.actualizado_en, hoy)).length;
    const texto = buscar.trim().toLowerCase();
    const visibles = lista.filter((m) =>
      (!soloViejos || precioViejo(m.actualizado_en, hoy)) &&
      (!texto || m.nombre.toLowerCase().includes(texto)));

    contenido = (
      <>
        {viejos > 0 && (
          <div className="aviso naranja">
            {viejos === 1 ? '1 material tiene' : `${viejos} materiales tienen`} el precio de hace más de 3 meses
            {' · '}
            <button type="button" className="enlace-chico" onClick={() => setSoloViejos(!soloViejos)}>
              {soloViejos ? 'Ver todos' : 'Ver cuáles'}
            </button>
          </div>
        )}
        {aviso && <div className="aviso ok" role="status">{aviso}</div>}

        {lista.length >= CON_BUSCADOR && (
          <div className="campo">
            <label htmlFor="buscar-material">Buscar</label>
            <input id="buscar-material" type="search" value={buscar} placeholder="Escribí parte del nombre"
              onChange={(e) => setBuscar(e.target.value)} />
          </div>
        )}

        {editando === 'nuevo' ? (
          <FormMaterial empresaId={empresaId} lista={lista}
            alGuardar={(m) => alGuardar(m, true)} alCancelar={() => setEditando(null)} />
        ) : (
          <button type="button" className="boton secundario" onClick={() => abrir('nuevo')}>
            + Agregar material
          </button>
        )}

        {lista.length === 0 && editando !== 'nuevo' && (
          <p className="ayuda vacia">
            Todavía no hay materiales. No hace falta cargarlos ahora: se van agregando solos cuando armás presupuestos.
          </p>
        )}
        {lista.length > 0 && visibles.length === 0 && <p className="ayuda vacia">No hay materiales con ese nombre.</p>}

        <ul className="materiales">
          {visibles.map((m) => (
            <li key={m.id}>
              {editando === m.id ? (
                <FormMaterial empresaId={empresaId} lista={lista} material={m}
                  alGuardar={(g) => alGuardar(g, false)} alBorrar={() => alBorrar(m)}
                  alCancelar={() => setEditando(null)} />
              ) : (
                <div className="material">
                  <div className="material-arriba">
                    <strong>{m.nombre}</strong>
                    <button type="button" className="enlace-chico" onClick={() => abrir(m.id)}
                      aria-label={`Cambiar ${m.nombre}`}>Cambiar</button>
                  </div>
                  <div className="material-abajo">
                    <span className="precio">$ {formatearPesos(m.precio)} <span className="suave">/ {m.unidad}</span></span>
                    {m.donde_se_compra && <span className="suave">{m.donde_se_compra}</span>}
                    <span className={precioViejo(m.actualizado_en, hoy) ? 'fecha vieja' : 'fecha'}>
                      {formatearFecha(m.actualizado_en)}
                    </span>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <section className="seccion">
      <h2>Lista de materiales</h2>
      <p className="ayuda">
        Cada material se guarda solo, aparte del botón “Guardar cambios”. Al lado del precio está la fecha en que lo
        cambiaste por última vez.
      </p>
      {contenido}
    </section>
  );
}

interface PropsForm {
  empresaId: string;
  lista: Material[];
  material?: Material;
  alGuardar: (m: Material) => void;
  alBorrar?: () => void;
  alCancelar: () => void;
}

function FormMaterial({ empresaId, lista, material, alGuardar, alBorrar, alCancelar }: PropsForm) {
  const [nombre, setNombre] = useState(material?.nombre ?? '');
  const [unidad, setUnidad] = useState(material?.unidad ?? 'unidad');
  const [precio, setPrecio] = useState<number | null>(material?.precio ?? 0);
  const [donde, setDonde] = useState(material?.donde_se_compra ?? '');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const pre = material?.id ?? 'nuevo';

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!nombre.trim()) return setError('Falta el nombre del material.');
    if (precio === null) return setError('El precio está mal escrito. Escribilo así: 1.500 o 18,50');
    if (precio < 0) return setError('El precio no puede ser negativo.');
    const datos: DatosMaterial = { nombre, unidad, precio, donde_se_compra: donde };
    const repetido = lista.find((m) => m.id !== material?.id && mismoMaterial(m, datos));
    if (repetido)
      return setError(`Ya tenés «${repetido.nombre}» por ${repetido.unidad}. Cambiá la unidad o cambiá ese.`);

    setOcupado(true);
    try {
      alGuardar(material ? await actualizarMaterial(material, datos) : await crearMaterial(empresaId, datos));
    } catch (err) {
      setError(mensajeDeError(err));
      setOcupado(false);
    }
  }

  async function borrar() {
    if (!material || !alBorrar) return;
    setOcupado(true);
    try {
      await borrarMaterial(material.id);
      alBorrar();
    } catch (err) {
      setError(mensajeDeError(err));
      setOcupado(false);
    }
  }

  return (
    <form className="form-material" onSubmit={guardar} noValidate>
      <h3>{material ? 'Cambiar material' : 'Material nuevo'}</h3>
      <div className="campo">
        <label htmlFor={`${pre}-nombre`}>Nombre</label>
        <input id={`${pre}-nombre`} value={nombre} onChange={(e) => setNombre(e.target.value)}
          placeholder="Ej.: Caño PVC 110" autoFocus />
      </div>
      <div className="grilla">
        <CampoNumero id={`${pre}-precio`} etiqueta="Precio" prefijo="$" importe valor={precio ?? 0} alCambiar={setPrecio} />
        <div className="campo">
          <label htmlFor={`${pre}-unidad`}>Por</label>
          <input id={`${pre}-unidad`} list="unidades" value={unidad} onChange={(e) => setUnidad(e.target.value)}
            onFocus={(e) => e.target.select()} />
          <datalist id="unidades">{UNIDADES.map((u) => <option key={u} value={u} />)}</datalist>
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${pre}-donde`}>Dónde se compra <span className="opcional">(opcional)</span></label>
        <input id={`${pre}-donde`} value={donde} onChange={(e) => setDonde(e.target.value)}
          placeholder="Ej.: Barraca del Centro" />
      </div>

      {error && <div className="aviso error" role="alert">{error}</div>}

      {confirmarBorrar ? (
        <div className="aviso error">
          <p>¿Borrar «{material?.nombre}»? Los presupuestos que ya hiciste no cambian.</p>
          <div className="botones">
            <button type="button" className="boton peligro" onClick={borrar} disabled={ocupado}>Sí, borrar</button>
            <button type="button" className="boton secundario" onClick={() => setConfirmarBorrar(false)}>No</button>
          </div>
        </div>
      ) : (
        <>
          <div className="botones">
            <button className="boton" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
            <button type="button" className="boton secundario" onClick={alCancelar} disabled={ocupado}>Cancelar</button>
          </div>
          {material && (
            <button type="button" className="enlace peligro" onClick={() => setConfirmarBorrar(true)}>
              Borrar este material
            </button>
          )}
        </>
      )}
    </form>
  );
}
