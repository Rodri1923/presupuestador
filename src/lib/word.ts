import type { Hoja } from './hoja';

const AZUL = '1F5FA8';
const SUAVE = '5D6878';
const LINEA = 'DDE2E8';
const BANDA = 'F1F4F7';

/**
 * Arma el Word del presupuesto en el navegador, para quien lo quiera retocar antes de mandarlo.
 * La librería docx se carga recién acá.
 */
export async function crearWord(h: Hoja): Promise<Blob> {
  const {
    AlignmentType, BorderStyle, Document, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun,
    WidthType,
  } = await import('docx');

  type Borde = { style: (typeof BorderStyle)[keyof typeof BorderStyle]; size: number; color: string };
  type Bordes = { top: Borde; bottom: Borde; left: Borde; right: Borde };
  const sinBordes: Bordes = {
    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  };
  const rayaAbajo: Bordes = { ...sinBordes, bottom: { style: BorderStyle.SINGLE, size: 4, color: LINEA } };

  const p = (texto: string, o: { negrita?: boolean; color?: string; tam?: number; derecha?: boolean; antes?: number; despues?: number } = {}) =>
    new Paragraph({
      alignment: o.derecha ? AlignmentType.RIGHT : AlignmentType.LEFT,
      spacing: { before: o.antes ?? 0, after: o.despues ?? 0 },
      children: [new TextRun({ text: texto, bold: o.negrita, color: o.color, size: (o.tam ?? 10) * 2 })],
    });

  const celda = (hijos: InstanceType<typeof Paragraph>[], o: { ancho?: number; fondo?: string; bordes?: Bordes; columnas?: number } = {}) =>
    new TableCell({
      children: hijos,
      columnSpan: o.columnas,
      width: o.ancho ? { size: o.ancho, type: WidthType.PERCENTAGE } : undefined,
      borders: o.bordes ?? sinBordes,
      shading: o.fondo ? { type: ShadingType.CLEAR, color: 'auto', fill: o.fondo } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
    });

  // Cabezal: empresa a la izquierda, número y fecha a la derecha
  const cabezal = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: sinBordes,
    rows: [new TableRow({
      children: [
        celda([
          p(h.empresa.nombre, { negrita: true, tam: 15 }),
          ...[h.empresa.datos, h.empresa.direccion].filter(Boolean).map((t) => p(t, { color: SUAVE, tam: 9 })),
        ], { ancho: 65 }),
        celda([
          p('PRESUPUESTO', { negrita: true, color: AZUL, tam: 13, derecha: true }),
          ...(h.numero ? [p(`N° ${h.numero}`, { color: SUAVE, tam: 9, derecha: true })] : []),
          p(h.fecha, { color: SUAVE, tam: 9, derecha: true }),
        ], { ancho: 35 }),
      ],
    })],
  });

  const cliente = [
    new Paragraph({
      spacing: { before: 240 },
      border: { top: { style: BorderStyle.SINGLE, size: 4, color: LINEA, space: 8 } },
      children: [new TextRun({ text: 'Cliente: ', bold: true, size: 20 }), new TextRun({ text: h.cliente.nombre, size: 20 })],
    }),
    ...(h.cliente.detalle ? [p(h.cliente.detalle, { color: SUAVE, tam: 9 })] : []),
  ];

  // Tabla de renglones
  const anchos = [46, 9, 11, 17, 17];
  const encabezado = new TableRow({
    tableHeader: true,
    children: ['Descripción', 'Cant.', 'Unidad', 'Precio', 'Importe'].map((t, i) =>
      celda([p(t, { negrita: true, color: SUAVE, tam: 9, derecha: i === 1 || i >= 3 })], { ancho: anchos[i], fondo: BANDA })),
  });
  const filas = h.secciones.flatMap((s) => [
    new TableRow({ children: [celda([p(s.titulo, { negrita: true, color: AZUL, tam: 9, antes: 120 })], { columnas: 5 })] }),
    ...s.filas.map((f) => new TableRow({
      cantSplit: true,
      children: [f.descripcion, f.cantidad, f.unidad, f.precio, f.importe].map((t, i) =>
        celda([p(t, { tam: 9, color: i === 2 ? SUAVE : undefined, derecha: i === 1 || i >= 3 })],
          { ancho: anchos[i], bordes: rayaAbajo })),
    })),
  ]);
  const renglones = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: sinBordes,
    rows: [encabezado, ...filas],
  });

  // Totales a la derecha (el TOTAL en azul)
  const totales = new Table({
    width: { size: 45, type: WidthType.PERCENTAGE },
    alignment: AlignmentType.RIGHT,
    borders: sinBordes,
    rows: h.totales.map((t) => new TableRow({
      children: [
        celda([p(t.texto, { negrita: t.total, tam: t.total ? 12 : 9.5, color: t.total ? 'FFFFFF' : undefined })],
          { fondo: t.total ? AZUL : undefined }),
        celda([p(t.importe, { negrita: t.total, tam: t.total ? 12 : 9.5, color: t.total ? 'FFFFFF' : undefined, derecha: true })],
          { fondo: t.total ? AZUL : undefined }),
      ],
    })),
  });

  const pie = h.pie.map((t, i) => new Paragraph({
    spacing: { before: i === 0 ? 240 : 60 },
    border: i === 0 ? { top: { style: BorderStyle.SINGLE, size: 4, color: LINEA, space: 8 } } : undefined,
    // las condiciones pueden tener varias líneas
    children: t.split('\n').map((linea, j) => new TextRun({ text: linea, break: j > 0 ? 1 : 0, color: SUAVE, size: 18 })),
  }));

  const doc = new Document({
    styles: { default: { document: { run: { font: 'Arial', size: 20 } } } },
    sections: [{
      properties: { page: { margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
      children: [cabezal, ...cliente, p('', { despues: 120 }), renglones, p('', { despues: 120 }), totales, ...pie],
    }],
  });
  return Packer.toBlob(doc);
}
