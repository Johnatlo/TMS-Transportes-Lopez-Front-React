/** API: Rentabilidad y reparto a socios (backend src/utilidades.ts). Se reexporta desde api/cliente.ts. */

import { get, post, put, del } from "./http";
import type { CuentaVehiculo, NominaVehiculo } from "./conductores";
import type { EmpresaGasto } from "./gastos";

/** Lo que le toco a un vehiculo, socio o a la empresa de un gasto del libro en el mes. */
export interface PartidaUtilidad {
  gastoId: number;
  descripcion: string;
  categoria: string;
  /** Positivo: gasto; negativo: ingreso. */
  monto: number;
  vehiculoId: number | null;
  socioId: number | null;
  paso: "DIRECTO" | "CONDUCTOR" | "GENERAL" | "EMPRESA";
  empresa: string;
  /** De donde salio el gasto (MANUAL, CUENTA_VIAJE, LIQUIDACION, NOMINA...); null en las fotos viejas. */
  origen?: string | null;
}

/** Un viaje en la cascada (de Rentabilidad). */
export interface ViajeUtilidad {
  id: number;
  vehiculoId: number;
  fecha: string;
  manifiesto: string | null;
  /** Link (Drive) de la remision escaneada. */
  remisionUrl?: string | null;
  /** Link (Drive) de la factura. */
  facturaUrl?: string | null;
  cliente: string;
  flete: number;
  retencion: number;
  reteIca: number;
  anticipoRenta: number;
  bancaria: number;
  supertransporte: number;
  comision: number;
  tLopez: number;
  descargue: number;
  poliza: number;
  pctEmpresa: number;
  despachos: number;
  otrosDescuentos: number;
  anticipo: number;
  /** El anticipo por partes. */
  combustible?: number;
  efectivo?: number;
  transferencia?: number;
  saldoBeneficiario: number;
}

/** Claves de los descuentos del viaje. */
export type ClaveDescuentoUtilidad =
  | "retencion"
  | "reteIca"
  | "anticipoRenta"
  | "bancaria"
  | "supertransporte"
  | "comision"
  | "tLopez"
  | "descargue"
  | "poliza"
  | "pctEmpresa"
  | "despachos"
  | "otrosDescuentos";

/** La cascada de un vehiculo en el mes. */
export interface CascadaVehiculo {
  vehiculoId: number;
  viajes: number;
  ingresos: number;
  descuentos: Record<ClaveDescuentoUtilidad, number>;
  totalDescuentos: number;
  anticipos: number;
  directos: PartidaUtilidad[];
  totalDirectos: number;
  conductor: PartidaUtilidad[];
  totalConductor: number;
  generales: PartidaUtilidad[];
  totalGenerales: number;
  utilidad: number;
  saldoViajes: number;
}

/** El fondo de un vehiculo en el mes. */
export interface FondoVehiculo {
  vehiculoId: number;
  base: number;
  saldoAnterior: number;
  utilidad: number;
  /** Pagado al dueno por los viajes en el mes (sale del fondo). */
  liquidado: number;
  /** Gastos que el socio aplazo este mes (deuda con la empresa): vuelven al fondo. */
  aplazado?: number;
  /** Lo que se desconto en este reparto de las deudas de los socios (sale del fondo). */
  descontado?: number;
  antesDeRepartir: number;
  disponible: number;
  sugerido: number;
  repartimos: number;
  saldoFinal: number;
}

/** Lo que le toca a un socio en el mes. */
export interface RepartoSocioUtilidad {
  socioId: number;
  nombre: string;
  externo: boolean;
  porVehiculo: Array<{ vehiculoId: number; porcentaje: number; repartido: number; liquidado: number; recibido: number }>;
  repartido: number;
  /** 4 x 1000 de lo repartido. */
  gmf: number;
  liquidado: number;
  recibido: number;
  gastosPropios: PartidaUtilidad[];
  totalGastosPropios: number;
  /** Lo que se le debe del mes (negativo = lo que debe el). */
  neto: number;
}

