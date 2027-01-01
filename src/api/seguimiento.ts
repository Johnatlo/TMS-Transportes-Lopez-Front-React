/** API: Seguimiento de papeles, cartera y pago a terceros (backend src/seguimiento.ts). Se reexporta desde api/cliente.ts. */

import type { FilaCuadro, VigenciaTarifa } from "./cuadro";

export type NivelAlerta = "urgente" | "atencion";

/** Alerta de un viaje o de una factura, con sus motivos en texto. */
export interface AlertaFila {
  nivel: NivelAlerta;
  motivos: string[];
  /** Hay que comunicarse con el conductor (nadie ha preguntado hoy). */
  comunicarse: boolean;
}

/** Viaje sin factura con su alerta de papeles y de facturacion. */
export interface FilaSeguimiento extends FilaCuadro {
  alertaPapeles: AlertaFila | null;
  alertaFacturacion: AlertaFila | null;
}

export type TipoAlerta = "PAPELES" | "FACTURACION" | "CARTERA" | "ANTICIPO_EMPRESA" | "BOMBA" | "CONTINGENCIA";

/**
 * Anticipo que da la empresa en un viaje (clientes del Zorro, Aburra Limpio y
 * viajes sin manifiesto): no aplica, falta registrarlo, por cobrar o pagado.
 */
export type EstadoAnticipoEmpresa = "NO_APLICA" | "FALTA_REGISTRAR" | "POR_COBRAR" | "PAGADO";

/** Donde va el pago de un viaje al tercero. */
export type EstadoPagoTercero = "FALTA_PACTAR" | "FALTAN_DOCUMENTOS" | "POR_PAGAR" | "VENCIDO" | "PAGADO";

/** Viaje de un vehiculo tercero con lo que se le paga (ver src/terceros.ts del backend). */
export interface ViajeTercero extends FilaCuadro {
  /** Dueno (tenedor o propietario) del vehiculo; si no se conoce, la placa. */
  tercero: string;
  estadoPagoTercero: EstadoPagoTercero;
  /** ICA por mil que se sugiere por el cliente. */
  icaSugerido: number;
  /**
   * Esta fila lleva la poliza RCE (una por manifiesto, aunque tenga varios
   * clientes). Sin valor pactado: la llevaria si su manifiesto aun no la tiene.
   */
  cobraPoliza: boolean;
  /** Peso x valor por tonelada, o el fijo. null si no se ha pactado. */
  valorTercero: number | null;
  efectivo: number;
  combustible: number;
  transferencia: number;
  retefuente: number;
  ica: number;
  icaPorMil: number;
  fopat: number;
  poliza: number;
  totalDescuentos: number;
  valorAPagar: number | null;
}

/** Un tercero leido de la Matriz Terceros. */
export interface NombreTerceroImportado {
  nombre: string;
  cedula: string | null;
  placas: string[];
}

/** A que vehiculos de Flota se le pondria ese nombre (por placa o por cedula del tenedor). */
export interface NombreTerceroPropuesto extends NombreTerceroImportado {
  vehiculos: Array<{ id: number; placa: string; nombreActual: string | null; por: "PLACA" | "CEDULA" }>;
}

/** Retenciones de un viaje en la rentabilidad, que se pueden corregir o desmarcar. */
export type ClaveRetencion =
  | "retencion"
  | "reteIca"
  | "supertransporte"
  | "bancaria"
  | "retencionTercero"
  | "reteIcaTercero"
  | "supertransporteTercero"
  | "anticipoRenta"
  | "comision"
  | "tLopez"
  | "descargue"
  | "poliza"
  | "pctEmpresa"
  | "despachos";

/** Valores de la rentabilidad que se cambian en pantalla. */
export interface ParametrosRentabilidad {
  /** % del flete que Transportes Lopez le descuenta a los viajes de sus carros. */
  pctEmpresa: number;
  /** Desde que fecha de viaje cuenta el % empresa. */
  pctEmpresaDesde: string;
  /** Pesos por tonelada que se descuentan a los viajes de Cartones America. */
  despachosPorTon: number;
  /** Desde que fecha de viaje cuentan los despachos. */
  despachosDesde: string;
}

/** Comision y T. Lopez de un cliente (Matriz Comisiones de la rentabilidad). */
export interface ComisionCliente {
  cliente: string;
  comision: number;
  tLopez: number;
  /** Solo Porcelatino: municipio de origen y de destino de esa comision (vacio = cualquiera). */
  origen?: string | null;
  destino?: string | null;
}

