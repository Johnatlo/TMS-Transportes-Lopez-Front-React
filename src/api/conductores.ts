/** API: Cuentas conductores: fletes, cuentas de viaje, prestamos, liquidacion y control interno. Se reexporta desde api/cliente.ts. */

import { get, post, put, del } from "./http";
import type { EmpresaGasto } from "./gastos";
import type { PrestamoLinea } from "./nomina";
import type { EstadoAnticipoEmpresa } from "./seguimiento";
import type { CascadaVehiculo, ClaveDescuentoUtilidad } from "./utilidades";

/** Conceptos de la hoja de cuenta de viaje. */
export type ConceptoCuenta =
  "acpm" | "peajes" | "cargue" | "descargue" | "parqueo" | "llantas" | "lavada" | "comision" | "engrase" | "propinas" | "arreglos" | "accesorios" | "otros";

/** Una tarifa de la empresa con su flete conductor vigente y su historial. */
export interface TarifaConductor {
  tarifaFleteId: number;
  nombre: string;
  razonSocial: string | null;
  valorEmpresa: number | null;
  tipoEmpresa: string;
  vigente: { id: number; valor: number; tipo: TipoFleteConductor; desde: string } | null;
  historial: Array<{ id: number; valor: number; tipo: TipoFleteConductor; desde: string }>;
  viajesRecientes: number;
}

/** La cuenta de viaje guardada de un viaje. */
export type CuentaViaje = Record<ConceptoCuenta, number> & {
  id: number;
  /** El ACPM se escribio a mano (si no, es el combustible de los anticipos). */
  acpmManual: boolean;
  otrosConcepto: string | null;
  nota: string | null;
  total: number;
  /** Gastos - lo recibido: positivo, se le debe al conductor; negativo, el conductor debe. */
  saldo: number;
  gastoId: number | null;
};

/** Flete conductor: TON por tonelada, FIJO por viaje (va al %), INTEGRO por viaje que se le paga completo (sin %). */
export type TipoFleteConductor = "TON" | "FIJO" | "INTEGRO";

/** Un viaje de la flota propia con su producido conductor y su cuenta de viaje. */
export interface ViajeConductor {
  cuadroViajeId: number;
  fecha: string;
  placa: string;
  vehiculoId: number | null;
  empresaVehiculo: EmpresaGasto;
  cliente: string;
  manifiesto: string | null;
  remision: string | null;
  remisionUrl: string | null;
  facturaUrl: string | null;
  pesoKg: number | null;
  tarifaFleteId: number | null;
  tarifa: string | null;
  /** true: el viaje no tiene tarifa en el Cuadro y la del flete conductor es la deducida. */
  tarifaDeducida?: boolean;
  /** Mes de la liquidacion en que cuenta (el de su fecha o al que se paso). */
  mesConductor?: string;
  /** El mes al que se paso a mano (null si cuenta en el de su fecha). */
  mesMovido?: string | null;
  notaMovido?: string | null;
  /** Solo en viajesCercanos: el mes de su fecha (con el corte) y por que no se puede traer al mes que se ve (null si se puede). */
  mesPropio?: string;
  problemaTraer?: string | null;
  /** Empleado al que se le cuenta: quien manejo el viaje o, si no esta en Nomina, el asignado al vehiculo. */
  empleadoId: number | null;
  conductor: string | null;
  /** Como se reconocio: por quien manejo o por la asignacion del vehiculo. */
  conductorPor?: "conductor" | "vehiculo" | null;
  /** Quien manejo segun el viaje (puede no ser empleado). */
  conductorViaje?: string | null;
  /** Por que no tiene conductor (null si tiene). */
  motivoSinConductor?: string | null;
  /** El flete que cobra la empresa por el viaje (el del Cuadro pagos; con varios clientes, el de todos). */
  flete?: number | null;
  producido: number | null;
  producidoMatriz: number | null;
  producidoManual: boolean;
  /** Fila de un manifiesto consolidado que no cuenta para el conductor: el viaje se le cuenta una vez, en la fila con el mayor producido. */
  consolidado?: boolean;
  /** Los otros clientes del mismo viaje (manifiesto consolidado): van en esta fila, con sus anticipos sumados. */
  otrosClientes?: Array<{ cuadroViajeId: number; cliente: string; remision: string | null }>;
  /** Flete conductor INTEGRO: se le paga completo (no va al %). */
  integro: boolean;
  /** El cliente ya pago la factura: la fila va en verde. */
  pagadoCliente: boolean;
  efectivo: number;
  combustible: number;
  transferencia: number;
  /** Transferencias del gerente para completar el anticipo (no van al Cuadro pagos). */
  transferenciasGerente?: Array<{ id: number; fecha: string; valor: number; nota: string | null }>;
  recibido: number;
  cuenta: CuentaViaje | null;
}

