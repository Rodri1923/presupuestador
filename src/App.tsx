import { useEffect, useState } from 'react';
import { useSesion, buscarEmpresaId, crearDemo } from './lib/sesion';
import { reiniciarDemo } from './lib/supabase';
import { mensajeDeError } from './lib/errores';
import Login from './pantallas/Login';
import NuevaClave from './pantallas/NuevaClave';
import PrimeraVez from './pantallas/PrimeraVez';
import Configuracion from './pantallas/Configuracion';
import Inicio from './pantallas/Inicio';
import ArmarPresupuesto, { type Apertura } from './pantallas/ArmarPresupuesto';

function Cargando() {
  return <main className="centrado"><p className="subtitulo">Cargando…</p></main>;
}

type Pantalla = 'inicio' | 'armar' | 'configuracion' | 'configuracion-primera-vez';

export default function App() {
  const { sesion, cargando, recuperando, terminarRecuperacion } = useSesion();
  // Resultado de buscar la empresa, atado al usuario al que pertenece
  const [busqueda, setBusqueda] = useState<{ userId: string; empresaId: string | null; error?: string }>();
  const [pantalla, setPantalla] = useState<Pantalla>('inicio');
  // Qué presupuesto se abre en "armar"; la key hace que cada apertura arranque de cero
  const [apertura, setApertura] = useState<{ key: number; de: Apertura }>({ key: 0, de: { nuevo: true } });
  const abrir = (de: Apertura) => {
    setApertura((a) => ({ key: a.key + 1, de }));
    setPantalla('armar');
  };
  const userId = sesion?.user.id;
  // Entró con "Probar sin cuenta": tiene su propia sanitaria de ejemplo
  const demo = sesion?.user.is_anonymous === true;

  useEffect(() => {
    if (!userId) return;
    buscarEmpresaId(userId)
      .then((empresaId) => empresaId ?? (demo ? crearDemo() : null))
      .then((empresaId) => setBusqueda({ userId, empresaId }))
      .catch((e) => setBusqueda({ userId, empresaId: null, error: mensajeDeError(e) }));
  }, [userId, demo]);

  // undefined = todavía buscando · null = no tiene empresa (primera vez)
  const actual = busqueda?.userId === userId ? busqueda : undefined;
  const empresaId = actual?.empresaId;
  const error = actual?.error;
  const crearEmpresa = (id: string) => {
    if (!userId) return;
    setBusqueda({ userId, empresaId: id });
    setPantalla('configuracion-primera-vez'); // la primera vez va directo a Configuración
  };

  let contenido;
  if (cargando) contenido = <Cargando />;
  else if (recuperando) contenido = <NuevaClave alTerminar={terminarRecuperacion} />;
  else if (!sesion) contenido = <Login />;
  else if (error) contenido = <main className="centrado"><div className="aviso error">{error}</div></main>;
  else if (!actual) contenido = <Cargando />;
  else if (!empresaId) contenido = <PrimeraVez alCrear={crearEmpresa} />;
  else if (pantalla === 'armar')
    contenido = <ArmarPresupuesto key={apertura.key} empresaId={empresaId} apertura={apertura.de}
      alVolver={() => setPantalla('inicio')} alAbrirCopia={(copia, copiaDe) => abrir({ copia, copiaDe })} />;
  else if (pantalla !== 'inicio')
    contenido = <Configuracion empresaId={empresaId} primeraVez={pantalla === 'configuracion-primera-vez'}
      alTerminar={() => setPantalla('inicio')} />;
  else contenido = <Inicio empresaId={empresaId} nuevoPresupuesto={() => abrir({ nuevo: true })}
    abrirPresupuesto={(id) => abrir({ id })} abrirConfiguracion={() => setPantalla('configuracion')} />;

  if (!demo) return contenido;
  return (
    <>
      <div className="franja-demo" role="note">
        Estás probando con una sanitaria de ejemplo. Tocá y cambiá lo que quieras: queda solo en este navegador.{' '}
        <button type="button" className="enlace-chico" onClick={reiniciarDemo}>Volver al ejemplo original</button>
      </div>
      {contenido}
    </>
  );
}
