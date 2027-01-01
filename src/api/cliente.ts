/**
 * Cliente de la API del backend.
 *
 * Reemplaza al ApiService de Angular. La diferencia de fondo: aqui cada
 * funcion devuelve una Promise en vez de un Observable, asi que se consume con
 * `await` y no con `.subscribe()`.
 *
 * Las URL son relativas (`/api/...`) y no absolutas a localhost:3000: el proxy
 * de Vite las redirige al backend en desarrollo, y en produccion se sirven
 * desde el mismo origen. Asi no hay que tocar CORS ni cambiar la URL al
 * desplegar.
 */

import { BASE, get, post, put, del } from "./http";
import type {
  AccesoGps,
  ConexionGps,
  GpsVehiculo,
  SitioGps,
  Trayecto,
  UnidadGps,
  Conductor,
  DatosRndc,
  EmpresaMonitoreo,
  Municipio,
  ParametrosEmpresa,
  PeticionDespacho,
  PlantillaViaje,
  Remolque,
  ResultadoRegistroRndc,
  RespuestaViasSicetac,
  ResumenAlertas,
  RutaConTarifa,
  Tercero,
  Vehiculo,
  Via,
  Viaje,
  ViajeRemesa,
  ErrorRndc,
  PreviaAnulacion,
  SugerenciaVehiculo,
  Rol,
  Usuario,
  EstadoContratoViaje,
  PlantillaContratoTerceros,
} from "./tipos";
import type { EstadoPreopConductor } from "./preoperacional";
import type { EstadoSincronizacion, ResumenSincronizacion } from "./rndc";

// ---------------------------------------------------------------------------
// Catalogo
// ---------------------------------------------------------------------------

/** Una fila del libro de consecutivos (una por remesa). */
export interface FilaConsecutivo {
  viajeId: number;
  remesaId: number;
  /** Remision de la remesa en el Cuadro pagos. */
  remision?: string | null;
  /** Link (Drive) de la remision escaneada. */
  remisionUrl?: string | null;
  /** Link (Drive) de la factura. */
  facturaUrl?: string | null;
  orden: number;
  fechaPlanillada: string;
  placa: string | null;
  cliente: string | null;
  /** NIT del cliente (contratante de la plantilla o propietario de la carga). */
  clienteNit: string | null;
  pesoReal: number | null;
  valorManifiesto: number | null;
  /** Valor a facturar de la remesa en el Cuadro pagos (el flete del cuadro de facturacion). */
  valorFacturar: number | null;
  retencionFopat: number | null;
  valorAnticipo: number | null;
  citaCargue: string;
  citaDescargue: string;
  consecutivoManifiesto: string | null;
  radicadoManifiesto: string | null;
  consecutivoRemesa: string | null;
  radicadoRemesa: string | null;
  estadoViaje: string;
  estadoRemesa: string;
  codMunicipioCargue: string | null;
  municipioCargue: string | null;
  producto: string | null;
  codMercancia: string | null;
  remitenteTipoId: string | null;
  remitenteNit: string | null;
  remitenteNombre: string | null;
  codMunicipioDescargue: string | null;
  municipioDescargue: string | null;
  destinatarioTipoId: string | null;
  destinatarioNit: string | null;
  destinatarioNombre: string | null;
  conductor: string | null;
  creadoPor: string | null;
  /** Viaje del Cuadro pagos sin manifiesto (urbanos...), con sus datos de carga deducidos (desde el 1/9/2026). */
  sinManifiesto?: boolean;
  cuadroViajeId?: number;
  /** Datos de carga que no se pudieron deducir (para completarlos). */
  faltan?: string[];
}

export interface TerceroDetalle {
  nombre: string;
  nit: string;
  tipoId: string;
  sede: string;
  ciudad: string | null;
  codMunicipio: string | null;
  direccion: string | null;
}

/** Respuesta de GET /despacho/:id/detalle. */
export interface DetalleViaje {
  viaje: Viaje;
  tipoManifiesto: string | null;
  origen: string | null;
  destino: string | null;
  vehiculo: {
    placa: string;
    marca: string | null;
    configuracion: string | null;
    titular: string | null;
    titularId: string | null;
    titularTipoId: string | null;
  } | null;
  remolque: { placa: string } | null;
  conductor: { nombre: string; cedula: string; licencia: string | null } | null;
  conductor2: { nombre: string; cedula: string } | null;
  monitoreo: { nombre: string | null; nit: string } | null;
  remesas: Array<
    ViajeRemesa & {
      plantilla: string | null;
      producto: string | null;
      codMercancia: string | null;
      codTipoEmpaque: string | null;
      unidadMedidaProducto: string | null;
      pactoCargue: string | null;
      pactoDescargue: string | null;
      contratante: TerceroDetalle | null;
      remitente: TerceroDetalle | null;
      destinatario: TerceroDetalle | null;
    }
  >;
}

