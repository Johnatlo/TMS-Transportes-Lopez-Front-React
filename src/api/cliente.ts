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

const BASE = "/api";

/**
 * Error con el cuerpo que devolvio el backend.
 *
 * Importa conservarlo: cuando el RNDC rechaza un despacho, el backend responde
 * 422 con el viaje completo adentro (mensajeError, codigoError, avisos). Si se
 * pierde ese cuerpo, la pantalla no puede explicar que paso.
 */
export class ErrorApi extends Error {
  /**
   * mensaje: texto para mostrar; estado: codigo HTTP (0 = sin conexion);
   * cuerpo: la respuesta completa del backend (por ejemplo el viaje con su error).
   */
  constructor(
    mensaje: string,
    public readonly estado: number,
    public readonly cuerpo: any,
  ) {
    super(mensaje);
    this.name = "ErrorApi";
  }
}

/** Se dispara cuando el backend dice que no hay sesion valida. */
export const EVENTO_SESION_VENCIDA = "tms:sesion-vencida";

/**
 * Hace una peticion a la API (/api + ruta) y devuelve el JSON de respuesta.
 *
 * Como funciona:
 * 1. fetch con Content-Type JSON; la cookie de sesion la manda el navegador.
 * 2. Sin conexion: ErrorApi con estado 0 y un mensaje claro.
 * 3. Respuesta vacia (204): devuelve null.
 * 4. Error HTTP: si es 401 por sesion vencida avisa a toda la aplicacion
 *    (EVENTO_SESION_VENCIDA, vuelve el login) y lanza ErrorApi con el mensaje
 *    del backend y el cuerpo completo.
 */
async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      headers: { "Content-Type": "application/json" },
      ...opciones,
    });
  } catch (exc) {
    throw new ErrorApi("No se pudo contactar el servidor. Revisa que el backend este corriendo.", 0, null);
  }

  // 204 y respuestas vacias no traen JSON que parsear.
  const texto = await respuesta.text();
  const cuerpo = texto ? JSON.parse(texto) : null;

  if (!respuesta.ok) {
    // Sesion vencida o cerrada en otro lado: se avisa a toda la aplicacion
    // (ProveedorSesion escucha este evento y vuelve a mostrar el login).
    if (respuesta.status === 401 && cuerpo?.sesion === false) {
      window.dispatchEvent(new Event(EVENTO_SESION_VENCIDA));
    }
    const mensaje = cuerpo?.mensajeError ?? cuerpo?.error ?? `Error ${respuesta.status} del servidor`;
    throw new ErrorApi(mensaje, respuesta.status, cuerpo);
  }
  return cuerpo as T;
}

/** GET a la API. */
const get = <T>(ruta: string) => pedir<T>(ruta);
/** POST a la API con el cuerpo en JSON. */
const post = <T>(ruta: string, datos: unknown) => pedir<T>(ruta, { method: "POST", body: JSON.stringify(datos) });
/** PUT a la API con el cuerpo en JSON. */
const put = <T>(ruta: string, datos: unknown) => pedir<T>(ruta, { method: "PUT", body: JSON.stringify(datos) });
/** DELETE a la API. */
const del = <T>(ruta: string) => pedir<T>(ruta, { method: "DELETE" });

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

// ---------------------------------------------------------------------------
// Ayudas de presentacion
// ---------------------------------------------------------------------------

/** Pesos sin centavos: las sumas de fletes repartidos podian salir con decimales ("2.644.019.224,483"). */
const FORMATO_MONEDA = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

/**
 * Formato que entiende <input type="datetime-local">: YYYY-MM-DDTHH:mm.
 * Se arma con los componentes locales y no con toISOString(), que convierte a
 * UTC y en Colombia adelantaria el reloj cinco horas.
 */
export function aInputLocal(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}` + `T${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

/** Valor en pesos con punto de miles (4.019.761); "-" sin valor. */
export function moneda(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return "-";
  return FORMATO_MONEDA.format(valor);
}

/**
 * Fecha para mostrar, en hora de Colombia.
 *
 * Se fija la zona a proposito: el backend guarda y entrega en UTC, y dejar que
 * el navegador use la suya haria que un cargue de madrugada se viera con otra
 * fecha segun donde este el equipo.
 */
export function fechaHora(valor: string | null | undefined): string {
  if (!valor) return "-";
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(valor));
}

