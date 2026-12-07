import type { Hoja } from './hoja';

// Mismos colores que la hoja en pantalla
const AZUL: [number, number, number] = [31, 95, 168];
const TEXTO: [number, number, number] = [24, 34, 47];
const SUAVE: [number, number, number] = [93, 104, 120];
const LINEA: [number, number, number] = [221, 226, 232];
const BANDA: [number, number, number] = [241, 244, 247];

const MARGEN = 18;
const ANCHO = 210; // A4 en mm
const DERECHA = ANCHO - MARGEN;

/**
 * Arma el PDF del presupuesto en el navegador (sin servidor).
 * jsPDF se carga recién acá, para que la app no pese más al abrirla.
 */
export async function crearPdf(h: Hoja, inicialesEmpresa: string): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const alto = doc.internal.pageSize.getHeight();

  type Opciones = { tam?: number; color?: typeof TEXTO; negrita?: boolean; alinear?: 'right' | 'center' };
  const texto = (t: string, x: number, y: number, o: Opciones = {}) => {
    doc.setFont('helvetica', o.negrita ? 'bold' : 'normal');
    doc.setFontSize(o.tam ?? 10);
    doc.setTextColor(...(o.color ?? TEXTO));
    doc.text(t, x, y, o.alinear ? { align: o.alinear } : undefined);
  };
  const raya = (y: number) => {
    doc.setDrawColor(...LINEA);
    doc.setLineWidth(0.3);
    doc.line(MARGEN, y, DERECHA, y);
  };

  // Cabezal: logo (iniciales), empresa y número
  doc.setFillColor(...AZUL);
  doc.circle(MARGEN + 9, MARGEN + 8, 9, 'F');
  texto(inicialesEmpresa, MARGEN + 9, MARGEN + 12.5, { tam: 13, color: [255, 255, 255], negrita: true, alinear: 'center' });

  const xEmpresa = MARGEN + 23;
  const anchoEmpresa = DERECHA - 50 - xEmpresa;
  let y = MARGEN + 5;
  const nombre = doc.setFont('helvetica', 'bold').setFontSize(14).splitTextToSize(h.empresa.nombre, anchoEmpresa) as string[];
  nombre.forEach((linea) => { texto(linea, xEmpresa, y, { tam: 14, negrita: true }); y += 5.5; });
  for (const dato of [h.empresa.datos, h.empresa.direccion].filter(Boolean)) {
    const lineas = doc.setFont('helvetica', 'normal').setFontSize(9).splitTextToSize(dato, anchoEmpresa) as string[];
    lineas.forEach((l) => { texto(l, xEmpresa, y, { tam: 9, color: SUAVE }); y += 4.2; });
  }

  texto('PRESUPUESTO', DERECHA, MARGEN + 5, { tam: 13, color: AZUL, negrita: true, alinear: 'right' });
  if (h.numero) texto(`N° ${h.numero}`, DERECHA, MARGEN + 10.5, { tam: 9, color: SUAVE, alinear: 'right' });
  texto(h.fecha, DERECHA, MARGEN + 15, { tam: 9, color: SUAVE, alinear: 'right' });

  y = Math.max(y, MARGEN + 18) + 3;
  raya(y);

  // Cliente
  y += 7;
  doc.setFont('helvetica', 'bold').setFontSize(10);
  const etiqueta = 'Cliente: ';
  texto(etiqueta, MARGEN, y, { negrita: true });
  texto(h.cliente.nombre, MARGEN + doc.getTextWidth(etiqueta), y);
  if (h.cliente.detalle) {
    const lineas = doc.setFont('helvetica', 'normal').setFontSize(9).splitTextToSize(h.cliente.detalle, DERECHA - MARGEN) as string[];
    lineas.forEach((l) => { y += 4.5; texto(l, MARGEN, y, { tam: 9, color: SUAVE }); });
  }

  // Tabla: una fila de título por sección y después sus renglones
  const cuerpo = h.secciones.flatMap((s) => [
    [{ content: s.titulo, colSpan: 5, styles: { textColor: AZUL, fontStyle: 'bold' as const, cellPadding: { top: 3.5, bottom: 1, left: 2, right: 2 } } }],
    ...s.filas.map((f) => [f.descripcion, f.cantidad, f.unidad, f.precio, f.importe]),
  ]);
  autoTable(doc, {
    startY: y + 5,
    margin: { left: MARGEN, right: MARGEN },
    head: [['Descripción', 'Cant.', 'Unidad', 'Precio', 'Importe']],
    body: cuerpo.length ? cuerpo : [[{ content: 'Sin renglones.', colSpan: 5 }]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, textColor: TEXTO, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: BANDA, textColor: SUAVE, fontStyle: 'bold' },
    bodyStyles: { lineColor: LINEA, lineWidth: { bottom: 0.2 } },
    columnStyles: {
      // números, unidad y precios nunca se cortan en dos líneas: solo la descripción se acomoda
      0: { cellWidth: 'auto' },
      1: { halign: 'right', cellWidth: 'wrap' },
      2: { textColor: SUAVE, cellWidth: 'wrap' },
      3: { halign: 'right', cellWidth: 'wrap' },
      4: { halign: 'right', cellWidth: 'wrap' },
    },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index !== 0 && d.column.index !== 2) d.cell.styles.halign = 'right';
      // la fila de título de sección va sin raya abajo
      if (d.section === 'body' && d.cell.colSpan === 5) d.cell.styles.lineWidth = 0;
    },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Si lo que queda (totales y pie) no entra, va a una hoja nueva
  const nuevaHojaSiHaceFalta = (necesario: number) => {
    if (y + necesario > alto - MARGEN) { doc.addPage(); y = MARGEN + 5; }
  };

  // Totales a la derecha
  nuevaHojaSiHaceFalta(h.totales.length * 7 + 6);
  const xEtiqueta = DERECHA - 70;
  for (const t of h.totales) {
    if (t.total) {
      y += 1.5;
      doc.setFillColor(...AZUL);
      doc.roundedRect(xEtiqueta - 4, y - 6, DERECHA - xEtiqueta + 4, 9.5, 1.5, 1.5, 'F');
      texto(t.texto, xEtiqueta, y, { tam: 12, color: [255, 255, 255], negrita: true });
      texto(t.importe, DERECHA - 3, y, { tam: 12, color: [255, 255, 255], negrita: true, alinear: 'right' });
      y += 8;
    } else {
      texto(t.texto, xEtiqueta, y, { tam: 9.5 });
      texto(t.importe, DERECHA - 3, y, { tam: 9.5, alinear: 'right' });
      y += 5.5;
    }
  }

  // Pie: validez y condiciones
  y += 2;
  nuevaHojaSiHaceFalta(12);
  raya(y);
  y += 6;
  for (const parrafo of h.pie) {
    const lineas = doc.setFont('helvetica', 'normal').setFontSize(9).splitTextToSize(parrafo, DERECHA - MARGEN) as string[];
    for (const l of lineas) {
      nuevaHojaSiHaceFalta(5);
      texto(l, MARGEN, y, { tam: 9, color: SUAVE });
      y += 4.5;
    }
    y += 1;
  }

  // Si son varias hojas, "Hoja 1 de 2" abajo
  const paginas = doc.getNumberOfPages();
  if (paginas > 1) {
    for (let i = 1; i <= paginas; i++) {
      doc.setPage(i);
      texto(`Hoja ${i} de ${paginas}`, DERECHA, alto - 10, { tam: 8, color: SUAVE, alinear: 'right' });
    }
  }

  return doc.output('blob');
}