/** Cumplido inicial del GPS. consultado=false: no se pudo preguntar al RNDC. */
export interface TiemposGps {
  consultado: boolean;
  radicado?: string | null;
  llegadaCargue?: string | null;
  salidaCargue?: string | null;
  llegadaDescargue?: string | null;
  salidaDescargue?: string | null;
}

/** Cumplido de una remesa tal como quedo en el RNDC (o en el sistema, si el RNDC no responde). */
export interface CumplidoRegistrado {
  fuente: "RNDC" | "sistema";
  noCumplida?: boolean;
  radicado?: string | null;
  fechaRegistro?: string | null;
  cantidadEntregada?: number | null;
  llegadaCargue?: string | null;
  entradaCargue?: string | null;
  salidaCargue?: string | null;
  llegadaDescargue?: string | null;
  entradaDescargue?: string | null;
  salidaDescargue?: string | null;
}

/** Respuesta de GET /despacho/:id/cumplir/previa. */
export interface PreviaCumplidoManifiesto {
  valorFlete: number;
  valorAnticipo: number;
  vacio1Valor: number;
  vacio2Valor: number;
  tarifaRetencionFuente?: number;
  titularEsRegimenSimple: boolean;
  aplicaFopat: boolean;
  retencionFuente: number;
  retencionFopat: number | null;
  motivosDescuento: Record<string, string>;
  motivosAdicional: string[];
  tiempos: TiemposLogisticos;
}

/** Pactado contra ejecutado (minutos), como el bloque "Tiempos logisticos" del portal. */
export interface TiemposLogisticos {
  remesas: Array<{
    consecutivo: string | null;
    fuente: "RNDC" | "sistema" | null;
    pactadoCargue: number | null;
    pactadoDescargue: number | null;
    ejecutadoCargue: number | null;
    ejecutadoDescargue: number | null;
  }>;
  pactadoCargue: number | null;
  pactadoDescargue: number | null;
  ejecutadoCargue: number | null;
  ejecutadoDescargue: number | null;
  /** Minutos desde la llegada hasta la salida (la espera cuenta): los usa el RNDC para el piso. */
  conEsperaCargue: number | null;
  conEsperaDescargue: number | null;
  /** Valor hora de SICETAC de la via del viaje. */
  valorHora: number | null;
  errorSicetac: string | null;
  /**
   * Piso SICETAC de la via con las horas pactadas: el valor a pagar del
   * cumplido debe ser igual o mayor [Guia Cumplido 3.4 y 3.9].
   */
  piso: {
    /** Piso del cumplido: movilizacion + valor hora x horas ejecutadas (o pactadas si no hay tiempos). */
    valor: number;
    conHorasEjecutadas: boolean;
    horas: number;
    /** Piso con las horas pactadas, el que se verifico al despachar. */
    valorDespacho: number;
    horasPactadas: number;
    valorMoviliza: number;
    codVia: string | null;
    via: string | null;
    periodo: string | null;
    /** Si SICETAC no respondio y se usaron los valores guardados: cuando se obtuvieron. */
    guardadoEn: string | null;
  } | null;
  /** (ejecutado - pactado) en horas x valor hora. Positivo = adicional; negativo = descuento. */
  diferenciaValorCargue: number | null;
  diferenciaValorDescargue: number | null;
}

/** Como se entrego una clave temporal: por correo, o en pantalla si no se pudo. */
export interface EntregaClave {
  enviadoPorCorreo: boolean;
  claveTemporal?: string;
  avisoCorreo?: string;
}

