import { describe, it, expect } from 'vitest';
import { fechaLocal, formatearFecha, precioViejo } from './fechas';

describe('fechas', () => {
  it('da la fecha local en AAAA-MM-DD', () => {
    expect(fechaLocal(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
  it('muestra la fecha como DD/MM/AAAA', () => {
    expect(formatearFecha('2026-11-18')).toBe('18/11/2026');
  });
});

describe('precioViejo', () => {
  it('marca lo que tiene más de 3 meses', () => {
    expect(precioViejo('2026-08-17', '2026-11-18')).toBe(true);
    expect(precioViejo('2026-08-18', '2026-11-18')).toBe(false);
    expect(precioViejo('2026-11-01', '2026-11-18')).toBe(false);
  });
  it('cruza el cambio de año', () => {
    expect(precioViejo('2025-10-31', '2026-02-01')).toBe(true);
    expect(precioViejo('2025-11-01', '2026-02-01')).toBe(false);
  });
  it('no se pasa en meses más cortos', () => {
    // 31 de mayo menos 3 meses → 28 de febrero
    expect(precioViejo('2026-02-27', '2026-05-31')).toBe(true);
    expect(precioViejo('2026-02-28', '2026-05-31')).toBe(false);
  });
});
