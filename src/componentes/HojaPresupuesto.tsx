import type { Empresa } from '../lib/empresa';
import { CATEGORIAS, importeMano, redondear, totales, type Borrador } from '../lib/cuentas';
import { formatearFecha } from '../lib/fechas';
import { formatearPesos } from '../lib/numeros';
import { iniciales } from '../lib/iniciales';
import { formatearNumero } from '../lib/presupuestos';

interface Fila { descripcion: string; cantidad: number; unidad: string; precio: number; importe: number }

const cant = (n: number) => n.toLocaleString('es-UY', { maximumFractionDigits: 3 });
const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

function filasMano(b: Borrador): Fila[] {
  return CATEGORIAS.filter((c) => importeMano(b.mano[c.clave]) > 0).map((c) => {
    const m = b.mano[c.clave];
    const tiempo = m.por === 'hora' ? plural(m.cantidad, 'hora', 'horas') : plural(m.cantidad, 'día', 'días');
    return {
      descripcion: `${c.nombre} (${m.personas} ${plural(m.personas, 'persona', 'personas')} × ${cant(m.cantidad)} ${tiempo})`,
      cantidad: redondear(m.personas * m.cantidad), unidad: m.por === 'hora' ? 'hora' : 'jornal',
      precio: m.precio, importe: importeMano(m),
    };
  });
}

function filasViaticos(b: Borrador): Fila[] {
  if (!b.con_viaticos) return [];
  return [
    { descripcion: 'Traslado', cantidad: b.km, unidad: 'km', precio: b.precio_km, importe: redondear(b.km * b.precio_km) },
    { descripcion: 'Comidas', cantidad: b.comidas, unidad: plural(b.comidas, 'comida', 'comidas'), precio: b.precio_comida,
      importe: redondear(b.comidas * b.precio_comida) },
  ].filter((f) => f.cantidad > 0);
}

function Seccion({ titulo, filas }: { titulo: string; filas: Fila[] }) {
  if (filas.length === 0) return null;
  return (
    <>
      <tr><td className="hoja-seccion" colSpan={5}>{titulo}</td></tr>
      {filas.map((f, i) => (
        <tr key={i}>
          <td>{f.descripcion || <span className="hoja-falta">(sin nombre)</span>}</td>
          <td>{cant(f.cantidad)}</td>
          <td className="hoja-unidad">{f.unidad}</td>
          <td>$ {formatearPesos(f.precio)}</td>
          <td>$ {formatearPesos(f.importe)}</td>
        </tr>
      ))}
    </>
  );
}

interface Props {
  b: Borrador;
  empresa: Empresa;
  /** Todavía sin guardar no tiene número */
  numero?: number;
}

/** La hoja del presupuesto, tal cual va a salir en el PDF. Siempre en papel blanco. */
export default function HojaPresupuesto({ b, empresa, numero }: Props) {
  const t = totales(b);
  const materiales: Fila[] = b.materiales.filter((r) => r.cantidad > 0).map((r) => ({
    descripcion: r.descripcion, cantidad: r.cantidad, unidad: r.unidad, precio: r.precio,
    importe: redondear(r.cantidad * r.precio),
  }));
  const mano = filasMano(b);
  const viaticos = filasViaticos(b);
  const vacia = materiales.length + mano.length + viaticos.length === 0;
  const datosEmpresa = [empresa.rut && `RUT ${empresa.rut}`, empresa.telefono && `Tel. ${empresa.telefono}`,
    empresa.email].filter(Boolean).join(' · ');

  return (
    <article className="hoja" aria-label="Vista previa del presupuesto">
      <header className="hoja-cabezal">
        <div className="logo-circulo hoja-logo" aria-hidden="true">{iniciales(empresa.nombre)}</div>
        <div className="hoja-empresa">
          <strong>{empresa.nombre}</strong>
          {datosEmpresa && <div className="hoja-suave">{datosEmpresa}</div>}
          {empresa.direccion && <div className="hoja-suave">{empresa.direccion}</div>}
        </div>
        <div className="hoja-numero">
          <strong>PRESUPUESTO</strong>
          <div className="hoja-suave">N° {numero ? formatearNumero(numero) : '····'}</div>
          <div className="hoja-suave">{formatearFecha(b.fecha)}</div>
        </div>
      </header>
      <hr />
      <div className="hoja-cliente">
        <div>
          <strong>Cliente: </strong>
          {b.cliente_nombre.trim() || <span className="hoja-falta">(falta el nombre)</span>}
          {b.cliente_telefono.trim() && ` · Tel. ${b.cliente_telefono.trim()}`}
        </div>
        {(b.descripcion.trim() || b.cliente_direccion.trim()) && (
          <div className="hoja-suave">
            {[b.descripcion.trim(), b.cliente_direccion.trim()].filter(Boolean).join(' — ')}
          </div>
        )}
      </div>

      <table>
        <thead>
          <tr><th>Descripción</th><th>Cant.</th><th className="hoja-unidad">Unidad</th><th>Precio</th><th>Importe</th></tr>
        </thead>
        <tbody>
          {vacia ? (
            <tr><td className="hoja-falta" colSpan={5}>Todavía no hay nada cargado.</td></tr>
          ) : (
            <>
              <Seccion titulo="Materiales" filas={materiales} />
              <Seccion titulo="Mano de obra" filas={mano} />
              <Seccion titulo="Viáticos" filas={viaticos} />
            </>
          )}
        </tbody>
      </table>

      <div className="hoja-totales">
        <div><span>Subtotal</span><span>$ {formatearPesos(t.subtotal)}</span></div>
        {b.iva_pct > 0 && (
          <div><span>IVA {b.iva_pct.toLocaleString('es-UY')} %</span><span>$ {formatearPesos(t.iva)}</span></div>
        )}
        <div className="hoja-total"><span>TOTAL</span><span>$ {formatearPesos(t.total)}</span></div>
      </div>
      <hr />
      <footer className="hoja-suave hoja-pie">
        <p>Validez: {b.validez_dias} {plural(b.validez_dias, 'día', 'días')}.{b.iva_pct === 0 && ' Precios sin IVA.'}</p>
        {b.condiciones.trim() && <p className="hoja-condiciones">{b.condiciones.trim()}</p>}
      </footer>
    </article>
  );
}
