/** API: Empleados y nomina (backend src/nomina.ts). Se reexporta desde api/cliente.ts. */

import { get, post, put, del } from "./http";
import type { DestinoGasto, EmpresaGasto } from "./gastos";

/** Parametros de nomina de un ano (porcentajes en %). */
export interface ParametrosNomina {
  anio: number;
  smmlv: number;
  auxilioTransporte: number;
  pensionEmpleador: number;
  saludEmpleador: number;
  /** ARL por nivel de riesgo I a V. */
  arl: [number, number, number, number, number];
  caja: number;
  prima: number;
  cesantias: number;
  interesesCesantias: number;
  vacaciones: number;
  saludEmpleado: number;
  pensionEmpleado: number;
  limiteNoSalarial: number;
}

/** Un empleado (conductor u oficina). */
export interface Empleado {
  id: number;
  empresa: EmpresaGasto;
  tipo: "CONDUCTOR" | "OFICINA";
  nombre: string;
  cedula: string | null;
  cargo: string | null;
  conductorId: number | null;
  riesgoArl: number;
  /** Salario mensual fijo; null = el minimo del ano. */
  salarioBase: number | null;
  salarioAdicional: number;
  pctSalarial: number;
  pctViaticos: number;
  auxilio: boolean;
  /** A quien se reparte el costo (oficina). */
  destinos: DestinoGasto[];
  fechaIngreso: string;
  fechaRetiro: string | null;
  nota: string | null;
  vehiculoId: number | null;
  placa: string | null;
  vehiculos: Array<{ id: number; vehiculoId: number; placa: string; desde: string; hasta: string | null }>;
}

/** Lo que se manda al crear o cambiar un empleado. */
export type DatosEmpleado = Omit<Empleado, "id" | "placa" | "vehiculos" | "vehiculoId" | "conductorId"> & { vehiculoId?: number | null };

/** El calculo de una linea de nomina. */
export interface CalculoNomina {
  basico: number;
  /** Base de aportes y prestaciones (con sueldo a mano: el basico legal + el variable). */
  baseSalarial?: number;
  /** Salud y pension del empleado que asume la empresa (sueldo a mano que no alcanza). */
  aportesAsumidos?: number;
  variable: number;
  salarial: number;
  viaticos: number;
  auxilio: number;
  devengado: number;
  ibc: number;
  saludEmpleado: number;
  pensionEmpleado: number;
  neto: number;
  pensionEmpleador: number;
  saludEmpleador: number;
  arl: number;
  caja: number;
  prima: number;
  cesantias: number;
  interesesCesantias: number;
  vacaciones: number;
  /** UPC adicional (va con la salud; la paga la empresa). Las nominas viejas no la traen. */
  upcAdicional?: number;
  ajuste: number;
  costoEmpleador: number;
  costoTotal: number;
}