/**
 * Para columnas DATE (vencimientos de SOAT, tecnomecanica, licencia...).
 *
 * El backend las entrega como medianoche UTC ("2029-04-06T00:00:00.000Z").
 * soloFecha() las pasa a hora de Bogota y quedaban UN DIA ANTES (05/04/2029).
 * Aqui se lee el dia tal cual, sin zona horaria.
 */
export function soloDia(valor: string | null | undefined): string {
  if (!valor) return "-";
  const [a, m, d] = valor.slice(0, 10).split("-");
  return d && m && a ? `${d}/${m}/${a}` : "-";
}

/** Hoy en Colombia como "AAAA-MM-DD", para comparar contra columnas DATE. */
export function hoyColombia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

/** Solo la fecha (DD/MM/AAAA) de un instante, en hora de Colombia; "-" sin valor. */
export function soloFecha(valor: string | null | undefined): string {
  if (!valor) return "-";
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(valor));
}

/** Radicado que el RNDC informa cuando un documento ya existe ("DUPLICADO:123"). */
export function radicadoDuplicado(texto: string | null | undefined): string | null {
  const m = /DUPLICADO:\s*(\d+)/i.exec(texto ?? "");
  return m ? m[1] : null;
}

// ---------------------------------------------------------------------------
// Cuadro pagos (control operativo y financiero de los viajes)
// ---------------------------------------------------------------------------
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

