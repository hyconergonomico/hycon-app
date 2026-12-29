import { useState } from 'react';
import { subirImagenApi } from '@/shared/servicios/imagenes.api';
import type { ValorImagen } from '@/shared/ui/organismos/ZonaImagen';

const vacia = (): ValorImagen => ({ archivo: null, url: '' });

const tieneContenido = (imagen: ValorImagen) => imagen.archivo !== null || imagen.url.trim() !== '';

// Un hueco al final para que siempre se pueda agregar una foto mas
const conHueco = (lista: ValorImagen[], maximo: number): ValorImagen[] => {
  const llenas = lista.filter(tieneContenido);
  return llenas.length < maximo ? [...llenas, vacia()] : llenas;
};

/**
 * Estado de la galeria de un producto. La primera foto con contenido es la
 * principal: es la que sale en la tarjeta del catalogo.
 *
 * Los archivos elegidos no se suben hasta guardar, asi cancelar no deja
 * archivos huerfanos en el servidor.
 */
export function useGaleriaFormulario(urlsIniciales: string[], maximo: number) {
  const inicial = urlsIniciales.map((url) => ({ archivo: null, url }));
  const [imagenes, setImagenes] = useState<ValorImagen[]>(() => conHueco(inicial, maximo));

  const urlsActuales = imagenes.filter(tieneContenido);
  const cambio =
    urlsActuales.length !== urlsIniciales.length ||
    urlsActuales.some((imagen, i) => imagen.archivo !== null || imagen.url !== urlsIniciales[i]);

  const cambiar = (indice: number, valor: ValorImagen) =>
    setImagenes((previo) => conHueco(previo.map((img, i) => (i === indice ? valor : img)), maximo));

  const quitar = (indice: number) =>
    setImagenes((previo) => conHueco(previo.filter((_, i) => i !== indice), maximo));

  // Mueve una foto al frente: pasa a ser la portada del producto
  const hacerPrincipal = (indice: number) =>
    setImagenes((previo) => {
      const elegida = previo[indice];
      if (!elegida || !tieneContenido(elegida)) return previo;
      return conHueco([elegida, ...previo.filter((_, i) => i !== indice)], maximo);
    });

  // Sube lo que falte y devuelve las URL definitivas, en orden.
  // Lo ya subido se guarda en el estado para que un segundo intento no repita la subida.
  const resolverUrls = async (): Promise<string[]> => {
    const resueltas = await Promise.all(
      urlsActuales.map(async (imagen) =>
        imagen.archivo ? await subirImagenApi(imagen.archivo) : imagen.url.trim()
      )
    );
    setImagenes(conHueco(resueltas.map((url) => ({ archivo: null, url })), maximo));
    return resueltas;
  };

  return { imagenes, cambiar, quitar, hacerPrincipal, cambio, resolverUrls, llenas: urlsActuales.length };
}
