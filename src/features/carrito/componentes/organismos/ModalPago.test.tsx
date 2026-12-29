import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ModalPago from './ModalPago';
import * as api from '@/features/pedidos/servicios/pedidos.api';
import * as apiPagos from '@/features/carrito/servicios/pagos.api';
import * as culqi from '@/features/carrito/utilidades/culqi';
import type { ItemPedido, Pedido } from '@/features/pedidos/tipos/pedido.tipos';

vi.mock('@/features/pedidos/servicios/pedidos.api');
vi.mock('@/features/carrito/servicios/pagos.api');
// Las librerias de Culqi se bajan de su CDN: en jsdom nunca cargarian
vi.mock('@/features/carrito/utilidades/culqi', async () => {
  const real = await vi.importActual<typeof import('@/features/carrito/utilidades/culqi')>(
    '@/features/carrito/utilidades/culqi'
  );
  return {
    ...real,
    cargarLibreriasCulqi: vi.fn().mockResolvedValue(undefined),
    configurar3DS: vi.fn(),
    generarDevice: vi.fn().mockResolvedValue('8019959c-fab1-49eb-bbbe-b846d308d8df'),
    autenticar3DS: vi.fn(),
    alCerrarCheckout: vi.fn(() => () => {}),
    crearCheckout: vi.fn(() => {
      const checkout = { open: () => {}, close: vi.fn(), culqi: () => {}, token: { id: 'tkn_test_ok' } };
      checkout.open = () => checkout.culqi();
      return checkout;
    }),
  };
});
vi.mock('@/features/autenticacion/hooks/useAutenticacion', () => ({
  useAutenticacion: () => ({ usuario: { userId: 1, email: 'cliente@hycon.lat' }, cargando: false }),
}));

// Sin llaves de Culqi el unico camino es WhatsApp, que es el estado por defecto
const sinPasarela = { habilitado: false, llavePublica: '', montoMinimo: 0, montoMaximo: 0 };
const conPasarela = { habilitado: true, llavePublica: 'pk_test_abc', montoMinimo: 3, montoMaximo: 9999 };

const UUID = '7b73989c-0719-4c06-bd1e-8c7ae193a432';
const items: ItemPedido[] = [{ tipo: 'producto', uuid: UUID, cantidad: 2 }];

const pedidoGuardado: Pedido = {
  uuid: '0192f0aa-1111-7000-8000-000000000001',
  codigo: 'PED-0192F0',
  estadoPago: 'pendiente',
  metodoPago: 'whatsapp',
  subtotal: 51.8,
  descuento: 12,
  total: 39.8,
  createdAt: '2026-10-07T12:00:00.000Z',
  comprobante: { tipo: 'boleta', ruc: null, razonSocial: null },
  items: [{ tipo: 'producto', nombre: 'Caja de carton', cantidad: 2, precio: 19.9, total: 39.8, devolucion: null }],
};

const alPagar = vi.fn();

const renderizar = (total = 39.8) =>
  render(
    <MemoryRouter>
      <ModalPago abierto onCerrar={vi.fn()} total={total} items={items} onPagado={alPagar} />
    </MemoryRouter>
  );

