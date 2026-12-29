import { useCallback, useEffect, useRef, useState } from 'react';
import { aparienciaHycon } from '@/features/carrito/utilidades/apariencia-culqi';
import {
  cobrarConTarjetaApi,
  obtenerConfiguracionPagoApi,
  type ConfiguracionPago,
} from '@/features/carrito/servicios/pagos.api';
import {
  aCentimos,
  alCerrarCheckout,
  autenticar3DS,
  CANCELADO,
  cargarLibreriasCulqi,
  configurar3DS,
  crearCheckout,
  generarDevice,
  type InstanciaCheckout,
} from '@/features/carrito/utilidades/culqi';

export interface DatosDelPago {
  total: number;
  correo: string;
  /**
   * Registra el pedido. Se llama con la tarjeta ya tokenizada, nunca antes:
   * si el cliente cierra el formulario sin pagar, no queda ningun pedido.
   */
  registrarPedido: () => Promise<{ uuid: string; total: number }>;
}

interface Opciones {
  onPagado: () => void;
  onError: (mensaje: string) => void;
}

const mensajeDe = (fallo: unknown, porDefecto: string) =>
  fallo instanceof Error ? fallo.message : porDefecto;

/**
 * Cobro con tarjeta de punta a punta.
 *
 * Son dos intentos y no uno porque 3DS es obligatorio: el primero puede volver
 * con "requiere-3ds", se autentica con el banco y se repite el cargo con el
 * resultado. El token y el identificador del dispositivo tienen que ser los
 * mismos en los dos intentos; asi lo exige Culqi.
 */
export function usePagoTarjeta({ onPagado, onError }: Opciones) {
  const [configuracion, setConfiguracion] = useState<ConfiguracionPago | null>(null);
  const [cobrando, setCobrando] = useState(false);
  // El checkout abierto, para poder cerrarlo al terminar o al cancelar
  const abierto = useRef<InstanciaCheckout | null>(null);

  useEffect(() => {
    const control = new AbortController();
    obtenerConfiguracionPagoApi(control.signal)
      .then(setConfiguracion)
      // Si no se puede saber, se asume que no hay tarjeta y queda WhatsApp
      .catch(() => setConfiguracion({ habilitado: false, llavePublica: '', montoMinimo: 0, montoMaximo: 0 }));
    return () => control.abort();
  }, []);

  const cobrar = useCallback(
    async (datos: DatosDelPago) => {
      if (!configuracion?.habilitado || cobrando) return;

      setCobrando(true);
      try {
        await cargarLibreriasCulqi(configuracion.llavePublica);
        const centimos = aCentimos(datos.total);
        configurar3DS(configuracion.llavePublica, centimos, datos.correo, window.location.href);

        const tokenId = await pedirToken(configuracion.llavePublica, centimos, datos.correo, abierto);

        // Hasta aqui no existe ningun pedido: solo se crea con la tarjeta dada
        const pedido = await datos.registrarPedido();

        const deviceFingerPrintId = (await generarDevice()) ?? crypto.randomUUID();
        let respuesta = await cobrarConTarjetaApi({ pedidoUuid: pedido.uuid, tokenId, deviceFingerPrintId });

        if (respuesta.estado === 'requiere-3ds') {
          const autenticacion3DS = await autenticar3DS(tokenId);
          respuesta = await cobrarConTarjetaApi({
            pedidoUuid: pedido.uuid,
            tokenId,
            deviceFingerPrintId,
            autenticacion3DS,
          });
        }

        if (respuesta.estado === 'pagado') {
          onPagado();
        } else {
          // Dos vueltas y sigue pidiendo autenticar: no se insiste mas
          onError('No pudimos confirmar el pago con tu banco. Intenta de nuevo o escríbenos por WhatsApp.');
        }
      } catch (fallo) {
        // Cerrar el formulario es una decision del cliente, no un error
        if (!(fallo instanceof Error && fallo.message === CANCELADO)) {
          onError(mensajeDe(fallo, 'No se pudo completar el pago. No se te cobró nada.'));
        }
      } finally {
        abierto.current?.close();
        abierto.current = null;
        setCobrando(false);
      }
    },
    [configuracion, cobrando, onPagado, onError]
  );

  /**
   * Culqi no avisa cuando el cliente cierra su formulario sin pagar, asi que
   * sin esto la pantalla se quedaria esperando para siempre.
   */
  const cancelar = useCallback(() => {
    abierto.current?.close();
    abierto.current = null;
    setCobrando(false);
  }, []);

  return { configuracion, cobrando, cobrar, cancelar };
}

/** Tope que pone Yape por transaccion, en centimos: S/ 2000 */
const CENTIMOS_MAXIMO_YAPE = 200000;

/** Abre el formulario de Culqi y espera a que devuelva el token del pago */
const pedirToken = (
  llavePublica: string,
  centimos: number,
  correo: string,
  abierto: { current: InstanciaCheckout | null }
): Promise<string> =>
  new Promise((resolver, rechazar) => {
    // Si cierran el formulario sin dar la tarjeta, se sale en vez de esperar
    const dejarDeVigilar = alCerrarCheckout(() => rechazar(new Error(CANCELADO)));

    const checkout = crearCheckout(llavePublica, {
      settings: { title: 'Hycon', currency: 'PEN', amount: centimos },
      client: { email: correo },
      options: {
        lang: 'es',
        installments: true,
        modal: true,
        // Yape solo necesita currency y amount, que van arriba, y no admite
        // mas de S/ 2000. Los demas medios piden un "order" creado antes, que
        // no creamos: ofrecerlos daria un pago que nunca se completa.
        paymentMethods: {
          tarjeta: true,
          yape: centimos <= CENTIMOS_MAXIMO_YAPE,
          bancaMovil: false,
          agente: false,
          billetera: false,
          cuotealo: false,
        },
      },
      appearance: aparienciaHycon(window.location.origin),
    });

    checkout.culqi = () => {
      dejarDeVigilar();
      if (checkout.token) {
        resolver(checkout.token.id);
      } else {
        rechazar(new Error(checkout.error?.user_message || 'No pudimos validar tu tarjeta'));
      }
    };

    abierto.current = checkout;
    checkout.open();
  });