/** Un prestamo con su saldo y lo descontado por mes. */
export interface PrestamoEmpleado {
  id: number;
  empleadoId: number;
  empleado: string;
  empresa: EmpresaGasto;
  fecha: string;
  monto: number;
  cuota: number | null;
  nota: string | null;
  descuentos: Array<{ mes: string; valor: number }>;
  saldo: number;
}

/** Lo de la nomina de un conductor que entra a su liquidacion. */
export interface NominaLiquidacion {
  /** null: calculo provisional (aun no hay nomina del mes). */
  nominaId: number | null;
  provisional?: boolean;
  estado: string;
  desde: string;
  hasta: string;
  devengado: number;
  deducciones: number;
  neto: number;
  basico: number;
  auxilio: number;
  salud: number;
  pension: number;
}

/** La liquidacion de un conductor en un mes. */
export interface LiquidacionConductor {
  empleadoId: number;
  nombre: string;
  empresa: EmpresaGasto;
  pctSalarial: number;
  pctViaticos: number;
  viajes: number;
  /** Producido de los viajes que van al %. */
  producido: number;
  /** Viajes integros: se le pagan completos. */
  integro: number;
  viajesSinProducido: number;
  salarial: number;
  viaticos: number;
  saldoCuentas: number;
  viajesSinCuenta: number;
  prestamos: number;
  netoNomina: number | null;
  totalAPagar: number | null;
  nomina: NominaLiquidacion | null;
  prestamosDetalle: PrestamoLinea[];
  pagada: { fechaPago: string; total: number } | null;
  /** true: es la foto guardada al pagar (no se recalcula). */
  congelada?: boolean;
  /** Lo que se cargo a los vehiculos al liquidarlo (su nomina); null o ausente si no se cargo nada. */
  costoVehiculos?: number | null;
  /** Manejo varios carros en el mes: su liquidacion por carro (cada dueno paga lo de su carro). */
  partes?: ParteLiquidacion[];
  /** Placa de la liquidacion por carro en que se descontaron los prestamos del mes. */
  prestamosEn?: string | null;
  /** Por carro: cuantos carros van liquidados de cuantos. */
  parcial?: { liquidadas: number; de: number } | null;
  /** Carros con la liquidacion del mes anterior hecha (0 = toda la del mes); vacio si no esta liquidado. */
  liquidadoAnterior?: number[];
}

/** La liquidacion de un conductor en uno de sus carros del mes. */
export interface ParteLiquidacion extends Omit<LiquidacionConductor, "partes" | "prestamosEn" | "parcial"> {
  vehiculoId: number;
  placa: string;
  /** Dias que tuvo el carro en el periodo y su % de los dias: asi se reparte lo fijo (basico, auxilio, salud y pension). */
  dias: number;
  porcentaje: number;
  /** Los viajes que se liquidan: los del carro con cuenta de viaje. */
  viajesIds: number[];
  /** Carro de la otra empresa: solo paga los viajes que el conductor hizo en el (nada de lo fijo). */
  otraEmpresa?: boolean;
}

/** Liquidacion de todos los conductores de un mes. */
export interface LiquidacionMes {
  mes: string;
  conductores: LiquidacionConductor[];
  viajesSinConductor: number;
  /** Por que quedan viajes sin conductor y cuantos por cada motivo. */
  motivosSinConductor?: Array<{ motivo: string; viajes: number }>;
}

/** Un viaje en la cuenta del vehiculo (una fila del cuadro SWK-973). */
export interface ViajeCuentaVehiculo {
  id: number;
  fecha: string;
  remision: string | null;
  manifiesto: string | null;
  remisionUrl: string | null;
  facturaUrl: string | null;
  cliente: string;
  pesoKg: number | null;
  flete: number;
  detalleDescuentos: Record<ClaveDescuentoUtilidad, number>;
  descuentos: number;
  /** Flete - descuentos. */
  producido: number;
  anticipo: number;
  conCuenta: boolean;
  /** Lo que se le liquida al dueno y cuando se le pago. */
  saldo: number;
  fechaPagoSaldo: string | null;
  /** El cliente ya pago la factura: la fila va en verde. */
  pagadoCliente: boolean;
  /** Anticipo que da la empresa (cliente) en el viaje: valor, fecha de pago y estado. Solo dato (contabilidad). */
  anticipoEmpresa: number | null;
  anticipoEmpresaFechaPago: string | null;
  estadoAnticipoEmpresa: EstadoAnticipoEmpresa | null;
  conductor: string | null;
  fleteConductor: number | null;
  integro: boolean;
  /** Lo que gana el conductor por el viaje: el % o el integro. */
  pagoConductor: number | null;
  recibido: number;
  gastosViaje: number | null;
  /** Gastos - recibido (positivo: se le debe al conductor). */
  rojo: number | null;
}

