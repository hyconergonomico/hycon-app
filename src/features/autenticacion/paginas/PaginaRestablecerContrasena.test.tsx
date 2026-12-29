import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PaginaRestablecerContrasena from './PaginaRestablecerContrasena';
import * as api from '@/features/autenticacion/servicios/autenticacion.api';
import { RUTAS } from '@/app/rutas/rutas';

vi.mock('@/features/autenticacion/servicios/autenticacion.api');

const TOKEN = 'a'.repeat(64);
const CLAVE = 'escritorio de arequipa 77';

const renderizar = (busqueda: string) =>
  render(
    <MemoryRouter initialEntries={[`${RUTAS.restablecerContrasena}${busqueda}`]}>
      <Routes>
        <Route path={RUTAS.restablecerContrasena} element={<PaginaRestablecerContrasena />} />
      </Routes>
    </MemoryRouter>
  );

const nueva = () => screen.getByLabelText(/contrase[nñ]a nueva/i);
const repetida = () => screen.getByLabelText(/repite la contrase[nñ]a/i);
const guardar = () => screen.getByRole('button', { name: /guardar contrase[nñ]a/i });

describe('PaginaRestablecerContrasena', () => {
  beforeEach(() => {
    vi.mocked(api.restablecerPasswordApi).mockReset().mockResolvedValue(undefined);
  });

  it('cambia la contrasena con el token del enlace', async () => {
    const usuario = userEvent.setup();
    renderizar(`?token=${TOKEN}`);

    await usuario.type(nueva(), CLAVE);
    await usuario.type(repetida(), CLAVE);
    await usuario.click(guardar());

    expect(api.restablecerPasswordApi).toHaveBeenCalledWith(TOKEN, CLAVE);
    expect(await screen.findByText(/contrase[nñ]a cambiada/i)).toBeInTheDocument();
  });

  // Quien recupera la cuenta debe saber que las otras sesiones se cerraron
  it('avisa de que se cerraron las demas sesiones', async () => {
    const usuario = userEvent.setup();
    renderizar(`?token=${TOKEN}`);

    await usuario.type(nueva(), CLAVE);
    await usuario.type(repetida(), CLAVE);
    await usuario.click(guardar());

    expect(await screen.findByText(/cerramos las sesiones/i)).toBeInTheDocument();
  });

  it('sin token no muestra el formulario', () => {
    renderizar('');

    expect(screen.queryByLabelText(/contrase[nñ]a nueva/i)).not.toBeInTheDocument();
    expect(screen.getByText(/este enlace no es v[aá]lido/i)).toBeInTheDocument();
  });

  // Un enlace que el correo partio en dos llega cortado: se ve aqui, sin ir al servidor
  it('con un token cortado no muestra el formulario', () => {
    renderizar('?token=abc123');

    expect(screen.getByText(/este enlace no es v[aá]lido/i)).toBeInTheDocument();
    expect(api.restablecerPasswordApi).not.toHaveBeenCalled();
  });

  it('exige que las dos contrasenas coincidan', async () => {
    const usuario = userEvent.setup();
    renderizar(`?token=${TOKEN}`);

    await usuario.type(nueva(), CLAVE);
    await usuario.type(repetida(), 'otra cosa distinta 99');
    await usuario.click(guardar());

    expect(await screen.findByText(/no son iguales/i)).toBeInTheDocument();
    expect(api.restablecerPasswordApi).not.toHaveBeenCalled();
  });

  it('una contrasena floja no llega al servidor', async () => {
    const usuario = userEvent.setup();
    renderizar(`?token=${TOKEN}`);

    await usuario.type(nueva(), '123456');
    await usuario.type(repetida(), '123456');
    await usuario.click(guardar());

    expect(api.restablecerPasswordApi).not.toHaveBeenCalled();
  });

  it('un enlace caducado se explica y se puede pedir otro', async () => {
    vi.mocked(api.restablecerPasswordApi).mockRejectedValue(
      new Error('El enlace ya no sirve. Pide uno nuevo desde "Olvide mi contrasena".')
    );
    const usuario = userEvent.setup();
    renderizar(`?token=${TOKEN}`);

    await usuario.type(nueva(), CLAVE);
    await usuario.type(repetida(), CLAVE);
    await usuario.click(guardar());

    expect(await screen.findByText(/ya no sirve/i)).toBeInTheDocument();
  });
});