/** Una tarjeta del inicio y su lugar en la rejilla de 12 columnas (columna x, fila y, ancho w, alto h). */
export interface TarjetaInicio {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Partes del resumen del Inicio (ver backend/src/inicioResumen.ts). */
export type ParteResumen = "sofi" | "cifras" | "cobros" | "rentabilidad" | "reparto";

/** Una cosa pendiente de "Sofi te cuenta". */
export interface ItemSofi {
  nivel: "urgente" | "atencion";
  texto: string;
  detalle?: string;
  /** Pantalla que lo resuelve. */
  ruta: string;
}

/** Un grupo de una prioridad (por ejemplo, "Papeles que se deben"): los primeros items y el total. */
export interface GrupoSofi {
  titulo: string;
  total: number;
  urgentes: number;
  items: ItemSofi[];
  ruta: string;
}

/** Una de las cuatro prioridades de "Sofi te cuenta". */
export interface PrioridadSofi {
  numero: number;
  titulo: string;
  grupos: GrupoSofi[];
}

/** Cifras del mes (de los vehiculos que el rol ve). */
export interface CifrasMes {
  mes: string;
  viajes: number;
  fletes: number;
  fletesMesAnteriorAlDia: number;
  viajesMesAnteriorAlDia: number;
  facturado: number;
  cobrado: number;
  porCobrar: number;
  sinFacturar: number;
}

/** Dias de cobro: lo vencido y lo que vence en los proximos 15 dias. */
export interface CobrosInicio {
  vencido: { total: number; facturas: number; clientes: number };
  proximos: Array<{ fecha: string; total: number; facturas: Array<{ numero: string; cliente: string; valor: number }> }>;
}

/** Rentabilidad del mes por grupo y los vehiculos que mas y menos dejaron. */
export interface RentabilidadInicio {
  mes: string;
  grupos: Array<{ nombre: string; ingresos: number; costos: number; utilidad: number }>;
  total: number;
  mejores: Array<{ placa: string; utilidad: number; viajes: number }>;
  peores: Array<{ placa: string; utilidad: number; viajes: number }>;
}

/** Reparto del mes anterior. */
export interface RepartoInicio {
  mes: string;
  aprobado: boolean;
  cerrado: boolean;
  pendientes: string[];
  socios: Array<{ nombre: string; repartido: number; neto: number }>;
}

/** Resumen del Inicio (cada parte solo si se pidio y el rol la ve). */
export interface ResumenInicio {
  hoy: string;
  sofi?: PrioridadSofi[];
  cifras?: CifrasMes;
  cobros?: CobrosInicio;
  rentabilidad?: RentabilidadInicio;
  reparto?: RepartoInicio;
}

/** Documento con vencimiento de una empresa (Configuracion). */
export interface DocumentoEmpresa {
  id: number;
  empresa: "LOPEZ" | "MYC";
  nombre: string;
  numero: string | null;
  fechaVencimiento: string | null;
  nota: string | null;
}

/** Sesion y usuarios. La cookie de sesion la maneja el navegador solo. */
export const auth = {
  /** Usuario de la sesion actual (401 si no hay sesion). */
  sesion: () => get<Usuario>("/auth/sesion"),
  /** Inicia sesion con correo y clave; el backend pone la cookie. */
  login: (email: string, clave: string) => post<Usuario>("/auth/login", { email, clave }),
  /** Cierra la sesion y borra la cookie. */
  logout: () => post<void>("/auth/logout", {}),
  /** Cambia la clave propia (pide la actual). */
  cambiarClave: (actual: string, nueva: string) => post<Usuario>("/auth/cambiar-clave", { actual, nueva }),
  /** Guarda el modo de la pantalla del usuario conectado. */
  guardarTema: (tema: "oscuro" | "claro" | "auto") => put<Usuario>("/auth/preferencias", { tema }),
  /** Su inicio personalizado (tarjetas: null = usa el inicio de su rol). */
  inicio: () => get<{ tarjetas: TarjetaInicio[] | null }>("/auth/inicio"),
  /** Guarda su inicio personalizado. */
  guardarInicio: (tarjetas: TarjetaInicio[]) => put<{ tarjetas: TarjetaInicio[] }>("/auth/inicio", { tarjetas }),
  /** Vuelve al inicio de su rol. */
  borrarInicio: () => del<{ tarjetas: null }>("/auth/inicio"),
  /** Resumen del Inicio: solo las partes pedidas que el rol puede ver. */
  resumenInicio: (partes: ParteResumen[]) => get<ResumenInicio>(`/inicio/resumen?partes=${partes.join(",")}`),

  /** Usuarios del sistema. */
  listarUsuarios: () => get<Usuario[]>("/usuarios"),
  /**
   * La clave temporal se envia por correo. Solo si el correo no esta
   * configurado o falla, llega en la respuesta (una sola vez).
   */
  crearUsuario: (email: string, nombre: string, rol: Rol) => post<Usuario & EntregaClave>("/usuarios", { email, nombre, rol }),
  /** Cambia nombre, estado activo y/o rol de un usuario. */
  actualizarUsuario: (id: number, datos: { nombre?: string; activo?: boolean; rol?: Rol }) => put<Usuario>(`/usuarios/${id}`, datos),
  /** Genera una clave temporal nueva para un usuario (por correo, o en la respuesta). */
  restablecerClave: (id: number) => post<EntregaClave>(`/usuarios/${id}/restablecer-clave`, {}),

  /** "Olvide mi contraseña": envia un codigo de 6 digitos al correo. */
  recuperar: (email: string) => post<{ ok: boolean; minutos: number }>("/auth/recuperar", { email }),
  /** Crea la clave nueva con el codigo de 6 digitos que llego al correo. */
  confirmarRecuperacion: (email: string, codigo: string, nueva: string) => post<{ ok: boolean }>("/auth/recuperar/confirmar", { email, codigo, nueva }),
};

/**
 * Llamadas de catalogo, despacho, cumplidos e impresion. Cada una corresponde
 * a una ruta del backend (/api/catalogo/... y /api/despacho/...).
 */
export const api = {
  /** Vehiculos del catalogo (activos e inactivos; sin los eliminados). */
  getVehiculos: () => get<Vehiculo[]>("/catalogo/vehiculos"),
  /** Crea un vehiculo (o recupera uno eliminado con la misma placa). */
  crearVehiculo: (datos: Partial<Vehiculo>) => post<Vehiculo>("/catalogo/vehiculos", datos),
  /** Lo que no se mande conserva su valor actual. */
  actualizarVehiculo: (id: number, datos: Partial<Vehiculo>) => put<Vehiculo>(`/catalogo/vehiculos/${id}`, datos),
  /**
   * Borrado logico: el vehiculo sale de todas las listas pero se conserva
   * para los viajes que ya lo usaron. Crear otra vez la misma placa lo recupera.
   */
  eliminarVehiculo: (id: number) => del<void>(`/catalogo/vehiculos/${id}`),
  /** Link, usuario y clave de la plataforma GPS del vehiculo (para ver la hora de salida del cargue). */
  getAccesoGps: (id: number) => get<AccesoGps>(`/catalogo/vehiculos/${id}/gps`),

  // ---------- GPS de la flota (Satrack) ----------
  /** Los carros en el mapa (terceros solo con viaje en curso) y el estado de la conexion. */
  getGpsFlota: () => get<{ conexion: ConexionGps; unidades: UnidadGps[]; sitios: SitioGps[] }>("/gps/flota"),
  /** Ultima posicion de un vehiculo y cada cuanto reporta. */
  getGpsVehiculo: (id: number) => get<GpsVehiculo>(`/gps/vehiculos/${id}`),
  /** Recorrido y paradas de un vehiculo entre dos fechas (del historial de SOFI, no consulta a Satrack). */
  getGpsTrayecto: (id: number, desde: string, hasta: string, minimo: number) =>
    get<Trayecto>(`/gps/vehiculos/${id}/trayecto?${new URLSearchParams({ desde, hasta, minimo: String(minimo) })}`),
  /** "Actualizar ahora": consulta esa placa en Satrack (maximo una vez cada 30 segundos). */
  actualizarGps: (id: number) => post<GpsVehiculo>(`/gps/vehiculos/${id}/actualizar`, {}),

  // ---------- Empresas de monitoreo de flota ----------

  /** Empresas de monitoreo de flota (GPS) activas. */
  getEmpresasMonitoreo: () => get<EmpresaMonitoreo[]>("/catalogo/monitoreo"),
  /** Registra una empresa de monitoreo de flota (GPS). */
  crearEmpresaMonitoreo: (datos: { nit: string; nombre: string; urlPlataforma?: string | null }) => post<EmpresaMonitoreo>("/catalogo/monitoreo", datos),
  /** Cambia NIT y/o nombre de una empresa de monitoreo. */
  actualizarEmpresaMonitoreo: (id: number, datos: { nit?: string; nombre?: string; urlPlataforma?: string | null }) =>
    put<EmpresaMonitoreo>(`/catalogo/monitoreo/${id}`, datos),
  /** Desactiva una empresa de monitoreo. */
  eliminarEmpresaMonitoreo: (id: number) => del<void>(`/catalogo/monitoreo/${id}`),
  /** Proveedor de GPS por defecto de un vehiculo. */
  fijarMonitoreoVehiculo: (vehiculoId: number, nitMonitoreoFlota: string | null) =>
    put<Vehiculo>(`/catalogo/vehiculos/${vehiculoId}/monitoreo`, { nitMonitoreoFlota }),

  /** Conductores del catalogo. */
  getConductores: () => get<Conductor[]>("/catalogo/conductores"),
  /** Crea un conductor. */
  crearConductor: (datos: Partial<Conductor>) => post<Conductor>("/catalogo/conductores", datos),
  /** Edita un conductor; lo que no se mande no cambia. */
  actualizarConductor: (id: number, datos: Partial<Conductor>) => put<Conductor>(`/catalogo/conductores/${id}`, datos),

  /** Remolques del catalogo. */
  getRemolques: () => get<Remolque[]>("/catalogo/remolques"),
  /** Crea un remolque. */
  crearRemolque: (datos: Partial<Remolque>) => post<Remolque>("/catalogo/remolques", datos),
  /** Edita un remolque; lo que no se mande no cambia. */
  actualizarRemolque: (id: number, datos: Partial<Remolque>) => put<Remolque>(`/catalogo/remolques/${id}`, datos),

  /** Clientes, remitentes y destinatarios. */
  getTerceros: () => get<Tercero[]>("/catalogo/terceros"),
  /** Crea un tercero. avisoCoordenada trae el problema de su coordenada, si hay. */
  crearTercero: (datos: Partial<Tercero>) => post<Tercero & { avisoCoordenada?: string | null }>("/catalogo/terceros", datos),
  /** Edita un tercero. avisoCoordenada trae el problema de su coordenada, si hay. */
  actualizarTercero: (id: number, datos: Partial<Tercero>) => put<Tercero & { avisoCoordenada?: string | null }>(`/catalogo/terceros/${id}`, datos),

  /**
   * Crea o actualiza en el RNDC un tercero, conductor, vehiculo o remolque con
   * los datos que tiene hoy el catalogo (procesos 11 y 12).
   */
  registrarEnRndc: (maestro: "terceros" | "conductores" | "vehiculos" | "remolques", id: number) =>
    post<ResultadoRegistroRndc>(`/catalogo/${maestro}/${id}/rndc`, {}),

  /** Plantillas de viaje activas, con sus terceros. */
  getPlantillas: () => get<PlantillaViaje[]>("/catalogo/plantillas"),
  /** Crea una plantilla de viaje. */
  crearPlantilla: (datos: Partial<PlantillaViaje>) => post<PlantillaViaje>("/catalogo/plantillas", datos),
  /** Lo que no se mande conserva su valor actual. */
  actualizarPlantilla: (id: number, datos: Partial<PlantillaViaje>) => put<PlantillaViaje>(`/catalogo/plantillas/${id}`, datos),
  /** "Elimina" (desactiva) una plantilla que ya no se usa. */
  eliminarPlantilla: (id: number) => del<void>(`/catalogo/plantillas/${id}`),

  /** Catalogo DIVIPOLA. Vacio si aun no se importo el CSV de municipios. */
  getMunicipios: () => get<Municipio[]>("/catalogo/municipios"),

  // ---------- Vias y SICETAC ----------

  /** Ultimo resultado guardado, sin consultar al Ministerio. */
  getVias: (origen: string, destino: string) => get<Via[]>(`/catalogo/vias?origen=${origen}&destino=${destino}`),

  /**
   * Vias consultadas en linea a SICETAC, con el piso de cada una.
   * `horas` son las horas pactadas de cargue y descargue: entran en el piso.
   */
  getViasSicetac: (origen: string, destino: string, configuracion: string, horas: number) =>
    get<RespuestaViasSicetac>(
      `/catalogo/vias/sicetac?origen=${origen}&destino=${destino}` + `&configuracion=${encodeURIComponent(configuracion)}&horas=${horas}`,
    ),

  // ---------- Tarifas por ruta ----------

  /**
   * Rutas de las plantillas activas con cuantas plantillas tiene cada una y su
   * rango de tarifas: punto de partida para actualizar tarifas por ruta.
   */
  getRutasConTarifas: () => get<RutaConTarifa[]>("/catalogo/tarifas/rutas"),

  /** Plantillas que cambiarian al actualizar el flete base de una ruta, con su valor actual. */
  previsualizarTarifa: (origen: string, destino: string) =>
    get<Array<{ id: number; nombre: string; valorFleteBase: number | null }>>(`/catalogo/tarifas/previsualizar?origen=${origen}&destino=${destino}`),

  /** Fija el flete base de todas las plantillas de una ruta. Devuelve cuantas cambiaron. */
  actualizarTarifaRuta: (origen: string, destino: string, valorFleteBase: number) =>
    put<{ actualizadas: number; valorFleteBase: number }>("/catalogo/tarifas", {
      origen,
      destino,
      valorFleteBase,
    }),

  // ---------- Alertas y parametros ----------

  /** `inactivos` agrega los documentos de vehiculos, remolques y conductores inactivos. */
  getAlertas: (dias = 30, inactivos = false) => get<ResumenAlertas>(`/catalogo/alertas?dias=${dias}${inactivos ? "&inactivos=1" : ""}`),

  /** Parametros de la empresa (poliza, retencion...) y aviso de vigencia de la poliza. */
  getParametros: () => get<ParametrosEmpresa>("/catalogo/parametros"),
  /** Documentos con vencimiento de Transportes Lopez y M&C. */
  documentosEmpresa: () => get<DocumentoEmpresa[]>("/catalogo/documentos-empresa"),
  /** Agrega un documento de una empresa (devuelve la lista). */
  crearDocumentoEmpresa: (d: Omit<DocumentoEmpresa, "id">) => post<DocumentoEmpresa[]>("/catalogo/documentos-empresa", d),
  /** Cambia un documento de una empresa (devuelve la lista). */
  guardarDocumentoEmpresa: (id: number, d: Omit<DocumentoEmpresa, "id">) => put<DocumentoEmpresa[]>(`/catalogo/documentos-empresa/${id}`, d),
  /** Borra un documento de una empresa (devuelve la lista). */
  borrarDocumentoEmpresa: (id: number) => del<DocumentoEmpresa[]>(`/catalogo/documentos-empresa/${id}`),
  /** Guarda los parametros enviados; los demas no cambian. */
  guardarParametros: (datos: Partial<ParametrosEmpresa>) => put<ParametrosEmpresa>("/catalogo/parametros", datos),

  // ---------- Despacho ----------

  /**
   * Despacha un viaje: el backend valida, expide las remesas y el manifiesto en
   * el RNDC y devuelve el viaje (con su error si el RNDC lo rechazo).
   */
  despachar: (datos: PeticionDespacho) => post<Viaje>("/despacho", datos),

  /** Todos los viajes, con el plazo del cumplido de los que ya descargaron. */
  getHistorial: () => get<Viaje[]>("/despacho/historial"),
  /** Historial de los errores del RNDC al despachar (del mas reciente al mas viejo). */
  getErroresRndc: () => get<ErrorRndc[]>("/despacho/errores-rndc"),
  /** Libro de consecutivos: una fila por remesa, como la hoja de control. */
  getConsecutivos: () => get<FilaConsecutivo[]>("/despacho/consecutivos"),
  /** Datos de carga escritos a mano de un viaje sin manifiesto (mandan sobre las reglas; vacio = la regla). */
  guardarCargaSinManifiesto: (cuadroViajeId: number, d: Record<string, unknown>) =>
    put<FilaConsecutivo | null>(`/despacho/consecutivos/sin-manifiesto/${cuadroViajeId}`, d),
  /** Estado de la sincronizacion automatica con el RNDC (cada 10 minutos). */
  getSincronizacion: () => get<EstadoSincronizacion>("/despacho/sincronizacion"),
  /** Sincroniza ya: los ultimos dias, o todo desde septiembre con completa=true. */
  sincronizarRndc: (completa = false) =>
    post<{ resumen: ResumenSincronizacion | null; estado: EstadoSincronizacion }>("/despacho/sincronizacion", { completa }),
  /** Todo lo que se registro al despachar un viaje. */
  getDetalleViaje: (viajeId: number) => get<DetalleViaje>(`/despacho/${viajeId}/detalle`),

  /** Remolque y conductor que suele usar el vehiculo (historial o catalogo). */
  getSugerencias: (vehiculoId: number) => get<SugerenciaVehiculo>(`/despacho/sugerencias/${vehiculoId}`),

  /** Siguiente numero de manifiesto disponible. Es una sugerencia, no una reserva. */
  getSiguienteConsecutivo: () => get<{ base: string }>("/despacho/siguiente-consecutivo"),

  /**
   * Retoma un viaje a medias: reutiliza las remesas ya creadas en el RNDC y
   * envia lo que falte. `cambios` corrige datos del manifiesto (vehiculo,
   * conductor, remolque, EMF, valores, numero). Si el RNDC vuelve a rechazar,
   * lanza ErrorApi con el viaje actualizado en `cuerpo`.
   */
  reintentarViaje: (viajeId: number, cambios: Record<string, unknown>) => post<Viaje>(`/despacho/${viajeId}/reintentar`, cambios),

  /** Que se anularia y en que orden, con los motivos validos y el tope mensual. */
  getPreviaAnulacion: (viajeId: number) => get<PreviaAnulacion>(`/despacho/${viajeId}/anulacion`),
  /**
   * Anula en el RNDC: cumplido inicial (54), manifiesto (32) y remesas (9).
   * Si un paso falla, lanza ErrorApi con el viaje actualizado en `cuerpo`.
   */
  anularViaje: (viajeId: number, datos: { motivoManifiesto?: string; motivoCumplido: string; motivoRemesa: string; observaciones: string }) =>
    post<Viaje & { remesas: ViajeRemesa[] }>(`/despacho/${viajeId}/anular`, datos),

  /** Remesas de un viaje, en orden. */
  getRemesasDeViaje: (viajeId: number) => get<ViajeRemesa[]>(`/despacho/${viajeId}/remesas`),

  /** Un viaje con sus remesas. */
  getViaje: (viajeId: number) => get<Viaje & { remesas: ViajeRemesa[] }>(`/despacho/${viajeId}`),

  /** Todo lo que el viaje envia al RNDC, sin enviar nada. */
  getDatosRndc: (viajeId: number) => get<DatosRndc>(`/despacho/${viajeId}/datos-rndc`),
  /**
   * El RNDC dijo "DUPLICADO": la remesa (o el manifiesto) ya existia de un
   * intento anterior. Se toma ese radicado, despues de que la persona confirma
   * que es el mismo documento.
   */
  usarRemesaExistente: (remesaId: number) => post<Viaje & { remesas: ViajeRemesa[] }>(`/despacho/remesas/${remesaId}/usar-existente`, {}),
  /** Toma el radicado de un manifiesto que el RNDC reporto como ya existente. */
  usarManifiestoExistente: (viajeId: number) => post<Viaje & { remesas: ViajeRemesa[] }>(`/despacho/${viajeId}/usar-manifiesto-existente`, {}),

  /** Cumplido normal de una remesa (proceso 5). Fechas en ISO. */
  cumplirRemesa: (
    remesaId: number,
    datos: {
      cantidadEntregada: number;
      llegadaCargue: string;
      entradaCargue: string;
      salidaCargue: string;
      llegadaDescargue: string;
      entradaDescargue: string;
      salidaDescargue: string;
    },
  ) => post<{ viaje: Viaje; remesas: ViajeRemesa[]; adoptados?: string[] }>(`/despacho/remesas/${remesaId}/cumplir`, datos),
  /**
   * Tiempos que ya reporto el GPS (cumplido inicial, proceso 45). En el
   * formulario vienen puestos y se pueden corregir.
   */
  getGpsRemesa: (remesaId: number) => get<TiemposGps>(`/despacho/remesas/${remesaId}/gps`),
  /** Lo que quedo registrado en el cumplido de una remesa (leido del RNDC). */
  getCumplidoRemesa: (remesaId: number) => get<CumplidoRegistrado>(`/despacho/remesas/${remesaId}/cumplido`),
  /** Anula el cumplido de una remesa (proceso 28) para corregirlo. */
  anularCumplidoRemesa: (remesaId: number, motivo: string, observaciones: string) =>
    post<{ viaje: Viaje; remesas: ViajeRemesa[] }>(`/despacho/remesas/${remesaId}/anular-cumplido`, {
      motivo,
      observaciones,
    }),

  /** Valores de partida para la ventana de cumplido del manifiesto. */
  getPreviaCumplidoManifiesto: (viajeId: number) => get<PreviaCumplidoManifiesto>(`/despacho/${viajeId}/cumplir/previa`),
  /** Adopta los cumplidos hechos en el portal del RNDC (solo lectura alla). */
  sincronizarCumplido: (viajeId: number) =>
    post<{ adoptados: string[]; error?: string; viaje?: Viaje; remesas?: ViajeRemesa[] }>(`/despacho/${viajeId}/cumplir/sincronizar`, {}),

  /**
   * Cumple el manifiesto (proceso 6) con la fecha de entrega, adicionales,
   * descuentos y retenciones. Antes adopta lo cumplido en el portal; el RNDC
   * exige todas las remesas cumplidas y lo dice con su error si falta alguna.
   */
  cumplirManifiesto: (viajeId: number, datos: Record<string, unknown> = {}) =>
    post<Viaje & { remesas: ViajeRemesa[]; adoptados?: string[] }>(`/despacho/${viajeId}/cumplir`, datos),

  /** FOPAT causado y pendiente de pago, por mes. */
  getResumenFopat: () => get<Array<{ mes: string; manifiestos: number; causado: number; pendiente: number }>>("/despacho/fopat"),

  // ---------- Documentos para imprimir ----------
  // Son URL y no peticiones: se abren en otra pestaña para que el navegador
  // muestre el PDF con su propio visor.

  /** PDF oficial del RNDC; por defecto con el logo de la empresa estampado. */
  urlPdfManifiesto: (viajeId: number, original = false) => `${BASE}/despacho/${viajeId}/manifiesto.pdf${original ? "?original=1" : ""}`,
  /** Ya se imprimio el manifiesto oficial por fuera de SOFI: quita la contingencia pendiente. */
  resolverContingencia: (viajeId: number) => post<{ ok: true }>(`/despacho/${viajeId}/contingencia/resuelta`, {}),
  /** Preoperacional que llena el conductor por WhatsApp: si hace falta, si ya esta, el enlace y su celular. */
  preopConductor: (viajeId: number) => get<EstadoPreopConductor>(`/despacho/${viajeId}/preoperacional-conductor`),
  /** Crea el enlace del preoperacional del conductor y devuelve el de WhatsApp. */
  enviarPreopConductor: (viajeId: number, d: { celular: string }) =>
    post<{ enlace: string; mensaje: string; whatsapp: string | null }>(`/despacho/${viajeId}/preoperacional-conductor`, d),
  /** Contrato del propietario (viajes de terceros): estado y propuesta para mandarlo. */
  contratoViaje: (viajeId: number) => get<EstadoContratoViaje>(`/despacho/${viajeId}/contrato`),
  /** Arma el contrato del viaje y devuelve el enlace de firma y el de WhatsApp. */
  enviarContrato: (viajeId: number, d: { celular: string }) =>
    post<{ enlace: string; mensaje: string; whatsapp: string | null }>(`/despacho/${viajeId}/contrato`, d),
  /** El contrato del viaje para leer o imprimir (con la constancia de firma). */
  urlContratoViaje: (viajeId: number) => `${BASE}/despacho/${viajeId}/contrato/documento`,
  /** La orden de viaje (documento aparte del contrato). */
  urlOrdenViaje: (viajeId: number) => `${BASE}/despacho/${viajeId}/orden`,
  /** Plantilla del contrato con los terceros (Configuracion > Empresa). */
  contratoTerceros: () => get<PlantillaContratoTerceros>("/catalogo/contrato-terceros"),
  /** Guarda una version nueva de la plantilla del contrato. */
  guardarContratoTerceros: (texto: string) => put<PlantillaContratoTerceros>("/catalogo/contrato-terceros", { texto }),
  /** Manifiesto de contingencia (HTML para imprimir) cuando el RNDC no deja expedir o imprimir el oficial. */
  urlManifiestoContingencia: (viajeId: number, motivo: string | null) =>
    `${BASE}/despacho/${viajeId}/manifiesto-contingencia${motivo ? `?motivo=${encodeURIComponent(motivo)}` : ""}`,
  /** Remesa imprimible (HTML con el formato oficial), para abrir en otra pestana. */
  urlImprimirRemesa: (remesaId: number) => `${BASE}/despacho/remesas/${remesaId}/imprimir`,
};

/** Radicado que el RNDC informa cuando un documento ya existe ("DUPLICADO:123"). */
export function radicadoDuplicado(texto: string | null | undefined): string | null {
  const m = /DUPLICADO:\s*(\d+)/i.exec(texto ?? "");
  return m ? m[1] : null;
}

// Lo de cada modulo vive en su archivo (api/cuadro.ts, api/gastos.ts...); se
// reexporta aqui para que las pantallas sigan importando de api/cliente.
export * from "./http";
export * from "./cuadro";
export * from "./seguimiento";
export * from "./importaciones";
export * from "./rndc";
export * from "./preoperacional";
export * from "./vehiculos";
export * from "./gastos";
export * from "./nomina";
export * from "./utilidades";
export * from "./conductores";
export * from "./cuentasPagar";
