/**
 * Puente con las dos librerias de Culqi, que se cargan por script desde su CDN.
 *
 * Se usa el Custom Checkout y no el v4: la propia documentacion de Culqi avisa
 * de que el v4 "dejara de estar disponible pronto".
 */

const URL_CHECKOUT = 'https://js.culqi.com/checkout-js';
const URL_3DS = 'https://3ds.culqi.com';

/** Lo que devuelve el banco tras autenticar; se reenvia al cobrar por segunda vez */
export interface Autenticacion3DS {
  eci: string;
  xid: string;
  cavv: string;
  protocolVersion: string;
  directoryServerTransactionId?: string;
}

/**
 * Los medios de pago que Culqi puede mostrar. Van nombrados uno a uno y no
 * como un objeto suelto: una clave mal escrita se ignora sin avisar y el medio
 * aparece igual.
 */
export interface MediosDePago {
  tarjeta: boolean;
  yape: boolean;
  bancaMovil: boolean;
  agente: boolean;
  billetera: boolean;
  cuotealo: boolean;
}

export interface ConfigCheckout {
  settings: { title: string; currency: string; amount: number };
  client?: { email?: string; firstName?: string; lastName?: string };
  options: {
    lang: string;
    installments: boolean;
    modal: boolean;
    paymentMethods: MediosDePago;
  };
  appearance: Record<string, unknown>;
}

export interface InstanciaCheckout {
  open(): void;
  close(): void;
  culqi: () => void;
  token?: { id: string };
  error?: { user_message?: string; merchant_message?: string };
}

interface VentanaCulqi {
  CulqiCheckout?: new (llavePublica: string, config: ConfigCheckout) => InstanciaCheckout;
  Culqi3DS?: {
    publicKey?: string;
    settings?: unknown;
    options?: unknown;
    generateDevice(): Promise<string | null>;
    initAuthentication(tokenId: string): Promise<void>;
    reset(): void;
  };
}

const ventana = () => window as unknown as Window & VentanaCulqi;

// Un script por URL: si ya esta en la pagina se reutiliza la misma promesa
const cargas = new Map<string, Promise<void>>();

const cargarScript = (url: string): Promise<void> => {
  const pendiente = cargas.get(url);
  if (pendiente) return pendiente;

  const promesa = new Promise<void>((resolver, rechazar) => {
    const etiqueta = document.createElement('script');
    etiqueta.src = url;
    etiqueta.async = true;
    etiqueta.onload = () => resolver();
    etiqueta.onerror = () => {
      // Si falla se olvida, para que un reintento vuelva a pedirlo
      cargas.delete(url);
      rechazar(new Error('No se pudo cargar el formulario de pago'));
    };
    document.body.appendChild(etiqueta);
  });

  cargas.set(url, promesa);
  return promesa;
};

export const cargarLibreriasCulqi = async (llavePublica: string): Promise<void> => {
  await Promise.all([cargarScript(URL_CHECKOUT), cargarScript(URL_3DS)]);
  const culqi3DS = ventana().Culqi3DS;
  if (!culqi3DS) throw new Error('No se pudo cargar la autenticación del banco');
  culqi3DS.publicKey = llavePublica;
};

export const crearCheckout = (llavePublica: string, config: ConfigCheckout): InstanciaCheckout => {
  const Constructor = ventana().CulqiCheckout;
  if (!Constructor) throw new Error('No se pudo cargar el formulario de pago');
  return new Constructor(llavePublica, config);
};

/**
 * Identificador del dispositivo que pide el motor antifraude. Si no se puede
 * generar, el cobro se intenta igual: Culqi solo lo recomienda.
 */
export const generarDevice = async (): Promise<string | null> => {
  try {
    return (await ventana().Culqi3DS?.generateDevice()) ?? null;
  } catch {
    return null;
  }
};

export const configurar3DS = (
  llavePublica: string,
  totalCentimos: number,
  correo: string,
  urlRetorno: string
): void => {
  const culqi3DS = ventana().Culqi3DS;
  if (!culqi3DS) return;
  // Hay que reconfigurarla en cada cobro: la libreria guarda estado entre intentos
  // y reset() tambien borra la llave, asi que se vuelve a poner
  culqi3DS.reset();
  culqi3DS.publicKey = llavePublica;
  culqi3DS.settings = {
    charge: { totalAmount: totalCentimos, returnUrl: urlRetorno },
    card: { email: correo },
  };
};

/**
 * Abre el formulario del banco y espera su veredicto.
 *
 * El resultado no llega por promesa sino por un evento "message" al propio
 * origen, asi que se escucha y se traduce a algo que se pueda esperar.
 */
export const autenticar3DS = (tokenId: string): Promise<Autenticacion3DS> =>
  new Promise((resolver, rechazar) => {
    const alRecibir = (evento: MessageEvent) => {
      // Solo del propio origen: cualquier otro iframe podria falsear el resultado
      if (evento.origin !== window.location.origin) return;
      const datos = evento.data as { parameters3DS?: Autenticacion3DS; error?: string };
      if (datos?.parameters3DS) {
        window.removeEventListener('message', alRecibir);
        resolver(datos.parameters3DS);
      } else if (datos?.error) {
        window.removeEventListener('message', alRecibir);
        rechazar(new Error(datos.error));
      }
    };

    window.addEventListener('message', alRecibir);
    ventana()
      .Culqi3DS?.initAuthentication(tokenId)
      .catch((fallo: unknown) => {
        window.removeEventListener('message', alRecibir);
        rechazar(fallo instanceof Error ? fallo : new Error('No se pudo autenticar la tarjeta'));
      });
  });

export const aCentimos = (soles: number): number => Math.round(soles * 100);

/** Se usa para distinguir "cerro el formulario" de un fallo de verdad */
export const CANCELADO = 'culqi-cancelado';

/**
 * Avisa cuando el cliente cierra el formulario de Culqi sin pagar.
 *
 * Culqi no ofrece ningun aviso de cierre, pero al cerrarse quita su iframe del
 * documento. Sin esto, cerrar el formulario dejaba la pantalla esperando para
 * siempre a una respuesta que ya no iba a llegar.
 */
export const alCerrarCheckout = (alCerrar: () => void): (() => void) => {
  const hayMarco = () => document.querySelector('iframe.culqi_checkout') !== null;
  let aparecio = hayMarco();

  const observador = new MutationObserver(() => {
    if (hayMarco()) {
      aparecio = true;
      return;
    }
    if (!aparecio) return;
    observador.disconnect();
    alCerrar();
  });

  observador.observe(document.body, { childList: true, subtree: true });
  return () => observador.disconnect();
};
