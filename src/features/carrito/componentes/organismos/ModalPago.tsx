import { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { Link } from 'react-router-dom';
import Modal from '@/shared/ui/organismos/Modal';
import { crearPedidoApi } from '@/features/pedidos/servicios/pedidos.api';
import { formatearPrecio } from '@/shared/utilidades/formato';
import { RUTAS } from '@/app/rutas/rutas';
import type { Comprobante, ItemPedido, Pedido } from '@/features/pedidos/tipos/pedido.tipos';
import CampoTexto from '@/shared/ui/moleculas/CampoTexto';
import { EMPRESA, enlaceWhatsapp } from '@/features/legal/datos-empresa';
import { useAutenticacion } from '@/features/autenticacion/hooks/useAutenticacion';
import { usePagoTarjeta } from '@/features/carrito/hooks/usePagoTarjeta';

const ID_TITULO = 'titulo-modal-pago';

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  total: number;
  items: ItemPedido[];
  // Se avisa al carrito para que se vacie cuando la compra queda registrada
  onPagado: (pedido: Pedido) => void;
}

/**
 * Cierre de la compra, con dos caminos.
 *
 * Con tarjeta cobra Culqi y el pedido queda pagado solo cuando la pasarela se
 * lo confirma al servidor. Por WhatsApp el pedido queda registrado y pendiente
 * de cobro; sirve para quien no quiere poner tarjeta y para los montos que
 * Culqi no admite.
 */
