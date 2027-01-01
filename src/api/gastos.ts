/** API: Gastos, prorrateo y creditos (backend src/gastos.ts). Se reexporta desde api/cliente.ts. */

import { get, post, put, del } from "./http";

/** Empresa del gasto o del vehiculo. */
export type EmpresaGasto = "LOPEZ" | "MYC";

/** A quien va una parte del gasto: un vehiculo o un socio; valor fijo, porcentaje o partes de lo que quede. */
export interface DestinoGasto {
  /** EMPRESA: lo asume la empresa (id 0). */
  tipo: "VEHICULO" | "SOCIO" | "EMPRESA";
  id: number;
  modo: "FIJO" | "PORCENTAJE" | "PARTE";
  valor: number;
}

/** Lo que le toco a un vehiculo o socio en una causacion. */
export interface RepartoGasto {
  fecha: string;
  vehiculoId: number | null;
  placa: string | null;
  socioId: number | null;
  socio: string | null;
  monto: number;
}

/** Un gasto (o ingreso) del libro. */
export interface Gasto {
  id: number;
  empresa: EmpresaGasto;
  tipo: "GASTO" | "INGRESO";
  categoria: string;
  descripcion: string;
  monto: number;
  fechaPago: string | null;
  /** Link al soporte (Drive). */
  soporteUrl: string | null;
  causaDesde: string;
  causaCuotas: number;
  /** Si tiene, se causa por dias hasta esta fecha (nomina). */
  causaHasta: string | null;
  destinos: DestinoGasto[];
  /** MANUAL, CREDITO, NOMINA, RECURRENTE, CUENTA_VIAJE, LIQUIDACION o PROVEEDOR. */
  origen: string;
  creditoId: number | null;
  nominaId: number | null;
  /** La factura de proveedor que lo genero (Cuentas por pagar). */
  facturaProveedorId?: number | null;
  anulado: boolean;
  creadoPor: string | null;
  creadoEn: string;
  causaciones: Array<{ fecha: string; monto: number }>;
  reparto: RepartoGasto[];
  /** UNICO (lo normal), DIFERIDO (se causa en cuotas) o RECURRENTE (lo genero un recurrente). */
  forma: FormaGasto;
  periodicidad: Periodicidad;
  proveedor: string | null;
  numeroFactura: string | null;
  /** CREDITO (va al reporte de la contadora) o DEBITO. */
  tipoFactura: TipoFactura | null;
  recurrenteId: number | null;
  periodo: string | null;
}

/** Forma de un gasto. */
export type FormaGasto = "UNICO" | "DIFERIDO" | "RECURRENTE";
/** Cada cuanto se repite o se causa. */
export type Periodicidad = "MENSUAL" | "QUINCENAL";
/** Tipo de factura. */
export type TipoFactura = "CREDITO" | "DEBITO";

/** Lo que se manda al crear o cambiar un gasto. */
export interface DatosGasto {
  empresa: EmpresaGasto;
  tipo: "GASTO" | "INGRESO";
  categoria: string;
  descripcion: string;
  monto: number;
  fechaPago: string | null;
  soporteUrl: string | null;
  causaDesde: string;
  causaCuotas: number;
  destinos: DestinoGasto[];
  forma: FormaGasto;
  periodicidad: Periodicidad;
  proveedor: string | null;
  numeroFactura: string | null;
  tipoFactura: TipoFactura | null;
  /** Guardarlo aunque parezca repetido (el usuario dijo que es otro). */
  confirmarDuplicado?: boolean;
}

/** Un gasto ya guardado que puede ser el mismo. */
export interface PosibleDuplicado {
  id: number;
  descripcion: string;
  fecha: string;
  monto: number;
  numeroFactura: string | null;
  motivo: string;
}

/** Un gasto recurrente (arriendo, honorarios, servicios) con el historial de su valor. */
export interface GastoRecurrente {
  id: number;
  empresa: EmpresaGasto;
  tipo: "GASTO" | "INGRESO";
  categoria: string;
  descripcion: string;
  proveedor: string | null;
  /** Proveedor de Cuentas por pagar: cada periodo crea su factura alla (con retenciones y vencimiento). */
  proveedorId: number | null;
  /** Concepto de retencion de esas facturas (null = el del proveedor). */
  conceptoId: number | null;
  tipoFactura: TipoFactura | null;
  destinos: DestinoGasto[];
  periodicidad: Periodicidad;
  desde: string;
  hasta: string | null;
  activo: boolean;
  valores: Array<{ desde: string; monto: number }>;
  valorActual: number | null;
  generados: number;
  porPagar: number;
}