/** Un viaje de terceros en la rentabilidad de la empresa. */
export interface ViajeTerceroUtilidad {
  id: number;
  fecha: string;
  placa: string;
  tercero: string | null;
  cliente: string;
  manifiesto: string | null;
  /** Link (Drive) de la remision escaneada. */
  remisionUrl?: string | null;
  /** Link (Drive) de la factura. */
  facturaUrl?: string | null;
  /** Remision del viaje en el Cuadro pagos. */
  remision?: string | null;
  flete: number;
  saldoEmpresa: number;
  saldoTercero: number;
  rentabilidad: number;
  anticipoRenta: number;
  ganancia: number;
  /** Sin valor pactado con el tercero: su rentabilidad no es real. */
  sinPactar?: boolean;
  /**
   * Los descuentos uno por uno. Saldo empresa = flete - retencion - reteIca -
   * supertransporte - comision - tLopez - despachos. Saldo tercero =
   * fletePactado - retencionTercero - reteIcaTercero - bancaria -
   * supertransporteTercero - poliza - otrosDescuentos. Rentabilidad = saldo
   * empresa - saldo tercero - otros descuentos. Sin ellos en las fotos viejas.
   */
  retencion?: number;
  reteIca?: number;
  supertransporte?: number;
  comision?: number;
  tLopez?: number;
  despachos?: number;
  fletePactado?: number;
  retencionTercero?: number;
  reteIcaTercero?: number;
  bancaria?: number;
  supertransporteTercero?: number;
  poliza?: number;
  otrosDescuentos?: number;
  otrosConcepto?: string | null;
}

/** Cascada, fondos, reparto y empresa de un mes. */
export interface UtilidadesMes {
  mes: string;
  /** Periodo del reparto: del dia siguiente al cierre del mes anterior hasta el cierre de este. */
  desde?: string;
  hasta?: string;
  /** El cierre de este mes se cambio a mano. */
  cierreManual?: boolean;
  /** Mes en que arrancan los fondos. */
  inicio: string;
  cerrado: boolean;
  aprobado: { por: string | null; en: string } | null;
  /** Meses anteriores sin aprobar. */
  pendientes: string[];
  gmfPorMil: number;
  vehiculos: Array<{
    vehiculoId: number;
    placa: string;
    empresa: EmpresaGasto;
    dueno: string | null;
    participaciones: Array<{ socioId: number; socio: string; porcentaje: number }>;
    cascada: CascadaVehiculo;
    detalleViajes: ViajeUtilidad[];
    /** null: antes del inicio, o el rol no ve el reparto. */
    fondo: FondoVehiculo | null;
    /** Reparto de este carro aprobado en el mes (su fondo es la foto de ese dia). */
    aprobado?: { por: string | null; en: string } | null;
    /** La nomina cargada al carro (paso 4) concepto por concepto: sueldo, %, rojo, aportes y prestaciones. */
    nomina?: NominaVehiculo[];
  }>;
  socios: RepartoSocioUtilidad[];
  sinParticipacion: string[];
  /** Socios que hoy le deben a la empresa (Gastos > Deudas de socios): solo se avisa, no se descuenta solo. */
  deudasPendientes?: Array<{ socioId: number; socio: string; saldo: number; deudas: number }>;
  /** Estado de resultados de la empresa: terceros + reconocidos + T. Lopez - gastos; el anticipo de renta aparte. */
  empresa: {
    viajesTerceros: number;
    /** Rentabilidad de los viajes de terceros, antes del anticipo de renta. */
    gananciaTerceros: number;
    reconocidos: number;
    tLopez: number;
    /** "% empresa" cobrado a los viajes de los carros de Transportes Lopez. */
    pctEmpresa?: number;
    ingresos: number;
    totalGastos: number;
    utilidad: number;
    /** Impuesto pagado por adelantado (no es gasto). */
    anticipoRenta: { asumido: number; descontadoSocios: number; total: number };
    despuesDeAnticipo: number;
    detalleTerceros: ViajeTerceroUtilidad[];
    detalleReconocidos: Array<{
      id: number;
      fecha: string;
      placa: string;
      propio: boolean;
      cliente: string;
      manifiesto: string | null;
      remisionUrl: string | null;
      facturaUrl: string | null;
      flete: number;
      descuentos: number;
      ingreso: number;
      anticipoRenta: number;
      /** Los descuentos uno por uno: ingreso = flete - retencion - reteIca - supertransporte - otros. Sin ellos en las fotos viejas. */
      retencion?: number;
      reteIca?: number;
      supertransporte?: number;
      otrosDescuentos?: number;
      otrosConcepto?: string | null;
    }>;
    detalleTLopez: Array<{ placa: string; propio: boolean; viajes: number; total: number }>;
    detallePctEmpresa?: Array<{ placa: string; propio: boolean; viajes: number; total: number }>;
    gastos: PartidaUtilidad[];
  };
}

