import { peticion } from '@/shared/utilidades/cliente-http';
import type { Autenticacion3DS } from '@/features/carrito/utilidades/culqi';

const BASE = '/api/v1/pagos';

export interface ConfiguracionPago {
  habilitado: boolean;
  llavePublica: string;
  montoMinimo: number;
  montoMaximo: number;
}

export interface CobroTarjeta {
  pedidoUuid: string;
  tokenId: string;
  deviceFingerPrintId: string;
  autenticacion3DS?: Autenticacion3DS;
}

export type ResultadoCobro = { estado: 'pagado'; cargoId: string; mensaje: string } | { estado: 'requiere-3ds' };

// La llave publica se pide al servidor y no se hornea en el build: asi rotarla
// no obliga a volver a compilar el frontend
export const obtenerConfiguracionPagoApi = (senal?: AbortSignal) =>
  peticion<ConfiguracionPago>(`${BASE}/configuracion`, { senal });

export const cobrarConTarjetaApi = (cobro: CobroTarjeta) =>
  peticion<ResultadoCobro>(`${BASE}/culqi`, { metodo: 'POST', cuerpo: cobro, autenticada: true });
