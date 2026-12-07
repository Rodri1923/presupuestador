import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { almacenEnNavegador, crearClienteDemo } from './demo';

const real = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_KEY,
);

// "Probar sin cuenta" no usa el servidor: los datos de ejemplo viven en el navegador
// (ver lib/demo.ts). Se entra con el botón del login o con el link …/presupuestador/?demo
const CLAVE_MODO = 'presupuestador-demo';

function leerModo(): boolean {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('demo')) {
      localStorage.setItem(CLAVE_MODO, '1');
      url.searchParams.delete('demo');
      window.history.replaceState(null, '', url); // que no quede ?demo en la barra
    }
    return localStorage.getItem(CLAVE_MODO) === '1';
  } catch {
    return false;
  }
}

const enDemo = leerModo();

/** Entra a la demo. Se recarga la página para arrancar de cero con el otro modo. */
export function entrarAModoDemo() {
  try { localStorage.setItem(CLAVE_MODO, '1'); } catch { /* sin almacenamiento: no hay demo */ }
  window.location.reload();
}

function salirDeModoDemo() {
  try { localStorage.removeItem(CLAVE_MODO); } catch { /* nada que borrar */ }
  window.location.reload();
}

const almacenDemo = almacenEnNavegador();

/** Vuelve a los datos de ejemplo del principio */
export function reiniciarDemo() {
  almacenDemo.borrar();
  window.location.reload();
}

export const supabase: SupabaseClient = enDemo
  ? (crearClienteDemo(almacenDemo, salirDeModoDemo) as unknown as SupabaseClient)
  : real;
