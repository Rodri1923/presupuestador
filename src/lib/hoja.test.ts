import { describe, it, expect, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));

import type { Empresa } from './empresa';
import { nuevoBorrador } from './cuentas';
import { armarHoja, nombreArchivo } from './hoja';

const empresa: Empresa = {
  id: 'e1', nombre: 'Sanitaria Ejemplo', rut: '21 456789 0017', telefono: '099 123 456', email: null,
  direccion: 'Calle Falsa 123', logo_url: null,
  oficial_dia: 3200, oficial_hora: 400, medio_oficial_dia: 2600, medio_oficial_hora: 325,
  peon_dia: 2000, peon_hora: 250, precio_km: 25, precio_comida: 450,
  iva_pct: 22, validez_dias: 15, condiciones: '50% al empezar',
};

describe('hoja', () => {
  it('arma los textos de cada sección y los totales', () => {
    const b = nuevoBorrador(empresa, '2026-12-05');
    b.cliente_nombre = 'Laura Fernández';
    b.cliente_telefono = '098 765 432';
    b.descripcion = 'Reforma de baño';
    b.materiales = [{ clave: 'a', material_id: null, descripcion: 'Caño PVC 110', unidad: 'tira', cantidad: 1.5, precio: 1250 }];
    b.mano.peon = { personas: 2, cantidad: 1, por: 'dia', precio: 2000 };
    b.con_viaticos = true;
    b.comidas = 1;

    const h = armarHoja(b, empresa, 7);
    expect(h.numero).toBe('0007');
    expect(h.fecha).toBe('05/12/2026');
    expect(h.empresa.datos).toBe('RUT 21 456789 0017 · Tel. 099 123 456');
    expect(h.cliente).toEqual({ nombre: 'Laura Fernández · Tel. 098 765 432', detalle: 'Reforma de baño' });
    expect(h.secciones.map((s) => s.titulo)).toEqual(['Materiales', 'Mano de obra', 'Viáticos']);
    expect(h.secciones[0].filas[0]).toEqual(
      { descripcion: 'Caño PVC 110', cantidad: '1,5', unidad: 'tira', precio: '$ 1.250,00', importe: '$ 1.875,00' });
    expect(h.secciones[1].filas[0].descripcion).toBe('Peón (2 personas × 1 día)');
    expect(h.secciones[2].filas).toHaveLength(1); // sin km, solo la comida
    expect(h.totales.map((t) => t.texto)).toEqual(['Subtotal', 'IVA 22 %', 'TOTAL']);
    expect(h.pie).toEqual(['Validez: 15 días.', '50% al empezar']);
    expect(nombreArchivo(h)).toBe('Presupuesto 0007 - Laura Fernández');
  });

  it('sin IVA lo aclara y no muestra la línea del IVA', () => {
    const b = nuevoBorrador(empresa, '2026-12-05');
    b.iva_pct = 0;
    b.condiciones = '';
    const h = armarHoja(b, empresa);
    expect(h.totales.map((t) => t.texto)).toEqual(['Subtotal', 'TOTAL']);
    expect(h.pie).toEqual(['Validez: 15 días. Precios sin IVA.']);
    expect(h.secciones).toEqual([]);
    expect(nombreArchivo(h)).toBe('Presupuesto');
  });
});
