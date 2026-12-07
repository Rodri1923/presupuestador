/** Baja un archivo armado en el navegador, con el nombre dado. */
export function bajarArchivo(contenido: Blob, nombre: string) {
  const url = URL.createObjectURL(contenido);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Safari necesita que el link siga vivo un ratito después del clic
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