/** Una linea (empleado) de una nomina. */
export interface LineaNomina {
  id: number;
  empleadoId: number;
  nombre: string;
  empresa: EmpresaGasto;
  tipo: "CONDUCTOR" | "OFICINA";
  cargo: string | null;
  vehiculoId: number | null;
  placa: string | null;
  dias: number;
  /** El que entra al calculo: el del sistema o el escrito a mano. */
  producido: number;
  producidoManual: boolean;
  /** El que sale de los viajes del sistema, y cuanto en cada vehiculo. */
  producidoSistema: number;
  /** Viajes con flete conductor INTEGRO: se pagan completos, no van al %. */
  integro: number;
  porVehiculo: Array<{ vehiculoId: number; placa: string; producido: number; integro?: number; viajes: number; sinTarifa: number }>;
  /** Sueldo basico del mes escrito a mano (puede ser 0); null = el normal. */
  sueldoMes?: number | null;
  ajuste: number;
  notaAjuste: string | null;
  entrada: { riesgoArl: number; pctSalarial: number; pctViaticos: number };
  calculo: CalculoNomina;
  gastoId: number | null;
  /** Por que no se puede aprobar. */
  problema: string | null;
  /** Conductor: saldo de sus cuentas de viaje del mes del producido (positivo: se le debe) y viajes sin cuenta. */
  cuentasViaje?: { saldo: number; sinCuenta: number } | null;
  /** Prestamos con saldo o con descuento en el mes del producido. */
  prestamos?: PrestamoLinea[];
  /** Neto + saldo de las cuentas de viaje - prestamos descontados. */
  totalAPagar?: number;
  /** Conceptos que NO van al gasto. */
  excluidos: string[];
  /** UPC adicional del mes y el vehiculo al que se carga. */
  upcAdicional: number;
  /** Beneficiarios de UPC adicional (pueden no ser empleados): cedula, nombre, valor y vehiculo al que se carga. */
  upcs: Array<{ cedula: string; nombre: string; valor: number; vehiculoId: number; placa: string }>;
  /** El cotizante (el empleado de la linea), para la planilla. */
  cotizante: { cedula: string | null; nombre: string };
  /** Conductor: porcentaje de su costo que va a cada vehiculo. */
  reparto: Array<{ vehiculoId: number; placa: string; porcentaje: number }>;
  /** true = el reparto se escribio a mano. */
  repartoManual: boolean;
  /** Lo que va al gasto: al reparto del empleado (general) y al vehiculo de la UPC. */
  gasto: { general: number; upc: number; total: number };
  /**
   * Conductor: el rojo de sus viajes que va al gasto de su nomina (negativo:
   * adelanto del sueldo que ya recibio en los anticipos). Lo cargado a los
   * vehiculos = gasto.total + rojoGasto.
   */
  rojoGasto?: number;
  /**
   * Conductor ya liquidado en Cuentas conductores > Liquidacion: la linea queda
   * con esos valores (no se edita). `costo`: lo que se cargo a los vehiculos al
   * liquidarlo (null: se carga al cerrar la nomina).
   */
  liquidada: {
    fechaPago: string;
    totalPagado: number;
    neto: number;
    producido: number;
    integro: number;
    viajes: number;
    costo: number | null;
    /** El rojo de sus viajes que paso a su nomina al liquidarlo (negativo: adelanto del sueldo que ya recibio). */
    rojoViajes?: number;
    /** false: liquidado solo en algunos de sus carros. */
    completa?: boolean;
    /** Liquidado por carro: las placas ya liquidadas (null: todos de una vez). */
    placas?: string[] | null;
  } | null;
}

/** Un prestamo de un empleado visto desde su nomina o su liquidacion: saldo y lo que se descuenta el mes. */
export interface PrestamoLinea {
  prestamoId: number;
  fecha: string;
  monto: number;
  saldo: number;
  cuota: number | null;
  descuento: number | null;
  /** Concepto del prestamo (la nota con que se registro). */
  nota?: string | null;
  /** Lo que queda debiendo al cerrar el mes de la liquidacion (va en la hoja como "DEBE"). */
  debe?: number;
}

/** Una nomina (periodo) con sus lineas. */
export interface Nomina {
  id: number;
  desde: string;
  hasta: string;
  estado: "BORRADOR" | "APROBADA";
  nota: string | null;
  /** De donde sale el producido (por defecto el mes en que empieza la nomina). */
  producidoDesde: string;
  producidoHasta: string;
  anioParametros: number;
  creadoPor: string | null;
  aprobadaPor: string | null;
  aprobadaEn: string | null;
  lineas: LineaNomina[];
  totales: { devengado: number; neto: number; costoEmpleador: number; costoTotal: number };
}

/** Un viaje del cuadro que suma al producido de un conductor. */
export interface ViajeProducidoNomina {
  id: number;
  fecha: string;
  placa: string;
  manifiesto: string | null;
  remision?: string | null;
  /** Links (Drive) de la remision y de la factura. */
  remisionUrl?: string | null;
  facturaUrl?: string | null;
  cliente: string;
  concepto: string | null;
  pesoKg: number | null;
  tipoFlete: string;
  tarifaKilo: number | null;
  /** Producido conductor (lo que suma al producido de la nomina); null = sin valor (no suma). */
  flete: number | null;
  /** INTEGRO: se le paga completo (no va al %). */
  integro?: boolean;
  /** Flete de la empresa (referencia). */
  fleteEmpresa?: number | null;
}

