import { describe, it, expect, vi } from 'vitest';

// Las mismas funciones que usa la app, pero contra la demo en memoria (sin servidor)
vi.mock('./supabase', async () => {
  const demo = await import('./demo');
  return { supabase: demo.crearClienteDemo(demo.almacenEnMemoria(), () => {}) };
});

import { almacenEnMemoria, crearClienteDemo } from './demo';
import { buscarEmpresaId, crearDemo } from './sesion';
import { cargarEmpresa, guardarTarifa } from './empresa';
import { borrarMaterial, crearMaterial, listarMateriales } from './materiales';
import { cargarPresupuesto, crearPresupuesto, guardarPresupuesto, listarPresupuestos } from './presupuestos';
import { desdeGuardado, totales } from './cuentas';

describe('demo sin servidor', () => {
  it('arranca con la sanitaria de ejemplo y sus tres presupuestos', async () => {
    const eid = await crearDemo();
    expect(await buscarEmpresaId('00000000-0000-4000-8000-000000000000')).toBe(eid);
    const empresa = await cargarEmpresa(eid);
    expect(empresa.nombre).toBe('Sanitaria Ejemplo');
    const lista = await listarPresupuestos(eid);
    expect(lista.map((p) => [p.numero, p.cliente_nombre])).toEqual([
      [3, 'Martín Suárez'], [2, 'Laura Fernández'], [1, 'Colegio San José'],
    ]);
    // mismos totales que da la base con la migración 0005
    expect(lista.map((p) => p.total)).toEqual([16120, 42082.68, 10357.8]);
    expect(await listarMateriales(eid)).toHaveLength(12);
  });

  it('crea, guarda y vuelve a abrir un presupuesto con número nuevo', async () => {
    const eid = await crearDemo();
    const empresa = await cargarEmpresa(eid);
    const { id, numero } = await crearPresupuesto(eid);
    expect(numero).toBe(4);

    const viejo = await cargarPresupuesto((await listarPresupuestos(eid))[1].id); // Laura Fernández
    const b = desdeGuardado(viejo.fila, viejo.items, empresa);
    b.cliente_nombre = 'Ana Rodríguez';
    await guardarPresupuesto(id, b);

    const abierto = await cargarPresupuesto(id);
    expect(abierto.numero).toBe(4);
    expect(totales(desdeGuardado(abierto.fila, abierto.items, empresa))).toEqual(totales(b));
    expect((await listarPresupuestos(eid))[0].cliente_nombre).toBe('Ana Rodríguez');
  });

  it('materiales y tarifas: crear, borrar y cambiar', async () => {
    const eid = await crearDemo();
    const nuevo = await crearMaterial(eid, { nombre: 'Sifón', unidad: 'unidad', precio: 350, donde_se_compra: null });
    expect((await listarMateriales(eid)).some((m) => m.id === nuevo.id)).toBe(true);
    await borrarMaterial(nuevo.id);
    expect((await listarMateriales(eid)).some((m) => m.id === nuevo.id)).toBe(false);

    await guardarTarifa(eid, 'peon_dia', 2100);
    expect((await cargarEmpresa(eid)).peon_dia).toBe(2100);
  });

  it('pasado un día vuelve a los datos de ejemplo', async () => {
    const almacen = almacenEnMemoria();
    let ahora = new Date(2026, 11, 7, 10);
    const cliente = crearClienteDemo(almacen, () => {}, () => ahora);
    await cliente.from('presupuestos').delete().eq('numero', 1);
    expect((await cliente.from('presupuestos').select('id')).data).toHaveLength(2);

    ahora = new Date(2026, 11, 8, 11);
    const otro = crearClienteDemo(almacen, () => {}, () => ahora);
    expect((await otro.from('presupuestos').select('id')).data).toHaveLength(3);
  });

  it('lo que no existe en la demo devuelve error (no se rompe)', async () => {
    const cliente = crearClienteDemo(almacenEnMemoria(), () => {});
    const r = await cliente.rpc('crear_empresa', { p_nombre: 'X' });
    expect(r.error?.message).toMatch(/demo/);
    const { error } = await cliente.from('presupuestos').select('id').eq('id', 'no-existe').single();
    expect(error).not.toBeNull();
  });
});
