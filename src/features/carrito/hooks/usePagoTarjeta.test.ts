import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { usePagoTarjeta } from './usePagoTarjeta';
import * as api from '@/features/carrito/servicios/pagos.api';
import * as culqi from '@/features/carrito/utilidades/culqi';

vi.mock('@/features/carrito/servicios/pagos.api');
vi.mock('@/features/carrito/utilidades/culqi', async () => {
  const real = await vi.importActual<typeof culqi>('@/features/carrito/utilidades/culqi');
  return {
    ...real,
    cargarLibreriasCulqi: vi.fn().mockResolvedValue(undefined),
    configurar3DS: vi.fn(),
    crearCheckout: vi.fn(),
    generarDevice: vi.fn(),
    autenticar3DS: vi.fn(),
    alCerrarCheckout: vi.fn(() => () => {}),
  };
});

const CONFIG = { habilitado: true, llavePublica: 'pk_test_abc', montoMinimo: 3, montoMaximo: 9999 };
const DEVICE = '8019959c-fab1-49eb-bbbe-b846d308d8df';
const UUID_PEDIDO = '0192f0aa-1111-7000-8000-000000000001';
const registrarPedido = vi.fn().mockResolvedValue({ uuid: UUID_PEDIDO, total: 39.8 });
const PEDIDO = { total: 39.8, correo: 'ana@hycon.lat', registrarPedido };
const TRES_DS = { eci: '05', xid: '0201', cavv: '6361', protocolVersion: '2.1.0' };

const onPagado = vi.fn();
const onError = vi.fn();

// Checkout de mentira: devuelve el token en cuanto le abren
const checkoutQueDevuelve = (token: string | null) => {
  const instancia = { open: vi.fn(), close: vi.fn(), culqi: () => {}, token: token ? { id: token } : undefined, error: token ? undefined : { user_message: 'Tarjeta inválida' } };
  instancia.open = vi.fn(() => instancia.culqi());
  return instancia;
};

const montar = async () => {
  const resultado = renderHook(() => usePagoTarjeta({ onPagado, onError }));
  await waitFor(() => expect(resultado.result.current.configuracion).not.toBeNull());
  return resultado;
};

beforeEach(() => {
  vi.clearAllMocks();
  registrarPedido.mockResolvedValue({ uuid: UUID_PEDIDO, total: 39.8 });
  vi.mocked(api.obtenerConfiguracionPagoApi).mockResolvedValue(CONFIG);
  vi.mocked(culqi.cargarLibreriasCulqi).mockResolvedValue(undefined);
  vi.mocked(culqi.generarDevice).mockResolvedValue(DEVICE);
  vi.mocked(culqi.crearCheckout).mockReturnValue(checkoutQueDevuelve('tkn_test_ok'));
  vi.mocked(api.cobrarConTarjetaApi).mockResolvedValue({ estado: 'pagado', cargoId: 'chr_test_1', mensaje: 'Pago aprobado' });
});

describe('cobro en un solo intento', () => {
  it('cobra con el token y el dispositivo que dio Culqi', async () => {
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(api.cobrarConTarjetaApi).toHaveBeenCalledWith({
      pedidoUuid: UUID_PEDIDO,
      tokenId: 'tkn_test_ok',
      deviceFingerPrintId: DEVICE,
    });
    expect(onPagado).toHaveBeenCalled();
  });

  it('no vuelve a quedarse procesando al terminar', async () => {
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));
    expect(result.current.cobrando).toBe(false);
  });
});

