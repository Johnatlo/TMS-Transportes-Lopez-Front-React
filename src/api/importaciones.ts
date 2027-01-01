/** API: Carga inicial desde Excel: cartera y anticipos (backend src/importaciones.ts). Se reexporta desde api/cliente.ts. */

import { get, post, put, del } from "./http";
import type { DetalleCuadro, FilaCuadro, NotaCredito, RegistroAnticipoCliente } from "./cuadro";
import type {
  Cartera,
  ComisionCliente,
  ConceptoLiquidacion,
  DatosExcedentes,
  FilaRentabilidad,
  FilaSeguimiento,
  GastosDueno,
  GestionCobro,
  GrupoDueno,
  LiquidacionDueno,
  NombreTerceroImportado,
  NombreTerceroPropuesto,
  ParametrosRentabilidad,
  PlazoCliente,
  ResumenAlertasSeguimiento,
  ResumenAnticipoEmpresa,
  ResumenTercero,
  RetencionCliente,
  ViajeTercero,
} from "./seguimiento";

/** Viaje del cuadro ofrecido para una linea importada. */
export interface CandidatoViaje {
  id: number;
  fecha: string;
  placa: string;
  empresa: string;
  manifiesto: string | null;
  remision: string | null;
  valorFlete: number | null;
  facturaNumero: string | null;
  /** El cliente del viaje corresponde al de la linea. */
  mismoCliente: boolean;
}

/** Factura pendiente leida del Excel "Cartera Total". */
export interface FacturaImportada {
  numero: string;
  empresa: string;
  fecha: string;
  vence: string | null;
  valor: number;
  placas: { placa: string; valor: number }[];
}

export interface FacturaPropuesta extends FacturaImportada {
  anticipo: number;
  modo: "SALDO" | "VIAJES";
  motivo: string | null;
  lineas: { placa: string; valor: number; candidatos: CandidatoViaje[]; propuestos: number[]; seguro: boolean }[];
}

export interface FacturaConfirmada extends FacturaImportada {
  anticipo: number;
  modo: "SALDO" | "VIAJES";
  lineas: { placa: string; valor: number; viajeIds: number[] }[];
}

/** Fila de la hoja de anticipos de las EDS. */
export interface AnticipoImportado {
  fila: number;
  fecha: string;
  placa: string;
  cliente: string;
  efectivo: number;
  combustible: number;
  galones: number | null;
  descuento: number;
  eds: string;
  facturaBomba: string | null;
  fechaFacturaBomba: string | null;
  fechaPago: string | null;
}

export interface AnticipoPropuesto extends AnticipoImportado {
  candidatos: CandidatoViaje[];
  propuesto: number | null;
  seguro: boolean;
  yaImportado: boolean;
}

