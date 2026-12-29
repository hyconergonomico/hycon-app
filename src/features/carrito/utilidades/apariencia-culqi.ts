/**
 * Como se ve el formulario de Culqi.
 *
 * Culqi dibuja ese formulario dentro de un iframe suyo, asi que nuestro CSS no
 * lo alcanza: la unica forma de que no parezca de otra tienda es mandarle estos
 * valores. Esta aparte del hook para poder probarlo y para que los colores
 * vivan en un solo sitio.
 *
 * Todo el color va en "rules" y no en "defaultStyle": Culqi descarta la
 * configuracion rapida en cuanto le mandas una sola regla CSS.
 */

const VERDE = '#3b7d7b';
const VERDE_OSCURO = '#1c3a39';
const VERDE_TENUE = '#f3f8f7';
const BLANCO = '#ffffff';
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
  // Los medios de pago van en fichas arriba y no en una columna lateral: son
  // dos, y de lado dejaban media pantalla vacia
  menuType: 'sliderTop',
  logo: logoDelComercio(origen),
  // El sello de Culqi se queda: es lo que le dice al cliente quien cobra
  hiddenCulqiLogo: false,
  variables: {
    fontFamily: "'Asap', system-ui, sans-serif",
    borderRadius: '10px',
    colorPrimary: VERDE,
    colorText: TEXTO,
    colorTextSecondary: SUAVE,
    colorTextPlaceholder: TENUE,
  },
  rules: {
    // La franja de arriba: sin esto se queda en el negro de Culqi
    '.Culqi-ToolBanner': {
      background: VERDE_OSCURO,
      color: BLANCO,
    },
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
    // Las fichas de los medios de pago. Va "Item" con mayuscula: la tabla de
    // la documentacion lo escribe en minuscula y asi la regla no se aplica
    '.Culqi-Menu-Item': {
      border: `1px solid ${BORDE}`,
      borderRadius: '10px',
      color: SUAVE,
    },
    '.Culqi-Menu-Item .Culqi-Icon': {
      color: SUAVE,
    },
    // Sin esto la ficha elegida se marca en el naranja de Culqi
    '.Culqi-Menu-Item.active': {
      background: VERDE_TENUE,
      border: `1px solid ${VERDE}`,
      borderRadius: '10px',
      color: VERDE_OSCURO,
    },
    '.Culqi-Menu-Item.active .Culqi-Icon': {
      color: VERDE,
    },
    '.Culqi-Button': {
      background: VERDE,
      color: BLANCO,
    },
    '.Culqi-Text-Link': {
      color: VERDE,
    },
  },
});
