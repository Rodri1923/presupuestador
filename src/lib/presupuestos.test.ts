import { describe, it, expect, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));

import { formatearNumero, subtotal, totalConIva } from './presupuestos';

describe('presupuestos', () => {
  it('numera con 4 cifras', () => {
    expect(formatearNumero(1)).toBe('0001');
    expect(formatearNumero(123)).toBe('0123');
    expect(formatearNumero(12345)).toBe('12345');
  });
  it('suma cantidad × precio (Postgres manda los números como texto)', () => {
    expect(subtotal([{ cantidad: '2.5', precio_unitario: '18.50' }, { cantidad: 3, precio_unitario: 100 }])).toBe(346.25);
    expect(subtotal([])).toBe(0);
  });
  it('en mano de obra multiplica por las personas', () => {
    expect(subtotal([{ cantidad: '4', precio_unitario: '3200', personas: 2 }, { cantidad: 1, precio_unitario: 100, personas: null }]))
      .toBe(25700);
  });
  it('suma el IVA y redondea a centésimos', () => {
    expect(totalConIva([{ cantidad: 1, precio_unitario: 1000 }], 22)).toBe(1220);
    expect(totalConIva([{ cantidad: 3, precio_unitario: 33.33 }], 22)).toBe(121.99);
    expect(totalConIva([{ cantidad: 1, precio_unitario: 500 }], 0)).toBe(500);
  });
});
