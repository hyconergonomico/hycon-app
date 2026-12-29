import { Icon } from '@iconify/react';
import ZonaImagen, { type ValorImagen } from '@/shared/ui/organismos/ZonaImagen';
import MensajeCampo from '@/shared/ui/atomos/MensajeCampo';
import { useId } from 'react';

interface Props {
  etiqueta: string;
  imagenes: ValorImagen[];
  maximo: number;
  onCambiar: (indice: number, valor: ValorImagen) => void;
  onQuitar: (indice: number) => void;
  onHacerPrincipal: (indice: number) => void;
  error?: string;
}

const tieneContenido = (imagen: ValorImagen) => imagen.archivo !== null || imagen.url.trim() !== '';

/**
 * Varias fotos de un mismo registro. La primera es la portada: es la que se ve
 * en la tarjeta del catalogo y en los resultados de busqueda.
 */
export default function GaleriaImagenes({
  etiqueta,
  imagenes,
  maximo,
  onCambiar,
  onQuitar,
  onHacerPrincipal,
  error,
}: Props) {
  const idError = useId();
  const llenas = imagenes.filter(tieneContenido).length;

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-hy-tinta">{etiqueta}</span>
        <span className="text-[12px] text-g-40">
          {llenas} de {maximo}
        </span>
      </div>

      <p className="mb-3 text-[12px] leading-relaxed text-g-50">
        La primera foto es la portada del producto. Puedes agregar hasta {maximo}.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {imagenes.map((imagen, indice) => {
          const llena = tieneContenido(imagen);
          return (
            <div key={indice} className="space-y-1.5">
              <ZonaImagen
                etiqueta={indice === 0 ? 'Portada' : `Foto ${indice + 1}`}
                insignia={indice === 0 && llena ? 'Principal' : llena ? '' : 'Agregar'}
                valor={imagen}
                onCambiar={(nuevo) => onCambiar(indice, nuevo)}
              />
              {llena && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {indice > 0 && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-[12px] text-primary hover:underline"
                      onClick={() => onHacerPrincipal(indice)}
                    >
                      <Icon icon="solar:star-bold" width="13" height="13" aria-hidden />
                      Usar como portada
                    </button>
                  )}
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-[12px] text-g-50 hover:text-hy-tinta hover:underline"
                    onClick={() => onQuitar(indice)}
                  >
                    <Icon icon="solar:trash-bin-minimalistic-bold" width="13" height="13" aria-hidden />
                    Quitar foto
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <MensajeCampo id={idError} error={error} />
    </div>
  );
}