/** Lo que se manda al crear o cambiar un recurrente. */
export interface DatosRecurrente {
  empresa: EmpresaGasto;
  tipo: "GASTO" | "INGRESO";
  categoria: string;
  descripcion: string;
  proveedor: string | null;
  /** Proveedor de Cuentas por pagar (sus periodos se vuelven facturas alla). */
  proveedorId?: number | null;
  conceptoId?: number | null;
  tipoFactura: TipoFactura | null;
  destinos: DestinoGasto[];
  periodicidad: Periodicidad;
  desde: string;
  hasta: string | null;
  /** Solo al crearlo: el valor desde el primer pago. */
  monto?: number;
}

/** Lo que necesita el formulario de gastos. */
export interface OpcionesGastos {
  /** visibleTodos: lo ven todos los socios (XGJ-197); M&C puede cambiar sus gastos. */
  vehiculos: Array<{ id: number; placa: string; empresa: EmpresaGasto; dueno: string | null; activo: boolean; visibleTodos?: boolean }>;
  socios: Array<{ id: number; nombre: string }>;
  categorias: string[];
  /** Fecha desde la que se registran gastos. */
  corte: string;
  /** Meses cerrados ("AAAA-MM"). */
  cerrados: string[];
}

/** Una cuota de la tabla de amortizacion. */
export interface CuotaCredito {
  numero: number;
  fecha: string;
  cuota: number;
  capital: number;
  interes: number;
  saldo: number;
  fechaPago: string | null;
  /** Lo que de verdad se pago (si fue distinto de la cuota de la tabla). */
  valorPagado: number | null;
  gastoId: number | null;
}

/** Un credito con su tabla y su saldo. */
export interface Credito {
  id: number;
  empresa: EmpresaGasto;
  nombre: string;
  entidad: string | null;
  obligacion: string | null;
  monto: number;
  /** Tasa mensual en porcentaje: la escrita o la deducida de la cuota del banco. */
  tasaMensual: number;
  /** 4 x 1000 que se descuenta a cada cuota (por mil). */
  gmfPorMil: number;
  plazo: number;
  primeraCuota: string;
  cuotaFija: number | null;
  prorratea: "CAPITAL_E_INTERES" | "INTERES";
  destinos: DestinoGasto[];
  nota: string | null;
  cuotas: CuotaCredito[];
  saldoPendiente: number;
  cuotasPagadas: number;
}

/** Lo que se manda al crear o cambiar un credito. */
/** Lo que se manda al crear o cambiar un credito (la tasa es opcional: sin ella se deduce de la cuota del banco). */
export type DatosCredito = Omit<Credito, "id" | "cuotas" | "saldoPendiente" | "cuotasPagadas" | "tasaMensual" | "cuotaFija"> & {
  cuotaFija: number;
  tasaMensual: number | null;
};

/** Quien debe: un vehiculo o un socio. */
export type TipoDeudor = "VEHICULO" | "SOCIO";

/** La parte de un vehiculo o socio en una cuota pagada que cubrieron los demas carros (Descontar). */
export interface DescuentoCuota {
  id: number;
  creditoId: number;
  credito: string;
  empresa: EmpresaGasto;
  numero: number;
  /** Fecha de la cuota. */
  fecha: string;
  /** A quien se saco del reparto de la cuota. */
  tipo: TipoDeudor;
  destinoId: number;
  destino: string;
  /** A quien queda la deuda (el mismo, o un socio). */
  deudorTipo: TipoDeudor;
  deudorId: number;
  monto: number;
  /** Si la cuota tiene gasto en el libro (las de antes del inicio solo dejan la deuda). */
  conGasto: boolean;
  nota: string | null;
  creadoEn: string;
}

/** Un abono a la deuda (ingreso de la empresa en el libro). */
export interface AbonoDeuda {
  id: number;
  deudorTipo: TipoDeudor;
  deudorId: number;
  empresa: EmpresaGasto;
  fecha: string;
  monto: number;
  gastoId: number | null;
  nota: string | null;
}

/** Lo que un vehiculo o socio le debe a la empresa por cuotas que no pago. */
export interface Deuda {
  deudorTipo: TipoDeudor;
  deudorId: number;
  deudor: string;
  deuda: number;
  abonado: number;
  saldo: number;
  descuentos: DescuentoCuota[];
  abonos: AbonoDeuda[];
}

/** Tipo de una deuda de un socio con la empresa. */
export type TipoDeudaSocio = "APLAZADO" | "PRESTAMO" | "ANTERIOR";
/** Como se divide la deuda entre los vehiculos del socio. */
export type RepartoDeuda = "PARTICIPACION" | "IGUALES";