/** La cuenta de un vehiculo en un mes. */
export interface CuentaVehiculo {
  vehiculoId: number;
  placa: string;
  empresa: EmpresaGasto;
  dueno: string | null;
  viajes: ViajeCuentaVehiculo[];
  cascada: CascadaVehiculo;
  conductores: Array<{ nombre: string; viajes: number; pagoConductor: number; rojo: number; alConductor: number }>;
  /** La nomina cargada al vehiculo en el mes, concepto por concepto (suma el paso 4 de la cascada). */
  nomina?: NominaVehiculo[];
}

/** Un gasto de nomina cargado a un carro en el mes, concepto por concepto (incluye el rojo de los viajes, que asume el conductor). */
export interface NominaVehiculo {
  gastoId: number;
  descripcion: string;
  monto: number;
  conceptos: Array<{ clave: string; nombre: string; monto: number }>;
}

/** Modulo Cuentas conductores. */
export const apiConductores = {
  /** Matriz de fletes conductor. */
  fletes: () => get<TarifaConductor[]>("/conductores/fletes"),
  /** Viajes de los ultimos 90 dias sin tarifa (no salen en la matriz ni tienen producido conductor), por cliente. */
  viajesSinTarifa: () => get<Array<{ cliente: string; viajes: number; placas: string[]; ultimo: string; ids: number[] }>>("/conductores/fletes/sin-tarifa"),
  /** Guarda el flete conductor de una tarifa desde una fecha. */
  guardarFlete: (d: { tarifaFleteId: number; valor: number; tipo: TipoFleteConductor; desde: string }) => put<TarifaConductor[]>("/conductores/fletes", d),
  /** Borra un valor de la matriz. */
  borrarFlete: (id: number) => del<TarifaConductor[]>(`/conductores/fletes/${id}`),
  /** Importa la matriz del Excel; sin aplicar solo dice cuales encontro. */
  importarFletes: (filas: Array<{ nombre: string; valor: number; tipo: string; desde: string | null }>, aplicar: boolean) =>
    post<{
      encontradas: Array<{ nombre: string; tarifa: string; valor: number; tipo: string; desde: string }>;
      sinTarifa: string[];
      /** Las que cambiarian meses cerrados, con nomina aprobada o liquidacion pagada (no se importan). */
      protegidas?: Array<{ nombre: string; motivo: string }>;
    }>("/conductores/fletes/importar", {
      filas,
      aplicar,
    }),
  /** Viajes de la flota propia de un mes con su producido conductor y su cuenta. */
  viajes: (mes: string) => get<ViajeConductor[]>(`/conductores/viajes?mes=${mes}`),
  /** Guarda la cuenta de viaje de un viaje. */
  guardarCuenta: (cuadroViajeId: number, mes: string, d: Record<string, unknown>) =>
    put<ViajeConductor | null>(`/conductores/viajes/${cuadroViajeId}/cuenta`, { ...d, mes }),
  /** Borra la cuenta de viaje (y su gasto del libro). */
  borrarCuenta: (cuadroViajeId: number) => del<{ ok: boolean }>(`/conductores/viajes/${cuadroViajeId}/cuenta`),
  /** Viajes del cierre que se pueden traer a la liquidacion de un mes o que se sacaron de ella. */
  viajesCercanos: (mes: string) => get<ViajeConductor[]>(`/conductores/liquidacion/${mes}/cercanos`),
  /** Pasa un viaje a la liquidacion de otro mes (el anterior o el siguiente; null = su mes). */
  moverDeMes: (cuadroViajeId: number, d: { mes: string | null; nota?: string }) =>
    put<ViajeConductor>(`/conductores/liquidacion/viajes/${cuadroViajeId}/mes`, d),
  /** Transferencia del gerente para completar el anticipo; devuelve el viaje como queda. */
  agregarTransferencia: (cuadroViajeId: number, d: { fecha: string; valor: number; nota?: string }) =>
    post<ViajeConductor>(`/conductores/viajes/${cuadroViajeId}/transferencias`, d),
  /** Borra una transferencia del gerente; devuelve el viaje como queda. */
  borrarTransferencia: (id: number) => del<ViajeConductor>(`/conductores/viajes/transferencias/${id}`),
  /** Prestamos. */
  prestamos: () => get<PrestamoEmpleado[]>("/conductores/prestamos"),
  /** Registra un prestamo. */
  crearPrestamo: (d: { empleadoId: number; fecha: string; monto: number; cuota: number | null; nota: string | null }) =>
    post<PrestamoEmpleado[]>("/conductores/prestamos", d),
  /** Cambia un prestamo. */
  actualizarPrestamo: (id: number, d: { empleadoId: number; fecha: string; monto: number; cuota: number | null; nota: string | null }) =>
    put<PrestamoEmpleado[]>(`/conductores/prestamos/${id}`, d),
  /** Borra un prestamo. */
  borrarPrestamo: (id: number) => del<PrestamoEmpleado[]>(`/conductores/prestamos/${id}`),
  /** Lo que se descuenta de un prestamo en un mes (vacio = no se descuenta). */
  descontar: (id: number, mes: string, valor: number | null) => put<PrestamoEmpleado[]>(`/conductores/prestamos/${id}/descuento`, { mes, valor }),
  /** Liquidacion de cada conductor en un mes. */
  liquidacion: (mes: string) => get<LiquidacionMes>(`/conductores/liquidacion?mes=${mes}`),
  /** Marca pagada la liquidacion de un conductor. */
  /** Liquida al conductor; por carro: { vehiculoId, conPrestamos } (descontar ahi los prestamos del mes). */
  pagar: (empleadoId: number, mes: string, fechaPago: string, carro?: { vehiculoId: number; conPrestamos: boolean }) =>
    put<LiquidacionMes>(`/conductores/liquidacion/${empleadoId}/${mes}/pago`, { fechaPago, ...carro }),
  /** Quita la marca de pagada. */
  quitarPago: (empleadoId: number, mes: string, vehiculoId?: number) =>
    del<LiquidacionMes>(`/conductores/liquidacion/${empleadoId}/${mes}/pago${vehiculoId ? `?vehiculoId=${vehiculoId}` : ""}`),
};

