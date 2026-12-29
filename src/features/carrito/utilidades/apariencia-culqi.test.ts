import { describe, expect, it } from 'vitest';
import { aparienciaHycon, logoDelComercio } from './apariencia-culqi';

describe('apariencia del formulario de Culqi', () => {
  // Culqi lo carga desde su iframe: una ruta relativa buscaria en su dominio
  it('el logo va con direccion completa', () => {
    expect(logoDelComercio('https://hycon.lat')).toBe('https://hycon.lat/favicon.png');
  });

  it('lleva el logo del comercio, no el de Culqi solo', () => {
    expect(aparienciaHycon('https://hycon.lat').logo).toContain('hycon.lat');
  });

  // El cuadrado del banner es pequeno: el logotipo largo ahi no se lee
  it('usa el emblema cuadrado, no el logotipo largo', () => {
    expect(aparienciaHycon('https://hycon.lat').logo).not.toContain('logo-correo');
  });

  // El sello de Culqi es lo que le dice al cliente quien cobra: no se esconde
  it('no esconde el sello de Culqi', () => {
    expect(aparienciaHycon('https://hycon.lat').hiddenCulqiLogo).toBe(false);
  });

  it('usa la tipografia del sitio', () => {
    expect(aparienciaHycon('https://hycon.lat').variables.fontFamily).toContain('Asap');
  });

  // Sin esto los campos quedaban con el borde de Culqi y desentonaban
  it('da a los campos el borde y el radio del sitio', () => {
    const { rules } = aparienciaHycon('https://hycon.lat');

    expect(rules['.Culqi-Input'].borderRadius).toBe('10px');
    expect(rules['.Culqi-Input:focus'].border).toContain('#3b7d7b');
  });

  it('se arma con el dominio desde el que se abre', () => {
    expect(aparienciaHycon('http://localhost:5173').logo).toBe('http://localhost:5173/favicon.png');
  });
});

describe('las fichas de los medios de pago', () => {
  // De lado, con dos medios de pago, quedaba media pantalla vacia
  it('van en fichas arriba, no en una columna', () => {
    expect(aparienciaHycon('https://hycon.lat').menuType).toBe('sliderTop');
  });

  // Culqi marcaba la ficha elegida en naranja, que no es un color de la marca
  it('la elegida se marca en verde, no en naranja', () => {
    const { rules } = aparienciaHycon('https://hycon.lat');

    expect(rules['.Culqi-Menu-Item.active'].border).toContain('#3b7d7b');
    expect(rules['.Culqi-Menu-Item.active .Culqi-Icon'].color).toBe('#3b7d7b');
  });

  it('llevan el radio del sitio', () => {
    expect(aparienciaHycon('https://hycon.lat').rules['.Culqi-Menu-Item'].borderRadius).toBe('10px');
  });

  // La tabla de la documentacion lo escribe en minuscula y asi no se aplica:
  // lo que funciona es "Item" con mayuscula, como en su propio ejemplo
  it('se nombran con Item en mayuscula, que es lo que Culqi atiende', () => {
    const selectores = Object.keys(aparienciaHycon('https://hycon.lat').rules);

    expect(selectores).toContain('.Culqi-Menu-Item.active');
    expect(selectores.some((selector) => selector.includes('Culqi-Menu-item'))).toBe(false);
  });
});

describe('los colores de la marca', () => {
  // Culqi descarta defaultStyle en cuanto recibe una regla CSS: dejarlo seria
  // configuracion muerta que aparenta estar pintando algo
  it('no manda defaultStyle, que Culqi ignoraria', () => {
    expect(aparienciaHycon('https://hycon.lat')).not.toHaveProperty('defaultStyle');
  });

  // Sin esta regla la franja de arriba se queda en el negro de Culqi
  it('pintan la franja de arriba', () => {
    const { rules } = aparienciaHycon('https://hycon.lat');

    expect(rules['.Culqi-ToolBanner'].background).toBe('#1c3a39');
    expect(rules['.Culqi-ToolBanner'].color).toBe('#ffffff');
  });

  it('pintan el boton de pagar', () => {
    const { rules } = aparienciaHycon('https://hycon.lat');

    expect(rules['.Culqi-Button'].background).toBe('#3b7d7b');
    expect(rules['.Culqi-Button'].color).toBe('#ffffff');
  });

  it('pintan el precio y los enlaces', () => {
    const { rules } = aparienciaHycon('https://hycon.lat');

    expect(rules['.Culqi-Toolbar-Price'].color).toBe('#1c3a39');
    expect(rules['.Culqi-Text-Link'].color).toBe('#3b7d7b');
  });
});
