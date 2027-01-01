/** API: Cuadro pagos y anticipos (backend src/cuadro.ts). Se reexporta desde api/cliente.ts. */

import { get, post, put, del } from "./http";
import type { AnticipoImportado, AnticipoPropuesto } from "./importaciones";
import type { EstadoAnticipoEmpresa, TipoAcordado } from "./seguimiento";

export type EstadoPapeles = "EN_RUTA" | "DESCARGADO" | "CONDUCTOR" | "PARQUEADERO" | "OFICINA" | "RADICADO" | "RADICADOS";
export type Flota = "LOPEZ" | "MYC" | "TERCERO";
/** Estado del viaje por sus papeles; ANULADO y PAGADO (todo pagado) reemplazan a los demas. */
export type EstadoCuadro = "ANULADO" | "PAGADO" | "RADICADOS" | "RADICADO" | "SIN_RADICAR" | "EN_RUTA";
/** Estado de la factura, aparte del de los papeles. */
export type EstadoFactura = "SIN_FACTURAR" | "FACTURADO_SIN_DATOS" | "FACTURADO";

export interface FilaCuadro {
  id: number;
  fecha: string;
  vehiculoId: number | null;
  placa: string;
  flota: Flota;
  /** Configuracion del vehiculo (3S3, 2S = tractomula; 2, 3 = camion rigido). */
  configuracion: string | null;
  /** Socio dueno del vehiculo (MAURICIO, CELSO, MILLER, LUISA); null = tercero. */
  dueno: string | null;
  conductor: string | null;
  /** Origen → destino. Con manifiesto viene del RNDC (solo consulta); sin manifiesto, rutaManual. */
  ruta: string | null;
  rutaManual: string | null;
  /** Reconocido de Cartones America: "4 CLIENTES CARTONES AMERICA" o "RECONOCIDO CORAME". */
  concepto: string | null;
  /** Manifiesto del viaje que origino el reconocido. */
  reconocidoDe: string | null;
  empresa: string;
  viajeId: number | null;
  viajeRemesaId: number | null;
  manifiesto: string | null;
  remesa: string | null;
  remision: string | null;
  /** Link (Drive) de la remision escaneada. */
  remisionUrl?: string | null;
  /** Link (Drive) de la factura. */
  facturaUrl?: string | null;
  pesoKg: number | null;
  tipoFlete: "KILO" | "FIJO";
  tarifaKilo: number | null;
  valorFijo: number | null;
  /** Solo KILO: se suma a kilos x tarifa (POR: 300.000, POR3: 600.000). */
  fleteAdicional: number | null;
  /** Anticipo que da la empresa (cliente) en este viaje; aparte de los de la bomba. */
  anticipoEmpresa: number | null;
  /** Fecha en que la empresa pago ese anticipo; sin fecha, lo debe. */
  anticipoEmpresaFechaPago: string | null;
  /** Se marco que el viaje no lleva anticipo de la empresa (un urbano, por ejemplo). */
  anticipoEmpresaNoAplica: boolean;
  estadoAnticipoEmpresa: EstadoAnticipoEmpresa;
  /** Viaje urbano: se factura a orden del generador de carga. */
  urbano: boolean;
  /** El anticipo de la empresa se abona a la bomba (clientes del Zorro); si no, nos lo pagan a nosotros. */
  anticipoEmpresaABomba: boolean;
  /** Lo que se factura y se cobra. */
  valorFlete: number | null;
  /** Acuerdo de excedente: lo que vale el viaje para liquidar (null = sin acuerdo: vale lo de la factura). */
  valorAcordado: number | null;
  /** Valor acordado escrito a mano (manda sobre el de la tarifa). */
  valorAcordadoManual: number | null;
  /** Viaje de cruce: no se factura; se le paga al vehiculo con el excedente del acuerdo. */
  cruceExcedente: boolean;
  /** Peso que se factura (el real o el minimo pactado). */
  pesoFacturadoKg: number | null;
  /** Tarifa de la matriz de fletes con que se facturo. */
  tarifaFleteId: number | null;
  /** Nombre de esa tarifa; con URBANO el viaje no lleva anticipo de la empresa. */
  tarifaFlete: string | null;
  /** Producto de la remesa ("CARTON RECICLADO"). */
  producto: string | null;
  /** El flete se escribio o se eligio a mano: la deduccion de la matriz no lo toca. */
  fleteManual: boolean;
  /** El flete lo puso SOFI con la tarifa que dedujo y nadie lo ha revisado. */
  fleteAutomatico?: boolean;
  /**
   * Sin flete exacto: las tarifas de la matriz que podrian ser, para elegir
   * (las deduce el backend con el destino, el producto y el tipo de carro).
   */
  tarifasPosibles: TarifaPosible[];
  /** Anulado: el manifiesto que parece reemplazarlo (solo sugerencia; se une con un clic). */
  reemplazoSugerido?: { id: number; manifiesto: string | null; fecha: string } | null;
  /** Nota de la factura para la contadora. */
  notaFactura: string | null;
  /** Cuando se envio en el cuadro de facturacion. */
  enviadoFacturarEn: string | null;
  fechaDescargue: string | null;
  estadoPapeles: EstadoPapeles;
  flujoCorame: boolean;
  /** Remesa del complete de Cartones America (lo que falta para 32 t): no cuenta como cliente para el reconocido de 4 clientes. */
  esComplete: boolean;
  fechaRadicado: string | null;
  facturado: boolean;
  facturaNumero: string | null;
  facturaFecha: string | null;
  /** "Fecha pago cliente": cuando vence la factura. */
  facturaVence: string | null;
  /** "Fecha pago factura": cuando el cliente pago. Con ella queda todo pagado. */
  facturaFechaPago: string | null;
  /** Terceros: fecha en que se le pago al tercero. */
  fechaPagoSaldo: string | null;
  /** Terceros: viernes en que se le paga (o la fecha escrita a mano). */
  venceSaldo: string | null;
  /** Valor por tonelada pactado con el tercero en este viaje. */
  valorTerceroTon: number | null;
  /** Valor fijo pactado con el tercero (manda sobre el de por tonelada). */
  valorTerceroFijo: number | null;
  /** Adicional por transferencia: tercer anticipo al tercero. */
  anticipoTransferencia: number | null;
  anticipoTransferenciaFecha: string | null;
  /** Enlace al comprobante de la transferencia. */
  anticipoTransferenciaLink: string | null;
  /** Cuando el tercero entrego los documentos. */
  fechaEntregaDocsTercero: string | null;
  /** Numero de la cuenta de cobro del tercero ("AR-138"). */
  cuentaCobroTercero: string | null;
  /** Al pagar se descuentan retefuente, ICA, FOPAT y poliza. */
  aplicaDescuentosTercero: boolean;
  /** ICA por mil del viaje; null = el sugerido por el cliente. */
  icaTerceroPorMil: number | null;
  /** Fecha de pago escrita a mano; null = el viernes que toca. */
  fechaPagoTerceroProgramada: string | null;
  revisadoContabilidadPor: string | null;
  revisadoContabilidadEn: string | null;
  revisadoGerenciaPor: string | null;
  revisadoGerenciaEn: string | null;
  anulado: boolean;
  totalAnticipos: number;
  anticiposSinPagar: number;
  notas: number;
  ultimaNota: string | null;
  /** Seguimiento de papeles: quien los tiene (conductor, parqueadero, Don Alexander...). */
  papelesTiene: string | null;
  /** true = estan todos, false = falta algo, null = no se ha preguntado. */
  papelesCompletos: boolean | null;
  papelesFaltan: string | null;
  /** Ultima vez que alguien pregunto por los papeles. */
  papelesRevisadoEn: string | null;
  papelesRevisadoPor: string | null;
  estado: EstadoCuadro;
  estadoFactura: EstadoFactura;
  todoPagado: boolean;
}

