import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useGaleriaFormulario } from './useGaleriaFormulario';
import { subirImagenApi } from '@/shared/servicios/imagenes.api';

vi.mock('@/shared/servicios/imagenes.api');

const A = 'https://cdn.hycon.lat/a.webp';
const B = 'https://cdn.hycon.lat/b.webp';
const C = 'https://cdn.hycon.lat/c.webp';

const archivo = (nombre: string) => new File(['x'], nombre, { type: 'image/webp' });

beforeEach(() => {
  vi.mocked(subirImagenApi).mockReset();
});

describe('useGaleriaFormulario', () => {
  // Sin el hueco no habria donde soltar la siguiente foto
  it('deja siempre una casilla libre al final mientras quepan mas', () => {
    const { result } = renderHook(() => useGaleriaFormulario([A, B], 5));
    expect(result.current.imagenes).toHaveLength(3);
    expect(result.current.llenas).toBe(2);
  });

  it('no deja casilla libre al llegar al tope', () => {
    const { result } = renderHook(() => useGaleriaFormulario([A, B, C], 3));
    expect(result.current.imagenes).toHaveLength(3);
  });

  it('agrega una foto en la casilla libre y abre otra', () => {
    const { result } = renderHook(() => useGaleriaFormulario([A], 5));
    act(() => result.current.cambiar(1, { archivo: null, url: B }));
    expect(result.current.llenas).toBe(2);
    expect(result.current.imagenes).toHaveLength(3);
  });

  it('quita una foto del medio sin dejar huecos', () => {
    const { result } = renderHook(() => useGaleriaFormulario([A, B, C], 5));
    act(() => result.current.quitar(1));
    expect(result.current.imagenes.filter((i) => i.url).map((i) => i.url)).toEqual([A, C]);
  });

  // La portada es la primera: por eso "usar como portada" la mueve al frente
  it('mueve al frente la que se marca como portada', () => {
    const { result } = renderHook(() => useGaleriaFormulario([A, B, C], 5));
    act(() => result.current.hacerPrincipal(2));
    expect(result.current.imagenes.filter((i) => i.url).map((i) => i.url)).toEqual([C, A, B]);
  });

  it('ignora el intento de hacer portada una casilla vacia', () => {
    const { result } = renderHook(() => useGaleriaFormulario([A], 5));
    act(() => result.current.hacerPrincipal(1));
    expect(result.current.imagenes.filter((i) => i.url).map((i) => i.url)).toEqual([A]);
  });

  it('avisa de cambios solo cuando la galeria deja de ser la inicial', () => {
    const { result } = renderHook(() => useGaleriaFormulario([A, B], 5));
    expect(result.current.cambio).toBe(false);
    act(() => result.current.quitar(0));
    expect(result.current.cambio).toBe(true);
  });

  it('reordenar cuenta como cambio', () => {
    const { result } = renderHook(() => useGaleriaFormulario([A, B], 5));
    act(() => result.current.hacerPrincipal(1));
    expect(result.current.cambio).toBe(true);
  });

  it('sube solo los archivos nuevos y conserva el orden', async () => {
    vi.mocked(subirImagenApi).mockResolvedValue(C);
    const { result } = renderHook(() => useGaleriaFormulario([A], 5));
    act(() => result.current.cambiar(1, { archivo: archivo('nueva.webp'), url: '' }));

    let urls: string[] = [];
    await act(async () => {
      urls = await result.current.resolverUrls();
    });

    expect(subirImagenApi).toHaveBeenCalledTimes(1);
    expect(urls).toEqual([A, C]);
  });

  // Si el guardado falla y se reintenta, el archivo ya subido no se sube otra vez
  it('no repite la subida en un segundo intento', async () => {
    vi.mocked(subirImagenApi).mockResolvedValue(C);
    const { result } = renderHook(() => useGaleriaFormulario([], 5));
    act(() => result.current.cambiar(0, { archivo: archivo('nueva.webp'), url: '' }));

    await act(async () => {
      await result.current.resolverUrls();
    });
    await act(async () => {
      await result.current.resolverUrls();
    });

    expect(subirImagenApi).toHaveBeenCalledTimes(1);
  });
});