/** Un vehiculo con su participacion vigente y su historial. */
export interface ParticipacionVehiculo {
  vehiculoId: number;
  placa: string;
  empresa: EmpresaGasto;
  dueno: string | null;
  vigentes: Array<{ id: number; socioId: number; socio: string; externo: boolean; porcentaje: number; desde: string; hasta: string | null }>;
  historial: Array<{ id: number; socioId: number; socio: string; externo: boolean; porcentaje: number; desde: string; hasta: string | null }>;
}

/** Configuracion del fondo de un vehiculo. */
export interface ConfigFondo {
  vehiculoId: number;
  placa: string;
  empresa: EmpresaGasto;
  base: number;
  saldoInicial: number;
  nota: string | null;
  /** Mes desde el que se lleva su cuenta en el reparto (null: desde el inicio). */
  desde?: string | null;
}

/** Un socio: de la empresa o externo (solo esta en una sociedad). */
export interface SocioUtilidad {
  id: number;
  nombre: string;
  activo: boolean;
  externo: boolean;
  documento: string | null;
  nota: string | null;
  /** Lo que se le debia (o el debia, negativo) antes del sistema. */
  saldoInicial: number;
}

/** Lo que se manda al crear o cambiar un socio. */
export type DatosSocio = Pick<SocioUtilidad, "nombre" | "externo" | "documento" | "nota" | "saldoInicial">;

/** La cuenta de un socio mes a mes. */
/** De donde salio la plata que saco un socio (ver backend/src/plataSacada.ts). */
export type TipoSalida = "VIAJE" | "LIQUIDACION" | "PAGO_CUENTA" | "PRESTAMO" | "GASTO_PROPIO";

/** Un movimiento de la plata que saco un socio o los duenos de un carro. */
export interface SalidaSocio {
  fecha: string;
  tipo: TipoSalida;
  placa: string | null;
  detalle: string;
  /** Lo que le toca (con su participacion si es por socio). */
  valor: number;
  /** El valor completo del movimiento si se aplico una participacion menor al 100 %. */
  valorCompleto: number | null;
  porcentaje: number | null;
  soporteUrl: string | null;
}

/** La plata que saco un socio o los duenos de un carro en un rango de fechas. */
export interface PlataSacada {
  desde: string;
  hasta: string;
  movimientos: SalidaSocio[];
  totales: Array<{ tipo: TipoSalida; nombre: string; cantidad: number; valor: number }>;
  total: number;
}

export interface CuentaSocio extends SocioUtilidad {
  meses: Array<{
    mes: string;
    saldoAnterior: number;
    neto: number;
    pagos: number;
    saldo: number;
    detalle: { repartido: number; gmf: number; liquidado: number; recibido: number; totalGastosPropios: number } | null;
  }>;
  pagos: Array<{ id: number; fecha: string; monto: number; nota: string | null; soporteUrl: string | null; registradoPor: string | null }>;
  /** Lo que se le debe hoy (negativo = lo que debe el). */
  saldo: number;
}

/** Lo de un grupo en un mes de la tendencia de la rentabilidad. */
export interface GrupoTendencia {
  ingresos: number;
  costos: number;
  utilidad: number;
}

/** Un mes de la tendencia de la rentabilidad: los carros de cada empresa, la empresa y el total. */
export interface MesTendencia {
  mes: string;
  aprobado: boolean;
  carrosLopez: GrupoTendencia;
  carrosMyc: GrupoTendencia;
  empresa: GrupoTendencia;
  total: number;
}