/**
 * Un tramo de anticipo (ida o vuelta) con su efectivo y su combustible. Es
 * una fila del cuadro de anticipos y del detalle del viaje.
 */
/** Viaje propuesto para mover o asignar un anticipo en la revision. */
export interface ViajeCandidato {
  id: number;
  fecha: string;
  empresa: string;
  manifiesto: string | null;
  remision: string | null;
  /** Suma de los anticipos que ya tiene. */
  anticipos: number;
  tramos: number;
  /** Tanqueo del que ya es la vuelta, o null. */
  esVueltaDe: number | null;
  /** El que SOFI cree correcto. */
  recomendado: boolean;
}

/** Tramo de un caso de la revision, con su viaje. */
export interface TramoCaso {
  id: number;
  tanqueoId: number | null;
  tramo: "IDA" | "VUELTA";
  valor: number;
  /** Fecha del tanqueo. */
  fecha: string;
  bomba: string | null;
  deExcel: boolean;
  conVale: boolean;
  viaje: { id: number; fecha: string; empresa: string; manifiesto: string | null; anulado: boolean } | null;
  /** Otro tramo del caso con el mismo valor, o null. */
  igualA: number | null;
}

export type TipoCasoRevision =
  "VUELTA_PENDIENTE_VIEJA" | "VUELTA_LEJANA" | "VUELTA_SIN_IDA" | "IDA_LEJANA" | "VIAJE_ANULADO" | "VIAJE_CON_VARIOS" | "POSIBLE_DUPLICADO";

/** Anticipo que probablemente esta en el viaje equivocado (GET /cuadro/anticipos/revisar). */
export interface CasoRevision {
  clave: string;
  tipo: TipoCasoRevision;
  placa: string;
  fecha: string;
  detalle: string;
  /** El primero es el que se corrige. */
  tramos: TramoCaso[];
  /** Viaje donde se registro la ida. */
  ida: { id: number; fecha: string; empresa: string; manifiesto: string | null } | null;
  candidatos: ViajeCandidato[];
}

