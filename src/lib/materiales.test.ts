import { describe, it, expect, vi } from 'vitest';

// Las funciones que se prueban no usan la base; así no hace falta la configuración de Supabase
vi.mock('./supabase', () => ({ supabase: {} }));

import { mismoMaterial, ordenarMateriales, type Material } from './materiales';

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
