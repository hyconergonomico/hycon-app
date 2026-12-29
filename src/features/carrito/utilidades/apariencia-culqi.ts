/**
 * Como se ve el formulario de Culqi.
 *
 * Culqi dibuja ese formulario dentro de un iframe suyo, asi que nuestro CSS no
 * lo alcanza: la unica forma de que no parezca de otra tienda es mandarle estos
 * valores. Esta aparte del hook para poder probarlo y para que los colores
 * vivan en un solo sitio.
 */

const VERDE = '#3b7d7b';
const VERDE_OSCURO = '#1c3a39';
const TEXTO = '#171717';
const SUAVE = '#525252';
const BORDE = '#e5e5e5';
const TENUE = '#a3a3a3';

/**
 * Culqi lo pinta dentro de un cuadrado pequeno, asi que va el emblema y no el
 * logotipo largo, que ahi no se leeria. Lo carga desde su propio iframe, que es
 * https: en desarrollo local no se ve, porque el navegador no mezcla http con
 * https; en produccion si.
 */
export const logoDelComercio = (origen: string): string => `${origen}/favicon.png`;

export const aparienciaHycon = (origen: string) => ({
  theme: 'default',
  menuType: 'sidebar',
  logo: logoDelComercio(origen),
  // El sello de Culqi se queda: es lo que le dice al cliente quien cobra
  hiddenCulqiLogo: false,
  defaultStyle: {
    bannerColor: VERDE_OSCURO,
    buttonBackground: VERDE,
    buttonTextColor: '#ffffff',
    menuColor: VERDE,
    linksColor: VERDE,
    priceColor: VERDE_OSCURO,
  },
  variables: {
    fontFamily: "'Asap', system-ui, sans-serif",
    borderRadius: '10px',
    colorPrimary: VERDE,
    colorText: TEXTO,
    colorTextSecondary: SUAVE,
    colorTextPlaceholder: TENUE,
  },
  rules: {
    '.Culqi-Label': {
      color: SUAVE,
      fontWeight: '600',
      fontSize: '13px',
    },
    '.Culqi-Input': {
      border: `1px solid ${BORDE}`,
      borderRadius: '10px',
      color: TEXTO,
    },
    '.Culqi-Input:focus': {
      border: `1px solid ${VERDE}`,
    },
    '.Culqi-Input-Select': {
      border: `1px solid ${BORDE}`,
      borderRadius: '10px',
      color: TEXTO,
    },
    '.Culqi-Main-Method': {
      color: TEXTO,
    },
    '.Culqi-Toolbar-Price': {
      color: VERDE_OSCURO,
      fontWeight: '700',
    },
    // Sin esto el medio de pago elegido se marca en el naranja de Culqi
    '.Culqi-Menu-Item.active': {
      background: '#f3f8f7',
      color: VERDE_OSCURO,
    },
    '.Culqi-Menu-Item.active .Culqi-Icon': {
      color: VERDE,
    },
    '.Culqi-Menu-Item.active .Culqi-Bar': {
      background: VERDE,
    },
    '.Culqi-Button': {
      background: VERDE,
    },
    '.Culqi-Text-Link': {
      color: VERDE,
    },
  },
});
