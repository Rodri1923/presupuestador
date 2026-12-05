import { describe, it, expect } from 'vitest';
import type { Empresa } from './empresa';
import {
  aItems, copiaConPreciosDeHoy, desdeGuardado, aFila, diferencias, nuevoBorrador, tieneAlgo, totales,
  type Borrador,
} from './cuentas';

const empresa: Empresa = {
  id: 'e1', nombre: 'Sanitaria Ejemplo', rut: null, telefono: null, email: null, direccion: null, logo_url: null,
  oficial_dia: 3200, oficial_hora: 400, medio_oficial_dia: 2600, medio_oficial_hora: 325,
  peon_dia: 2000, peon_hora: 250, precio_km: 25, precio_comida: 450,
  iva_pct: 22, validez_dias: 15, condiciones: '50% al empezar',
};

function ejemplo(): Borrador {
  const b = nuevoBorrador(empresa, '2026-12-05');
  b.cliente_nombre = 'Laura Fernández';
  b.materiales = [
    { clave: 'a', material_id: 'm1', descripcion: 'Caño PVC 110', unidad: 'tira', cantidad: 2, precio: 1250 },
    { clave: 'b', material_id: null, descripcion: 'Teflón', unidad: 'rollo', cantidad: 1.5, precio: 45 },
  ];
  b.mano.oficial = { personas: 1, cantidad: 2, por: 'dia', precio: 3200 };
  b.mano.peon = { personas: 2, cantidad: 3, por: 'hora', precio: 250 };
  b.con_viaticos = true;
  b.km = 40;
  b.comidas = 2;
  return b;
}

describe('nuevo presupuesto', () => {
  it('viene con los valores de Configuración', () => {
    const b = nuevoBorrador(empresa, '2026-12-05');
    expect(b.mano.oficial).toEqual({ personas: 1, cantidad: 0, por: 'dia', precio: 3200 });
    expect(b.mano.peon.personas).toBe(0);
    expect([b.iva_pct, b.validez_dias, b.condiciones, b.precio_km]).toEqual([22, 15, '50% al empezar', 25]);
    expect(tieneAlgo(b)).toBe(false);
  });
});

describe('totales', () => {
  it('suma materiales, mano de obra (personas × días × tarifa) y viáticos', () => {
    const t = totales(ejemplo());
    expect(t.materiales).toBe(2567.5);
    expect(t.mano).toBe(6400 + 1500);
    expect(t.viaticos).toBe(1000 + 900);
    expect(t.subtotal).toBe(12367.5);
    expect(t.iva).toBe(2720.85);
    expect(t.total).toBe(15088.35);
  });
  it('sin viáticos no los cuenta aunque haya km cargados', () => {
    const b = ejemplo();
    b.con_viaticos = false;
    expect(totales(b).viaticos).toBe(0);
  });
  it('sin IVA el total es el subtotal', () => {
    const b = ejemplo();
    b.iva_pct = 0;
    expect(totales(b).total).toBe(totales(b).subtotal);
  });
});

describe('guardar y volver a abrir', () => {
  it('da el mismo presupuesto', () => {
    const b = ejemplo();
    const items = aItems(b);
    expect(items.map((i) => i.tipo)).toEqual(['material', 'material', 'mano_obra', 'mano_obra', 'viatico', 'viatico']);
    expect(items[3]).toMatchObject({ descripcion: 'Peón', unidad: 'hora', personas: 2, cantidad: 3 });

    const vuelta = desdeGuardado({ ...aFila(b), fecha: b.fecha }, items, empresa);
    expect(totales(vuelta)).toEqual(totales(b));
    expect(vuelta.mano.medio_oficial.personas).toBe(0);
    expect(vuelta.materiales.map((r) => r.descripcion)).toEqual(['Caño PVC 110', 'Teflón']);
    expect(vuelta.cliente_nombre).toBe('Laura Fernández');
  });
  it('no guarda la mano de obra vacía ni los viáticos si no hay', () => {
    const b = nuevoBorrador(empresa, '2026-12-05');
    b.mano.oficial.personas = 0;
    expect(aItems(b)).toEqual([]);
  });
});

describe('precios de hoy', () => {
  it('encuentra lo que cambió y arma una copia sin tocar el original', () => {
    const b = ejemplo();
    const lista = [{ id: 'm1', nombre: 'caño pvc  110', unidad: 'Tira', precio: 1400 }];
    const difs = diferencias(b, lista, { ...empresa, peon_hora: 300 });
    expect(difs.map((d) => [d.nombre, d.antes, d.ahora])).toEqual([
      ['Caño PVC 110 (por tira)', 1250, 1400],
      ['Peón (por hora)', 250, 300],
    ]);
    const copia = copiaConPreciosDeHoy(b, difs, '2027-01-10');
    expect(copia.materiales[0].precio).toBe(1400);
    expect(copia.mano.peon.precio).toBe(300);
    expect(copia.fecha).toBe('2027-01-10');
    expect(b.materiales[0].precio).toBe(1250);
  });
});