describe('ModalPago', () => {
  beforeEach(() => {
    alPagar.mockClear();
    vi.mocked(api.crearPedidoApi).mockResolvedValue(pedidoGuardado);
    vi.mocked(apiPagos.obtenerConfiguracionPagoApi).mockResolvedValue(sinPasarela);
  });

  it('muestra el total y explica como se coordina el pago', () => {
    renderizar();

    expect(screen.getByRole('heading', { name: 'Confirmar pedido' })).toBeInTheDocument();
    expect(screen.getByText(/39\.80/)).toBeInTheDocument();
    expect(screen.getByText(/coordinar el pago y la agencia de envío/i)).toBeInTheDocument();
  });

  // Mientras no haya pasarela, pedir datos de tarjeta prometia un cobro que no existia
  it('no pide ningun dato de tarjeta', () => {
    renderizar();

    expect(screen.queryByLabelText(/número de tarjeta/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/cvv/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/vencimiento/i)).not.toBeInTheDocument();
    expect(screen.getByText(/no pedimos datos de tarjeta/i)).toBeInTheDocument();
  });

  it('registra el pedido por WhatsApp y avisa al carrito', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(screen.getByRole('button', { name: /^confirmar pedido$/i }));

    await waitFor(() =>
      expect(api.crearPedidoApi).toHaveBeenCalledWith('whatsapp', items, { tipo: 'boleta' })
    );
    expect(alPagar).toHaveBeenCalledWith(pedidoGuardado);
  });

  it('al terminar muestra el codigo del pedido y que queda pendiente de pago', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(screen.getByRole('button', { name: /^confirmar pedido$/i }));

    expect(await screen.findByRole('heading', { name: 'Pedido registrado' })).toBeInTheDocument();
    expect(screen.getByText('PED-0192F0')).toBeInTheDocument();
    expect(screen.getByText('Pendiente de pago')).toBeInTheDocument();
  });

  it('ofrece escribir por WhatsApp con el pedido ya dentro del mensaje', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(screen.getByRole('button', { name: /^confirmar pedido$/i }));
    await screen.findByRole('heading', { name: 'Pedido registrado' });

    const enlace = screen.getByRole('link', { name: /escribir por whatsapp/i });
    expect(enlace).toHaveAttribute('href', expect.stringContaining('wa.me'));
    expect(decodeURIComponent(enlace.getAttribute('href') ?? '')).toContain('PED-0192F0');
  });

  it('si el servidor falla lo dice y no avisa al carrito', async () => {
    const usuario = userEvent.setup();
    vi.mocked(api.crearPedidoApi).mockRejectedValue(new Error('No hay stock suficiente'));
    renderizar();

    await usuario.click(screen.getByRole('button', { name: /^confirmar pedido$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/no hay stock suficiente/i);
    expect(alPagar).not.toHaveBeenCalled();
  });

  // Dos clics seguidos no pueden crear dos pedidos
  it('no registra el pedido dos veces', async () => {
    const usuario = userEvent.setup();
    renderizar();
    const boton = screen.getByRole('button', { name: /^confirmar pedido$/i });

    await usuario.click(boton);
    await usuario.click(boton);

    await waitFor(() => expect(api.crearPedidoApi).toHaveBeenCalledTimes(1));
  });
});

describe('ModalPago: comprobante', () => {
  beforeEach(() => {
    vi.mocked(api.crearPedidoApi).mockResolvedValue(pedidoGuardado);
    alPagar.mockClear();
  });

  it('por defecto pide boleta y no muestra los campos de la factura', () => {
    renderizar();

    expect(screen.getByRole('radio', { name: /boleta/i })).toBeChecked();
    expect(screen.queryByLabelText(/^ruc$/i)).toBeNull();
  });

  it('al elegir factura pide el RUC y la razon social', async () => {
    const usuario = userEvent.setup({ delay: null });
    renderizar();

    await usuario.click(screen.getByRole('radio', { name: /factura/i }));

    expect(screen.getByLabelText(/^ruc$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/razón social/i)).toBeInTheDocument();
  });

  it('no registra una factura sin RUC valido', async () => {
    const usuario = userEvent.setup({ delay: null });
    renderizar();

    await usuario.click(screen.getByRole('radio', { name: /factura/i }));
    await usuario.type(screen.getByLabelText(/^ruc$/i), '2060');
    await usuario.click(screen.getByRole('button', { name: /confirmar pedido/i }));

    expect(screen.getByText(/11 dígitos/i)).toBeInTheDocument();
    expect(api.crearPedidoApi).not.toHaveBeenCalled();
  });

  it('manda la factura con el RUC y la razon social', async () => {
    const usuario = userEvent.setup({ delay: null });
    renderizar();

    await usuario.click(screen.getByRole('radio', { name: /factura/i }));
    await usuario.type(screen.getByLabelText(/^ruc$/i), '20601234567');
    await usuario.type(screen.getByLabelText(/razón social/i), 'Minera del Sur SAC');
    await usuario.click(screen.getByRole('button', { name: /confirmar pedido/i }));

    await waitFor(() =>
      expect(api.crearPedidoApi).toHaveBeenCalledWith('whatsapp', items, {
        tipo: 'factura',
        ruc: '20601234567',
        razonSocial: 'Minera del Sur SAC',
      })
    );
  });

  it('avisa de que el IGV va incluido y de que el envio se cotiza', () => {
    renderizar();

    expect(screen.getByText(/igv incluido/i)).toBeInTheDocument();
    expect(screen.getByText(/antes de cobrarte/i)).toBeInTheDocument();
  });
});

