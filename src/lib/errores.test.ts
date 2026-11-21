import { describe, it, expect } from 'vitest';
import { mensajeDeError } from './errores';

describe('mensajeDeError', () => {
  it('traduce credenciales incorrectas', () => {
    expect(mensajeDeError(new Error('Invalid login credentials'))).toBe('El mail o la contraseña no son correctos.');
  });
  it('avisa si no hay internet', () => {
    expect(mensajeDeError(new TypeError('Failed to fetch'))).toMatch(/conexión/);
  });
  it('avisa si la demo está apagada', () => {
    expect(mensajeDeError(new Error('Anonymous sign-ins are disabled'))).toMatch(/sin cuenta no está disponible/);
    expect(mensajeDeError(new Error('Signups not allowed for this instance'))).toMatch(/sin cuenta no está disponible/);
  });
  it('da un mensaje genérico para lo desconocido', () => {
    expect(mensajeDeError('xyz')).toMatch(/Algo salió mal/);
  });
});