export interface AnticipoBomba {
  id: number;
  /** Vuelta pendiente: el viaje que SOFI sugiere (solo sugerencia; se asigna con un clic). */
  viajeSugerido?: { id: number; fecha: string; empresa: string; manifiesto: string | null; anticiposViaje: number } | null;
  /** Tanqueo del que sale (una sola factura de la bomba para ida y vuelta). */
  tanqueoId: number | null;
  tramo: "IDA" | "VUELTA";
  fecha: string;
  placa: string | null;
  /** Viaje al que se suma; null = vuelta pendiente del proximo viaje de la placa. */
  cuadroViajeId: number | null;
  empresa: string | null;
  manifiesto: string | null;
  /** Remision del viaje en el Cuadro pagos. */
  remision?: string | null;
  /** Link (Drive) de la remision escaneada. */
  remisionUrl?: string | null;
  /** Link (Drive) de la factura. */
  facturaUrl?: string | null;
  efectivo: number;
  combustible: number;
  valor: number;
  bombaId: number | null;
  bomba: string | null;
  facturaBomba: string | null;
  fechaFacturaBomba: string | null;
  /** Vencimiento de la factura de la bomba. */
  fechaVencimientoBomba?: string | null;
  idaYVuelta: boolean;
  /** LOPEZ, MYC o TERCERO. */
  flota: string | null;
  fechaPago: string | null;
  nota: string | null;
  /** Galones del tiquete de la bomba (para el cruce). */
  galones: number | null;
  /** Precio por galon con que se calculo el combustible. */
  precioGalon: number | null;
  /** Descuento en pesos que se resto (por la sociedad). */
  descuento: number | null;
  /** Combustible que se habia registrado antes de calcularlo con los galones (o del cruce con el vale). */
  combustibleEntregado: number | null;
  /** Fecha del viaje del cuadro al que se suma. */
  fechaViaje: string | null;
  /** Vale de combustible de la relacion de la bomba con que se cruzo. */
  vale: string | null;
  /** Vale de efectivo de la relacion de la bomba con que se cruzo. */
  valeEfectivo: string | null;
  /**
   * El combustible / el efectivo ya esta cruzado con un vale de la bomba (los
   * vales armados a mano no traen numero, por eso no basta con `vale`).
   */
  cruzadoCombustible: boolean;
  cruzadoEfectivo: boolean;
  /** Efectivo que se habia registrado antes de cruzarlo con el vale. */
  efectivoEntregado: number | null;
  /** Relacion (factura) de la bomba con que se cruzo. */
  relacionId: number | null;
  /** Marcado a mano como cruzado con la bomba (fecha); null = segun los vales. */
  cruzadoManual: string | null;
  /** Descuento por galon de su bomba vigente en su fecha (0 si la bomba no tiene; solo Chuzaca). */
  descuentoGalon: number;
}

/** Que entrego la bomba en el vale: combustible (con galones) o efectivo. */
export type TipoVale = "COMBUSTIBLE" | "EFECTIVO";

/** Un vale de la relacion quincenal de la bomba. */
export interface ValeBomba {
  tipo: TipoVale;
  eds: string;
  vale: string | null;
  fecha: string;
  hora: string | null;
  placa: string;
  galones: number | null;
  valor: number;
}

/** Como quedo un vale frente a los tanqueos del TMS. */
export type EstadoVale = "COINCIDE" | "DIFERENCIA" | "SIN_TANQUEO";

/** Vale con el tramo que se le propone. */
export interface ValePropuesto extends ValeBomba {
  tramoId: number | null;
  estado: EstadoVale;
  combustibleTramo: number | null;
  /** Efectivo del tanqueo que no viene en la relacion de la bomba (lo agrega el TMS; se puede quitar). */
  agregado?: boolean;
}

/** Una fila del Excel de pagos de meses anteriores ("PAGOS LOPEZ"), ya leida. */
export interface PagoImportado {
  hoja: string;
  fila: number;
  fecha: string;
  placa: string;
  empresa: string;
  remision: string | null;
  manifiesto: string | null;
  pesoKg: number | null;
  /** "VALOR SALDO EMPRESA": el flete del viaje. */
  flete: number | null;
  anticipoEmpresa: number | null;
  fechaPagoAnticipo: string | null;
  anticipoBomba: number | null;
  facturaNumero: string | null;
  facturaFecha: string | null;
  facturaFechaPago: string | null;
  /** Pago del saldo al dueno ("FECHA PAGO SALDO") o al tercero ("FACTURAS TERCEROS"). */
  fechaPagoSaldo: string | null;
}

/** Que se hace con una fila del Excel de pagos. */
export type AccionPago = "CREAR_HISTORICO" | "CREAR" | "COMPLETAR" | "SIN_CAMBIOS" | "OMITIR";

/** Un dato que se llena (cambio) o que el cuadro tiene distinto (diferencia). */
export interface CambioPago {
  campo: string;
  titulo: string;
  enCuadro: string | number | null;
  enExcel: string | number | null;
}