/** Llamadas de Seguimiento papeles, Cartera y la campana de seguimiento. */
export const apiSeguimiento = {
  /** Alertas de papeles, facturacion y cartera. */
  alertas: () => get<ResumenAlertasSeguimiento>("/seguimiento/alertas"),
  /** Viajes sin factura con su alerta. */
  papeles: () => get<FilaSeguimiento[]>("/seguimiento/papeles"),
  /** Registra lo que se supo de los papeles; devuelve el viaje del cuadro. */
  registrarPapeles: (id: number, datos: Record<string, unknown>) => post<DetalleCuadro>(`/seguimiento/papeles/${id}`, datos),
  /** Facturas por cobrar, totales por cliente y facturados sin datos (solo de un dueno, si se pide). */
  cartera: (dueno?: GrupoDueno | null) => get<Cartera>(`/seguimiento/cartera${dueno ? `?dueno=${encodeURIComponent(dueno)}` : ""}`),
  /** Viajes con anticipo que da la empresa y lo que debe cada cliente. */
  anticiposEmpresas: () => get<{ viajes: FilaCuadro[]; empresas: ResumenAnticipoEmpresa[] }>("/seguimiento/anticipos-empresas"),
  /** Viajes de vehiculos terceros con lo que se les paga, y el resumen por tercero. */
  terceros: () => get<{ viajes: ViajeTercero[]; terceros: ResumenTercero[] }>("/seguimiento/terceros"),
  /** Rentabilidad: todos los viajes no anulados con su grupo y lo que deja cada uno. */
  rentabilidad: () => get<FilaRentabilidad[]>("/seguimiento/rentabilidad"),
  /** Liquidaciones a los duenos ya registradas. */
  liquidacionesDuenos: () => get<LiquidacionDueno[]>("/seguimiento/rentabilidad/liquidaciones"),
  /** Gastos de los carros de un grupo sin descontar al dueno, causados hasta la fecha de la liquidacion. */
  gastosDueno: (grupo: string, desde: string, hasta: string) =>
    get<GastosDueno>(`/seguimiento/rentabilidad/liquidaciones/gastos?${new URLSearchParams({ grupo, desde, hasta })}`),
  /** Registra la liquidacion a un dueno: marca sus viajes como pagados y los gastos elegidos como descontados. */
  registrarLiquidacionDueno: (d: {
    grupo: string;
    nombre: string;
    fecha: string;
    ids: number[];
    conceptos: ConceptoLiquidacion[];
    pagado: number | null;
    gastos?: Array<{ gastoId: number; vehiculoId: number; fecha: string; monto: number }>;
    gastosDesde?: string;
  }) => post<LiquidacionDueno>("/seguimiento/rentabilidad/liquidaciones", d),
  /** Anula la ultima liquidacion de un grupo: sus viajes vuelven a sin pagar. */
  anularLiquidacionDueno: (id: number) => del<{ ok: boolean }>(`/seguimiento/rentabilidad/liquidaciones/${id}`),
  /** Acuerdos de excedente con su control y las tarifas de la matriz. */
  excedentes: () => get<DatosExcedentes>("/seguimiento/rentabilidad/excedentes"),
  /** Crea o cambia el acuerdo de un cliente. */
  guardarAcuerdoExcedente: (d: { id?: number; cliente: string; desde: string; saldoInicial: number; nota?: string | null }) =>
    put<DatosExcedentes>("/seguimiento/rentabilidad/excedentes/acuerdos", d),
  /** Matrices de la rentabilidad (comisiones y retenciones por cliente). */
  matricesRentabilidad: (fecha?: string) =>
    get<{ comisiones: ComisionCliente[]; retenciones: RetencionCliente[] }>(`/seguimiento/rentabilidad/matrices${fecha ? `?fecha=${fecha}` : ""}`),
  /** Guarda las matrices de la rentabilidad desde una fecha (los viajes anteriores conservan sus valores). */
  guardarMatricesRentabilidad: (d: { vigenteDesde?: string; comisiones?: ComisionCliente[]; retenciones?: RetencionCliente[] }) =>
    put<{ comisiones: ComisionCliente[]; retenciones: RetencionCliente[] }>("/seguimiento/rentabilidad/matrices", d),
  /** El "% empresa" (carros de Transportes Lopez) y los despachos por tonelada (Cartones America). */
  parametrosRentabilidad: () => get<ParametrosRentabilidad>("/seguimiento/rentabilidad/parametros"),
  /** Cambia el "% empresa" y/o los despachos por tonelada (solo el rol total). */
  guardarParametrosRentabilidad: (d: Partial<ParametrosRentabilidad>) => put<ParametrosRentabilidad>("/seguimiento/rentabilidad/parametros", d),
  /** Propone a que vehiculos se le pone cada nombre de la Matriz Terceros (no guarda). */
  previaNombresTerceros: (terceros: NombreTerceroImportado[]) => post<NombreTerceroPropuesto[]>("/seguimiento/terceros/nombres/previa", { terceros }),
  /** Pone los nombres de la matriz como titular de los vehiculos. */
  importarNombresTerceros: (terceros: NombreTerceroImportado[]) => post<{ actualizados: number }>("/seguimiento/terceros/nombres", { terceros }),
  /** Se le pago al tercero esos viajes (con el numero de su cuenta de cobro, si se escribe). */
  pagarTerceros: (ids: number[], fecha: string, cuentaCobro: string) => post<{ pagados: number }>("/seguimiento/terceros/pago", { ids, fecha, cuentaCobro }),
  /** La empresa pago el anticipo de esos viajes. */
  pagarAnticiposEmpresa: (ids: number[], fecha: string) => post<{ pagados: number }>("/seguimiento/anticipos-empresas/pago", { ids, fecha }),
  /** Las notas credito (todas, o las de una factura). */
  notasCredito: (filtro: { facturaNumero?: string; empresa?: string } = {}) =>
    get<NotaCredito[]>(
      `/seguimiento/notas-credito${filtro.facturaNumero ? `?facturaNumero=${encodeURIComponent(filtro.facturaNumero)}&empresa=${encodeURIComponent(filtro.empresa ?? "")}` : ""}`,
    ),
  /** Registra la nota credito de una factura anulada. */
  agregarNotaCredito: (d: {
    numero: string;
    fecha: string;
    empresa: string;
    facturaAnulada: string;
    facturaReemplazo: string;
    valor: number | null;
    motivo: string;
  }) => post<NotaCredito[]>("/seguimiento/notas-credito", d),
  /** Borra una nota credito (si se digito mal). */
  borrarNotaCredito: (id: number) => del<NotaCredito[]>(`/seguimiento/notas-credito/${id}`),
  /** Los anticipos del cliente de una factura (uno por transferencia). */
  anticiposCliente: (facturaNumero: string, empresa: string) =>
    get<RegistroAnticipoCliente[]>(`/seguimiento/cartera/anticipos?facturaNumero=${encodeURIComponent(facturaNumero)}&empresa=${encodeURIComponent(empresa)}`),
  /** Registra un anticipo del cliente: valor y fecha en que transfirio. */
  agregarAnticipoCliente: (facturaNumero: string, empresa: string, valor: number, fecha: string | null) =>
    post<RegistroAnticipoCliente[]>("/seguimiento/cartera/anticipos", { facturaNumero, empresa, valor, fecha }),
  /** Borra un anticipo del cliente (si se digito mal). */
  borrarAnticipoCliente: (id: number) => del<{ ok: true }>(`/seguimiento/cartera/anticipos/${id}`),
  /** Propone como cargar las facturas del Excel "Cartera Total" (no guarda). */
  previaCartera: (facturas: FacturaImportada[]) => post<FacturaPropuesta[]>("/seguimiento/cartera/importar/previa", { facturas }),
  /** Carga las facturas confirmadas. */
  importarCartera: (facturas: FacturaConfirmada[]) => post<{ saldos: number; facturas: number; viajes: number }>("/seguimiento/cartera/importar", { facturas }),
  /** Guarda el plazo y el contacto de cobro de un cliente; devuelve todos. */
  guardarPlazo: (datos: Partial<PlazoCliente>) => put<PlazoCliente[]>("/seguimiento/cartera/plazos", datos),
  /** Gestiones de cobro de una factura. */
  gestiones: (facturaNumero: string, empresa: string) =>
    get<GestionCobro[]>(`/seguimiento/cartera/gestiones?factura=${encodeURIComponent(facturaNumero)}&empresa=${encodeURIComponent(empresa)}`),
  /** Anota una gestion de cobro; devuelve las de esa factura. */
  agregarGestion: (datos: { facturaNumero: string; empresa: string; texto: string; compromisoPago?: string | null }) =>
    post<GestionCobro[]>("/seguimiento/cartera/gestiones", datos),
  /** Registra el pago de una factura (todos sus viajes). */
  registrarPago: (facturaNumero: string, empresa: string, fecha: string) =>
    post<{ viajes: number }>("/seguimiento/cartera/pago", { facturaNumero, empresa, fecha }),
};