describe('ModalPago con la pasarela activa', () => {
  // La configuracion llega del servidor, asi que el selector aparece despues
  const elegirWhatsapp = async (usuario: ReturnType<typeof userEvent.setup>) =>
    usuario.click(await screen.findByRole('radio', { name: /whatsapp/i }));

  beforeEach(() => {
    alPagar.mockClear();
    vi.mocked(api.crearPedidoApi).mockResolvedValue(pedidoGuardado);
    vi.mocked(apiPagos.obtenerConfiguracionPagoApi).mockResolvedValue(conPasarela);
  });

  it('ofrece tarjeta y WhatsApp, con la tarjeta elegida de entrada', async () => {
    renderizar();

    expect(await screen.findByRole('radio', { name: /tarjeta/i })).toBeChecked();
    expect(screen.getByRole('radio', { name: /whatsapp/i })).not.toBeChecked();
  });

  it('el boton dice cuanto se va a cobrar', async () => {
    renderizar();
    expect(await screen.findByRole('button', { name: /pagar s\/\s*39\.80/i })).toBeInTheDocument();
  });

  // El cobro lo confirma el servidor: aqui solo se comprueba que el pedido
  // nace marcado como tarjeta, que es lo que luego permite cobrarlo
  it('registra el pedido como tarjeta cuando se paga en linea', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));

    await waitFor(() =>
      expect(api.crearPedidoApi).toHaveBeenCalledWith('tarjeta', items, { tipo: 'boleta' })
    );
  });

  it('sigue dejando coordinar por WhatsApp', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await elegirWhatsapp(usuario);
    await usuario.click(screen.getByRole('button', { name: /confirmar pedido/i }));

    await waitFor(() =>
      expect(api.crearPedidoApi).toHaveBeenCalledWith('whatsapp', items, { tipo: 'boleta' })
    );
  });

  it('al elegir WhatsApp vuelve a explicar que se coordina el pago', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await elegirWhatsapp(usuario);
    expect(screen.getByText(/no se te cobra nada ahora/i)).toBeInTheDocument();
  });

  // Culqi3DS no admite montos sobre S/ 9999: ofrecer tarjeta ahi seria mentir
  it('esconde la tarjeta cuando el monto supera el tope de Culqi', async () => {
    renderizar(12000);

    expect(await screen.findByText(/no se puede cobrar con tarjeta/i)).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /tarjeta/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirmar pedido/i })).toBeInTheDocument();
  });

  it('esconde la tarjeta cuando el monto no llega al minimo', async () => {
    renderizar(2);
    expect(await screen.findByText(/no se puede cobrar con tarjeta/i)).toBeInTheDocument();
  });

  it('dice que la tarjeta la procesa Culqi y no la tienda', async () => {
    renderizar();
    expect(await screen.findByText(/no pasan por nuestros servidores/i)).toBeInTheDocument();
  });
});

