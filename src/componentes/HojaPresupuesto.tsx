import type { Empresa } from '../lib/empresa';
import type { Borrador } from '../lib/cuentas';
import { armarHoja } from '../lib/hoja';
import { iniciales } from '../lib/iniciales';

interface Props {
  b: Borrador;
  empresa: Empresa;
  /** Todavía sin guardar no tiene número */
  numero?: number;
}

/** La hoja del presupuesto, tal cual va a salir en el PDF. Siempre en papel blanco. */
export default function HojaPresupuesto({ b, empresa, numero }: Props) {
  const h = armarHoja(b, empresa, numero);

  return (
    <article className="hoja" aria-label="Vista previa del presupuesto">
      <header className="hoja-cabezal">
        <div className="logo-circulo hoja-logo" aria-hidden="true">{iniciales(empresa.nombre)}</div>
        <div className="hoja-empresa">
          <strong>{h.empresa.nombre}</strong>
          {h.empresa.datos && <div className="hoja-suave">{h.empresa.datos}</div>}
          {h.empresa.direccion && <div className="hoja-suave">{h.empresa.direccion}</div>}
        </div>
        <div className="hoja-numero">
          <strong>PRESUPUESTO</strong>
          <div className="hoja-suave">N° {h.numero || '····'}</div>
          <div className="hoja-suave">{h.fecha}</div>
        </div>
      </header>
      <hr />
      <div className="hoja-cliente">
        <div>
          <strong>Cliente: </strong>
          {h.cliente.nombre || <span className="hoja-falta">(falta el nombre)</span>}
        </div>
        {h.cliente.detalle && <div className="hoja-suave">{h.cliente.detalle}</div>}
      </div>

      <table>
        <thead>
          <tr><th>Descripción</th><th>Cant.</th><th className="hoja-unidad">Unidad</th><th>Precio</th><th>Importe</th></tr>
        </thead>
        <tbody>
          {h.secciones.length === 0 && (
            <tr><td className="hoja-falta" colSpan={5}>Todavía no hay nada cargado.</td></tr>
          )}
          {h.secciones.map((s) => [
            <tr key={s.titulo}><td className="hoja-seccion" colSpan={5}>{s.titulo}</td></tr>,
            ...s.filas.map((f, i) => (
              <tr key={`${s.titulo}-${i}`}>
                <td>{f.descripcion || <span className="hoja-falta">(sin nombre)</span>}</td>
                <td>{f.cantidad}</td>
                <td className="hoja-unidad">{f.unidad}</td>
                <td>{f.precio}</td>
                <td>{f.importe}</td>
              </tr>
            )),
          ])}
        </tbody>
      </table>

      <div className="hoja-totales">
        {h.totales.map((t) => (
          <div key={t.texto} className={t.total ? 'hoja-total' : undefined}><span>{t.texto}</span><span>{t.importe}</span></div>
        ))}
      </div>
      <hr />
      <footer className="hoja-suave hoja-pie">
        {h.pie.map((p, i) => <p key={i} className={i > 0 ? 'hoja-condiciones' : undefined}>{p}</p>)}
      </footer>
    </article>
  );
}