/** La parte de un vehiculo en una deuda o en un abono. */
export interface ParteVehiculoDeuda {
  vehiculoId: number;
  monto: number;
  placa?: string;
}

/** Un abono a la deuda de un socio: descontado en un reparto (sale de los fondos) o pagado directo. */
export interface AbonoDeudaSocio {
  id: number;
  tipo: "REPARTO" | "PAGO";
  mes: string | null;
  fecha: string;
  monto: number;
  nota: string | null;
  vehiculos: Array<ParteVehiculoDeuda & { placa: string }>;
  /** Su mes ya esta aprobado en Reparto a socios. */
  bloqueado: boolean;
}

/** Una deuda de un socio con la empresa (la pagan sus vehiculos). */
export interface DeudaSocio {
  id: number;
  socioId: number;
  socio: string;
  tipo: TipoDeudaSocio;
  fecha: string;
  descripcion: string;
  monto: number;
  reparto: RepartoDeuda;
  gastoId: number | null;
  vehiculos: Array<ParteVehiculoDeuda & { placa: string; empresa: EmpresaGasto | null }>;
  abonos: AbonoDeudaSocio[];
  abonado: number;
  saldo: number;
  anulada: boolean;
  creadoPor: string | null;
  bloqueada: boolean;
}

/** Un socio con los vehiculos donde tiene participacion (y su % en la fecha). */
export interface SocioConVehiculos {
  id: number;
  nombre: string;
  vehiculos: Array<{ id: number; placa: string; empresa: EmpresaGasto | null; porcentaje: number }>;
}

/** Lo que se manda para crear una deuda. */
export interface DatosDeudaSocio {
  socioId: number;
  tipo: TipoDeudaSocio;
  fecha: string;
  descripcion: string;
  monto: number;
  vehiculos: number[];
  reparto: RepartoDeuda;
  gastoId?: number | null;
}

