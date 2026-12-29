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

  // Culqi marcaba el medio elegido en naranja, que no es un color de la marca
  it('el medio de pago elegido se marca en verde, no en naranja', () => {
    const { rules } = aparienciaHycon('https://hycon.lat');

    expect(rules['.Culqi-Menu-Item.active .Culqi-Bar'].background).toBe('#3b7d7b');
    expect(rules['.Culqi-Menu-Item.active .Culqi-Icon'].color).toBe('#3b7d7b');
  });

  // El sello de Culqi es lo que le dice al cliente quien cobra: no se esconde
  it('no esconde el sello de Culqi', () => {
    expect(aparienciaHycon('https://hycon.lat').hiddenCulqiLogo).toBe(false);
  });

  it('usa los colores de la marca, no los de Culqi', () => {
    const { defaultStyle } = aparienciaHycon('https://hycon.lat');

    expect(defaultStyle.buttonBackground).toBe('#3b7d7b');
    expect(defaultStyle.bannerColor).toBe('#1c3a39');
    expect(defaultStyle.buttonTextColor).toBe('#ffffff');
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