/** ReteICA por mil de un cliente (Matriz Retenciones de la rentabilidad). */
export interface RetencionCliente {
  cliente: string;
  reteicaPorMil: number;
  ciudad: string | null;
  /** El cliente nos descuenta el ICA al pagar (informativo: en la rentabilidad se resta siempre). */
  descuenta?: boolean;
}

/**
 * Un viaje en la rentabilidad (ver src/rentabilidad.ts del backend). Los rent*
 * son lo escrito a mano (null = el valor de siempre); los demas montos ya
 * vienen calculados.
 */
/** Un viaje en la liquidacion a un dueno (la foto que guarda el backend). */
export type FilaLiquidacionDueno = Pick<
  FilaRentabilidad,
  | "id"
  | "fecha"
  | "placa"
  | "empresa"
  | "remision"
  | "remisionUrl"
  | "facturaUrl"
  | "manifiesto"
  | "facturaNumero"
  | "facturaFecha"
  | "valorEmpresa"
  | "retencion"
  | "reteIca"
  | "anticipoRenta"
  | "bancaria"
  | "supertransporte"
  | "comision"
  | "tLopez"
  | "descargue"
  | "poliza"
  | "anticipo"
  | "fechaPagoEmpresa"
> & {
  /** Saldo del viaje sin sus otros descuentos (esos van como conceptos). */
  saldo: number;
};

/** Un concepto de la liquidacion: valor con signo (negativo = se descuenta) y la cuenta escrita, si la hay. */
export interface ConceptoLiquidacion {
  descripcion: string;
  expresion: string;
  valor: number;
}

/** Una liquidacion a un dueno. */
export interface LiquidacionDueno {
  /** null mientras no se ha registrado. */
  id: number | null;
  grupo: string;
  nombre: string;
  fecha: string;
  filas: FilaLiquidacionDueno[];
  conceptos: ConceptoLiquidacion[];
  totalViajes: number;
  total: number;
  pagado: number;
  saldoPendiente: number;
  /** Desde que fecha se descuentan los gastos de los carros (null: sin gastos). */
  gastosDesde?: string | null;
}

/** Un gasto del libro que le toco a un carro del grupo (una causacion) y lo que falta descontarle al dueno. */
export interface GastoDueno {
  gastoId: number;
  vehiculoId: number;
  placa: string;
  /** Fecha de causacion. */
  fecha: string;
  descripcion: string;
  categoria: string;
  origen: string | null;
  /** Lo que le toco al carro (negativo si es un ingreso). */
  monto: number;
  /** Lo ya descontado en liquidaciones anteriores. */
  descontado: number;
  /** Lo que falta descontar. */
  pendiente: number;
}

/** Gastos pendientes de un grupo y desde que fecha se cuentan (fija: ya la eligio una liquidacion anterior). */
export interface GastosDueno {
  desde: string;
  fija: boolean;
  gastos: GastoDueno[];
}

/** Como se cobra lo acordado: por tonelada (del peso de la remision) o fijo por viaje. */
export type TipoAcordado = "TON" | "FIJO";

/** Una tarifa del cliente con sus vigencias (lo que se factura y lo acordado; la mas reciente primero). */
export interface TarifaAcordada {
  tarifaFleteId: number;
  nombre: string;
  valorFactura: number | null;
  tipoFactura: string;
  valores: VigenciaTarifa[];
}

/** Un viaje en el control del excedente. */
export interface ViajeExcedente {
  id: number;
  fecha: string;
  placa: string;
  empresa: string;
  manifiesto: string | null;
  remision: string | null;
  pesoKg: number | null;
  facturaNumero: string | null;
  facturaFecha: string | null;
  valorFactura: number;
  valorAcordado: number;
  /** Factura - acordado; en un cruce, menos lo acordado. */
  diferencia: number;
  /** Lo que se le debe al cliente despues de este viaje. */
  saldo: number;
  cruce: boolean;
}

/** Acuerdo de excedente de un cliente con su control (ver src/excedentes.ts del servidor). */
export interface ControlExcedente {
  id: number;
  cliente: string;
  desde: string;
  saldoInicial: number;
  nota: string | null;
  tarifas: TarifaAcordada[];
  viajes: ViajeExcedente[];
  saldo: number;
  valorViaje: number | null;
  alcanzaCruce: boolean;
}