/** Un registro de la bitacora de Control interno: que se creo, cambio o borro, quien y cuando. */
export interface RegistroBitacora {
  id: number;
  en: string;
  tabla: string;
  /** Nombre de la tabla en pantalla ("Viaje del cuadro pagos", "Gasto"...). */
  que: string;
  registroId: string;
  /** Algo que identifica el registro (placa, numero, nombre...). */
  descripcion: string | null;
  accion: "CREAR" | "CAMBIAR" | "BORRAR";
  /** Al cambiar, solo los campos que cambiaron; al crear o borrar, todos sus datos. */
  cambios: Array<{ campo: string; antes: unknown; despues: unknown }>;
  usuarioId: number | null;
  /** null = el sistema (procesos automaticos). */
  usuario: string | null;
  /** Metodo y ruta desde donde se hizo. */
  origen: string | null;
  relacionado: string | null;
  restaurable: boolean;
  restauradoEn: string | null;
  restauradoPor: string | null;
}

/** Filtros de la bitacora y la papelera. */
export interface FiltroBitacora {
  desde?: string;
  hasta?: string;
  tabla?: string;
  usuarioId?: string;
  accion?: string;
}

/** Arma la consulta (?a=1&b=2) con los filtros que tienen valor. */
const consultaDe = (f: FiltroBitacora) => {
  const p = Object.entries(f).filter(([, v]) => v !== undefined && v !== null && v !== "");
  return p.length ? `?${p.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&")}` : "";
};

/** Control interno: bitacora de cambios, historial de un registro y papelera (solo acceso total). */
export const apiControl = {
  /** Si la bitacora esta activa en la base (o por que no). */
  estado: () => get<{ activa: boolean; error: string | null; tablas: number }>("/control/estado"),
  /** Los cambios con los filtros, los mas recientes primero. */
  bitacora: (f: FiltroBitacora) => get<RegistroBitacora[]>(`/control/bitacora${consultaDe(f)}`),
  /** Los cambios de un registro y de lo que cuelga de el. */
  historial: (tabla: string, id: number | string) => get<RegistroBitacora[]>(`/control/historial/${tabla}/${id}`),
  /** Lo borrado con los filtros. */
  papelera: (f: FiltroBitacora) => get<RegistroBitacora[]>(`/control/papelera${consultaDe(f)}`),
  /** Vuelve a crear un registro borrado (solo los simples). */
  restaurar: (id: number) => post<{ ok: true }>(`/control/papelera/${id}/restaurar`, {}),
};
