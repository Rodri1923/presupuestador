import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { cargarEmpresa } from '../lib/empresa';
import { iniciales } from '../lib/iniciales';
import { formatearFecha } from '../lib/fechas';
import { formatearPesos } from '../lib/numeros';
import { mensajeDeError } from '../lib/errores';
import { formatearNumero, listarPresupuestos, type ResumenPresupuesto } from '../lib/presupuestos';

interface Props {
  empresaId: string;
  nuevoPresupuesto: () => void;
  abrirPresupuesto: (id: string) => void;
  abrirConfiguracion: () => void;
}

export default function Inicio({ empresaId, nuevoPresupuesto, abrirPresupuesto, abrirConfiguracion }: Props) {
  const [empresa, setEmpresa] = useState<string>();
  const [lista, setLista] = useState<ResumenPresupuesto[]>();
  const [error, setError] = useState('');

  useEffect(() => {
    cargarEmpresa(empresaId).then((e) => setEmpresa(e.nombre)).catch(() => {});
    listarPresupuestos(empresaId).then(setLista).catch((e) => setError(mensajeDeError(e)));
  }, [empresaId]);

  let contenido;
  if (error) contenido = <div className="aviso error">{error}</div>;
  else if (!lista) contenido = <p className="ayuda">Cargando…</p>;
  else if (lista.length === 0)
    contenido = (
      <div className="seccion vacio">
        <h2>Todavía no hiciste ningún presupuesto</h2>
        <p className="ayuda">Tocá “Nuevo presupuesto” para armar el primero. Va a salir con el número 0001.</p>
      </div>
    );
  else
    contenido = (
      <ul className="presupuestos">
        {lista.map((p) => (
          <li key={p.id}>
            <button type="button" className="presupuesto" onClick={() => abrirPresupuesto(p.id)}>
              <span className="presupuesto-arriba">
                <span className="numero">N° {formatearNumero(p.numero)}</span>
                <span className="suave fecha-p">{formatearFecha(p.fecha)}</span>
              </span>
              <span className="presupuesto-abajo">
                <span className="cliente">
                  <strong>{p.cliente_nombre.trim() || 'Sin nombre de cliente'}</strong>
                  {p.descripcion && <span className="suave">{p.descripcion}</span>}
                </span>
                <span className="total">$ {formatearPesos(p.total)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    );

  return (
    <main className="pagina">
      <header className="barra">
        <div className="logo-circulo chico" aria-hidden="true">{empresa ? iniciales(empresa) : ''}</div>
        <h1>Presupuestos</h1>
        <div className="barra-acciones">
          <button type="button" className="enlace-chico" onClick={abrirConfiguracion}>Configuración</button>
        </div>
      </header>

      <div className="formulario">
        <button type="button" className="boton grande" onClick={nuevoPresupuesto}>+ Nuevo presupuesto</button>
        {contenido}
        {/* Abajo de todo, para no tocarlo sin querer */}
        <button type="button" className="enlace" onClick={() => supabase.auth.signOut()}>Salir</button>
      </div>
    </main>
  );
}
