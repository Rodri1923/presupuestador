# Presupuestador

[![Tests y publicación](https://github.com/Rodri1923/presupuestador/actions/workflows/deploy.yml/badge.svg)](https://github.com/Rodri1923/presupuestador/actions/workflows/deploy.yml)

App web para armar presupuestos de sanitaria paso a paso, con la hoja a la vista mientras se completa y descarga en PDF o Word.

**[Probala sin cuenta →](https://rodri1923.github.io/presupuestador/?demo)** (abre una sanitaria de ejemplo que funciona entera en tu navegador: lo que cambies queda solo ahí)

![Armando un presupuesto: cliente, materiales y mano de obra, con la hoja actualizándose al lado](docs/armar.gif)

## El problema

La hice para una sanitaria chica de Uruguay. El dueño presupuesta en papel y después lo pasa a Word para mandarlo; cuando cambia el precio de un material tiene que acordarse de corregirlo en cada presupuesto nuevo. En un par de años se jubila y queda un empleado que tiene que aprender esa parte administrativa.

Por eso la app tiene que poder usarla alguien que casi no usa la computadora: botones grandes, una pregunta por paso, textos en castellano rioplatense y nada que haya que configurar dos veces.

## Qué hace

- **Cinco pasos:** cliente → materiales → mano de obra → viáticos → condiciones. A la derecha, la hoja tal cual sale en el PDF. En el celular, dos pestañas: “Armar” y “Ver presupuesto”.
- **Lista de materiales que se arma sola:** se busca escribiendo (sin importar tildes); si un material no está, se agrega en el momento. El mismo material puede tener varias unidades (por tira y por metro) con su precio cada una.
- **“¿Guardar este precio?”** Al cambiar un precio en un presupuesto, pregunta si es *para siempre* (cambia la lista, con la fecha de hoy) o *solo para este presupuesto*. Los presupuestos guardan sus propios precios: cambiar la lista no toca los ya hechos.
- **Precios viejos a la vista:** los materiales con precio de hace más de 3 meses aparecen en naranja. Un presupuesto viejo con precios distintos a los de hoy ofrece una **copia actualizada**, sin tocar el original.
- **Mano de obra** por día o por hora (oficial, medio oficial, peón) y **viáticos** por km y comidas, con las tarifas de Configuración.
- **Se guarda solo.** La numeración (0001, 0002…) la asigna la base, así no se repite aunque dos personas presupuesten a la vez.
- **PDF y Word** armados en el navegador, sin servidor.

| Inicio | Precios de hoy | PDF |
|---|---|---|
| ![Lista de presupuestos](docs/inicio.png) | ![Comparación con los precios de hoy](docs/precios-de-hoy.png) | ![PDF descargado](docs/pdf.png) |

| Celular: armar | Celular: hoja |
|---|---|
| <img src="docs/celular-armar.png" width="260" alt="Paso de mano de obra en el celular"> | <img src="docs/celular-hoja.png" width="260" alt="Vista de la hoja en el celular"> |

## Decisiones

- **Las cuentas, separadas de la pantalla.** `src/lib/cuentas.ts` tiene los totales, el pasaje a renglones de la base y la comparación con los precios de hoy, sin React ni Supabase, y con tests. `src/lib/hoja.ts` arma los textos de la hoja una sola vez: la vista previa, el PDF y el Word salen de ahí, así no pueden mostrar cosas distintas.
- **Seguridad en la base, no en la app.** Cada tabla tiene RLS por empresa (dueño y empleado ven lo mismo, nadie más). Las funciones que necesitan saltarse la RLS (numeración, crear empresa, demo) están cerradas para el rol `anon`.
- **Guardar en una sola transacción.** `guardar_presupuesto` actualiza los datos y reemplaza todos los renglones juntos: si se corta internet a mitad de camino no queda un presupuesto a medias.
- **Números a la uruguaya.** Se escribe `1.500` o `18,50` y se lee bien (`leerNumero`); la fecha de los presupuestos se manda desde el navegador porque la base está en UTC y de noche daba el día siguiente.
- **Demo sin servidor.** “Probar sin cuenta” no toca la base: `src/lib/demo.ts` imita la parte del cliente de Supabase que usa la app y guarda los datos en el navegador. Así el link funciona aunque el proyecto de Supabase esté pausado (el plan gratis lo pausa sin uso), y las mismas funciones de la app tienen tests contra esa demo.
- **Liviana al abrir.** jsPDF y docx se cargan recién al tocar “Descargar”.
- **Costo cero:** GitHub Pages para la app y el plan gratis de Supabase para la base y el login. Las cuentas son solo por invitación.

## Stack

React 19 + TypeScript (Vite) · Supabase (Postgres, Auth, RLS) · jsPDF + jspdf-autotable · docx · Vitest · oxlint · GitHub Actions + GitHub Pages

```
src/
  pantallas/    Inicio, ArmarPresupuesto, Configuracion, Login…
  componentes/  HojaPresupuesto, BuscarMaterial, PreguntaPrecio, NumeroEnLinea…
  lib/          cuentas, hoja, pdf, word, numeros, fechas (+ tests) y acceso a Supabase
supabase/migrations/  esquema, RLS, funciones y demo
```

## Correr en local

Necesita un proyecto de Supabase con las migraciones de `supabase/migrations/` aplicadas en orden, y un `.env.local` con sus datos (ver `.env.example`).

```bash
npm install
npm run dev     # http://localhost:5173/presupuestador/
npm test
npm run lint
```

Cada push a `main` corre lint, tests y build, y publica en GitHub Pages.

## Lo que sigue

- Elegir qué tan detallado sale el PDF (por ejemplo, solo totales por sección).
- Historial con buscador.
- Subir el logo de la empresa (hoy se usan las iniciales).