/** Rentabilidad y Reparto a socios: cascada, empresa, tendencia, fondos, reparto, participaciones y socios. */
export const apiUtilidades = {
  /** Cascada, fondos y reparto del mes ("AAAA-MM"). */
  mes: (mes: string) => get<UtilidadesMes>(`/utilidades/${mes}`),
  /** Cambia el cierre del reparto de un mes (null = el 26, como los conductores). Solo total. */
  fijarCierre: (mes: string, hasta: string | null) => put<UtilidadesMes>(`/utilidades/${mes}/cierre`, { hasta }),
  /** Lo que dejaron los carros y la empresa en los ultimos meses hasta `hasta`. */
  tendencia: (hasta: string, meses = 6) => get<MesTendencia[]>(`/utilidades/tendencia/${hasta}?meses=${meses}`),
  /** La cuenta de cada vehiculo del mes (viajes, descuentos, conductor y lo que queda). */
  cuentasVehiculos: (mes: string) =>
    get<{ mes: string; aprobado: boolean; cerrado: boolean; vehiculos: CuentaVehiculo[] }>(`/utilidades/cuentas-vehiculos/${encodeURIComponent(mes)}`),
  /** El mes con lo que se reparte de cada vehiculo (sin guardar). */
  simular: (mes: string, repartimos: Record<number, number>) => post<UtilidadesMes>(`/utilidades/${mes}/simular`, { repartimos }),
  /** Meses con reparto aprobado. */
  aprobados: () => get<string[]>("/utilidades/aprobados"),
  /** Aprueba el reparto de un carro con lo que de verdad se le repartio (puede ser 0). */
  aprobarVehiculo: (mes: string, vehiculoId: number, repartimos: number) =>
    post<UtilidadesMes>(`/utilidades/${mes}/vehiculos/${vehiculoId}/aprobar`, { repartimos }),
  /** Anula la aprobacion de un carro (su ultimo mes aprobado). */
  anularVehiculo: (mes: string, vehiculoId: number) => del<UtilidadesMes>(`/utilidades/${mes}/vehiculos/${vehiculoId}/aprobar`),
  /** Aprueba todos los carros que falten del mes con lo que se reparte de cada uno. */
  aprobar: (mes: string, repartimos: Record<number, number>) => post<UtilidadesMes>(`/utilidades/${mes}/aprobar`, { repartimos }),
  /** Anula la aprobacion (solo el ultimo mes aprobado). */
  anular: (mes: string) => del<UtilidadesMes>(`/utilidades/${mes}/aprobar`),
  /** Base y saldo inicial del fondo de cada vehiculo. */
  fondos: () => get<ConfigFondo[]>("/utilidades/fondos"),
  /** El ajuste historico guardado (solo total; null si nunca se ha guardado). */
  ajusteHistorico: () => get<{ datos: unknown; actualizadoEn: string } | null>("/utilidades/ajuste-historico"),
  /** Guarda el ajuste historico (solo total). */
  guardarAjusteHistorico: (datos: unknown) => put<{ datos: unknown; actualizadoEn: string } | null>("/utilidades/ajuste-historico", { datos }),
  /** Cambia la base y el saldo inicial del fondo de un vehiculo. */
  guardarFondo: (vehiculoId: number, d: { base: number; saldoInicial: number; nota: string | null; desde?: string | null }) =>
    put<ConfigFondo[]>(`/utilidades/fondos/${vehiculoId}`, d),
  /** Cambia el 4 x 1000 que se descuenta al repartir. */
  guardarGmf: (gmfPorMil: number) => put<{ ok: boolean }>("/utilidades/gmf", { gmfPorMil }),
  /** Vehiculos con su participacion. */
  participaciones: () => get<ParticipacionVehiculo[]>("/utilidades/participaciones"),
  /** Nueva participacion de un vehiculo desde una fecha (debe sumar 100 %). */
  guardarParticipacion: (vehiculoId: number, desde: string, partes: Array<{ socioId: number; porcentaje: number }>) =>
    put<ParticipacionVehiculo[]>(`/utilidades/participaciones/${vehiculoId}`, { desde, partes }),
  /** Socios. */
  socios: () => get<SocioUtilidad[]>("/utilidades/socios"),
  /** Crea un socio (de la empresa o externo). */
  crearSocio: (d: DatosSocio) => post<SocioUtilidad[]>("/utilidades/socios", d),
  /** Cambia los datos de un socio. */
  actualizarSocio: (id: number, d: DatosSocio) => put<SocioUtilidad[]>(`/utilidades/socios/${id}/datos`, d),
  /** Activa o desactiva un socio. */
  activarSocio: (id: number, activo: boolean) => put<SocioUtilidad[]>(`/utilidades/socios/${id}`, { activo }),
  /** Cuenta de cada socio mes a mes. */
  cuentas: () => get<CuentaSocio[]>("/utilidades/cuentas"),
  /** Todo lo que le salio a un socio o a los duenos de un carro entre dos fechas (viajes pagados, liquidaciones, pagos, prestamos y gastos propios). */
  plataSacada: (filtro: { socioId?: number; vehiculoId?: number }, desde: string, hasta: string) =>
    get<PlataSacada>(
      `/utilidades/plata-sacada?${filtro.socioId ? `socioId=${filtro.socioId}` : `vehiculoId=${filtro.vehiculoId}`}&desde=${desde}&hasta=${hasta}`,
    ),
  /** Registra un pago a un socio (negativo = lo que el socio devolvio). */
  registrarPago: (socioId: number, d: { fecha: string; monto: number; nota: string | null; soporteUrl: string | null }) =>
    post<CuentaSocio[]>(`/utilidades/socios/${socioId}/pagos`, d),
  /** Borra un pago registrado por error. */
  borrarPago: (id: number) => del<CuentaSocio[]>(`/utilidades/pagos/${id}`),
};