export interface DatosExcedentes {
  acuerdos: ControlExcedente[];
  tarifas: Array<{ id: number; nombre: string; razonSocial: string | null }>;
}

export interface FilaRentabilidad {
  id: number;
  /** TERCEROS, CELSO, MAURICIO, MILLER, SOCIEDAD, JTY-221, SWK-973, XGJ-197 o PROPIOS. */
  grupo: string;
  fecha: string;
  placa: string;
  tercero: string | null;
  empresa: string;
  remision: string | null;
  /** Link (Drive) de la remision escaneada. */
  remisionUrl?: string | null;
  /** Link (Drive) de la factura. */
  facturaUrl?: string | null;
  manifiesto: string | null;
  facturaNumero: string | null;
  facturaFecha: string | null;
  /** Lo que paga el cliente (valor del flete). */
  valorEmpresa: number;
  efectivo: number;
  combustible: number;
  transferencia: number;
  /** Dias en que se entrego el anticipo. */
  fechasEfectivo: string[];
  fechasCombustible: string[];
  fechaTransferencia: string | null;
  fechaPagoEmpresa: string | null;
  fechaPagoBeneficiario: string | null;
  fechaPagoRentabilidad: string | null;
  concepto: string | null;
  /** Marcado como revisado en Rentabilidad: cuando (ISO) y quien. */
  rentRevisadoEn: string | null;
  rentRevisadoPor: string | null;
  /** Revisado en el Cuadro pagos por contabilidad y por la gerencia (color de la fila). */
  revisadoContabilidad: boolean;
  revisadoGerencia: boolean;
  /** Anticipo que da la empresa (cliente) en el viaje: valor, fecha de pago y estado. Solo dato (contabilidad). */
  anticipoEmpresa: number | null;
  anticipoEmpresaFechaPago: string | null;
  estadoAnticipoEmpresa: EstadoAnticipoEmpresa;
  /** Acuerdo de excedente: lo facturado (0 en un cruce) cuando el viaje vale lo acordado (valorEmpresa); null sin acuerdo. */
  valorFactura: number | null;
  cruceExcedente: boolean;
  rentComision: number | null;
  rentTLopez: number | null;
  rentDescargue: number | null;
  rentPoliza: number | null;
  rentIcaPorMil: number | null;
  retencion: number;
  icaPorMil: number;
  reteIca: number;
  /** Comision bancaria (4 x 1000 + 5.000): al flete del tercero o del dueno. */
  bancaria: number;
  supertransporte: number;
  /** Lo que da cada retencion sin ajustes (en gris al editar). */
  retencionesCalculadas: Record<ClaveRetencion, number>;
  /** Retenciones corregidas o desmarcadas en el viaje. */
  rentRetenciones: Partial<Record<ClaveRetencion, { valor: number | null; aplica: boolean }>>;
  /** Otros descuentos al tercero o dueno: lo escrito, su concepto y lo que se resta. */
  rentOtrosDescuentos: number | null;
  rentOtrosConcepto: string | null;
  otrosDescuentos: number;
  comision: number;
  tLopez: number;
  descargue: number;
  poliza: number;
  /** "% empresa": lo que Transportes Lopez le descuenta al viaje de su carro (5 % del flete). */
  pctEmpresa: number;
  /** "Despachos" de Cartones America: pesos por tonelada del viaje. */
  despachos: number;
  anticipo: number;
  anticipoRenta: number;
  saldoEmpresa: number;
  fleteTercero: number;
  retencionTercero: number;
  reteIcaTercero: number;
  supertransporteTercero: number;
  /** Terceros: lo que se le paga al tercero; socios: lo que se le paga al dueno. */
  saldoBeneficiario: number;
  rentabilidad: number;
  /** Lo que gana la empresa con el viaje. */
  ganancia: number;
}

/** Totales de un tercero para pagarle. */
export interface ResumenTercero {
  tercero: string;
  placas: string[];
  viajes: number;
  porPagar: number;
  vencido: number;
  faltanDocumentos: number;
  faltaPactar: number;
}

/** Lo que debe cada cliente de anticipos (para cobrar). */
export interface ResumenAnticipoEmpresa {
  empresa: string;
  faltaRegistrar: number;
  viajesPorCobrar: number;
  porCobrar: number;
  pagado: number;
  /** Cliente del Zorro: el anticipo se abona a la bomba. */
  aBomba: boolean;
}

