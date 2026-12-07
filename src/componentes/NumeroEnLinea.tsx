import { useState } from 'react';
import { formatearPesos, leerNumero } from '../lib/numeros';

interface Props {
  id?: string;
  etiqueta: string;
  valor: number;
  /** Mientras escribe (solo si el número es válido): para que la hoja se actualice en vivo */
  alCambiar?: (n: number) => void;
  /** Al salir del campo o con Enter */
  alConfirmar?: (n: number) => void;
  importe?: boolean;
  className?: string;
}

const mostrar = (n: number, importe?: boolean) =>
  importe ? formatearPesos(n) : n.toLocaleString('es-UY', { maximumFractionDigits: 3 });

/** Número chico dentro de un renglón (precio, cantidad). Acepta "1.500" y "18,50". */
export default function NumeroEnLinea({ id, etiqueta, valor, alCambiar, alConfirmar, importe, className }: Props) {
  const [texto, setTexto] = useState(() => mostrar(valor, importe));
  const [escribiendo, setEscribiendo] = useState(false);
  const [anterior, setAnterior] = useState(valor);

  // Si el valor cambia desde afuera (botones − y +, cambio de unidad) y no lo está escribiendo
  if (!escribiendo && valor !== anterior) {
    setAnterior(valor);
    setTexto(mostrar(valor, importe));
  }

  const invalido = texto.trim() !== '' && leerNumero(texto) === null;

  function confirmar() {
    setEscribiendo(false);
    const n = texto.trim() === '' ? 0 : leerNumero(texto);
    if (n === null || n < 0) {
      setTexto(mostrar(valor, importe)); // lo mal escrito vuelve a lo que estaba
      return;
    }
    setTexto(mostrar(n, importe));
    setAnterior(n);
    alConfirmar?.(n);
  }

  return (
    <input id={id} className={'numero-linea' + (className ? ' ' + className : '') + (invalido ? ' invalido' : '')}
      inputMode="decimal" aria-label={etiqueta} aria-invalid={invalido} value={texto}
      onFocus={(e) => { setEscribiendo(true); e.target.select(); }}
      onChange={(e) => {
        setTexto(e.target.value);
        const n = e.target.value.trim() === '' ? 0 : leerNumero(e.target.value);
        if (n !== null && n >= 0) alCambiar?.(n);
      }}
      onBlur={confirmar}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
  );
}

/** Cantidad con − y + al costado, para tocar con el dedo. */
export function Cantidad({ id, etiqueta, valor, alCambiar }:
  { id?: string; etiqueta: string; valor: number; alCambiar: (n: number) => void }) {
  return (
    <div className="cantidad">
      <button type="button" className="mas-menos" aria-label={`${etiqueta}: uno menos`}
        onClick={() => alCambiar(Math.max(0, Math.round((valor - 1) * 1000) / 1000))}>−</button>
      <NumeroEnLinea id={id} etiqueta={etiqueta} valor={valor} alCambiar={alCambiar} alConfirmar={alCambiar} />
      <button type="button" className="mas-menos" aria-label={`${etiqueta}: uno más`}
        onClick={() => alCambiar(Math.round((valor + 1) * 1000) / 1000)}>+</button>
    </div>
  );
}