describe('cuando el cobro con tarjeta no sale', () => {
  beforeEach(() => {
    alPagar.mockClear();
    vi.mocked(api.crearPedidoApi).mockResolvedValue(pedidoGuardado);
    vi.mocked(apiPagos.obtenerConfiguracionPagoApi).mockResolvedValue(conPasarela);
    vi.mocked(apiPagos.cobrarConTarjetaApi).mockRejectedValue(new Error('Tarjeta sin fondos.'));
  });

  // Si se vaciara, el cliente perderia lo que eligio por un cobro fallido
  it('no vacia el carrito si la tarjeta no pasa', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));

    await screen.findByRole('alert');
    expect(alPagar).not.toHaveBeenCalled();
  });

  // Si la tarjeta falla no hay compra: ensenar "pedido registrado" seria decirle
  // que tiene algo que en sus compras no va a encontrar
  it('si la tarjeta falla lo dice y no da el pedido por registrado', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));

    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent(/sin fondos/i);
    expect(screen.queryByText(/pedido registrado/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/pendiente de pago/i)).not.toBeInTheDocument();
  });

  it('tras fallar la tarjeta se puede cambiar a whatsapp y ahi si queda registrado', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));
    await screen.findByRole('alert');

    await usuario.click(screen.getByRole('radio', { name: /whatsapp/i }));
    await usuario.click(screen.getByRole('button', { name: /confirmar pedido/i }));

    expect(await screen.findByText(/pedido registrado/i)).toBeInTheDocument();
  });

  it('con el cobro hecho si vacia el carrito y dice que esta pagado', async () => {
    vi.mocked(apiPagos.cobrarConTarjetaApi).mockResolvedValue({
      estado: 'pagado',
      cargoId: 'chr_test_1',
      mensaje: 'Pago aprobado',
    });
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));

    expect(await screen.findByText(/pago confirmado/i)).toBeInTheDocument();
    expect(screen.getByText(/^pagado$/i)).toBeInTheDocument();
    expect(alPagar).toHaveBeenCalledWith(pedidoGuardado);
  });
});

