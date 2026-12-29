import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GaleriaImagenes from './GaleriaImagenes';
import { useGaleriaFormulario } from '@/shared/hooks/useGaleriaFormulario';

const A = 'https://cdn.hycon.lat/frente.webp';
const B = 'https://cdn.hycon.lat/perfil.webp';

// Galeria con su estado real: probar el componente suelto no diria si se integran bien
function Galeria({ iniciales = [], maximo = 5 }: { iniciales?: string[]; maximo?: number }) {
  const galeria = useGaleriaFormulario(iniciales, maximo);
  return (
    <>
      <GaleriaImagenes
        etiqueta="Imágenes del producto"
        imagenes={galeria.imagenes}
        maximo={maximo}
        onCambiar={galeria.cambiar}
        onQuitar={galeria.quitar}
        onHacerPrincipal={galeria.hacerPrincipal}
      />
      <p>Orden: {galeria.imagenes.filter((i) => i.url).map((i) => i.url).join(' | ')}</p>
    </>
  );
}

describe('galeria de imagenes del producto', () => {
  it('muestra cuantas fotos hay y cuantas caben', () => {
    render(<Galeria iniciales={[A, B]} />);
    expect(screen.getByText('2 de 5')).toBeInTheDocument();
  });

  // Lo que pidio el cliente: poder cargar mas de una foto por producto
  it('ofrece una casilla libre para agregar otra foto', () => {
    render(<Galeria iniciales={[A]} />);
    expect(screen.getByText('Portada')).toBeInTheDocument();
    expect(screen.getByText('Foto 2')).toBeInTheDocument();
  });

  it('no ofrece mas casillas al llegar al tope', () => {
    render(<Galeria iniciales={[A, B]} maximo={2} />);
    expect(screen.queryByText('Foto 3')).not.toBeInTheDocument();
  });

  it('deja quitar una foto ya cargada', async () => {
    const usuario = userEvent.setup();
    render(<Galeria iniciales={[A, B]} />);
    await usuario.click(screen.getAllByRole('button', { name: /quitar foto/i })[0]);
    expect(screen.getByText(`Orden: ${B}`)).toBeInTheDocument();
  });

  it('deja ascender una foto a portada', async () => {
    const usuario = userEvent.setup();
    render(<Galeria iniciales={[A, B]} />);
    await usuario.click(screen.getByRole('button', { name: /usar como portada/i }));
    expect(screen.getByText(`Orden: ${B} | ${A}`)).toBeInTheDocument();
  });

  // La portada ya lo es: ofrecer el boton solo confundiria
  it('no ofrece ascender la que ya es portada', () => {
    render(<Galeria iniciales={[A]} />);
    expect(screen.queryByRole('button', { name: /usar como portada/i })).not.toBeInTheDocument();
  });

  it('no ofrece acciones sobre una casilla vacia', () => {
    render(<Galeria iniciales={[]} />);
    expect(screen.queryByRole('button', { name: /quitar foto/i })).not.toBeInTheDocument();
  });
});
