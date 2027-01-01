/**
 * Color de la fila de un viaje en cada cuadro, para que quien revisa sepa que
 * ya reviso sin entrar al viaje:
 *
 * - Cuadro pagos: naranja = revisado por contabilidad; amarillo = revisado por
 *   la gerencia; verde = el cliente pago la factura (fecha pago factura).
 * - Cartera: naranja y amarillo igual (la factura toma el color de su viaje
 *   menos avanzado). Cuando el cliente paga, la factura sale de cartera.
 * - Liquidacion de viajes: naranja y amarillo igual; amarillo tambien cuando el
 *   cliente pago; verde cuando se revisaron los descuentos del viaje (la marca
 *   "Revisado" de la liquidacion).
 * - Pago a terceros: amarillo cuando el cliente pago; verde cuando se le pago
 *   al tercero.
 * - Cuentas de los conductores y de los vehiculos: verde cuando el cliente pago.
 *
 * Los viajes anulados no llevan color.
 */
export type ColorFila = "naranja" | "amarillo" | "verde" | null;

/** Clase CSS de la fila (fila-naranja, fila-amarillo, fila-verde). */
export const claseColor = (c: ColorFila): string | undefined => (c ? `fila-${c}` : undefined);

/** Lo que dicen las revisiones de contabilidad y de la gerencia. */
function porRevision(contabilidad: boolean, gerencia: boolean): ColorFila {
  if (gerencia) return "amarillo";
  if (contabilidad) return "naranja";
  return null;
}

/** Cuadro pagos: verde si el cliente pago; si no, amarillo (gerencia) o naranja (contabilidad). */
export function colorCuadroPagos(f: {
  anulado: boolean;
  facturaFechaPago: string | null;
  revisadoContabilidadPor: string | null;
  revisadoGerenciaPor: string | null;
}): ColorFila {
  if (f.anulado) return null;
  if (f.facturaFechaPago) return "verde";
  return porRevision(!!f.revisadoContabilidadPor, !!f.revisadoGerenciaPor);
}

/** Un viaje de una factura de cartera: amarillo (gerencia) o naranja (contabilidad). */
export const colorViajeCartera = (v: { revisadoContabilidad: boolean; revisadoGerencia: boolean }): ColorFila =>
  porRevision(v.revisadoContabilidad, v.revisadoGerencia);

/** Una factura de cartera: el color de su viaje menos avanzado (sin viajes o con uno sin revisar, sin color). */
export function colorFacturaCartera(f: { viajes: Array<{ revisadoContabilidad: boolean; revisadoGerencia: boolean }> }): ColorFila {
  if (!f.viajes.length) return null;
  const colores = f.viajes.map(colorViajeCartera);
  if (colores.some((c) => c === null)) return null;
  return colores.includes("naranja") ? "naranja" : "amarillo";
}

/** Liquidacion de viajes: verde si se revisaron sus descuentos; amarillo si el cliente pago o lo reviso la gerencia; naranja si contabilidad. */
export function colorLiquidacion(f: {
  rentRevisadoEn: string | null;
  fechaPagoEmpresa: string | null;
  revisadoContabilidad: boolean;
  revisadoGerencia: boolean;
}): ColorFila {
  if (f.rentRevisadoEn) return "verde";
  if (f.fechaPagoEmpresa) return "amarillo";
  return porRevision(f.revisadoContabilidad, f.revisadoGerencia);
}

/** Pago a terceros: verde si ya se le pago al tercero; amarillo si el cliente pago. */
export function colorTercero(v: { anulado: boolean; fechaPagoSaldo: string | null; facturaFechaPago: string | null }): ColorFila {
  if (v.anulado) return null;
  if (v.fechaPagoSaldo) return "verde";
  if (v.facturaFechaPago) return "amarillo";
  return null;
}

/** Cuentas de los conductores y de los vehiculos: verde si el cliente pago. */
export const colorPagadoCliente = (v: { pagadoCliente?: boolean }): ColorFila => (v.pagadoCliente ? "verde" : null);