/** La propuesta de una fila del Excel de pagos. */
export interface PagoPropuesto extends PagoImportado {
  accion: AccionPago;
  cuadroId: number | null;
  /** Por que hay que mirarla (null = esta clara). */
  duda: string | null;
  cambios: CambioPago[];
  diferencias: CambioPago[];
  clave: string;
}

/** Una nota credito: anula una factura y dice cual la reemplaza. */
export interface NotaCredito {
  id: number;
  /** Consecutivo de la nota credito. */
  numero: string;
  fecha: string;
  /** Cliente de la factura (como en la cartera). */
  empresa: string;
  facturaAnulada: string;
  facturaReemplazo: string | null;
  valor: number | null;
  motivo: string | null;
  registradoPor: string | null;
  creadoEn: string;
}

/** Un anticipo del cliente de una factura de la cartera: lo que transfirio y cuando. */
export interface RegistroAnticipoCliente {
  id: number;
  valor: number;
  /** Fecha en que el cliente transfirio (null en los que venian de antes). */
  fecha: string | null;
  /** VIAJE: el anticipo pagado de un viaje de la factura (se escribe en el Cuadro pagos o en Anticipos). */
  origen: "MANUAL" | "EXCEL" | "ANTERIOR" | "VIAJE";
  registradoPor: string | null;
  /** El viaje del anticipo (origen VIAJE). */
  viaje?: { id: number; placa: string | null; manifiesto: string | null; remision: string | null; fecha: string | null } | null;
}

/** Relacion (factura) de la bomba ya cruzada. */
export interface RelacionBomba {
  id: number;
  numero: string;
  fecha: string;
  /** Cuando vence la factura de la bomba. */
  fechaVencimiento: string | null;
  /** Pago a la bomba en que se pago (con otras facturas de la quincena). */
  pagoId: number | null;
  total: number;
  fechaPago: string | null;
  nota: string | null;
  vales: Array<ValeBomba & { id: number; tramoId: number | null }>;
}

/** Un pago a la bomba: varias facturas de la quincena menos los abonos de los socios. */
export interface PagoBomba {
  id: number;
  fecha: string;
  totalFacturas: number;
  totalAbonos: number;
  valorPagado: number;
  referencia: string | null;
  /** Ids de las facturas (relaciones) pagadas. */
  relaciones: number[];
  /** Ids de los abonos del socio descontados. */
  abonos: number[];
}

/** Un movimiento del estado de cuenta, con el saldo despues de el. */
export interface MovimientoCuenta {
  fecha: string;
  /** PRESTAMO, ABONO_SOCIO, PAGO_EMPRESA, PAGO... */
  tipo: string;
  descripcion: string;
  cargo: number;
  abono: number;
  saldo: number;
}

/** Estado de cuenta de un periodo. */
export interface EstadoDeCuenta {
  desde: string;
  hasta: string;
  saldoInicial: number;
  movimientos: MovimientoCuenta[];
  totalCargos: number;
  totalAbonos: number;
  saldoFinal: number;
}

/** Totales de lo prestado por la bomba agrupados (por bomba o por empresa del vehiculo). */
export interface TotalPrestado {
  nombre: string;
  efectivo: number;
  combustible: number;
  total: number;
  anticipos: number;
}

/** Reporte de la bomba de un periodo. */
export interface ReporteBomba {
  estado: EstadoDeCuenta;
  resumen: {
    saldoInicial: number;
    prestadoEfectivo: number;
    prestadoCombustible: number;
    prestado: number;
    anticipos: number;
    pagadoEmpresa: number;
    abonadoSocios: number;
    totalPagado: number;
    saldoFinal: number;
  };
  porMes: Array<{ mes: string; prestado: number; pagadoEmpresa: number; abonadoSocios: number }>;
  porBomba: TotalPrestado[];
  porEmpresaVehiculo: TotalPrestado[];
  /** Anticipos con fecha de pago imposible (año raro, antes del anticipo o en el futuro): descuadran el saldo. */
  fechasRaras: Array<{ fechaAnticipo: string; placa: string; bomba: string; fechaPago: string; valor: number; motivo: string }>;
}

/** Cupo con la bomba y precio por galon sugerido para el cruce (el descuento va por bomba). */
export interface ParametrosBomba {
  cupoBomba: number;
  precioGalonBomba: number;
}

/** Descuento por galon de una bomba vigente en una fecha. */
export interface DescuentoGalonBomba {
  bombaId: number;
  bomba: string;
  ciudad: string | null;
  descuentoGalon: number;
}

/** Cuentas con la bomba. */
export interface ResumenBomba extends ParametrosBomba {
  /** Todo lo entregado en la bomba (efectivo y combustible). */
  deuda: number;
  pagado: number;
  /** Lo que abono el socio directamente a la bomba y ya se cruzo (solo eso cuenta). */
  abonadoSocio: number;
  /** Abonos del socio registrados que aun no se cruzan: no se descuentan de la deuda. */
  abonadoPorCruzar: number;
  /** deuda - pagado - abonado cruzado. */
  pendiente: number;
  /** cupo - pendiente. */
  cupoDisponible: number;
}