describe('cobro que pasa por 3DS', () => {
  beforeEach(() => {
    vi.mocked(api.cobrarConTarjetaApi)
      .mockResolvedValueOnce({ estado: 'requiere-3ds' })
      .mockResolvedValueOnce({ estado: 'pagado', cargoId: 'chr_test_2', mensaje: 'Pago aprobado' });
    vi.mocked(culqi.autenticar3DS).mockResolvedValue(TRES_DS);
  });

  it('autentica y repite el cargo con el resultado del banco', async () => {
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(culqi.autenticar3DS).toHaveBeenCalledWith('tkn_test_ok');
    expect(api.cobrarConTarjetaApi).toHaveBeenCalledTimes(2);
    expect(api.cobrarConTarjetaApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ autenticacion3DS: TRES_DS })
    );
    expect(onPagado).toHaveBeenCalled();
  });

  // Culqi exige que el segundo intento lleve el mismo token y el mismo device
  it('reusa el mismo token y dispositivo en los dos intentos', async () => {
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    const [primero, segundo] = vi.mocked(api.cobrarConTarjetaApi).mock.calls.map(([datos]) => datos);
    expect(segundo.tokenId).toBe(primero.tokenId);
    expect(segundo.deviceFingerPrintId).toBe(primero.deviceFingerPrintId);
  });

  it('avisa si el banco rechaza la autenticacion', async () => {
    vi.mocked(culqi.autenticar3DS).mockRejectedValue(new Error('No se pudo autenticar la transacción'));
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(onError).toHaveBeenCalledWith('No se pudo autenticar la transacción');
    expect(onPagado).not.toHaveBeenCalled();
  });

  // Si tras autenticar sigue pidiendo 3DS no se entra en bucle
  it('no insiste si el segundo intento vuelve a pedir autenticacion', async () => {
    vi.mocked(api.cobrarConTarjetaApi).mockReset().mockResolvedValue({ estado: 'requiere-3ds' });
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(api.cobrarConTarjetaApi).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('WhatsApp'));
  });
});

describe('cuando algo falla', () => {
  it('avisa si la tarjeta no se pudo tokenizar', async () => {
    vi.mocked(culqi.crearCheckout).mockReturnValue(checkoutQueDevuelve(null));
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(onError).toHaveBeenCalledWith('Tarjeta inválida');
    expect(api.cobrarConTarjetaApi).not.toHaveBeenCalled();
  });

  it('traslada el motivo del rechazo del servidor', async () => {
    vi.mocked(api.cobrarConTarjetaApi).mockRejectedValue(new Error('Tarjeta sin fondos'));
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(onError).toHaveBeenCalledWith('Tarjeta sin fondos');
  });

  // Sin device el cargo se intenta igual: Culqi solo lo recomienda
  it('inventa un identificador si Culqi no lo genera', async () => {
    vi.mocked(culqi.generarDevice).mockResolvedValue(null);
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(api.cobrarConTarjetaApi).toHaveBeenCalledWith(
      expect.objectContaining({ deviceFingerPrintId: expect.stringMatching(/^[0-9a-f-]{36}$/) })
    );
  });

  it('deja de procesar aunque falle', async () => {
    vi.mocked(culqi.cargarLibreriasCulqi).mockRejectedValue(new Error('sin red'));
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(result.current.cobrando).toBe(false);
    expect(onError).toHaveBeenCalledWith('sin red');
  });
});

describe('sin pasarela disponible', () => {
  it('no intenta cobrar si las llaves no estan puestas', async () => {
    vi.mocked(api.obtenerConfiguracionPagoApi).mockResolvedValue({ ...CONFIG, habilitado: false });
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(culqi.crearCheckout).not.toHaveBeenCalled();
    expect(api.cobrarConTarjetaApi).not.toHaveBeenCalled();
  });

  // Si la configuracion no carga, la tienda sigue vendiendo por WhatsApp
  it('se queda sin tarjeta cuando el servidor no responde', async () => {
    vi.mocked(api.obtenerConfiguracionPagoApi).mockRejectedValue(new Error('caido'));
    const { result } = await montar();

    expect(result.current.configuracion).toMatchObject({ habilitado: false });
  });
});

