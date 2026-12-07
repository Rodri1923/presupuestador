/** Fecha de hoy en la hora local (no UTC): 'AAAA-MM-DD'. */
export function fechaLocal(d = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** '2026-11-18' → '18/11/2026' */
export function formatearFecha(f: string): string {
  const [a, m, d] = f.split('-');
  return `${d}/${m}/${a}`;
}

/** ¿El precio es de hace más de 3 meses? */
export function precioViejo(actualizado: string, hoy: string): boolean {
  const [a, m, d] = hoy.split('-').map(Number);
  const mes = m - 1 - 3; // tres meses antes (base 0, puede ser negativo)
  const ultimoDia = new Date(Date.UTC(a, mes + 1, 0)).getUTCDate();
  const limite = new Date(Date.UTC(a, mes, Math.min(d, ultimoDia))).toISOString().slice(0, 10);
  return actualizado < limite;
}
