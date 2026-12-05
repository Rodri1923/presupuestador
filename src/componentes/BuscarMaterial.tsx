import { useState } from 'react';
import { formatearPesos } from '../lib/numeros';
import type { Material } from '../lib/materiales';

/** Sin tildes ni mayúsculas: "cano" encuentra "Caño" */
const simple = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const MAXIMO = 6;

interface Props {
  lista: Material[];
  alElegir: (m: Material) => void;
  alAgregarNuevo: (nombre: string) => void;
}

/** Buscador de la lista de materiales. Enter elige el marcado; si no está, se agrega como nuevo. */
export default function BuscarMaterial({ lista, alElegir, alAgregarNuevo }: Props) {
  const [texto, setTexto] = useState('');
  const [marcado, setMarcado] = useState(0);

  const buscado = simple(texto);
  // Todas las palabras tienen que estar: "llave 3/4" encuentra "Llave de paso 3/4"
  const palabras = buscado.split(/\s+/).filter(Boolean);
  const encontrados = buscado
    ? lista.filter((m) => palabras.every((p) => simple(m.nombre).includes(p))).slice(0, MAXIMO)
    : [];
  const opciones = buscado ? encontrados.length + 1 : 0; // + "Agregar como nuevo"

  function elegir(i: number) {
    if (i < encontrados.length) alElegir(encontrados[i]);
    else alAgregarNuevo(texto.trim().replace(/\s+/g, ' '));
    setTexto('');
    setMarcado(0);
  }

  return (
    <div className="buscador">
      <div className="campo">
        <label htmlFor="buscar-para-agregar">Agregar material</label>
        <input id="buscar-para-agregar" type="search" autoComplete="off" value={texto}
          placeholder="Escribí, por ejemplo: llave de paso"
          role="combobox" aria-expanded={opciones > 0} aria-controls="sugerencias"
          aria-activedescendant={opciones > 0 ? `sugerencia-${marcado}` : undefined}
          onChange={(e) => { setTexto(e.target.value); setMarcado(0); }}
          onKeyDown={(e) => {
            if (!opciones) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setMarcado((marcado + 1) % opciones); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setMarcado((marcado - 1 + opciones) % opciones); }
            if (e.key === 'Enter') { e.preventDefault(); elegir(marcado); }
            if (e.key === 'Escape') setTexto('');
          }} />
      </div>
      {opciones > 0 && (
        <ul id="sugerencias" className="sugerencias" role="listbox">
          {encontrados.map((m, i) => (
            <li key={m.id} id={`sugerencia-${i}`} role="option" aria-selected={i === marcado}
              className={i === marcado ? 'marcada' : ''}
              onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(i)}>
              <span>{m.nombre} <span className="suave">· por {m.unidad}</span></span>
              <span className="suave precio-sugerencia">$ {formatearPesos(m.precio)}</span>
            </li>
          ))}
          <li id={`sugerencia-${encontrados.length}`} role="option" aria-selected={marcado === encontrados.length}
            className={'nuevo' + (marcado === encontrados.length ? ' marcada' : '')}
            onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(encontrados.length)}>
            + Agregar «{texto.trim()}» como material nuevo
          </li>
        </ul>
      )}
    </div>
  );
}