export default function ModalPago({ abierto, onCerrar, total, items, onPagado }: Props) {
  const [procesando, setProcesando] = useState(false);
  const [errorPago, setErrorPago] = useState<string | null>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [tipo, setTipo] = useState<Comprobante['tipo']>('boleta');
  const [ruc, setRuc] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  const [errorComprobante, setErrorComprobante] = useState<string | null>(null);
  const [metodo, setMetodo] = useState<'tarjeta' | 'whatsapp'>('tarjeta');

  const [pagada, setPagada] = useState(false);
  // El pedido recien creado, para poder vaciar el carrito cuando el cobro cierre
  const registrado = useRef<Pedido | null>(null);

  const { usuario } = useAutenticacion();
  const { configuracion, cobrando, cobrar, cancelar } = usePagoTarjeta({
    // El pedido existe en el servidor para fijar el monto, pero no se le ensena
    // al cliente hasta que el cobro entre: sin pago no es una compra suya
    onPagado: () => {
      setPagada(true);
      setPedido(registrado.current);
      if (registrado.current) onPagado(registrado.current);
    },
    onError: setErrorPago,
  });

  // Culqi no cobra fuera de su rango, asi que ahi solo queda coordinar
  const tarjetaDisponible = Boolean(
    configuracion?.habilitado && total >= configuracion.montoMinimo && total <= configuracion.montoMaximo
  );
  const conTarjeta = tarjetaDisponible && metodo === 'tarjeta';

  // Cada vez que se abre, la pantalla empieza limpia
  useEffect(() => {
    if (!abierto) return;
    setErrorPago(null);
    setPedido(null);
    setProcesando(false);
    setTipo('boleta');
    setRuc('');
    setRazonSocial('');
    setErrorComprobante(null);
    setMetodo('tarjeta');
    setPagada(false);
    registrado.current = null;
  }, [abierto]);

  const confirmar = async () => {
    if (procesando) return;

    // Una factura sin RUC no se puede emitir: mejor pararlo aqui que al enviar
    if (tipo === 'factura' && (!/^\d{11}$/.test(ruc.trim()) || razonSocial.trim().length < 3)) {
      setErrorComprobante('Para la factura necesitamos el RUC de 11 dígitos y la razón social');
      return;
    }

    setErrorComprobante(null);
    setProcesando(true);
    setErrorPago(null);
    try {
      const comprobante: Comprobante =
        tipo === 'factura'
          ? { tipo, ruc: ruc.trim(), razonSocial: razonSocial.trim() }
          : { tipo: 'boleta' };
      // El pedido se registra siempre primero: si el cobro falla, queda el
      // pedido pendiente y se puede coordinar en vez de perderse la compra
      if (!conTarjeta) {
        const guardado = await crearPedidoApi('whatsapp', items, comprobante);
        setPedido(guardado);
        registrado.current = guardado;
        onPagado(guardado);
        return;
      }

      // Con tarjeta el pedido no se crea hasta que la tarjeta este dada: si
      // cierran el formulario sin pagar, no queda un pedido fantasma
      await cobrar({
        total,
        correo: usuario?.email ?? '',
        registrarPedido: async () => {
          const guardado = await crearPedidoApi('tarjeta', items, comprobante);
          registrado.current = guardado;
          return guardado;
        },
      });
    } catch (fallo: unknown) {
      setErrorPago(fallo instanceof Error ? fallo.message : 'No se pudo registrar el pedido');
    } finally {
      setProcesando(false);
    }
  };

  const mensajeWhatsapp = pedido
    ? enlaceWhatsapp(
        `Hola Hycon, acabo de registrar el pedido ${pedido.codigo} por ${formatearPrecio(pedido.total)}.`
      )
    : '';

  return (
    <Modal abierto={abierto && !cobrando} onCerrar={onCerrar} idTitulo={ID_TITULO} ancho="max-w-[520px]">
      {pedido ? (
        <div className="px-6 py-8 text-center sm:px-8">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-hy-10 text-primary">
            <Icon icon="solar:check-circle-bold" width="40" height="40" aria-hidden />
          </span>

          <h2 id={ID_TITULO} className="mt-5 text-[21px] font-semibold text-g-90">
            {pagada ? 'Pago confirmado' : 'Pedido registrado'}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-g-50">
            {pagada
              ? 'Recibimos tu pago. Te escribimos por WhatsApp para coordinar el envío.'
              : 'Te escribimos por WhatsApp para coordinar el pago y el envío.'}
          </p>

          <dl className="mt-6 divide-y divide-g-20 border-y border-g-20 text-[14px]">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-g-50">Pedido</dt>
              <dd className="font-semibold tabular-nums text-g-90">{pedido.codigo}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-g-50">Total</dt>
              <dd className="font-semibold tabular-nums text-primary">
                {formatearPrecio(pedido.total)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-g-50">Estado</dt>
              <dd className="text-g-80">{pagada ? 'Pagado' : 'Pendiente de pago'}</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-2">
            <a
              href={mensajeWhatsapp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary text-[14px] font-medium text-white transition-colors hover:bg-marca-oscuro"
            >
              <Icon icon="ic:baseline-whatsapp" width="18" height="18" aria-hidden />
              Escribir por WhatsApp
            </a>
            <Link
              to={RUTAS.historial}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-g-30 text-[14px] font-medium text-g-70 transition-colors hover:border-primary hover:text-primary"
            >
              Ver mis compras
            </Link>
          </div>
        </div>
      ) : (
        <div>
          <div className="border-b border-g-20 px-4 py-4 sm:px-6">
            <h2 id={ID_TITULO} className="text-[17px] font-semibold text-g-90">
              Confirmar pedido
            </h2>
            <p className="mt-1 flex items-center justify-between gap-4 text-[13px] text-g-50">
              <span>Total de los artículos</span>
              <span className="text-[19px] font-semibold tabular-nums text-primary">
                {formatearPrecio(total)}
              </span>
            </p>
            {/* El precio total con envio lo exige INDECOPI; como se cotiza caso
                por caso, al menos se dice cuando se sabra y que no se cobra antes */}
            <p className="mt-1 text-[12px] text-g-50">
              IGV incluido. El envío se cotiza aparte y te decimos cuánto es antes de cobrarte.
            </p>
          </div>

          <div className="px-4 py-5 sm:px-6">
            {tarjetaDisponible && (
              <fieldset>
                <legend className="text-[13px] font-medium text-g-80">¿Cómo quieres pagar?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {([
                    { id: 'tarjeta', icono: 'solar:card-bold', titulo: 'Tarjeta', nota: 'Pagas ahora, en línea' },
                    { id: 'whatsapp', icono: 'ic:baseline-whatsapp', titulo: 'WhatsApp', nota: 'Coordinamos contigo' },
                  ] as const).map((opcion) => (
                    <label
                      key={opcion.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-3 text-left transition-colors ${
                        metodo === opcion.id
                          ? 'border-primary bg-hy-5'
                          : 'border-g-20 hover:border-g-30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="metodo-pago"
                        value={opcion.id}
                        checked={metodo === opcion.id}
                        onChange={() => {
                          setMetodo(opcion.id);
                          setErrorPago(null);
                        }}
                        className="mt-0.5 size-4 text-primary focus:ring-primary"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-[13.5px] font-medium text-g-90">
                          <Icon icon={opcion.icono} width="16" height="16" aria-hidden />
                          {opcion.titulo}
                        </span>
                        <span className="mt-0.5 block text-[12px] leading-snug text-g-50">{opcion.nota}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {!conTarjeta && (
              <div className="rounded-lg bg-g-5 px-5 py-6 text-center">
                <Icon
                  icon="ic:baseline-whatsapp"
                  width="34"
                  height="34"
                  aria-hidden
                  className="mx-auto text-primary"
                />
                <p className="mt-3 text-[13.5px] leading-relaxed text-g-60">
                  Guardamos tu pedido y te escribimos al {EMPRESA.telefono} para coordinar el pago y
                  la agencia de envío. No se te cobra nada ahora.
                </p>
                {configuracion?.habilitado && !tarjetaDisponible && (
                  <p className="mt-2 text-[12px] text-g-50">
                    Este monto no se puede cobrar con tarjeta en línea, así que lo coordinamos
                    contigo directamente.
                  </p>
                )}
              </div>
            )}

            <fieldset className="mt-5">
              <legend className="text-[13px] font-medium text-g-80">Comprobante</legend>

              <div className="mt-2 flex gap-2">
                {(['boleta', 'factura'] as const).map((opcion) => (
                  <label
                    key={opcion}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-[13.5px] capitalize transition-colors ${
                      tipo === opcion
                        ? 'border-primary bg-hy-5 font-medium text-primary'
                        : 'border-g-20 text-g-70 hover:border-g-30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="comprobante"
                      value={opcion}
                      checked={tipo === opcion}
                      onChange={() => {
                        setTipo(opcion);
                        setErrorComprobante(null);
                      }}
                      className="size-4 text-primary focus:ring-primary"
                    />
                    {opcion}
                  </label>
                ))}
              </div>

              {tipo === 'factura' && (
                <div className="mt-3 space-y-3">
                  <CampoTexto
                    id="pago-ruc"
                    etiqueta="RUC"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="20601234567"
                    value={ruc}
                    onChange={(evento) => setRuc(evento.target.value.replace(/\D/g, ''))}
                  />
                  <CampoTexto
                    id="pago-razon-social"
                    etiqueta="Razón social"
                    placeholder="Nombre de la empresa"
                    value={razonSocial}
                    onChange={(evento) => setRazonSocial(evento.target.value)}
                  />
                </div>
              )}

              {errorComprobante && (
                <p role="alert" className="mt-2 text-[12.5px] text-red-600">
                  {errorComprobante}
                </p>
              )}
            </fieldset>

            {errorPago && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] text-red-700"
              >
                {errorPago}
              </p>
            )}

            <button
              type="button"
              onClick={() => void confirmar()}
              disabled={procesando || cobrando}
              className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary text-[15px] font-medium text-white transition-colors hover:bg-marca-oscuro disabled:opacity-70"
            >
              {procesando || cobrando ? (
                <>
                  <span
                    aria-hidden
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  />
                  {cobrando ? 'Procesando el pago...' : 'Registrando el pedido...'}
                </>
              ) : conTarjeta ? (
                `Pagar ${formatearPrecio(total)}`
              ) : (
                'Confirmar pedido'
              )}
            </button>

            {/* Culqi no avisa si cierran su formulario, asi que hay que poder salir */}
            {cobrando && (
              <button
                type="button"
                onClick={cancelar}
                className="mt-2 w-full text-[12.5px] text-g-50 underline hover:text-g-80"
              >
                Cancelar el pago
              </button>
            )}

            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11.5px] text-g-50">
              <Icon icon="solar:shield-check-linear" width="14" height="14" aria-hidden />
              {conTarjeta
                ? 'Los datos de tu tarjeta los procesa Culqi; no pasan por nuestros servidores'
                : 'No pedimos datos de tarjeta en este paso'}
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