/** Un abono del socio a la bomba, repartido entre viajes. */
export interface AbonoSocio {
  id: number;
  socio: string;
  fecha: string;
  valor: number;
  nota: string | null;
  /** Pago a la bomba en que se desconto; null = aun no se ha usado. */
  pagoId: number | null;
  /** Ya se cruzo (en un pago a la bomba o a mano): solo asi se descuenta de la deuda. */
  cruzado: boolean;
  /** Fecha del cruce: la del pago a la bomba o la puesta a mano. */
  cruzadoFecha: string | null;
  viajes: Array<{
    cuadroViajeId: number;
    valor: number;
    placa: string | null;
    empresa: string | null;
    manifiesto: string | null;
    remesa: string | null;
    remision?: string | null;
    remisionUrl?: string | null;
    facturaUrl?: string | null;
    fecha: string | null;
  }>;
}

export interface NotaCuadro {
  id: number;
  texto: string;
  creadaEn: string;
  autor: string | null;
}

/**
 * Otra fila del mismo viaje (trayecto): otra remesa del manifiesto en la misma placa o un
 * reconocido del viaje. Las cuentas del viaje se llevan juntas para todas sus filas.
 */
export interface FilaMismoViaje {
  id: number;
  remesa: string | null;
  remision: string | null;
  empresa: string | null;
  reconocido: boolean;
  anticipos: number;
  cuentaViaje: boolean;
}

export interface DetalleCuadro extends FilaCuadro {
  anticipos: AnticipoBomba[];
  listaNotas: NotaCuadro[];
  /** Las otras filas del mismo viaje (vacio si el viaje es una sola fila). */
  mismoViaje?: FilaMismoViaje[];
  /** Esta fila tiene la cuenta de viaje. */
  cuentaViajeAqui?: boolean;
}

export interface Bomba {
  id: number;
  nombre: string;
  ciudad: string | null;
  activa: boolean;
}

/** Tarifa de la matriz de fletes. */
export interface TarifaFlete {
  id: number;
  /** Cliente y ruta, como en la matriz ("CORAME", "TOLUA BOGOTA"...). */
  nombre: string;
  /** Cliente que se factura. */
  razonSocial: string | null;
  valor: number | null;
  /** TON: por tonelada. FIJO: por viaje. POR / POR3: por tonelada + 300.000 / 600.000 (2 o 3 clientes). */
  tipo: "TON" | "FIJO" | "POR" | "POR3";
  /** Si va por menos de este peso se factura este (34000, 32000 kg). */
  pesoMinimoKg: number | null;
  /** Peso que se factura siempre, sin importar el tiquete (33000 kg). */
  pesoFijoKg: number | null;
  observaciones: string | null;
  /** Sus viajes son urbanos aunque el nombre no diga URBANO (sin poliza RCE). El Excel no la trae. */
  urbano?: boolean;
  /** Valores con su vigencia, el mas reciente primero (valor es el de hoy). */
  vigencias?: VigenciaTarifa[];
}

/**
 * Lo que vale una tarifa desde una fecha (hasta la siguiente): lo que se
 * factura y, con acuerdo de excedente, lo acordado (null: vale lo facturado).
 */
export interface VigenciaTarifa {
  id: number;
  desde: string;
  valor: number | null;
  valorAcordado: number | null;
  tipoAcordado: TipoAcordado | null;
}

/** Un viaje cuyo flete guardado no es el de la vigencia de su fecha (para recalcularlo). */
export interface ViajeRecalculo {
  id: number;
  fecha: string;
  placa: string;
  empresa: string;
  manifiesto: string | null;
  pesoKg: number | null;
  valorActual: number | null;
  valorNuevo: number | null;
  /** Ya tiene factura: no se cambia. */
  facturado: boolean;
  /** Ya se envio a facturacion (sin factura aun). */
  enviado: boolean;
}

/** Una tarifa de la matriz que podria ser la de un viaje sin flete exacto. */
export interface TarifaPosible {
  id: number;
  nombre: string;
  valor: number | null;
  tipo: TarifaFlete["tipo"];
}

/** Viaje listo para facturar, con el radicado de su remesa. */
export interface FilaPorFacturar extends FilaCuadro {
  radicadoRemesa: string | null;
}

/** Un viaje quitado del envio a facturacion (no se factura). */
export interface QuitadoEnvio {
  id: number;
  fecha: string;
  placa: string;
  empresa: string;
  manifiesto: string | null;
  remision: string | null;
  motivo: string | null;
  en: string;
  por: string | null;
}

