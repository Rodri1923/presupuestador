import { useRef, useState } from 'react';
import { formatearPesos } from '../lib/numeros';

export interface Pregunta {
  nombre: string;
  /** Precio que tiene hoy en la lista (null si no está) */
  antes: number | null;
  ahora: number;
  paraSiempre: () => Promise<void>;
}

/** En celular no hay opción marcada: hay que tocar un botón a propósito. */
const esTactil = () => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

/**
 * "¿Guardar este precio?" — Para siempre (cambia la lista o Configuración, con fecha de hoy)
 * o Solo este presupuesto. En la compu Enter = para siempre; flecha → y Enter = solo este.
 */
export default function PreguntaPrecio({ pregunta, alCerrar }: { pregunta: Pregunta; alCerrar: (aviso: string) => void }) {
  const [tactil] = useState(esTactil);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const siempre = useRef<HTMLButtonElement>(null);
  const solo = useRef<HTMLButtonElement>(null);

  async function paraSiempre() {
    setOcupado(true);
    setError('');
    try {
      await pregunta.paraSiempre();
      alCerrar('Listo, ese precio queda para los próximos presupuestos.');
    } catch {
      setError('No se pudo guardar en la lista. El precio quedó solo en este presupuesto.');
      setOcupado(false);
    }
  }
  const soloEste = () => alCerrar('Ese precio queda solo en este presupuesto.');

  return (
    <div className="fondo-dialogo" onKeyDown={(e) => {
      if (e.key === 'ArrowRight') solo.current?.focus();
      if (e.key === 'ArrowLeft') siempre.current?.focus();
      if (e.key === 'Escape' && !ocupado) soloEste();
    }}>
      <div className="dialogo" role="dialog" aria-modal="true" aria-labelledby="titulo-precio">
        <h2 id="titulo-precio">¿Guardar este precio?</h2>
        <div className="cambio">
          <span>{pregunta.nombre}</span>
          <span className="cambio-precios">
            <span className="suave">{pregunta.antes === null ? 'nuevo' : `$ ${formatearPesos(pregunta.antes)}`}</span>
            {' → '}<strong>$ {formatearPesos(pregunta.ahora)}</strong>
          </span>
        </div>
        {error && <div className="aviso error" role="alert">{error}</div>}
        <div className="botones">
          <button ref={siempre} type="button" className="boton" onClick={paraSiempre} disabled={ocupado}
            autoFocus={!tactil}>{ocupado ? 'Guardando…' : 'Para siempre'}</button>
          <button ref={solo} type="button" className="boton secundario" onClick={soloEste} disabled={ocupado}>
            Solo este presupuesto
          </button>
        </div>
        <p className="ayuda">
          {tactil
            ? '“Para siempre” también lo usa en los próximos presupuestos.'
            : 'Enter = para siempre (también en los próximos presupuestos). Flecha → y Enter = solo este.'}
        </p>
      </div>
    </div>
  );
}
