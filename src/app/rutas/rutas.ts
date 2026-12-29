// Catalogo central de rutas. Cualquier enlace de la aplicacion sale de aqui,
// para que renombrar una URL sea un cambio en un solo sitio.
export const RUTAS = {
  home: '/',
  productos: '/productos',
  productoDetalle: '/productos/:uuid',
  cursos: '/cursos',
  cursoDetalle: '/cursos/:uuid',
  // Donde se ve un curso ya comprado, con su temario al lado
  aulaCurso: '/cursos/:uuid/aula',
  certificadoCurso: '/cursos/:uuid/certificado',
  // Publica: es la que abre quien escanea el QR del certificado
  verificarCertificado: '/certificados/:codigo',
  publicaciones: '/publicaciones',
  publicacionDetalle: '/publicaciones/:slug',
  acercaDe: '/acerca-de',
  contactanos: '/contactanos',
  terminos: '/terminos-y-condiciones',
  devoluciones: '/cambios-y-devoluciones',
  libroReclamaciones: '/libro-de-reclamaciones',
  privacidad: '/politica-de-privacidad',
  cookies: '/politica-de-cookies',
  // Adonde lleva el enlace del correo de recuperacion
  restablecerContrasena: '/restablecer-contrasena',
  carrito: '/carrito',
  perfil: '/perfil',
  historial: '/historial-de-compras',
  panelCursos: '/panel-de-cursos',
  softwareErgonomico: '/software-ergonomico',
  empresaErgo: '/software-ergonomico/empresas/:empresaId',
  panel: '/panel-de-configuracion',
  panelProductos: '/panel-de-configuracion/productos',
  panelPublicaciones: '/panel-de-configuracion/publicaciones',
  panelCursosAdmin: '/panel-de-configuracion/cursos',
} as const;

export const rutaProductoDetalle = (uuid: string) => `/productos/${uuid}`;
export const rutaEmpresaErgo = (id: string) => `/software-ergonomico/empresas/${id}`;
export const rutaCursoDetalle = (uuid: string) => `/cursos/${uuid}`;
export const rutaAulaCurso = (uuid: string) => `/cursos/${uuid}/aula`;
export const rutaCertificadoCurso = (uuid: string) => `/cursos/${uuid}/certificado`;
export const rutaVerificarCertificado = (codigo: string) =>
  `/certificados/${encodeURIComponent(codigo)}`;
export const rutaPublicacionDetalle = (slug: string) => `/publicaciones/${slug}`;

export interface EnlaceNavegacion {
  id: string;
  etiqueta: string;
  ruta: string;
}

// Menu principal del sitio publico, en el orden en que se muestra
export const NAVEGACION_PRINCIPAL: EnlaceNavegacion[] = [
  { id: 'home', etiqueta: 'HOME', ruta: RUTAS.home },
  { id: 'productos', etiqueta: 'PRODUCTOS', ruta: RUTAS.productos },
  { id: 'cursos', etiqueta: 'CURSOS', ruta: RUTAS.cursos },
  { id: 'publicaciones', etiqueta: 'PUBLICACIONES', ruta: RUTAS.publicaciones },
  // { id: 'acerca-de', etiqueta: 'ACERCA DE', ruta: RUTAS.acercaDe },
  { id: 'contactanos', etiqueta: 'CONTACTANOS', ruta: RUTAS.contactanos },
];
