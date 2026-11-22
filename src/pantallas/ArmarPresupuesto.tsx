/** Pantalla para armar un presupuesto. Por ahora en construcción (próximo paso). */
export default function ArmarPresupuesto({ alVolver }: { alVolver: () => void }) {
  return (
    <main className="pagina">
      <header className="barra">
        <button type="button" className="volver" onClick={alVolver}>← Volver</button>
        <h1>Nuevo presupuesto</h1>
      </header>
      <div className="formulario">
        <div className="seccion vacio">
          <h2>En construcción</h2>
          <p className="ayuda">Muy pronto vas a poder armar el presupuesto acá, paso a paso.</p>
        </div>
      </div>
    </main>
  );
}
