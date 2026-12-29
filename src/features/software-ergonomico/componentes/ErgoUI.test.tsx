import { useState } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DialogoErgo, SiNo } from './ErgoUI';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});

describe('cierre protegido del editor', () => {
  it('restaura el desplazamiento al descartar desde la confirmación', async () => {
    function Ejemplo() {
      const [abierto, setAbierto] = useState(true);
      return abierto ? <DialogoErgo titulo="Ficha" sucio onCerrar={() => setAbierto(false)}>
        {cerrar => <button onClick={cerrar}>Cerrar ficha</button>}
      </DialogoErgo> : <p>Ficha cerrada</p>;
    }
    const previo = document.body.style.overflow;
    const user = userEvent.setup();
    render(<Ejemplo />);
    expect(document.body.style.overflow).toBe('hidden');
    await user.click(screen.getByRole('button', { name: 'Cerrar ficha' }));
    expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Descartar y salir' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Ficha cerrada')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe(previo);
  });
});

describe('quitar una respuesta marcada por error', () => {
  function Pregunta() {
    const [valor, setValor] = useState<boolean | null>(null);
    return <>
      <SiNo etiqueta="Postura forzada" valor={valor} onChange={setValor} />
      <p>Estado: {valor === null ? 'sin responder' : valor ? 'si' : 'no'}</p>
    </>;
  }

  it('deja volver a sin responder despues de marcar No', async () => {
    const usuario = userEvent.setup();
    render(<Pregunta />);
    await usuario.click(screen.getByRole('radio', { name: 'No' }));
    expect(screen.getByText('Estado: no')).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: /quitar respuesta/i }));
    expect(screen.getByText('Estado: sin responder')).toBeInTheDocument();
  });

  // Mientras no hay respuesta no hay nada que quitar: el texto es solo una nota
  it('no ofrece el boton mientras la pregunta sigue sin responder', () => {
    render(<Pregunta />);
    expect(screen.queryByRole('button', { name: /quitar respuesta/i })).not.toBeInTheDocument();
    expect(screen.getByText('Sin responder')).toBeInTheDocument();
  });

  // Se veia igual que el texto de ayuda y el cliente no sabia que se podia pulsar
  it('presenta el quitar como boton y no como texto suelto', async () => {
    const usuario = userEvent.setup();
    render(<Pregunta />);
    await usuario.click(screen.getByRole('radio', { name: 'Sí' }));
    expect(screen.getByRole('button', { name: /quitar respuesta/i })).toHaveClass('er-choice-clear');
  });
});