/** Una alerta de la campana de seguimiento. */
export interface AlertaSeguimiento {
  tipo: TipoAlerta;
  nivel: NivelAlerta;
  titulo: string;
  motivos: string[];
  cuadroId?: number;
  facturaNumero?: string;
  empresa?: string;
  /** Viaje del RNDC (manifiesto de contingencia). */
  viajeId?: number;
}

export interface ResumenAlertasSeguimiento {
  hoy: string;
  urgentes: number;
  alertas: AlertaSeguimiento[];
}

export interface GestionCobro {
  id: number;
  facturaNumero: string;
  empresa: string;
  texto: string;
  compromisoPago: string | null;
  autor: string | null;
  creadaEn: string;
}

/** Socios con vehiculos propios; los demas vehiculos son de terceros. */
export const DUENOS = ["MAURICIO", "CELSO", "MILLER", "LUISA"] as const;
export type Dueno = (typeof DUENOS)[number];
/** Grupo de un vehiculo en la cartera: un socio o los terceros. */
export type GrupoDueno = Dueno | "TERCEROS";

/** Una factura por cobrar (puede cubrir varios viajes, o ser un saldo sin viaje). */
export interface FacturaCartera {
  facturaNumero: string;
  /** Empresa como esta en el cuadro (llave de la factura con el numero). */
  empresa: string;
  /** Cliente al que se le cobra: las variantes de un cliente quedan juntas (CARTONES AMERICA URBANO -> CARTONES AMERICA). */
  cliente: string;
  /** Concepto del cobro dentro del cliente ("URBANO", "RECONOCIDO"); null si es el normal. */
  concepto: string | null;
  facturaFecha: string;
  diasCredito: number;
  /** Fecha pago cliente, o fecha de factura + dias de credito si no esta escrita. */
  vence: string;
  /** true si el vencimiento es la fecha pago cliente escrita en el cuadro. */
  venceManual: boolean;
  /** Positivo: dias vencida. Negativo: dias que faltan. */
  diasVencida: number;
  /** Lo que debe el cliente (con filtro por dueno: solo la parte de ese dueno). */
  valor: number;
  /** Valor de los viajes o placas antes del anticipo del cliente. */
  valorBruto: number;
  /** Anticipo o abono que el cliente ya pago de esta factura. */
  anticipoCliente: number;
  /** Saldo de antes de septiembre cargado sin viajes. */
  sinViaje: boolean;
  viajesSinValor: number;
  viajes: {
    id: number;
    fecha: string;
    placa: string;
    manifiesto: string | null;
    remision: string | null;
    /** Link (Drive) de la remision escaneada. */
    remisionUrl?: string | null;
    /** Link (Drive) de la factura. */
    facturaUrl?: string | null;
    valorFlete: number | null;
    dueno: GrupoDueno;
    /** Revisado en el Cuadro pagos por contabilidad y por la gerencia (color de la fila). */
    revisadoContabilidad: boolean;
    revisadoGerencia: boolean;
  }[];
  /** Valor de cada placa (de los viajes o del saldo). */
  placas: { placa: string; dueno: GrupoDueno; valor: number }[];
  /** Lo que debe el cliente repartido por dueno. */
  porDueno: Partial<Record<GrupoDueno, number>>;
  ultimaGestion: GestionCobro | null;
  compromisoPago: string | null;
  alerta: AlertaFila | null;
}

/** Totales de un cliente por edades de vencimiento. */
export interface ResumenCliente {
  /** Cliente de cobro (agrupa las variantes de nombre de una misma empresa). */
  empresa: string;
  /** Conceptos distintos de sus facturas. */
  conceptos: string[];
  diasCredito: number;
  facturas: number;
  total: number;
  porVencer: number;
  vencido1a30: number;
  vencido31a60: number;
  vencido61a90: number;
  vencidoMas90: number;
}

/** Plazo de credito y contacto de cobro de un cliente. */
export interface PlazoCliente {
  empresa: string;
  diasCredito: number;
  contacto: string | null;
  telefono: string | null;
  correo: string | null;
}

export interface Cartera {
  hoy: string;
  /** Dueno filtrado, o null si son todos. */
  dueno: GrupoDueno | null;
  facturas: FacturaCartera[];
  clientes: ResumenCliente[];
  /** Facturados sin numero o sin fecha: no pueden calcular su vencimiento. */
  sinDatos: FilaCuadro[];
  plazos: PlazoCliente[];
}