/** Empleados, parametros y nominas. */
export const apiNomina = {
  /** Lo que se descuenta de un prestamo en un mes (vacio = no se descuenta); el mismo dato que en Conductores. */
  descontarPrestamo: (prestamoId: number, mes: string, valor: number | null) =>
    put<{ ok: boolean }>(`/nomina/prestamos/${prestamoId}/descuento`, { mes, valor }),
  /** Parametros por ano. */
  parametros: () => get<ParametrosNomina[]>("/nomina/parametros"),
  /** Crea o cambia los parametros de un ano (solo rol total). */
  guardarParametros: (p: ParametrosNomina) => put<ParametrosNomina[]>("/nomina/parametros", p),
  /** Empleados (M&C: los suyos). */
  empleados: () => get<Empleado[]>("/nomina/empleados"),
  /** Crea un empleado. */
  crearEmpleado: (d: DatosEmpleado) => post<Empleado>("/nomina/empleados", d),
  /** Cambia un empleado. */
  actualizarEmpleado: (id: number, d: DatosEmpleado) => put<Empleado>(`/nomina/empleados/${id}`, d),
  /** Borra un empleado que no esta en nominas. */
  borrarEmpleado: (id: number) => del<{ ok: boolean }>(`/nomina/empleados/${id}`),
  /** El conductor pasa a otro vehiculo desde una fecha. */
  asignarVehiculo: (id: number, vehiculoId: number, desde: string) => post<Empleado>(`/nomina/empleados/${id}/vehiculos`, { vehiculoId, desde }),
  /** Quita una asignacion de vehiculo. */
  quitarAsignacion: (id: number, asignacion: number) => del<Empleado>(`/nomina/empleados/${id}/vehiculos/${asignacion}`),
  /** Nominas con sus lineas. */
  nominas: () => get<Nomina[]>("/nomina"),
  /** Crea una nomina con los empleados activos del periodo. */
  crear: (desde: string, hasta: string, nota: string | null) => post<Nomina>("/nomina", { desde, hasta, nota }),
  /** Borra una nomina en borrador. */
  borrar: (id: number) => del<{ ok: boolean }>(`/nomina/${id}`),
  /** Aprueba: guarda el calculo y crea los gastos. */
  aprobar: (id: number) => post<Nomina>(`/nomina/${id}/aprobar`, {}),
  /** Reabre: borra sus gastos. */
  reabrir: (id: number) => post<Nomina>(`/nomina/${id}/reabrir`, {}),
  /** Agrega un empleado a la nomina. */
  agregarLinea: (id: number, empleadoId: number) => post<Nomina>(`/nomina/${id}/lineas`, { empleadoId }),
  /** Cambia dias, producido, vehiculo o ajuste de una linea. */
  actualizarLinea: (
    id: number,
    linea: number,
    d: Partial<Pick<LineaNomina, "dias" | "producido" | "producidoManual" | "vehiculoId" | "ajuste" | "notaAjuste" | "excluidos">> & {
      reparto?: Array<{ vehiculoId: number; porcentaje: number }> | null;
      upcs?: Array<{ cedula: string; nombre: string; valor: number; vehiculoId: number }>;
    },
  ) => put<Nomina>(`/nomina/${id}/lineas/${linea}`, d),
  /** Quita a un empleado de la nomina. */
  quitarLinea: (id: number, linea: number) => del<Nomina>(`/nomina/${id}/lineas/${linea}`),
  /** Cambia de donde sale el producido. */
  periodoProducido: (id: number, producidoDesde: string, producidoHasta: string) => put<Nomina>(`/nomina/${id}/producido`, { producidoDesde, producidoHasta }),
  /** Los viajes del sistema que suman el producido de una linea. */
  viajesLinea: (id: number, linea: number) => get<ViajeProducidoNomina[]>(`/nomina/${id}/lineas/${linea}/viajes`),
};