/** Lo que se guarda de cada viaje al enviarlo a facturar. */
export interface EnvioFacturacion {
  id: number;
  tarifaFleteId: number | null;
  tipo: "TON" | "FIJO";
  valorTon: number | null;
  /** Adicional por clientes (POR / POR3); solo por tonelada. */
  adicional: number | null;
  pesoFacturadoKg: number | null;
  total: number | null;
  remision: string;
  notaFactura: string;
  facturaNumero: string;
}

/**
 * Llamadas del cuadro pagos (/api/cuadro). Las que cambian algo devuelven el
 * viaje actualizado con sus anticipos y notas.
 */
export const apiCuadro = {
  /** Todos los viajes del cuadro. */
  listar: () => get<FilaCuadro[]>("/cuadro"),
  /** Un viaje con anticipos y notas. */
  obtener: (id: number) => get<DetalleCuadro>(`/cuadro/${id}`),
  /** Crea un viaje sin manifiesto. */
  crear: (datos: Record<string, unknown>) => post<DetalleCuadro>("/cuadro", datos),
  /** Guarda los campos enviados de un viaje. */
  actualizar: (id: number, datos: Record<string, unknown>) => put<DetalleCuadro>(`/cuadro/${id}`, datos),
  /** Deja como revisado el flete que puso SOFI (no cambia el valor). */
  confirmarFlete: (id: number) => post<DetalleCuadro>(`/cuadro/${id}/confirmar-flete`, {}),
  /** Une un viaje anulado con su reemplazo (le pasa lo registrado y borra el anulado). */
  unirConReemplazo: (id: number, nuevaId: number) => post<DetalleCuadro>(`/cuadro/${id}/unir`, { nuevaId }),
  /** Pone el flete de una tarifa de la matriz elegida a mano. */
  aplicarTarifa: (id: number, tarifaFleteId: number) => post<DetalleCuadro>(`/cuadro/${id}/tarifa`, { tarifaFleteId }),
  /** Borra un viaje creado a mano. */
  borrar: (id: number) => del<{ ok: true }>(`/cuadro/${id}`),
  /** Marca o quita la revision de contabilidad, de gerencia o de Rentabilidad. */
  revisar: (id: number, quien: "CONTABILIDAD" | "GERENCIA" | "RENTABILIDAD", revisado: boolean, fecha?: string) =>
    post<DetalleCuadro>(`/cuadro/${id}/revision`, { quien, revisado, ...(fecha ? { fecha } : {}) }),
  /** Asigna una factura (numero y fecha) a varios viajes. */
  facturar: (ids: number[], facturaNumero: string, facturaFecha: string, facturaVence = "", facturaUrl = "") =>
    post<{ actualizados: number }>("/cuadro/facturar", { ids, facturaNumero, facturaFecha, facturaVence, facturaUrl }),
  /** Agrega una nota al viaje. */
  agregarNota: (id: number, texto: string) => post<DetalleCuadro>(`/cuadro/${id}/notas`, { texto }),
  /** Borra una nota. */
  borrarNota: (id: number, notaId: number) => del<DetalleCuadro>(`/cuadro/${id}/notas/${notaId}`),
  /** Registra un anticipo de bomba. */
  agregarAnticipo: (id: number, datos: Record<string, unknown>) => post<DetalleCuadro>(`/cuadro/${id}/anticipos`, datos),
  /** Avisos si el anticipo se repite con los de la misma placa ese dia (no guarda). */
  revisarAnticipo: (id: number, datos: Record<string, unknown>) => post<{ avisos: string[] }>(`/cuadro/${id}/anticipos/revisar`, datos),
  /** Cambia la fecha de pago a la bomba o la nota de un anticipo. */
  actualizarAnticipo: (id: number, anticipoId: number, datos: Record<string, unknown>) => put<DetalleCuadro>(`/cuadro/${id}/anticipos/${anticipoId}`, datos),
  /** Quita un anticipo. */
  borrarAnticipo: (id: number, anticipoId: number) => del<DetalleCuadro>(`/cuadro/${id}/anticipos/${anticipoId}`),
  /** Cuadro de anticipos: todos los tramos (ida y vuelta), lo mas reciente primero. */
  cuadroAnticipos: () => get<AnticipoBomba[]>("/cuadro/anticipos"),
  /** Anticipos para revisar (vueltas viejas o lejanas, sin ida, duplicados...). */
  revisionAnticipos: () => get<CasoRevision[]>("/cuadro/anticipos/revisar"),
  /** Marca un caso de la revision "esta bien asi". Devuelve los casos. */
  casoRevisadoOk: (clave: string) => post<CasoRevision[]>("/cuadro/anticipos/revisar/ok", { clave }),
  /** Cambia fecha de pago, nota o viaje de un tramo; devuelve el cuadro de anticipos. */
  actualizarTramo: (anticipoId: number, datos: Record<string, unknown>) => put<AnticipoBomba[]>(`/cuadro/anticipos/${anticipoId}`, datos),
  /** Borra un tramo de anticipo (sale tambien del Cuadro pagos y de Rentabilidad); devuelve el cuadro de anticipos. */
  borrarTramo: (anticipoId: number) => del<AnticipoBomba[]>(`/cuadro/anticipos/${anticipoId}`),
  /** Cuentas con la bomba: deuda, pagado, abonado por el socio, pendiente y cupo disponible. */
  resumenBomba: () => get<ResumenBomba>("/cuadro/anticipos/resumen"),
  /** Junta dos tanqueos de la misma placa como ida y vuelta (ids de tanqueo). */
  juntarTanqueos: (ida: number, vuelta: number) => post<AnticipoBomba[]>("/cuadro/anticipos/juntar", { ida, vuelta }),
  /** Separa la vuelta de un tanqueo de ida y vuelta. */
  separarVuelta: (tanqueoId: number) => post<AnticipoBomba[]>(`/cuadro/anticipos/separar/${tanqueoId}`, {}),
  /** Facturas (relaciones de vales) de la bomba ya cruzadas. */
  relacionesBomba: () => get<RelacionBomba[]>("/cuadro/relaciones-bomba"),
  /** Propone el tanqueo de cada vale de una relacion (no guarda). */
  previaRelacionBomba: (numero: string, vales: ValeBomba[]) =>
    post<{ vales: ValePropuesto[]; yaExiste: boolean }>("/cuadro/relaciones-bomba/previa", { numero, vales }),
  /** Guarda la relacion y cruza los tanqueos elegidos. */
  guardarRelacionBomba: (datos: {
    numero: string;
    fecha: string;
    fechaVencimiento: string;
    nota: string;
    vales: Array<ValeBomba & { tramoId: number | null }>;
  }) => post<RelacionBomba[]>("/cuadro/relaciones-bomba", datos),
  /** Fecha de vencimiento de la factura de la bomba (vacia la quita). */
  vencimientoRelacionBomba: (id: number, fechaVencimiento: string) => put<RelacionBomba[]>(`/cuadro/relaciones-bomba/${id}/vencimiento`, { fechaVencimiento }),
  /** Fecha en que se le pago a la bomba la factura (vacia la quita). */
  pagarRelacionBomba: (id: number, fechaPago: string) => put<RelacionBomba[]>(`/cuadro/relaciones-bomba/${id}/pago`, { fechaPago }),
  /** Reporte de la bomba entre dos fechas: estado de cuenta, lo prestado y lo pagado. */
  reporteBomba: (desde: string, hasta: string) => get<ReporteBomba>(`/cuadro/reportes/bomba?desde=${desde}&hasta=${hasta}`),
  /** Pagos a la bomba registrados. */
  pagosBomba: () => get<PagoBomba[]>("/cuadro/pagos-bomba"),
  /** Registra el pago de la quincena: facturas elegidas menos los abonos elegidos. */
  registrarPagoBomba: (datos: { relaciones: number[]; abonos: number[]; fecha: string; referencia: string }) => post<PagoBomba[]>("/cuadro/pagos-bomba", datos),
  /** Deshace un pago a la bomba. */
  borrarPagoBomba: (id: number) => del<PagoBomba[]>(`/cuadro/pagos-bomba/${id}`),
  /** Borra la relacion y deshace el cruce. */
  borrarRelacionBomba: (id: number) => del<RelacionBomba[]>(`/cuadro/relaciones-bomba/${id}`),
  /** Cambia el cupo con la bomba o el precio por galon sugerido. */
  guardarParametrosBomba: (datos: Partial<ParametrosBomba>) => put<ParametrosBomba>("/cuadro/anticipos/parametros", datos),
  /** Descuento por galon de cada bomba vigente en una fecha (hoy si no se da). */
  descuentosGalon: (fecha?: string) => get<DescuentoGalonBomba[]>(`/cuadro/anticipos/descuentos-galon${fecha ? `?fecha=${fecha}` : ""}`),
  /** Guarda el descuento por galon de las bombas desde una fecha (los anticipos de antes no cambian). */
  guardarDescuentosGalon: (vigenteDesde: string, descuentos: Array<{ bombaId: number; descuentoGalon: number }>) =>
    put<DescuentoGalonBomba[]>("/cuadro/anticipos/descuentos-galon", { vigenteDesde, descuentos }),
  /** Abonos del socio a la bomba. */
  abonosSocio: () => get<AbonoSocio[]>("/cuadro/abonos-socio"),
  /** Registra un abono del socio; devuelve todos. */
  registrarAbono: (datos: { socio: string; fecha: string; nota: string; viajes: Array<{ cuadroViajeId: number; valor: number }> }) =>
    post<AbonoSocio[]>("/cuadro/abonos-socio", datos),
  /** Marca un abono del socio como cruzado (desde la fecha) o lo devuelve a por cruzar; devuelve todos. */
  cruzarAbono: (id: number, cruzado: boolean, fecha?: string) => put<AbonoSocio[]>(`/cuadro/abonos-socio/${id}/cruce`, { cruzado, fecha }),
  /** Borra un abono del socio; devuelve los que quedan. */
  borrarAbono: (id: number) => del<AbonoSocio[]>(`/cuadro/abonos-socio/${id}`),
  /** Factura de la bomba (numero, fecha) o bomba de un tanqueo; devuelve el cuadro de anticipos. */
  actualizarTanqueo: (tanqueoId: number, datos: Record<string, unknown>) => put<AnticipoBomba[]>(`/cuadro/tanqueos/${tanqueoId}`, datos),
  /** La matriz de fletes. */
  tarifas: () => get<TarifaFlete[]>("/cuadro/tarifas"),
  /** Reemplaza la matriz completa con la importada del Excel. */
  importarTarifas: (tarifas: Omit<TarifaFlete, "id">[], vigenteDesde?: string) => put<{ importadas: number }>("/cuadro/tarifas", { tarifas, vigenteDesde }),
  /** Agrega (o corrige, misma fecha) un valor de la tarifa desde una fecha. Devuelve la matriz. */
  guardarVigencia: (tarifaId: number, d: { desde: string; valor: number | null; valorAcordado: number | null; tipoAcordado: TipoAcordado | null }) =>
    put<TarifaFlete[]>(`/cuadro/tarifas/${tarifaId}/vigencias`, d),
  /** Borra un valor de la tarifa (rige el anterior). Devuelve la matriz. */
  borrarVigencia: (tarifaId: number, id: number) => del<TarifaFlete[]>(`/cuadro/tarifas/${tarifaId}/vigencias/${id}`),
  /** Viajes de la tarifa con un flete distinto al de la vigencia de su fecha. */
  recalculoTarifa: (tarifaId: number) => get<ViajeRecalculo[]>(`/cuadro/tarifas/${tarifaId}/recalculo`),
  /** Pone en esos viajes el flete de su vigencia (los facturados no se tocan). */
  aplicarRecalculo: (tarifaId: number, ids: number[]) => post<{ cambiados: number }>(`/cuadro/tarifas/${tarifaId}/recalculo`, { ids }),
  /** Cambia una tarifa. */
  actualizarTarifa: (id: number, datos: Partial<TarifaFlete>) => put<TarifaFlete>(`/cuadro/tarifas/${id}`, datos),
  /** Agrega una tarifa a la matriz sin importar el Excel. */
  crearTarifa: (datos: Omit<TarifaFlete, "id">) => post<TarifaFlete>("/cuadro/tarifas", datos),
  /** Viajes listos para facturar y la ultima tarifa usada con cada cliente. */
  porFacturar: () => get<{ filas: FilaPorFacturar[]; ultimaTarifa: Record<string, number>; quitados: QuitadoEnvio[] }>("/cuadro/por-facturar"),
  /** Quita un viaje del envio a facturacion (no se factura: p. ej. manifiesto anulado). */
  quitarDelEnvio: (id: number, motivo: string) => post<{ ok: true }>(`/cuadro/por-facturar/${id}/quitar`, { motivo }),
  /** Devuelve al envio a facturacion un viaje quitado. */
  devolverAlEnvio: (id: number) => del<{ ok: true }>(`/cuadro/por-facturar/${id}/quitar`),
  /** Guarda en cada viaje lo que va en el cuadro de la contadora. */
  enviarFacturacion: (filas: EnvioFacturacion[]) => post<{ guardados: number }>("/cuadro/enviar-facturacion", { filas }),
  /** Propone el viaje de cada fila del Excel de anticipos (no guarda). */
  previaAnticipos: (filas: AnticipoImportado[]) => post<AnticipoPropuesto[]>("/cuadro/anticipos/importar/previa", { filas }),
  /** Propone que hacer con cada fila del Excel de pagos de meses anteriores (no guarda). Solo acceso total. */
  previaPagos: (filas: PagoImportado[]) => post<PagoPropuesto[]>("/cuadro/pagos/importar/previa", { filas }),
  /** Crea y completa los viajes confirmados del Excel de pagos. */
  importarPagos: (filas: PagoPropuesto[]) => post<{ creados: number; historicos: number; completados: number }>("/cuadro/pagos/importar", { filas }),
  /** Carga los anticipos confirmados (cada fila con su viaje). */
  importarAnticipos: (filas: Array<AnticipoImportado & { viajeId: number }>) =>
    post<{ cargados: number; repetidos: number }>("/cuadro/anticipos/importar", { filas }),
  /** Catalogo de bombas aliadas. */
  bombas: () => get<Bomba[]>("/cuadro/bombas"),
  /** Crea una bomba. */
  crearBomba: (datos: { nombre: string; ciudad: string }) => post<{ id: number }>("/cuadro/bombas", datos),
  /** Cambia nombre, ciudad o si esta activa; devuelve la lista. */
  actualizarBomba: (id: number, datos: Partial<Bomba>) => put<Bomba[]>(`/cuadro/bombas/${id}`, datos),
};