/** Libro de gastos, cierres de mes y creditos. */
export const apiGastos = {
  /** Vehiculos, socios, categorias, fecha de inicio y meses cerrados. */
  opciones: () => get<OpcionesGastos>("/gastos/opciones"),
  /** El libro de gastos (M&C: solo los de su empresa). */
  listar: () => get<Gasto[]>("/gastos"),
  /** Registra un gasto y calcula su reparto. */
  crear: (d: DatosGasto) => post<Gasto>("/gastos", d),
  /** Cambia el gasto y recalcula su reparto (solo en meses abiertos). */
  actualizar: (id: number, d: DatosGasto) => put<Gasto>(`/gastos/${id}`, d),
  /** Fecha de pago y link del soporte (no tocan el reparto). */
  pago: (id: number, d: { fechaPago?: string | null; soporteUrl?: string | null }) => put<Gasto>(`/gastos/${id}/pago`, d),
  /** Corrige categoria y descripcion de cualquier gasto (no toca valores ni reparto). */
  concepto: (id: number, d: { categoria: string; descripcion: string }) => put<Gasto>(`/gastos/${id}/concepto`, d),
  /** Anula el gasto: queda en el libro pero deja de contar. */
  anular: (id: number) => del<Gasto>(`/gastos/${id}`),
  /** Cierra o abre un mes; devuelve los meses cerrados. */
  cerrarMes: (mes: string, cerrado: boolean) => post<string[]>("/gastos/cierres", { mes, cerrado }),
  /** Cambia la fecha desde la que se registran gastos (solo rol total). */
  fijarCorte: (corte: string) => put<{ corte: string }>("/gastos/corte", { corte }),
  /** Creditos con su tabla de amortizacion y saldo. */
  creditos: () => get<Credito[]>("/gastos/creditos"),
  /** Crea un credito y su tabla de amortizacion. */
  crearCredito: (d: DatosCredito) => post<Credito>("/gastos/creditos", d),
  /** Cambia el credito (rehace la tabla si aun no tiene cuotas pagadas). */
  actualizarCredito: (id: number, d: DatosCredito) => put<Credito>(`/gastos/creditos/${id}`, d),
  /** Borra un credito sin cuotas pagadas. */
  borrarCredito: (id: number) => del<{ ok: boolean }>(`/gastos/creditos/${id}`),
  /** Registra el pago de una cuota (crea su gasto con el reparto del credito). */
  pagarCuota: (id: number, numero: number, d: { fechaPago: string; valor?: number | null; soporteUrl?: string | null }) =>
    post<Credito>(`/gastos/creditos/${id}/cuotas/${numero}/pago`, d),
  /** Quita el pago de una cuota y borra su gasto. */
  quitarPagoCuota: (id: number, numero: number) => del<Credito>(`/gastos/creditos/${id}/cuotas/${numero}/pago`),
  /** Registra el pago de las cuotas sin pagar hasta hoy, cada una en su fecha. */
  pagarHastaHoy: (id: number) => post<{ registradas: number; credito: Credito }>(`/gastos/creditos/${id}/pagar-hasta-hoy`, {}),
  /** Deudas de vehiculos y socios con la empresa por cuotas que no pagaron. */
  deudas: () => get<Deuda[]>("/gastos/deudas"),
  /** Saca un vehiculo o socio de cuotas pagadas (los demas carros cubren su parte) y le deja la deuda. */
  descontar: (id: number, d: { numeros: number[]; tipo: TipoDeudor; destinoId: number; deudorTipo?: TipoDeudor; deudorId?: number; nota?: string | null }) =>
    post<Deuda[]>(`/gastos/creditos/${id}/descontar`, d),
  /** Quita un descuento: vuelve a pagar su parte de la cuota. */
  quitarDescuento: (id: number) => del<Deuda[]>(`/gastos/descuentos/${id}`),
  /** Abono a la deuda de un vehiculo o socio (ingreso de la empresa). */
  abonarDeuda: (d: { deudorTipo: TipoDeudor; deudorId: number; empresa: EmpresaGasto; fecha: string; monto: number; nota?: string | null }) =>
    post<Deuda[]>("/gastos/deudas/abonos", d),
  /** Quita un abono y su ingreso del libro. */
  quitarAbono: (id: number) => del<Deuda[]>(`/gastos/deudas/abonos/${id}`),
  /** Deudas de los socios con la empresa (las que pagan sus vehiculos). */
  deudasSocios: () => get<DeudaSocio[]>("/gastos/deudas-socios"),
  /** Socios con sus vehiculos y su participacion en una fecha. */
  sociosDeudas: (fecha: string) => get<SocioConVehiculos[]>(`/gastos/deudas-socios/socios?fecha=${fecha}`),
  /** Como quedaria la deuda repartida entre los vehiculos (no guarda). */
  previaDeuda: (d: DatosDeudaSocio) => post<ParteVehiculoDeuda[]>("/gastos/deudas-socios/previa", d),
  /** Crea una deuda de un socio. */
  crearDeudaSocio: (d: DatosDeudaSocio) => post<DeudaSocio[]>("/gastos/deudas-socios", d),
  /** Anula una deuda sin abonos. */
  anularDeudaSocio: (id: number) => del<DeudaSocio[]>(`/gastos/deudas-socios/${id}`),
  /** Abona a una deuda: descontado en el reparto de un mes (sale de los fondos) o pagado directo. */
  abonarDeudaSocio: (id: number, d: { tipo: "REPARTO" | "PAGO"; mes?: string; fecha?: string; monto: number; nota?: string | null }) =>
    post<DeudaSocio[]>(`/gastos/deudas-socios/${id}/abonos`, d),
  /** Quita un abono (uno de un reparto, solo si ese mes no esta aprobado). */
  quitarAbonoDeudaSocio: (id: number) => del<DeudaSocio[]>(`/gastos/deudas-socios/abonos/${id}`),
  /** Gastos ya guardados que pueden ser el mismo (misma factura, o mismo valor y fecha con descripcion parecida). */
  duplicados: (d: DatosGasto & { id?: number }) => post<PosibleDuplicado[]>("/gastos/duplicados", d),
  /** Gastos recurrentes. */
  recurrentes: () => get<GastoRecurrente[]>("/gastos/recurrentes"),
  /** Crea un recurrente (genera los periodos que ya tocaron). */
  crearRecurrente: (d: DatosRecurrente) => post<GastoRecurrente>("/gastos/recurrentes", d),
  /** Cambia los datos de un recurrente (el valor se cambia aparte). */
  actualizarRecurrente: (id: number, d: DatosRecurrente) => put<GastoRecurrente>(`/gastos/recurrentes/${id}`, d),
  /** El valor cambia desde una fecha (el historico queda). */
  cambiarValorRecurrente: (id: number, desde: string, monto: number) => post<GastoRecurrente>(`/gastos/recurrentes/${id}/valores`, { desde, monto }),
  /** Termina o reactiva un recurrente. */
  estadoRecurrente: (id: number, activo: boolean, hasta: string | null) => put<GastoRecurrente>(`/gastos/recurrentes/${id}/estado`, { activo, hasta }),
};