export interface DetalleCuadro extends FilaCuadro {
  anticipos: AnticipoBomba[];
  listaNotas: NotaCuadro[];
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

// ---------------------------------------------------------------------------
// Seguimiento de papeles y cartera (backend src/seguimiento.ts)
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Carga inicial desde Excel (cartera y anticipos), ver backend/src/importaciones.ts
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Sincronizacion con el RNDC
// ---------------------------------------------------------------------------
/** Lo que cambio en una sincronizacion (numeros de manifiesto o remesa). */
export interface ResumenSincronizacion {
  desde: string;
  hasta: string;
  manifiestosNuevos: string[];
  remesasNuevas: string[];
  adoptados: string[];
  cumplidos: string[];
  remesasCumplidas: string[];
  anulados: string[];
  remesasAnuladas: string[];
  cumplidosIniciales: number;
  anulacionesCumplidoInicial: number;
  remesasAnuladasSinViaje: string[];
  /** Remesas que pasaron de un manifiesto anulado al re-expedido con letra (00006579 -> 00006579A). */
  remesasReubicadas?: string[];
  conflictos: string[];
}

export interface EstadoSincronizacion {
  /** false si el backend esta en simulacion (no consulta al RNDC). */
  activa: boolean;
  corriendo: boolean;
  ultimaEjecucion: string | null;
  ultimoBarridoCompleto: string | null;
  resumen: ResumenSincronizacion | null;
  error: string | null;
  cadaMinutos: number;
}

// ---------------------------------------------------------------------------
// Preoperacional
// ---------------------------------------------------------------------------

/** Una inspeccion preoperacional guardada (ver src/preoperacional.ts del backend). */
export interface Preoperacional {
  id: number;
  viajeId: number | null;
  manifiesto: string | null;
  /** Remisiones del viaje en el Cuadro pagos. */
  remisiones?: string | null;
  fecha: string;
  placa: string;
  conductor: string;
  aprobo: boolean;
  /** Clave de la pregunta -> respuesta (ver paginas/preoperacional/preguntasPreoperacional.ts). */
  respuestas: Record<string, string>;
  creadoPor: string | null;
  creadoEn: string;
  /** Quien lo lleno: la oficina o el conductor desde el enlace de WhatsApp. */
  origen?: "OFICINA" | "CONDUCTOR";
  /** Cuando la oficina reviso lo que reporto el conductor. */
  revisadoEn?: string | null;
  revisadoPor?: string | null;
  /** Copia de la revision del dia de otro viaje del mismo vehiculo y conductor (no es otra inspeccion). */
  copiaDeId?: number | null;
}

/** Preoperacional del conductor de un viaje (GET /despacho/:id/preoperacional-conductor). */
export interface EstadoPreopConductor {
  /** El manifiesto de este viaje no se entrega sin preoperacional. */
  aplica: boolean;
  /** Aun no hay preoperacional: el manifiesto no se entrega. */
  bloqueado: boolean;
  lleno: { id: number; origen: "OFICINA" | "CONDUCTOR"; aprobo: boolean; en: string; problemas: string[] } | null;
  enlace: { creadoEn: string; venceEn: string; vencido: boolean; celular: string | null } | null;
  conductor: { nombre: string; celular: string } | null;
}

/** Viaje con manifiesto de los ultimos 30 dias que aun no tiene inspeccion. */
export interface PreoperacionalPendiente {
  viajeId: number;
  manifiesto: string | null;
  /** Remisiones del viaje en el Cuadro pagos. */
  remisiones?: string | null;
  fecha: string;
  placa: string | null;
  conductor: string | null;
}

/** Inspeccion preoperacional de vehiculos. */
export const apiPreoperacional = {
  /** Todas las inspecciones, las mas recientes primero. */
  listar: () => get<Preoperacional[]>("/preoperacional"),
  /** Viajes con manifiesto sin inspeccion. */
  pendientes: () => get<PreoperacionalPendiente[]>("/preoperacional/pendientes"),
  /** Respuestas sugeridas para un viaje (o una placa y conductor). */
  sugerido: (d: { viajeId?: number | null; placa?: string; conductor?: string }) => {
    const q = new URLSearchParams();
    if (d.viajeId) q.set("viajeId", String(d.viajeId));
    if (d.placa) q.set("placa", d.placa);
    if (d.conductor) q.set("conductor", d.conductor);
    return get<Record<string, string>>(`/preoperacional/sugerido?${q.toString()}`);
  },
  /** Guarda una inspeccion (si el viaje ya tenia una, la reemplaza). */
  guardar: (viajeId: number | null, respuestas: Record<string, string>) => post<Preoperacional>("/preoperacional", { viajeId, respuestas }),
  /** Corrige una inspeccion. */
  actualizar: (id: number, viajeId: number | null, respuestas: Record<string, string>) => put<Preoperacional>(`/preoperacional/${id}`, { viajeId, respuestas }),
  /** La oficina reviso lo que reporto el conductor (quita el aviso). */
  revisado: (id: number) => post<Preoperacional>(`/preoperacional/${id}/revisado`, {}),
  /** Borra una inspeccion. */
  borrar: (id: number) => del<{ ok: boolean }>(`/preoperacional/${id}`),
  /** Reemplaza la base de respuestas importada de la Matriz Control Integral. */
  importarBase: (d: {
    vehiculos: Array<{ placa: string; conductor: string; respuestas: Record<string, string> }>;
    conductores: Array<{ cedula: string; nombre: string; eps: string; arl: string; pension: string }>;
  }) => put<{ vehiculos: number; conductores: number }>("/preoperacional/base", d),
};

// ---------------------------------------------------------------------------
// Perfil de los vehiculos (socios y flota propia)
// ---------------------------------------------------------------------------

/** Un viaje reciente del vehiculo. */
export interface ViajePerfil {
  id: number;
  fecha: string;
  empresa: string;
  manifiesto: string | null;
  remision?: string | null;
  /** Link (Drive) de la remision escaneada. */
  remisionUrl?: string | null;
  /** Link (Drive) de la factura. */
  facturaUrl?: string | null;
  conductor: string | null;
  ruta: string | null;
}

/** Perfil de un vehiculo que no es de terceros (ver src/perfilVehiculos.ts del backend). */
export interface PerfilVehiculo {
  id: number;
  placa: string;
  placaRemolque: string | null;
  marca: string | null;
  /** Configuracion RNDC: 3S3, 2S2, 3, 2... */
  configuracion: string | null;
  capacidadKg: number | null;
  pesoVacioKg: number | null;
  grupo: string;
  flota: string;
  conductorHabitual: string | null;
  tieneGps: boolean;
  vencSoat: string | null;
  vencTecno: string | null;
  viajes30Dias: number;
  ultimosViajes: ViajePerfil[];
  ultimoPreoperacional: { fecha: string; conductor: string; aprobo: boolean; respuestas: Record<string, string> } | null;
  preoperacionales: number;
}

/** Compra de inventario (un lote): llantas o repuestos. */
export interface CompraInventario {
  id: number;
  fecha: string;
  tipo: "LLANTA" | "REPUESTO";
  /** Llantas: la marca. Repuestos: que es. */
  descripcion: string;
  /** Medida de la llanta o referencia del repuesto. */
  referencia: string | null;
  cantidad: number;
  costoUnitario: number;
  /** Quien compro (null = la empresa). */
  socioId: number | null;
  socio: string | null;
  proveedor: string | null;
  nota: string | null;
  /** Llantas disponibles o repuestos sin usar. */
  disponibles: number;
}

/** Una llanta numerada por SOFI (LL-0001). */
export interface LlantaInventario {
  id: number;
  numero: string;
  compraId: number;
  marca: string;
  referencia: string | null;
  estado: "DISPONIBLE" | "MONTADA" | "BAJA";
  costo: number;
  socio: string | null;
  fechaCompra: string;
  vehiculoId: number | null;
  placa: string | null;
  /** Posicion en el vehiculo ("llanta-16", la de la vista desde abajo). */
  posicion: string | null;
  montadaDesde: string | null;
  kmMontada: number | null;
  kmAnteriores: number;
  /** Km rodados en total segun el odometro del GPS (null si no se sabe). */
  kmRodados: number | null;
  nota: string | null;
}

/** Repuesto usado en un vehiculo. */
export interface SalidaRepuesto {
  id: number;
  compraId: number;
  descripcion: string;
  vehiculoId: number;
  placa: string;
  /** Pieza de la vista desde abajo (opcional). */
  parte: string | null;
  cantidad: number;
  costo: number;
  fecha: string;
  km: number | null;
  nota: string | null;
}

/** Vehiculo de la flota propia con su odometro del GPS. */
export interface VehiculoInventario {
  id: number;
  placa: string;
  configuracion: string | null;
  odometro: number | null;
  odometroEn: string | null;
}

/** Todo lo de la pantalla de inventario. */
export interface DatosInventario {
  compras: CompraInventario[];
  llantas: LlantaInventario[];
  salidas: SalidaRepuesto[];
  vehiculos: VehiculoInventario[];
  socios: Array<{ id: number; nombre: string }>;
  /** Arreglos y servicios sin repuestos del inventario (los ultimos 300). */
  arreglos: Arreglo[];
}

/** Tipo de arreglo (ver TIPOS_ARREGLO en paginas/inventario/inventarioUtil.ts). */
export type TipoArreglo = "ACEITE" | "FILTROS" | "ENGRASE" | "ALINEACION" | "REVISION" | "ARREGLO" | "OTRO";

/** Un arreglo o servicio de mantenimiento que no saca repuestos del inventario (cambio de aceite, arreglo en el taller...). */
export interface Arreglo {
  id: number;
  vehiculoId: number;
  placa: string;
  /** Pieza de la vista desde abajo (el cambio de aceite va al motor). */
  parte: string | null;
  tipo: TipoArreglo;
  descripcion: string;
  fecha: string;
  km: number | null;
  costo: number;
  socioId: number | null;
  /** Quien lo pago (null = la empresa). */
  socio: string | null;
  taller: string | null;
  nota: string | null;
}

/** Lo de mantenimiento de un vehiculo (GET /inventario/vehiculo/:id). */
export interface MantenimientoVehiculo {
  llantas: LlantaInventario[];
  salidas: SalidaRepuesto[];
  arreglos: Arreglo[];
  /** Odometro del GPS (km) y cuando se leyo. */
  odometro: number | null;
  odometroEn: string | null;
}

/** Movimiento de una llanta. */
export interface MovimientoLlanta {
  tipo: string;
  fecha: string;
  placa: string | null;
  posicion: string | null;
  km: number | null;
  kmRodados: number | null;
  nota: string | null;
}

/** Lo que le toca a un socio de algo usado en un vehiculo. */
export interface LineaCuentaRepuestos {
  que: string;
  fecha: string;
  placa: string;
  costo: number;
  porcentaje: number;
  monto: number;
}

/** Saldo entre dos socios por repuestos (acreedorId null = la empresa). */
export interface SaldoRepuestos {
  deudorId: number;
  deudor: string;
  acreedorId: number | null;
  acreedor: string;
  /** Lo que el deudor ha usado de lo que compro el acreedor. */
  cargado: number;
  /** Lo que el acreedor ha usado de lo del deudor (se cruza). */
  cruzado: number;
  /** Pagos netos del deudor al acreedor. */
  pagado: number;
  saldo: number;
  lineas: LineaCuentaRepuestos[];
}

/** Pago entre socios por repuestos. */
export interface PagoRepuestos {
  id: number;
  fecha: string;
  deudorId: number;
  deudor: string;
  acreedorId: number | null;
  acreedor: string;
  monto: number;
  nota: string | null;
}

/** Cuentas entre socios por repuestos. */
export interface CuentasRepuestos {
  saldos: SaldoRepuestos[];
  pagos: PagoRepuestos[];
  /** Usado en vehiculos sin participacion registrada en esa fecha. */
  sinDueno: Array<{ que: string; fecha: string; placa: string; monto: number }>;
}

/** Cuentas entre socios por repuestos (solo quien ve el reparto de los socios). */
export const apiCuentasRepuestos = {
  /** Saldos, pagos y lo usado sin dueno. */
  ver: () => get<CuentasRepuestos>("/inventario/cuentas"),
  /** Registra un pago entre socios. */
  pagar: (d: Record<string, unknown>) => post<CuentasRepuestos>("/inventario/cuentas/pagos", d),
  /** Anula un pago. */
  anular: (id: number) => post<CuentasRepuestos>(`/inventario/cuentas/pagos/${id}/anular`, {}),
};

/** Orden de carga: vehiculo y conductor asignados a una carga antes del manifiesto (ver backend/src/ordenesCarga.ts). */
export interface OrdenCarga {
  id: number;
  numero: number;
  /** "OC-0007". */
  codigo: string;
  /** PENDIENTE tambien si su manifiesto fallo en el RNDC o se anulo (se puede volver a despachar). */
  estado: "PENDIENTE" | "DESPACHADA" | "ANULADA";
  /** Pendiente hace mas de 3 dias: ya no se junta sola con un manifiesto. */
  vencida: boolean;
  vehiculoId: number;
  placa: string;
  configuracion: string | null;
  remolqueId: number | null;
  remolque: string | null;
  conductorId: number;
  conductor: string;
  cedula: string;
  celularConductor: string | null;
  /** Lugar de cargue (tercero del catalogo). */
  remitenteId: number;
  /** La carga si ya se sabe (cliente y destino); null = se define al despachar. */
  plantillaId: number | null;
  plantilla: string | null;
  cliente: string | null;
  /** Sitio de cargue. */
  cargue: { nombre: string; nit: string; sede: string | null; direccion: string | null; ciudad: string | null };
  origenCodigo: string | null;
  origen: string | null;
  destinatario: string | null;
  destino: string | null;
  producto: string | null;
  /** "AAAA-MM-DD HH:mm" en hora de Colombia. */
  citaCargue: string;
  observaciones: string | null;
  viajeId: number | null;
  manifiesto: string | null;
  creadoEn: string;
  creadoPor: string | null;
  /** El preoperacional del conductor (desde la orden o el del viaje). */
  preop: { id: number; origen: string; aprobo: boolean; en: string } | null;
}

/** Ordenes de carga: crear, mandar al conductor (con el preoperacional), enlace para el cliente y anular. */
export const apiOrdenesCarga = {
  /** Las ultimas ordenes. */
  listar: () => get<OrdenCarga[]>("/ordenes-carga"),
  /** Las pendientes (sin manifiesto), para elegirlas al despachar. */
  pendientes: () => get<OrdenCarga[]>("/ordenes-carga/pendientes"),
  /** Crea una orden. */
  crear: (d: Record<string, unknown>) => post<OrdenCarga>("/ordenes-carga", d),
  /** Corrige una orden pendiente; si cambio el vehiculo o el conductor hay que volver a mandarla. */
  editar: (id: number, d: Record<string, unknown>) => put<{ orden: OrdenCarga; volverAMandar: boolean }>(`/ordenes-carga/${id}`, d),
  /** Arma el mensaje de WhatsApp para el conductor: la orden y el enlace del preoperacional. */
  enviar: (id: number, d: { celular: string }) =>
    post<{ enlaceOrden: string; enlacePreop: string | null; mensaje: string; whatsapp: string | null }>(`/ordenes-carga/${id}/enviar`, d),
  /** El enlace publico de la orden (para el cliente). */
  enlace: (id: number) => get<{ enlace: string }>(`/ordenes-carga/${id}/enlace`),
  /** Anula una orden pendiente. */
  anular: (id: number) => post<OrdenCarga>(`/ordenes-carga/${id}/anular`, {}),
  /** La orden para leer o imprimir. */
  urlDocumento: (id: number) => `${BASE}/ordenes-carga/${id}/documento`,
};

/** Inventario de mantenimiento: compras por lote, llantas y repuestos. */
export const apiInventario = {
  /** Compras, llantas, salidas, vehiculos y socios. */
  todo: () => get<DatosInventario>("/inventario"),
  /** Llantas montadas, repuestos usados y arreglos de un vehiculo, con su odometro. */
  vehiculo: (id: number) => get<MantenimientoVehiculo>(`/inventario/vehiculo/${id}`),
  /** Registra un arreglo o servicio (cambio de aceite, taller...) sin repuestos del inventario. */
  arreglo: (d: Record<string, unknown>) => post<DatosInventario>("/inventario/arreglos", d),
  /** Anula un arreglo mal registrado. */
  anularArreglo: (id: number) => post<DatosInventario>(`/inventario/arreglos/${id}/anular`, {}),
  /** Historial de una llanta. */
  movimientos: (id: number) => get<MovimientoLlanta[]>(`/inventario/llantas/${id}/movimientos`),
  /** Registra una compra (si son llantas, SOFI las numera). */
  comprar: (d: Record<string, unknown>) => post<DatosInventario>("/inventario/compras", d),
  /** Corrige una compra (el tipo no cambia). */
  editarCompra: (id: number, d: Record<string, unknown>) => put<DatosInventario>(`/inventario/compras/${id}`, d),
  /** Anula una compra sin usar. */
  anularCompra: (id: number) => post<DatosInventario>(`/inventario/compras/${id}/anular`, {}),
  /** Monta (o mueve) una llanta en una posicion de un vehiculo. */
  montar: (id: number, d: Record<string, unknown>) => post<DatosInventario>(`/inventario/llantas/${id}/montar`, d),
  /** Desmonta una llanta (queda disponible o de baja). */
  desmontar: (id: number, d: Record<string, unknown>) => post<DatosInventario>(`/inventario/llantas/${id}/desmontar`, d),
  /** Da de baja una llanta disponible. */
  baja: (id: number, d: Record<string, unknown>) => post<DatosInventario>(`/inventario/llantas/${id}/baja`, d),
  /** Usa repuestos de un lote en un vehiculo. */
  usar: (d: Record<string, unknown>) => post<DatosInventario>("/inventario/salidas", d),
  /** Anula una salida (el repuesto vuelve al lote). */
  anularSalida: (id: number) => post<DatosInventario>(`/inventario/salidas/${id}/anular`, {}),
};

/** Perfiles de los vehiculos. */
export const apiVehiculos = {
  /** Todos los vehiculos de los socios y la flota propia. */
  perfiles: () => get<PerfilVehiculo[]>("/catalogo/perfiles-vehiculos"),
  /** El perfil de un vehiculo (con sus ultimos 10 viajes). */
  perfil: (placa: string) => get<PerfilVehiculo>(`/catalogo/perfiles-vehiculos/${encodeURIComponent(placa)}`),
};

// ---------- Gastos, prorrateo y creditos (backend/src/gastos.ts) ----------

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

// ---------- Empleados y nomina (backend/src/nomina.ts) ----------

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

// ---------- Utilidades: cascada, fondos, reparto, empresa y socios (backend/src/utilidades.ts) ----------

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

// ---------- Conductores: fletes conductor, cuentas de viaje, prestamos y liquidacion ----------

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

// ---------- Cuentas por pagar ----------

/** Concepto de retencion (compras, servicios, honorarios...). */
export interface ConceptoRetencion {
  id: number;
  nombre: string;
  /** Retefuente en porcentaje (2.5 = 2,5 %). */
  tarifaRetefuente: number;
  /** Subtotal (sin IVA) desde el que se retiene la fuente y el IVA. */
  baseMinima: number;
  /** ReteIVA en porcentaje del IVA (15). */
  tarifaReteIva: number;
  aplicaReteIva: boolean;
  /** ReteICA por mil. */
  tarifaReteIca: number;
  baseMinimaIca: number;
  activo: boolean;
}

/** Proveedor con lo que se le debe. */
export interface Proveedor {
  id: number;
  nit: string;
  nombre: string;
  responsableIva: boolean;
  autorretenedor: boolean;
  aplicaReteIca: boolean;
  conceptoId: number | null;
  diasCredito: number;
  contacto: string | null;
  telefono: string | null;
  correo: string | null;
  activo: boolean;
  facturasPendientes: number;
  saldo: number;
}

/** Forma de un pago (sin datos bancarios). */
export type FormaPago = "TRANSFERENCIA" | "EFECTIVO" | "CHEQUE" | "OTRO";
/** Estado de una factura de proveedor. */
export type EstadoFacturaProveedor = "ANULADA" | "PAGADA" | "VENCIDA" | "PARCIAL" | "PENDIENTE";
/** Tramo de edad de la deuda. */
export type EdadDeuda = "POR_VENCER" | "D1_30" | "D31_60" | "D61_90" | "MAS_90";

/** Factura de proveedor con su saldo, estado y pagos. */
export interface FacturaProveedor {
  id: number;
  empresa: EmpresaGasto;
  proveedorId: number;
  proveedor: string;
  nit: string;
  numero: string;
  fecha: string;
  vencimiento: string;
  conceptoId: number | null;
  concepto: string | null;
  subtotal: number;
  iva: number;
  /** Subtotal + IVA: lo que va al gasto. */
  total: number;
  retefuente: number;
  reteiva: number;
  reteica: number;
  retencionesManual: boolean;
  /** Total menos retenciones: lo que se le paga al proveedor. */
  neto: number;
  pagado: number;
  saldo: number;
  estado: EstadoFacturaProveedor;
  edad: EdadDeuda;
  /** Dias de vencida (negativo: faltan para vencer). */
  diasVencida: number;
  descripcion: string;
  gastoId: number | null;
  soporteUrl: string | null;
  anulada: boolean;
  /** De contado (se pago al registrarla) o a credito. */
  contado: boolean;
  creadoPor: string | null;
  creadoEn: string;
  pagos: Array<{ pagoId: number; fecha: string; forma: FormaPago; referencia: string | null; valor: number }>;
  /** Su gasto: categoria, a quien se reparte y como se causa (para editar la factura). */
  gasto: {
    categoria: string;
    destinos: DestinoGasto[];
    forma: "UNICO" | "DIFERIDO";
    causaDesde: string;
    causaCuotas: number;
    periodicidad: Periodicidad;
  } | null;
}

/** Pago a un proveedor y las facturas que abono. */
export interface PagoProveedor {
  id: number;
  empresa: EmpresaGasto;
  proveedorId: number;
  proveedor: string;
  fecha: string;
  forma: FormaPago;
  referencia: string | null;
  valor: number;
  nota: string | null;
  anulado: boolean;
  creadoPor: string | null;
  facturas: Array<{ facturaId: number; numero: string; valor: number }>;
}

/** Lo que se envia para registrar o cambiar una factura de proveedor (con los datos de su gasto). */
export interface DatosFacturaProveedor {
  empresa: EmpresaGasto;
  proveedorId: number;
  numero: string;
  fecha: string;
  vencimiento: string;
  conceptoId: number | null;
  subtotal: number;
  iva: number;
  retencionesManual: boolean;
  retefuente: number;
  reteiva: number;
  reteica: number;
  descripcion: string;
  categoria: string;
  destinos: DestinoGasto[];
  forma: "UNICO" | "DIFERIDO";
  causaDesde?: string;
  causaCuotas?: number;
  periodicidad?: Periodicidad;
  soporteUrl: string | null;
  /** De contado: se registra pagada en el mismo paso. */
  pagoContado?: { fecha: string; forma: FormaPago; referencia: string | null } | null;
  /** El gasto manual del libro que esta factura reemplaza (se anula al guardarla). */
  reemplazaGastoId?: number | null;
}

/** Lo que se envia para registrar un pago. */
export interface DatosPagoProveedor {
  empresa: EmpresaGasto;
  proveedorId: number;
  fecha: string;
  forma: FormaPago;
  referencia: string | null;
  nota: string | null;
  aplicaciones: Array<{ facturaId: number; valor: number }>;
}

/** Cuentas por pagar: proveedores, conceptos de retencion, facturas y pagos. */
export const apiCuentasPagar = {
  /** Conceptos de retencion y proveedores. */
  opciones: () => get<{ conceptos: ConceptoRetencion[]; proveedores: Proveedor[] }>("/cuentas-pagar/opciones"),
  /** Facturas de proveedor con saldo y pagos. */
  facturas: () => get<FacturaProveedor[]>("/cuentas-pagar/facturas"),
  /** Registra una factura y su gasto. */
  crearFactura: (d: DatosFacturaProveedor) => post<FacturaProveedor>("/cuentas-pagar/facturas", d),
  /** Cambia la factura y su gasto. */
  actualizarFactura: (id: number, d: DatosFacturaProveedor) => put<FacturaProveedor>(`/cuentas-pagar/facturas/${id}`, d),
  /** Anula una factura sin pagos y su gasto. */
  anularFactura: (id: number) => del<{ ok: true }>(`/cuentas-pagar/facturas/${id}`),
  /** Elimina la factura del todo, con su gasto y sus pagos (su mes debe estar abierto). */
  eliminarFactura: (id: number) => del<{ ok: true }>(`/cuentas-pagar/facturas/${id}/eliminar`),
  /** Pagos a proveedores. */
  pagos: () => get<PagoProveedor[]>("/cuentas-pagar/pagos"),
  /** Registra un pago (abona a las facturas que se digan). */
  registrarPago: (d: DatosPagoProveedor) => post<PagoProveedor>("/cuentas-pagar/pagos", d),
  /** Corrige un pago: fecha, forma, referencia, nota y a que facturas abona (empresa y proveedor no cambian). */
  actualizarPago: (id: number, d: DatosPagoProveedor) => put<PagoProveedor>(`/cuentas-pagar/pagos/${id}`, d),
  /** Anula un pago: sus facturas vuelven a quedar con saldo. */
  anularPago: (id: number) => del<{ ok: true }>(`/cuentas-pagar/pagos/${id}`),
  /** Crea o cambia un proveedor. */
  guardarProveedor: (d: Partial<Proveedor>, id?: number) =>
    id ? put<Proveedor>(`/cuentas-pagar/proveedores/${id}`, d) : post<Proveedor>("/cuentas-pagar/proveedores", d),
  /** Crea o cambia un concepto de retencion. */
  guardarConcepto: (d: Partial<ConceptoRetencion>, id?: number) =>
    id ? put<ConceptoRetencion>(`/cuentas-pagar/conceptos/${id}`, d) : post<ConceptoRetencion>("/cuentas-pagar/conceptos", d),
};