describe('el pedido no se crea hasta tener la tarjeta', () => {
  // Lo que pasaba antes: cerraban el formulario de Culqi y quedaba un pedido
  // pendiente que nadie iba a pagar
  it('no registra nada si la tarjeta no se llego a tokenizar', async () => {
    vi.mocked(culqi.crearCheckout).mockReturnValue(checkoutQueDevuelve(null));
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(registrarPedido).not.toHaveBeenCalled();
  });

  it('registra el pedido despues de tokenizar y antes de cobrar', async () => {
    const orden: string[] = [];
    registrarPedido.mockImplementation(() => {
      orden.push('pedido');
      return Promise.resolve({ uuid: UUID_PEDIDO, total: 39.8 });
    });
    vi.mocked(api.cobrarConTarjetaApi).mockImplementation(() => {
      orden.push('cobro');
      return Promise.resolve({ estado: 'pagado', cargoId: 'chr_test_1', mensaje: 'Pago aprobado' });
    });

    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(orden).toEqual(['pedido', 'cobro']);
  });

  // El pedido existe en el servidor, pero sin cobro no se da por pagado
  it('si el cobro falla avisa del fallo y no lo da por pagado', async () => {
    vi.mocked(api.cobrarConTarjetaApi).mockRejectedValue(new Error('Tarjeta sin fondos'));
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(onError).toHaveBeenCalledWith('Tarjeta sin fondos');
    expect(onPagado).not.toHaveBeenCalled();
  });

  it('no cobra si el pedido no se pudo registrar', async () => {
    registrarPedido.mockRejectedValue(new Error('Un articulo del pedido ya no esta disponible'));
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(api.cobrarConTarjetaApi).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith('Un articulo del pedido ya no esta disponible');
  });
});


describe('cuando cierran el formulario de Culqi sin pagar', () => {
  beforeEach(() => {
    // Nunca llega token: el formulario se cierra antes
    vi.mocked(culqi.crearCheckout).mockReturnValue({
      open: vi.fn(),
      close: vi.fn(),
      culqi: () => {},
    } as unknown as ReturnType<typeof culqi.crearCheckout>);
    vi.mocked(culqi.alCerrarCheckout).mockImplementation((alCerrar) => {
      setTimeout(alCerrar, 0);
      return () => {};
    });
  });

  // Antes se quedaba esperando una respuesta que ya no iba a llegar
  it('deja de procesar en vez de esperar para siempre', async () => {
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(result.current.cobrando).toBe(false);
  });

  it('no lo trata como error: cerrar es decision del cliente', async () => {
    const { result } = await montar();
    await act(() => result.current.cobrar(PEDIDO));

    expect(onError).not.toHaveBeenCalled();
    expect(registrarPedido).not.toHaveBeenCalled();
  });
});

describe('los medios de pago que se ofrecen', () => {
  // Pedir el checkout y devolver las opciones con las que se armo
  const opcionesDelCheckout = async (total: number) => {
    const { result } = await montar();
    await act(() => result.current.cobrar({ ...PEDIDO, total }));
    return vi.mocked(culqi.crearCheckout).mock.calls[0][1].options;
  };

  it('solo ofrece tarjeta y Yape', async () => {
    const { paymentMethods } = await opcionesDelCheckout(39.8);

    expect(paymentMethods).toEqual({
      tarjeta: true,
      yape: true,
      bancaMovil: false,
      agente: false,
      billetera: false,
      cuotealo: false,
    });
  });

  // Los demas medios piden un "order" creado antes, que no creamos
  it('no ofrece billeteras ni Cuotealo, que quedarian a medias', async () => {
    const { paymentMethods } = await opcionesDelCheckout(39.8);

    expect(paymentMethods.billetera).toBe(false);
    expect(paymentMethods.cuotealo).toBe(false);
    expect(paymentMethods.bancaMovil).toBe(false);
    expect(paymentMethods.agente).toBe(false);
  });

  it('Yape se mantiene justo en su tope de S/ 2000', async () => {
    expect((await opcionesDelCheckout(2000)).paymentMethods.yape).toBe(true);
  });

  // Yape no admite mas: ofrecerlo daria un pago que falla sin explicacion
  it('pasado el tope de Yape queda solo la tarjeta', async () => {
    const { paymentMethods } = await opcionesDelCheckout(2000.5);

    expect(paymentMethods.yape).toBe(false);
    expect(paymentMethods.tarjeta).toBe(true);
  });
});