describe('comprobante al pagar con tarjeta', () => {
  beforeEach(() => {
    alPagar.mockClear();
    vi.mocked(api.crearPedidoApi).mockResolvedValue(pedidoGuardado);
    vi.mocked(apiPagos.obtenerConfiguracionPagoApi).mockResolvedValue(conPasarela);
    vi.mocked(apiPagos.cobrarConTarjetaApi).mockResolvedValue({
      estado: 'pagado',
      cargoId: 'chr_test_1',
      mensaje: 'Pago aprobado',
    });
  });

  it('manda la factura con el RUC y la razon social tambien con tarjeta', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('radio', { name: /factura/i }));
    await usuario.type(screen.getByLabelText(/^ruc$/i), '20601234567');
    await usuario.type(screen.getByLabelText(/razón social/i), 'Minera del Sur SAC');
    await usuario.click(screen.getByRole('button', { name: /pagar/i }));

    await waitFor(() =>
      expect(api.crearPedidoApi).toHaveBeenCalledWith('tarjeta', items, {
        tipo: 'factura',
        ruc: '20601234567',
        razonSocial: 'Minera del Sur SAC',
      })
    );
  });

  it('no registra una factura sin RUC valido aunque pague con tarjeta', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('radio', { name: /factura/i }));
    await usuario.click(screen.getByRole('button', { name: /pagar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/RUC de 11 dígitos/i);
    expect(api.crearPedidoApi).not.toHaveBeenCalled();
    expect(apiPagos.cobrarConTarjetaApi).not.toHaveBeenCalled();
  });

  // Si cierran el formulario de Culqi sin tarjeta, no debe quedar nada
  it('no registra el pedido si la tarjeta no se llego a dar', async () => {
    vi.mocked(culqi.crearCheckout).mockReturnValue({
      open: vi.fn(),
      close: vi.fn(),
      culqi: () => {},
      error: { user_message: 'No pudimos validar tu tarjeta' },
    } as unknown as ReturnType<typeof culqi.crearCheckout>);
    // Se simula que el cliente cierra el formulario de Culqi
    vi.mocked(culqi.alCerrarCheckout).mockImplementation((alCerrar) => {
      setTimeout(alCerrar, 0);
      return () => {};
    });

    renderizar();
    const boton = await screen.findByRole('button', { name: /pagar/i });
    await userEvent.setup().click(boton);

    await waitFor(() => expect(screen.getByRole('button', { name: /pagar/i })).toBeInTheDocument());
    expect(api.crearPedidoApi).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

// Lo que el cliente ve y lo que queda guardado tienen que contar lo mismo:
// aqui se recorre el cierre de compra por los caminos que de verdad se dan
describe('ModalPago, el recorrido completo', () => {
  // Las pruebas se restauran entre si, asi que los dobles de Culqi se vuelven a
  // poner aqui: sin esto, lo que simula una prueba se le cuela a la siguiente
  const checkoutQuePasa = () => {
    const checkout = { open: () => {}, close: vi.fn(), culqi: () => {}, token: { id: 'tkn_test_ok' } };
    checkout.open = () => checkout.culqi();
    return checkout as never;
  };

  beforeEach(() => {
    alPagar.mockClear();
    vi.mocked(culqi.cargarLibreriasCulqi).mockResolvedValue(undefined);
    vi.mocked(culqi.generarDevice).mockResolvedValue('8019959c-fab1-49eb-bbbe-b846d308d8df');
    vi.mocked(culqi.alCerrarCheckout).mockImplementation(() => () => {});
    vi.mocked(culqi.crearCheckout).mockImplementation(checkoutQuePasa);
    vi.mocked(api.crearPedidoApi).mockResolvedValue(pedidoGuardado);
    vi.mocked(apiPagos.obtenerConfiguracionPagoApi).mockResolvedValue(conPasarela);
    vi.mocked(apiPagos.cobrarConTarjetaApi).mockResolvedValue({
      estado: 'pagado',
      cargoId: 'chr_test_1',
      mensaje: 'Pago aprobado',
    });
  });

  // Cerrar el formulario de Culqi no es un fallo ni una compra: no debe quedar nada
  it('cerrar el formulario de Culqi no registra ningun pedido', async () => {
    vi.mocked(culqi.alCerrarCheckout).mockImplementation((alCerrar) => {
      alCerrar();
      return () => {};
    });
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));

    await waitFor(() => expect(screen.queryByText(/procesando/i)).not.toBeInTheDocument());
    expect(api.crearPedidoApi).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(alPagar).not.toHaveBeenCalled();
  });

  // Dos clics seguidos cobrarian dos veces la misma compra
  it('dos clics seguidos en pagar solo cobran una vez', async () => {
    const usuario = userEvent.setup();
    renderizar();

    const boton = await screen.findByRole('button', { name: /pagar/i });
    await usuario.click(boton);
    await usuario.click(boton);

    await waitFor(() => expect(apiPagos.cobrarConTarjetaApi).toHaveBeenCalledTimes(1));
    expect(api.crearPedidoApi).toHaveBeenCalledTimes(1);
  });

  it('el pedido que llega al carrito es el que se cobro', async () => {
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));

    await waitFor(() => expect(alPagar).toHaveBeenCalledWith(pedidoGuardado));
    expect(await screen.findByText(/pago confirmado/i)).toBeInTheDocument();
    expect(screen.getByText(/^Pagado$/)).toBeInTheDocument();
  });

  // El monto que se cobra sale del pedido guardado, no de lo que diga la pantalla
  it('cobra contra el pedido guardado, no contra el total de la pantalla', async () => {
    const usuario = userEvent.setup();
    renderizar(39.8);

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));

    await waitFor(() =>
      expect(apiPagos.cobrarConTarjetaApi).toHaveBeenCalledWith(
        expect.objectContaining({ pedidoUuid: pedidoGuardado.uuid })
      )
    );
    const enviado = vi.mocked(apiPagos.cobrarConTarjetaApi).mock.calls[0][0];
    expect(enviado).not.toHaveProperty('total');
    expect(enviado).not.toHaveProperty('monto');
  });

  it('si el articulo ya no esta disponible no llega a cobrar', async () => {
    vi.mocked(api.crearPedidoApi).mockRejectedValue(
      new Error('Un articulo del pedido ya no esta disponible')
    );
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole('button', { name: /pagar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/ya no esta disponible/i);
    expect(apiPagos.cobrarConTarjetaApi).not.toHaveBeenCalled();
    expect(alPagar).not.toHaveBeenCalled();
  });
});
