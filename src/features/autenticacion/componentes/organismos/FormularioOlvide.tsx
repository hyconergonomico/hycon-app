import { useState, type FormEvent } from 'react';
import { Icon } from '@iconify/react';
import CampoFormulario from '@/shared/ui/moleculas/CampoFormulario';
import AlertaFormulario from '@/shared/ui/moleculas/AlertaFormulario';
import Boton from '@/shared/ui/atomos/Boton';
import { olvidePasswordApi } from '@/features/autenticacion/servicios/autenticacion.api';
import { validarEmail } from '@/features/autenticacion/utilidades/validaciones';

/**
 * Pide el enlace para crear una contrasena nueva.
 * Al terminar siempre dice lo mismo, exista o no la cuenta: si cambiara, se
 * podria averiguar que correos estan registrados probandolos uno a uno.
 */
export default function FormularioOlvide({ onVolver }: { onVolver: () => void }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const enviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (enviando) return;

    const motivo = validarEmail(email);
    setError(motivo);
    setErrorGeneral(null);
    if (motivo) return;

    setEnviando(true);
    try {
      await olvidePasswordApi(email.trim().toLowerCase());
      setEnviado(true);
    } catch (fallo) {
      setErrorGeneral(fallo instanceof Error ? fallo.message : 'No se pudo enviar el correo');
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-hy-5">
          <Icon icon="solar:letter-opened-linear" width="28" height="28" aria-hidden className="text-marca" />
        </span>
        <p className="mt-4 text-[15px] font-semibold text-g-90">Revisa tu correo</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-g-50">
          Si ese correo tiene una cuenta, te enviamos un enlace para crear una contraseña nueva.
          Mira también la carpeta de spam.
        </p>
        <p className="mt-3 text-[13px] text-g-50">El enlace caduca en 60 minutos y sirve una sola vez.</p>
        <button type="button" onClick={onVolver} className="mt-5 text-[13px] font-semibold text-marca hover:underline">
          Volver a iniciar sesión
        </button>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={enviar} noValidate>
      <AlertaFormulario mensaje={errorGeneral} />

      <p className="text-[14px] leading-relaxed text-g-50">
        Escribe el correo de tu cuenta y te enviamos un enlace para crear una contraseña nueva.
      </p>

      <CampoFormulario
        id="olvide-email"
        etiqueta="Correo electrónico"
        icono="solar:letter-linear"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="tucorreo@empresa.com"
        value={email}
        error={error}
        onChange={(evento) => {
          setEmail(evento.target.value);
          if (error) setError(validarEmail(evento.target.value));
        }}
        onBlur={() => setError(validarEmail(email))}
      />

      <Boton type="submit" cargando={enviando} icono="solar:letter-linear" className="h-12 w-full text-[15px]">
        {enviando ? 'Enviando...' : 'Enviarme el enlace'}
      </Boton>

      <button
        type="button"
        onClick={onVolver}
        className="block w-full text-center text-[13px] font-semibold text-marca hover:underline"
      >
        Volver a iniciar sesión
      </button>
    </form>
  );
}
