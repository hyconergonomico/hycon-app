import { useState, type FormEvent } from 'react';
import { Icon } from '@iconify/react';
import { Link, useSearchParams } from 'react-router-dom';
import CampoContrasena from '@/features/autenticacion/componentes/moleculas/CampoContrasena';
import IndicadorFuerza from '@/features/autenticacion/componentes/atomos/IndicadorFuerza';
import AlertaFormulario from '@/shared/ui/moleculas/AlertaFormulario';
import Boton from '@/shared/ui/atomos/Boton';
import { restablecerPasswordApi } from '@/features/autenticacion/servicios/autenticacion.api';
import { evaluarPassword } from '@/features/autenticacion/utilidades/politica-password';
import { RUTAS } from '@/app/rutas/rutas';
import LogoHycon from '@/assets/images/logo_hycon.webp';

// La misma forma que exige el servidor: asi un enlace cortado se ve aqui mismo
const FORMA_TOKEN = /^[a-f0-9]{64}$/;

export default function PaginaRestablecerContrasena() {
  const [parametros] = useSearchParams();
  const token = parametros.get('token') ?? '';
  const tokenValido = FORMA_TOKEN.test(token);

  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [errorRepetida, setErrorRepetida] = useState<string | undefined>();
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  const enviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (enviando) return;

    const motivo = evaluarPassword(nueva);
    const noCoinciden = nueva !== repetida ? 'Las dos contraseñas no son iguales' : undefined;
    setError(motivo);
    setErrorRepetida(noCoinciden);
    setErrorGeneral(null);
    if (motivo || noCoinciden) return;

    setEnviando(true);
    try {
      await restablecerPasswordApi(token, nueva);
      setListo(true);
    } catch (fallo) {
      setErrorGeneral(fallo instanceof Error ? fallo.message : 'No se pudo cambiar la contraseña');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-[460px] flex-col justify-center px-5 py-12">
      <div className="tema-panel rounded-2xl border border-g-20 bg-white px-6 py-9 sm:px-9">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-marca">
            <img src={LogoHycon} alt="Hycon" draggable={false} width={44} />
          </span>
          <h1 className="mt-5 text-[25px] font-semibold leading-tight text-g-90">
            {listo ? 'Contraseña cambiada' : 'Crea tu contraseña nueva'}
          </h1>
        </div>

        {listo ? (
          <div className="mt-6 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-hy-5">
              <Icon icon="solar:check-circle-linear" width="28" height="28" aria-hidden className="text-marca" />
            </span>
            <p className="mt-4 text-[14.5px] leading-relaxed text-g-50">
              Ya puedes entrar con tu contraseña nueva. Por seguridad cerramos las sesiones que
              estuvieran abiertas en otros dispositivos.
            </p>
            <Link
              to={RUTAS.home}
              className="mt-6 inline-flex h-12 items-center justify-center rounded-xl bg-marca px-7 text-[15px] font-semibold text-white"
            >
              Ir a iniciar sesión
            </Link>
          </div>
        ) : !tokenValido ? (
          <div className="mt-6 text-center">
            <p className="text-[14.5px] leading-relaxed text-g-50">
              Este enlace no es válido. Pide uno nuevo desde "¿Olvidaste tu contraseña?" en la
              ventana de acceso.
            </p>
            <Link to={RUTAS.home} className="mt-5 inline-block text-[13px] font-semibold text-marca hover:underline">
              Volver al inicio
            </Link>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={enviar} noValidate>
            <AlertaFormulario mensaje={errorGeneral} />

            <CampoContrasena
              id="restablecer-nueva"
              etiqueta="Contraseña nueva"
              autoComplete="new-password"
              placeholder="Al menos 12 caracteres"
              value={nueva}
              error={error}
              ayuda={<IndicadorFuerza valor={nueva} datos={{}} />}
              onChange={(evento) => {
                setNueva(evento.target.value);
                if (error) setError(evaluarPassword(evento.target.value));
              }}
              onBlur={() => setError(evaluarPassword(nueva))}
            />

            <CampoContrasena
              id="restablecer-repetida"
              etiqueta="Repite la contraseña"
              autoComplete="new-password"
              placeholder="La misma otra vez"
              value={repetida}
              error={errorRepetida}
              onChange={(evento) => {
                setRepetida(evento.target.value);
                if (errorRepetida) setErrorRepetida(undefined);
              }}
            />

            <Boton
              type="submit"
              cargando={enviando}
              icono="solar:lock-password-linear"
              className="h-12 w-full text-[15px]"
            >
              {enviando ? 'Guardando...' : 'Guardar contraseña'}
            </Boton>
          </form>
        )}
      </div>
    </main>
  );
}
