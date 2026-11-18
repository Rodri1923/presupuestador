import { describe, it, expect, vi } from 'vitest';

// Las funciones que se prueban no usan la base; así no hace falta la configuración de Supabase
vi.mock('./supabase', () => ({ supabase: {} }));

import { fechaLocal, formatearFecha, mismoMaterial, ordenarMateriales, precioViejo, type Material } from './materiales';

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

describe('materiales', () => {
  it('compara nombre y unidad sin mayúsculas ni espacios de más', () => {
    expect(mismoMaterial({ nombre: ' Caño  PVC ', unidad: 'Tira' }, { nombre: 'caño pvc', unidad: 'tira' })).toBe(true);
    expect(mismoMaterial({ nombre: 'Caño PVC', unidad: 'm' }, { nombre: 'Caño PVC', unidad: 'tira' })).toBe(false);
  });
  it('ordena por nombre y después por unidad', () => {
    const m = (nombre: string, unidad: string) =>
      ({ id: nombre + unidad, nombre, unidad, precio: 0, donde_se_compra: null, actualizado_en: '' }) as Material;
    const orden = ordenarMateriales([m('codo', 'unidad'), m('Caño', 'tira'), m('caño', 'm')]);
    expect(orden.map((x) => x.nombre + '/' + x.unidad)).toEqual(['caño/m', 'Caño/tira', 'codo/unidad']);
  });
});
