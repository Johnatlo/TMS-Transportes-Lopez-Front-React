/**
 * Pantalla Despachar: asistente para expedir un viaje (remesas y manifiesto)
 * en el RNDC, y para corregir y reintentar un viaje fallido.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ESTADOS_REINTENTABLES } from "../../componentes/ReintentarViaje";
import { DocumentosViaje } from "../../componentes/DocumentosViaje";
import ContratoPropietario from "../../componentes/ContratoPropietario";
import { api, apiOrdenesCarga, radicadoDuplicado } from "../../api/cliente";
import type { OrdenCarga } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { useMunicipios } from "../../ganchos/useMunicipios";
import { Avisos, Cargando } from "../../componentes/Estado";
import ComboBuscable from "../../componentes/ComboBuscable";
import Modal from "../../componentes/Modal";
import AccesoGps from "../../componentes/AccesoGps";
import UbicacionGps from "../../componentes/UbicacionGps";
import type { PlantillaViaje, Via, Viaje, ViajeRemesa } from "../../api/tipos";
import { aInputLocal, moneda } from "../../formato";
import { confirmar } from "../../componentes/Confirmar";

/** Viaje que ya se guardo (y fallo en el RNDC), con lo que trae la respuesta de error. */
type ViajeEnCurso = Viaje & { remesas?: ViajeRemesa[] };

/** Tope del RNDC para este sistema. */
const MAX_REMESAS = 5;

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * Consecutivo de cada remesa a partir del numero base del viaje.
 *
 * Convencion de la empresa: la primera remesa lleva el numero tal cual (el
 * mismo del manifiesto) y las siguientes agregan una letra. Es la misma regla
 * que aplica el backend; aqui esta solo para mostrar la vista previa.
 */
function consecutivoRemesa(base: string, orden: number): string {
  return orden === 1 ? base : `${base}${LETRAS[orden - 2] ?? "?"}`;
}

const PASOS = ["Vehiculo y conductor", "Cargas", "Valores"];

/** Una carga del viaje: un cliente o una parada. */
interface FilaRemesa {
  plantillaId: number | null;
  fechaHoraCargue: string;
  fechaHoraDescargue: string;
  pesoReal: number | null;
  cantidadReal: number | null;
  ordenServicioGenerador: string;
  valorFleteRemesa: number | null;
  /**
   * Tiempos pactados de cargue y descargue: salen de la plantilla al elegirla
   * y se pueden cambiar (cuando cargan o descargan mas rapido).
   */
  horasPactoCargue: number | null;
  minutosPactoCargue: number | null;
  horasPactoDescargue: number | null;
  minutosPactoDescargue: number | null;
  /**
   * Si el usuario ya toco el descargue, deja de seguir al cargue. Sin esto,
   * corregir la hora del cargue le borraria un descargue puesto a mano.
   */
  descargueEditado: boolean;
  /**
   * Remesa del complete de Cartones America (lo que le falta al viaje para 32
   * t): no cuenta como cliente para el reconocido de 4 clientes.
   */
  esComplete: boolean;
}

/** NIT de Cartones America (sin digito de verificacion): los viajes que cargan alla pueden llevar complete. */
const NIT_CARTONES_AMERICA = "860026759";

/** Tiempos pactados de una plantilla, para precargarlos en la carga (vacios si no hay plantilla). */
function tiemposDePlantilla(
  p: Pick<PlantillaViaje, "horasPactoCargue" | "minutosPactoCargue" | "horasPactoDescargue" | "minutosPactoDescargue"> | undefined,
): Pick<FilaRemesa, "horasPactoCargue" | "minutosPactoCargue" | "horasPactoDescargue" | "minutosPactoDescargue"> {
  return {
    horasPactoCargue: p?.horasPactoCargue ?? null,
    minutosPactoCargue: p?.minutosPactoCargue ?? null,
    horasPactoDescargue: p?.horasPactoDescargue ?? null,
    minutosPactoDescargue: p?.minutosPactoDescargue ?? null,
  };
}

/**
 * Los tiempos que se mandan: solo los que se cambiaron frente a la plantilla
 * (los demas van vacios y el servidor usa los de la plantilla).
 */
function tiemposCambiados(
  r: FilaRemesa,
  p: Pick<PlantillaViaje, "horasPactoCargue" | "minutosPactoCargue" | "horasPactoDescargue" | "minutosPactoDescargue"> | undefined,
): Partial<Record<"horasPactoCargue" | "minutosPactoCargue" | "horasPactoDescargue" | "minutosPactoDescargue", number>> {
  const claves = ["horasPactoCargue", "minutosPactoCargue", "horasPactoDescargue", "minutosPactoDescargue"] as const;
  if (!p || claves.every((k) => r[k] === null || r[k] === p[k])) return {};
  // Si se cambio alguno, van los cuatro (los vacios toman el de la plantilla).
  return Object.fromEntries(claves.map((k) => [k, r[k] ?? p[k]]));
}

/** Hoy, a la siguiente hora en punto. Es la cita de cargue mas frecuente. */
function proximaHoraEnPunto(): Date {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d;
}

/** Carga nueva vacia: cargue en la proxima hora en punto y descargue un dia despues. */
function filaVacia(): FilaRemesa {
  const cargue = proximaHoraEnPunto();
  const descargue = new Date(cargue);
  descargue.setDate(descargue.getDate() + 1);
  return {
    plantillaId: null,
    fechaHoraCargue: aInputLocal(cargue),
    fechaHoraDescargue: aInputLocal(descargue),
    pesoReal: null,
    cantidadReal: null,
    ordenServicioGenerador: "",
    valorFleteRemesa: null,
    horasPactoCargue: null,
    minutosPactoCargue: null,
    horasPactoDescargue: null,
    minutosPactoDescargue: null,
    descargueEditado: false,
    esComplete: false,
  };
}

/**
 * Pantalla Despachar: asistente de tres pasos para expedir un viaje.
 *
 * 1. Vehiculo y conductor (con el remolque y conductor habituales sugeridos),
 *    o desde una orden de carga pendiente (llena vehiculo, conductor,
 *    remolque, carga y cita; al expedir se junta con el viaje y con el
 *    preoperacional que el conductor ya lleno). ?orden=N la deja elegida.
 * 2. Cargas: una o varias remesas, cada una desde una plantilla, con citas y peso.
 * 3. Valores: flete, anticipo y via con su piso SICETAC.
 * Al enviar, el backend expide las remesas y el manifiesto en el RNDC y la
 * pantalla muestra los documentos. Si se abre con ?viaje=N, carga un viaje
 * fallido completo para corregirlo y reintentarlo.
 */
export default function Despacho({ alCerrar }: { alCerrar?: () => void } = {}) {
  const plantillas = useDatos(() => api.getPlantillas(), []);
  const vehiculos = useDatos(() => api.getVehiculos(), []);
  const conductores = useDatos(() => api.getConductores(), []);
  const remolques = useDatos(() => api.getRemolques(), []);
  const empresasMonitoreo = useDatos(() => api.getEmpresasMonitoreo(), []);
  const ordenesPendientes = useDatos(() => apiOrdenesCarga.pendientes(), []);

  const [paso, setPaso] = useState(0);
  /** Orden de carga de la que sale este despacho (se manda al expedir). */
  const [ordenCargaId, setOrdenCargaId] = useState<number | null>(null);

  const [vehiculoId, setVehiculoId] = useState<number | null>(null);
  const [conductorId, setConductorId] = useState<number | null>(null);
  const [conductor2Id, setConductor2Id] = useState<number | null>(null);
  const [remolqueId, setRemolqueId] = useState<number | null>(null);
  /**
   * Remolque y conductor se sugieren segun el vehiculo. Se guarda el "porque"
   * de la sugerencia; si el despachador los cambia a mano pasa a null y ya no
   * se vuelven a pisar al cambiar de vehiculo.
   */
  const [porqueRemolque, setPorqueRemolque] = useState<string | null>(null);
  const [porqueConductor, setPorqueConductor] = useState<string | null>(null);
  // El mas usado del vehiculo cuando es distinto del configurado en Flota: solo se sugiere.
  const [otroRemolque, setOtroRemolque] = useState<{
    id: number;
    origen: string;
  } | null>(null);
  const [otroConductor, setOtroConductor] = useState<{
    id: number;
    origen: string;
  } | null>(null);
  const [remolqueManual, setRemolqueManual] = useState(false);
  const [conductorManual, setConductorManual] = useState(false);
  /** Empresa de monitoreo del viaje (se elige por id, se envia el NIT). */
  const [monitoreoId, setMonitoreoId] = useState<number | null>(null);
  const [monitoreoEditado, setMonitoreoEditado] = useState(false);
  /** Numero base del viaje: manifiesto y remesas salen de aqui. */
  const [consecutivoBase, setConsecutivoBase] = useState("");

  const [remesas, setRemesas] = useState<FilaRemesa[]>([filaVacia()]);

  const [valorFleteReal, setValorFleteReal] = useState<number | null>(null);
  const [fleteEditado, setFleteEditado] = useState(false);
  const [retencionFopat, setRetencionFopat] = useState<number | null>(null);
  const [fopatEditado, setFopatEditado] = useState(false);
  const [valorAnticipo, setValorAnticipo] = useState<number | null>(null);
  // Por defecto el saldo se paga 30 dias calendario despues del despacho.
  // Es editable. Se calcula una sola vez al abrir (funcion en useState).
  const [fechaPagoSaldo, setFechaPagoSaldo] = useState(() => diasDesdeHoy(30));
  const [viajesDia, setViajesDia] = useState<number | null>(null);

  const [codVia, setCodVia] = useState<string | null>(null);
  const [vias, setVias] = useState<Via[]>([]);
  const [cargandoVias, setCargandoVias] = useState(false);
  const [periodoSicetac, setPeriodoSicetac] = useState<string | null>(null);
  const [viasDesdeCache, setViasDesdeCache] = useState(false);

  const [mostrarVacios, setMostrarVacios] = useState(false);
  const [vacio1Origen, setVacio1Origen] = useState("");
  const [vacio1Destino, setVacio1Destino] = useState("");
  const [vacio1Valor, setVacio1Valor] = useState<number | null>(null);
  const [vacio2Origen, setVacio2Origen] = useState("");
  const [vacio2Destino, setVacio2Destino] = useState("");
  const [vacio2Valor, setVacio2Valor] = useState<number | null>(null);

  // Se sugiere el siguiente numero libre al abrir. Es editable: cuando se
  // anula un documento hay que poder saltar o retomar la numeracion.
  useEffect(() => {
    api
      .getSiguienteConsecutivo()
      .then((r) => setConsecutivoBase((actual) => actual || r.base))
      .catch(() => undefined);
  }, []);

  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<{
    tipo: "success" | "danger";
    texto: string;
  } | null>(null);
  /** Viaje recien expedido: se muestran sus documentos para imprimir. */
  const [viajeExpedido, setViajeExpedido] = useState<Viaje | null>(null);
  /**
   * Viaje guardado cuyo envio al RNDC fallo. Mientras exista, el boton reintenta
   * ESE viaje en vez de crear otro: asi no se repite el numero ni se reenvian
   * las remesas que el RNDC ya creo.
   */
  const [viajeEnCurso, setViajeEnCurso] = useState<ViajeEnCurso | null>(null);
  const remesasEnCurso = (viajeEnCurso?.remesas ?? []).filter((r) => r.estado !== "ANULADA").sort((a, b) => a.orden - b.orden);
  /** La carga i ya existe en el RNDC: no se puede cambiar. */
  const cargaCreada = (i: number) => remesasEnCurso[i]?.estado === "CREADA";
  const hayCargasCreadas = remesasEnCurso.some((r) => r.estado === "CREADA");
  const [avisos, setAvisos] = useState<string[]>([]);

  /**
   * Viaje fallido abierto desde Viajes (/despacho?viaje=N): se carga completo en
   * este formulario para corregir CUALQUIER dato y reintentarlo.
   */
  const [parametros, setParametros] = useSearchParams();
  const viajeParaEditar = Number(parametros.get("viaje")) || null;
  const [cargandoViaje, setCargandoViaje] = useState(false);
  /**
   * Via guardada en el viaje cargado. Al consultar las vias de la ruta se
   * respeta esta en vez de preseleccionar la estandar (una sola vez).
   */
  const codViaCargadaRef = useRef<string | null>(null);

  const listaPlantillas = plantillas.datos ?? [];
  const listaVehiculos = (vehiculos.datos ?? []).filter((v) => v.activo);
  const listaConductores = (conductores.datos ?? []).filter((c) => c.activo);
  const listaRemolques = (remolques.datos ?? []).filter((r) => r.activo);
  const listaMonitoreo = empresasMonitoreo.datos ?? [];
  const nitMonitoreo = listaMonitoreo.find((e) => e.id === monitoreoId)?.nit ?? null;
  const vehiculoElegido = listaVehiculos.find((v) => v.id === vehiculoId) ?? null;
  /** La orden elegida y, si no se eligio, la pendiente del vehiculo elegido (para ofrecerla). */
  const ordenElegida = (ordenesPendientes.datos ?? []).find((o) => o.id === ordenCargaId) ?? null;
  const ordenDelVehiculo =
    !ordenCargaId && vehiculoId ? ((ordenesPendientes.datos ?? []).find((o) => o.vehiculoId === vehiculoId && !o.vencida) ?? null) : null;
  // Con una orden sin carga definida, primero las plantillas que cargan en su lugar.
  const plantillasParaCargas = ordenElegida
    ? [...listaPlantillas].sort((a, b) => Number(b.remitenteId === ordenElegida.remitenteId) - Number(a.remitenteId === ordenElegida.remitenteId))
    : listaPlantillas;

  const plantillaDe = (fila: FilaRemesa): PlantillaViaje | null => listaPlantillas.find((p) => p.id === fila.plantillaId) ?? null;

  /** La primera carga define la ruta y los terminos del manifiesto. */
  const plantillaPrincipal = plantillaDe(remesas[0]);
  const esMultiparada = remesas.length > 1;
  // Viaje que carga en Cartones America: cada carga puede ser el complete a 32 t.
  const cargaCartonesAmerica = remesas.some((r) =>
    String(listaPlantillas.find((p) => p.id === r.plantillaId)?.remitente?.nit ?? "").startsWith(NIT_CARTONES_AMERICA),
  );

  /**
   * Ruta del viaje: el origen de la plantilla de la primera carga y el destino
   * de la plantilla de la ultima (en multiparada el viaje termina donde
   * descarga el ultimo cliente). Son campos propios de la plantilla, no se
   * deducen de los terceros. Es la misma regla que aplica el backend.
   */
  const plantillaUltima = plantillaDe(remesas[remesas.length - 1]);
  // Sin catalogo DIVIPOLA cargado, los nombres salen de los terceros de las
  // plantillas. useMemo: sin el, el arreglo seria nuevo en cada render y el
  // hook recalcularia la lista cada vez.
  const tercerosDePlantillas = useMemo(
    () => listaPlantillas.flatMap((p) => [p.remitente, p.destinatario]).filter(Boolean),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plantillas.datos],
  );
  const municipios = useMunicipios(tercerosDePlantillas);
  const municipioOrigen = plantillaPrincipal?.municipioOrigen ?? null;
  const municipioDestino = plantillaUltima?.municipioDestino ?? null;

  /**
   * Aviso previo de la regla del Manual 5.2.4: el origen debe ser el cargue de
   * alguna carga y el destino el descargue de alguna. El backend bloquea el
   * envio si no se cumple; aqui se anticipa para que no sea una sorpresa.
   * Con trayecto en vacio el extremo es otro municipio a proposito.
   */
  const avisoRuta = useMemo(() => {
    if (!municipioOrigen || !municipioDestino) return null;
    const cargues = remesas.map((r) => plantillaDe(r)?.remitente?.codMunicipioRndc);
    const descargues = remesas.map((r) => plantillaDe(r)?.destinatario?.codMunicipioRndc);
    const problemas: string[] = [];
    if (!(mostrarVacios && vacio1Origen) && cargues.every(Boolean) && !cargues.includes(municipioOrigen))
      problemas.push(`el origen ${municipioOrigen} no es el municipio de cargue de ninguna carga (${[...new Set(cargues)].join(", ")})`);
    if (!(mostrarVacios && vacio2Destino) && descargues.every(Boolean) && !descargues.includes(municipioDestino))
      problemas.push(`el destino ${municipioDestino} no es el municipio de descargue de ninguna carga (${[...new Set(descargues)].join(", ")})`);
    return problemas.length
      ? `La ruta no calza con las cargas: ${problemas.join("; ")}. Lo mas probable es que el RNDC rechace el manifiesto. Corrige la ruta de la plantilla o registra el trayecto en vacio.`
      : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [municipioOrigen, municipioDestino, remesas, listaPlantillas, mostrarVacios, vacio1Origen, vacio2Destino]);

  const configuracion = listaVehiculos.find((v) => v.id === vehiculoId)?.configuracion ?? null;
  /**
   * Solo los tractocamiones llevan remolque: su configuracion tiene "S"
   * (semirremolque: 3S3, 3S2, 2S3, 2S2). Los rigidos (camion de 3 o 2 ejes,
   * volquetas) van sin remolque. Sin configuracion se pide, por si acaso.
   */
  const llevaRemolque = !configuracion || /S/i.test(configuracion);

  /** Horas pactadas de cargue y descargue (las de la primera carga), que entran en el piso de SICETAC. */
  const primera = remesas[0];
  const horasPactadas = plantillaPrincipal
    ? (primera?.horasPactoCargue ?? plantillaPrincipal.horasPactoCargue) +
      (primera?.minutosPactoCargue ?? plantillaPrincipal.minutosPactoCargue) / 60 +
      (primera?.horasPactoDescargue ?? plantillaPrincipal.horasPactoDescargue) +
      (primera?.minutosPactoDescargue ?? plantillaPrincipal.minutosPactoDescargue) / 60
    : 0;

  // -------------------------------------------------------------------------
  // Cadena de dependencias
  //
  // En Angular esto eran metodos alCambiarX(). Aqui son efectos: cuando cambia
  // el par origen-destino o la configuracion del vehiculo, se vuelven a
  // consultar las vias a SICETAC.
  // -------------------------------------------------------------------------
  useEffect(() => {
    setVias([]);
    setCodVia(null);
    setPeriodoSicetac(null);
    setViasDesdeCache(false);
    if (!municipioOrigen || !municipioDestino || !configuracion) return;

    let cancelado = false;
    setCargandoVias(true);

    api
      .getViasSicetac(municipioOrigen, municipioDestino, configuracion, horasPactadas)
      .then((r) => {
        if (cancelado) return;
        setVias(r.vias ?? []);
        setPeriodoSicetac(r.periodoUsado ?? null);
        setViasDesdeCache(!!r.desdeCache);
        // Si se cargo un viaje, se respeta su via. Si no, la estandar se
        // preselecciona: es la que el RNDC usaria si no se manda CODVIA.
        if (codViaCargadaRef.current) {
          setCodVia(codViaCargadaRef.current);
          codViaCargadaRef.current = null;
          return;
        }
        const estandar = (r.vias ?? []).find((v) => v.esEstandar);
        if (estandar) setCodVia(estandar.codVia);
      })
      .catch((exc: any) => {
        if (cancelado) return;
        setVias(exc?.cuerpo?.vias ?? []);
        setViasDesdeCache(true);
        if (codViaCargadaRef.current) {
          setCodVia(codViaCargadaRef.current);
          codViaCargadaRef.current = null;
        }
      })
      .finally(() => {
        if (!cancelado) setCargandoVias(false);
      });

    return () => {
      cancelado = true;
    };
  }, [municipioOrigen, municipioDestino, configuracion, horasPactadas]);

  const viaSeleccionada = vias.find((v) => v.codVia === codVia) ?? null;

  // El proveedor de GPS depende del vehiculo: al cambiarlo se precarga el suyo.
  // Si el despachador ya eligio otro a mano, se respeta.
  useEffect(() => {
    if (monitoreoEditado) return;
    const nitDefecto = vehiculoElegido?.nitMonitoreoFlota;
    const emf = listaMonitoreo.find((e) => e.nit === nitDefecto);
    setMonitoreoId(emf?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehiculoId, empresasMonitoreo.datos]);

  // Al elegir el vehiculo se sugieren su remolque y su conductor habituales.
  // La bandera `vigente` descarta respuestas viejas: si se cambia rapido de
  // vehiculo, la respuesta del anterior puede llegar despues que la nueva.
  useEffect(() => {
    if (!vehiculoId) return;
    let vigente = true;
    api
      .getSugerencias(vehiculoId)
      .then((s) => {
        if (!vigente) return;
        setOtroRemolque(s.masUsado?.remolque ?? null);
        setOtroConductor(s.masUsado?.conductor ?? null);
        if (!remolqueManual) {
          setRemolqueId(s.remolque?.id ?? null);
          setPorqueRemolque(s.remolque?.origen ?? null);
        }
        if (!conductorManual) {
          setConductorId(s.conductor?.id ?? null);
          setPorqueConductor(s.conductor?.origen ?? null);
        }
      })
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
    // Solo al cambiar de vehiculo: las banderas manuales se leen en el momento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehiculoId]);

  // Al elegir la plantilla de la primera carga se trae su tarifa, salvo que ya
  // se haya escrito un valor a mano.
  const plantillaPrincipalId = remesas[0]?.plantillaId ?? null;
  useEffect(() => {
    if (fleteEditado) return;
    const base = listaPlantillas.find((p) => p.id === plantillaPrincipalId)?.valorFleteBase;
    if (base) setValorFleteReal(base);
    // listaPlantillas no va como dependencia a proposito: solo interesa
    // reaccionar al cambio de plantilla, no a que termine de cargar la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantillaPrincipalId, fleteEditado]);

  // Si la via trae su minimo de SICETAC, se precarga como flete cuando aun no
  // hay uno escrito: es el piso por debajo del cual el RNDC rechaza.
  useEffect(() => {
    if (fleteEditado || valorFleteReal) return;
    if (viaSeleccionada?.valorSicetac) setValorFleteReal(viaSeleccionada.valorSicetac);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viaSeleccionada?.codVia]);

  const fleteEfectivo = valorFleteReal ?? plantillaPrincipal?.valorFleteBase ?? 0;
  const fopatCalculado = Math.round(fleteEfectivo * 0.001);

  // El FOPAT sigue al flete mientras no se haya ajustado a mano.
  // Este efecto NO puede depender de retencionFopat o entraria en bucle.
  const fopatEditadoRef = useRef(fopatEditado);
  fopatEditadoRef.current = fopatEditado;
  useEffect(() => {
    if (fopatEditadoRef.current) return;
    setRetencionFopat(Math.round(fleteEfectivo * 0.001));
  }, [fleteEfectivo]);

  // -------------------------------------------------------------------------
  // Manipulacion de las cargas
  // -------------------------------------------------------------------------

  /** Reemplaza una fila: nunca se muta el arreglo, o React no redibuja. */
  function actualizarFila(indice: number, cambios: Partial<FilaRemesa>) {
    setRemesas(remesas.map((r, i) => (i === indice ? { ...r, ...cambios } : r)));
  }

  function alCambiarCargue(indice: number, valor: string) {
    const fila = remesas[indice];
    const cambios: Partial<FilaRemesa> = { fechaHoraCargue: valor };
    // El descargue sigue al cargue conservando la duracion, salvo que ya se
    // haya ajustado a mano.
    if (!fila.descargueEditado && valor) {
      const cargue = new Date(valor);
      if (!isNaN(cargue.getTime())) {
        const descargue = new Date(cargue);
        descargue.setDate(descargue.getDate() + 1);
        cambios.fechaHoraDescargue = aInputLocal(descargue);
      }
    }
    actualizarFila(indice, cambios);
  }

  function agregarRemesa() {
    if (remesas.length >= MAX_REMESAS) return;
    const ultima = remesas[remesas.length - 1];
    setRemesas([
      ...remesas,
      {
        ...filaVacia(),
        // Las paradas suelen ser el mismo dia: se arrastran las fechas.
        fechaHoraCargue: ultima.fechaHoraCargue,
        fechaHoraDescargue: ultima.fechaHoraDescargue,
        descargueEditado: ultima.descargueEditado,
      },
    ]);
  }

  function quitarRemesa(indice: number) {
    if (remesas.length <= 1) return;
    setRemesas(remesas.filter((_, i) => i !== indice));
  }

  // -------------------------------------------------------------------------
  // Avisos calculados
  // -------------------------------------------------------------------------

  const pesoTotal = remesas.reduce((t, r) => t + (r.pesoReal ?? 0), 0);
  const pideViajesDia = plantillaPrincipal?.tipoManifiesto === "D";

  const avisoTipoManifiesto = useMemo(() => {
    const tipo = plantillaPrincipal?.tipoManifiesto;
    if (!tipo) return null;
    if (esMultiparada && tipo === "G")
      return "Este viaje lleva varias cargas pero la plantilla es de tipo General. Si el vehiculo hace paradas intermedias, el tipo correcto es Multiparada.";
    if (!esMultiparada && tipo === "M") return "La plantilla es Multiparada, que exige mas de una carga. Agrega otra o usa una plantilla de tipo General.";
    return null;
  }, [plantillaPrincipal?.tipoManifiesto, esMultiparada]);

  const avisoFopat = useMemo(() => {
    if (retencionFopat === null) return null;
    if (retencionFopat === fopatCalculado) return null;
    if (retencionFopat === 0) return "FOPAT en cero: solo es correcto si el vehiculo no supera las 10,5 toneladas.";
    return `El RNDC exige exactamente ${moneda(fopatCalculado)} (0,1% del flete). Con otro valor rechaza el manifiesto.`;
  }, [retencionFopat, fopatCalculado]);

  const avisoPisoSicetac = useMemo(() => {
    if (!viaSeleccionada?.valorSicetac) return null;
    // Flete 0 = flota propia: SICETAC no aplica.
    if (fleteEfectivo === 0 || fleteEfectivo >= viaSeleccionada.valorSicetac) return null;
    return `El flete esta por debajo del minimo de SICETAC para esta via (${moneda(viaSeleccionada.valorSicetac)}). El RNDC rechaza manifiestos por debajo del piso.`;
  }, [viaSeleccionada, fleteEfectivo]);

  function pideCantidadComercial(fila: FilaRemesa): boolean {
    const u = plantillaDe(fila)?.unidadMedidaProducto;
    return !!u && u !== "KGM";
  }

  function etiquetaCantidad(fila: FilaRemesa): string {
    const unidades: Record<string, string> = {
      GLL: "galones",
      MTQ: "metros cubicos",
      CMQ: "centimetros cubicos",
      LTR: "litros",
      MLT: "mililitros",
      BLL: "barriles",
      UN: "unidades",
    };
    const u = plantillaDe(fila)?.unidadMedidaProducto ?? "";
    return `Cantidad comercial (${unidades[u] ?? u})`;
  }

  // -------------------------------------------------------------------------
  // Envio
  // -------------------------------------------------------------------------

  async function generarManifiesto() {
    if (!vehiculoId || !conductorId || (llevaRemolque && !remolqueId)) {
      setMensaje({
        tipo: "danger",
        texto: llevaRemolque ? "Completa vehiculo, conductor y remolque." : "Completa vehiculo y conductor.",
      });
      return;
    }
    // El RNDC lo exige (error MAN067): todo manifiesto debe decir que empresa
    // de monitoreo reporta los tiempos del viaje.
    if (!nitMonitoreo) {
      setMensaje({
        tipo: "danger",
        texto: "Elige la empresa de monitoreo de flota. El RNDC la exige en todo manifiesto.",
      });
      return;
    }
    for (let i = 0; i < remesas.length; i++) {
      const r = remesas[i];
      if (!r.plantillaId) {
        setMensaje({
          tipo: "danger",
          texto: `La carga ${i + 1} no tiene plantilla.`,
        });
        return;
      }
      if (!r.fechaHoraCargue || !r.fechaHoraDescargue) {
        setMensaje({
          tipo: "danger",
          texto: `La carga ${i + 1} necesita cita de cargue y de descargue.`,
        });
        return;
      }
      if (new Date(r.fechaHoraDescargue) < new Date(r.fechaHoraCargue)) {
        setMensaje({
          tipo: "danger",
          texto: `En la carga ${i + 1} el descargue es anterior al cargue.`,
        });
        return;
      }
    }
    if (!consecutivoBase.trim()) {
      setMensaje({
        tipo: "danger",
        texto: "Escribe el numero de remesa y manifiesto.",
      });
      return;
    }
    if (!/^[A-Za-z0-9]+$/.test(consecutivoBase.trim())) {
      setMensaje({
        tipo: "danger",
        texto: "El numero solo puede llevar letras y digitos, sin espacios ni guiones.",
      });
      return;
    }
    // 0 es valido: flota propia (vehiculo a nombre de la empresa) va con valor 0.
    if (valorFleteReal === null && !plantillaPrincipal?.valorFleteBase) {
      setMensaje({
        tipo: "danger",
        texto: "Escribe el valor del flete. La plantilla no tiene tarifa base cargada.",
      });
      return;
    }
    if (pideViajesDia && !viajesDia) {
      setMensaje({
        tipo: "danger",
        texto: "Esta plantilla es de varios viajes en el dia: indica cuantos viajes hara el vehiculo.",
      });
      return;
    }

    setEnviando(true);
    setMensaje(null);
    setAvisos([]);
    setViajeExpedido(null);

    // Datos del manifiesto, iguales para despacho nuevo y para reintento.
    const valores = {
      vehiculoId,
      conductorId,
      remolqueId: llevaRemolque ? remolqueId : null,
      valorFleteReal: fleteEfectivo,
      codVia: codVia ?? undefined,
      nitMonitoreoFlota: nitMonitoreo ?? undefined,
      viajesDia: viajesDia ?? undefined,
    };
    const cargas = remesas.map((r) => ({
      plantillaId: r.plantillaId!,
      fechaHoraCargue: r.fechaHoraCargue,
      fechaHoraDescargue: r.fechaHoraDescargue,
      pesoReal: r.pesoReal ?? undefined,
      cantidadReal: r.cantidadReal ?? undefined,
      ordenServicioGenerador: r.ordenServicioGenerador || undefined,
      valorFleteRemesa: r.valorFleteRemesa ?? undefined,
      esComplete: cargaCartonesAmerica && r.esComplete,
      ...tiemposCambiados(
        r,
        listaPlantillas.find((p) => p.id === r.plantillaId),
      ),
    }));

    try {
      const viaje = viajeEnCurso
        ? // Reintento del viaje ya guardado. Los vacios van como null para que
          // borrar un dato en el formulario tambien lo borre en el viaje.
          await api.reintentarViaje(viajeEnCurso.id, {
            ...valores,
            conductor2Id: conductor2Id ?? null,
            codVia: codVia ?? null,
            consecutivoManifiesto: consecutivoBase.trim(),
            valorAnticipoManifiesto: valorAnticipo ?? 0,
            retencionFopat: retencionFopat ?? null,
            fechaPagoSaldo: fechaPagoSaldo || null,
            vacio1Origen: vacio1Origen || null,
            vacio1Destino: vacio1Destino || null,
            vacio1Valor: vacio1Valor ?? 0,
            vacio2Origen: vacio2Origen || null,
            vacio2Destino: vacio2Destino || null,
            vacio2Valor: vacio2Valor ?? 0,
            remesas: cargas,
          })
        : await api.despachar({
            ordenCargaId,
            vehiculoId,
            conductorId,
            remolqueId: llevaRemolque ? remolqueId : null,
            conductor2Id: conductor2Id ?? undefined,
            plantillaId: remesas[0].plantillaId!,
            consecutivoBase: consecutivoBase.trim(),
            remesas: cargas,
            valorFleteReal: fleteEfectivo,
            valorAnticipoManifiesto: valorAnticipo ?? undefined,
            retencionFopat: retencionFopat ?? undefined,
            codVia: codVia ?? undefined,
            nitMonitoreoFlota: nitMonitoreo ?? undefined,
            fechaPagoSaldo: fechaPagoSaldo || undefined,
            viajesDia: viajesDia ?? undefined,
            vacio1Origen: vacio1Origen || undefined,
            vacio1Destino: vacio1Destino || undefined,
            vacio1Valor: vacio1Valor ?? undefined,
            vacio2Origen: vacio2Origen || undefined,
            vacio2Destino: vacio2Destino || undefined,
            vacio2Valor: vacio2Valor ?? undefined,
          });

      setAvisos(viaje.avisos ? viaje.avisos.split(" | ") : []);
      setViajeEnCurso(null);
      if (viajeParaEditar) setParametros({}, { replace: true });
      // El preoperacional ya no sale solo en la oficina: lo llena el conductor por WhatsApp (ver DocumentosViaje).
      setViajeExpedido(viaje);
      // La orden ya quedo juntada con el viaje: sale de las pendientes.
      setOrdenCargaId(null);
      ordenesPendientes.recargar();
      setMensaje({
        tipo: "success",
        texto: `Manifiesto ${viaje.numeroManifiestoRndc} generado con ${remesas.length} remesa(s).`,
      });
    } catch (exc: any) {
      // Cuando el RNDC rechaza, el backend responde 422 con el viaje adentro.
      const cuerpo = exc?.cuerpo;
      // Si la respuesta trae el viaje, quedo guardado: los siguientes envios lo
      // reintentan a el. Si no lo trae (error antes de guardar), sigue siendo nuevo.
      if (cuerpo?.id) {
        setViajeEnCurso(cuerpo);
        if (cuerpo.consecutivoManifiesto) setConsecutivoBase(cuerpo.consecutivoManifiesto);
      }
      setAvisos(cuerpo?.avisos ? String(cuerpo.avisos).split(" | ") : []);
      setMensaje({
        tipo: "danger",
        texto: cuerpo?.mensajeError ?? exc?.message ?? "Error de comunicacion con el servidor.",
      });
    } finally {
      setEnviando(false);
    }
  }

  /**
   * Pone en el formulario TODOS los datos de un viaje guardado. Todo cuenta
   * como "escrito a mano", para que las sugerencias automaticas (remolque y
   * conductor del vehiculo, tarifa de la plantilla, FOPAT calculado, via
   * estandar, GPS del vehiculo) no pisen lo que el viaje ya tenia.
   */
  function cargarViajeEnFormulario(v: Viaje & { remesas: ViajeRemesa[] }) {
    setRemolqueManual(true);
    setConductorManual(true);
    setMonitoreoEditado(true);
    setFleteEditado(true);
    setPorqueRemolque(null);
    setPorqueConductor(null);

    setVehiculoId(v.vehiculoId);
    setConductorId(v.conductorId);
    setConductor2Id(v.conductor2Id ?? null);
    setRemolqueId(v.remolqueId ?? null);
    setMonitoreoId(listaMonitoreo.find((e) => e.nit === v.nitMonitoreoFlota)?.id ?? null);
    setConsecutivoBase(v.consecutivoManifiesto ?? "");

    const filas = v.remesas.filter((r) => r.estado !== "ANULADA").sort((a, b) => a.orden - b.orden);
    setRemesas(
      filas.map((r) => ({
        plantillaId: r.plantillaId,
        fechaHoraCargue: aInputLocal(new Date(r.fechaHoraCargue)),
        fechaHoraDescargue: aInputLocal(new Date(r.fechaHoraDescargue)),
        pesoReal: r.pesoReal,
        cantidadReal: r.cantidadReal,
        ordenServicioGenerador: r.ordenServicioGenerador ?? "",
        valorFleteRemesa: r.valorFleteRemesa,
        ...tiemposDePlantilla(listaPlantillas.find((p) => p.id === r.plantillaId)),
        ...Object.fromEntries(
          (["horasPactoCargue", "minutosPactoCargue", "horasPactoDescargue", "minutosPactoDescargue"] as const)
            .filter((k) => r[k] !== null && r[k] !== undefined)
            .map((k) => [k, r[k]]),
        ),
        descargueEditado: true,
        esComplete: !!r.esComplete,
      })),
    );

    setValorFleteReal(v.valorFleteReal);
    if (v.retencionFopat !== null && v.retencionFopat !== undefined) {
      setFopatEditado(true);
      setRetencionFopat(v.retencionFopat);
    }
    setValorAnticipo(v.valorAnticipoManifiesto || null);
    setFechaPagoSaldo(v.fechaPagoSaldo ? String(v.fechaPagoSaldo).slice(0, 10) : "");
    setViajesDia(v.viajesDia ?? null);
    codViaCargadaRef.current = v.codVia ?? null;
    setCodVia(v.codVia ?? null);

    setMostrarVacios(!!(v.vacio1Origen || v.vacio2Origen));
    setVacio1Origen(v.vacio1Origen ?? "");
    setVacio1Destino(v.vacio1Destino ?? "");
    setVacio1Valor(v.vacio1Valor || null);
    setVacio2Origen(v.vacio2Origen ?? "");
    setVacio2Destino(v.vacio2Destino ?? "");
    setVacio2Valor(v.vacio2Valor || null);

    setViajeEnCurso(v);
    setViajeExpedido(null);
    setAvisos(v.avisos ? v.avisos.split(" | ") : []);
    setMensaje(v.mensajeError ? { tipo: "danger", texto: v.mensajeError } : null);
    setPaso(0);
  }

  // Se carga cuando ya estan los catalogos: sin ellos no se puede resolver,
  // por ejemplo, la empresa de monitoreo por su NIT.
  const catalogosListos = !!(plantillas.datos && vehiculos.datos && conductores.datos && remolques.datos && empresasMonitoreo.datos);
  useEffect(() => {
    if (!viajeParaEditar || !catalogosListos) return;
    let vigente = true;
    setCargandoViaje(true);
    api
      .getViaje(viajeParaEditar)
      .then((v) => {
        if (!vigente) return;
        if (!ESTADOS_REINTENTABLES.includes(v.estado)) {
          setMensaje({
            tipo: "danger",
            texto: `El viaje #${v.id} esta en estado ${v.estado}: no hay nada que corregir ni reintentar.`,
          });
          return;
        }
        cargarViajeEnFormulario(v);
      })
      .catch((exc: any) => {
        if (vigente)
          setMensaje({
            tipo: "danger",
            texto: exc?.message ?? "No se pudo cargar el viaje.",
          });
      })
      .finally(() => {
        if (vigente) setCargandoViaje(false);
      });
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viajeParaEditar, catalogosListos]);

  /** El RNDC dijo que la remesa ya existe y la persona confirma que es esta. */
  async function usarRemesaExistente(r: ViajeRemesa) {
    const radicado = radicadoDuplicado(r.mensajeError);
    if (
      !(await confirmar(
        `El RNDC dice que la remesa ${r.consecutivoRemesa} ya existe (radicado ${radicado}).\n\n` +
          "Usala SOLO si es esta misma remesa, creada en un intento anterior. Si es otra (por " +
          "ejemplo, expedida desde el portal), cancela y cambia el numero en Valores.",
      ))
    )
      return;
    try {
      const v = await api.usarRemesaExistente(r.id);
      setViajeEnCurso(v);
      setMensaje({
        tipo: "success",
        texto: `${v.mensajeError ?? "Remesa tomada del RNDC."}`,
      });
    } catch (exc: any) {
      setMensaje({
        tipo: "danger",
        texto: exc?.message ?? "No se pudo tomar la remesa.",
      });
    }
  }

  async function usarManifiestoExistente() {
    if (!viajeEnCurso) return;
    const radicado = radicadoDuplicado(viajeEnCurso.errorCrudo);
    if (
      !(await confirmar(
        `El RNDC dice que el manifiesto ${viajeEnCurso.consecutivoManifiesto} ya existe (radicado ${radicado}).\n\n` +
          "Usalo SOLO si es este mismo viaje, expedido en un intento anterior.",
      ))
    )
      return;
    try {
      const v = await api.usarManifiestoExistente(viajeEnCurso.id);
      setViajeEnCurso(null);
      setViajeExpedido(v);
      setMensaje({
        tipo: "success",
        texto: `Manifiesto tomado del RNDC (radicado ${v.numeroManifiestoRndc}).`,
      });
    } catch (exc: any) {
      setMensaje({
        tipo: "danger",
        texto: exc?.message ?? "No se pudo tomar el manifiesto.",
      });
    }
  }

  /** Llena el despacho con una orden de carga: vehiculo, conductor, remolque, la carga y su cita. */
  function usarOrden(o: OrdenCarga) {
    setConductorManual(true);
    setConductorId(o.conductorId);
    setPorqueConductor("orden de carga");
    if (o.remolqueId) {
      setRemolqueManual(true);
      setRemolqueId(o.remolqueId);
      setPorqueRemolque("orden de carga");
    }
    setVehiculoId(o.vehiculoId);
    // La carga solo si la orden ya la trae (a veces el destino se sabe al salir); la cita siempre. Todo se puede cambiar.
    const p = o.plantillaId ? listaPlantillas.find((x) => x.id === o.plantillaId) : undefined;
    // El descargue se pone un dia despues de la cita de cargue de la orden (como en una carga nueva).
    const cargue = o.citaCargue.replace(" ", "T");
    const descargue = new Date(`${cargue}:00`);
    descargue.setDate(descargue.getDate() + 1);
    setRemesas((r) => [
      {
        ...r[0],
        ...(p ? { plantillaId: p.id, ...tiemposDePlantilla(p) } : {}),
        fechaHoraCargue: cargue,
        ...(r[0].descargueEditado ? {} : { fechaHoraDescargue: aInputLocal(descargue) }),
      },
      ...r.slice(1),
    ]);
  }

  // Desde Ordenes de carga: /despacho?orden=N deja esa orden elegida.
  const ordenParam = Number(parametros.get("orden")) || null;
  useEffect(() => {
    const o = ordenParam ? ordenesPendientes.datos?.find((x) => x.id === ordenParam) : undefined;
    if (!o || !plantillas.datos) return;
    setOrdenCargaId(o.id);
    usarOrden(o);
    // Solo cuando llegan la orden y las plantillas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordenParam, ordenesPendientes.datos, plantillas.datos]);

  /** Deja el viaje fallido en RNDC (para reintentarlo o anularlo alla) y arranca uno nuevo. */
  function empezarOtroDespacho() {
    setViajeEnCurso(null);
    if (viajeParaEditar) setParametros({}, { replace: true });
    setMensaje(null);
    api
      .getSiguienteConsecutivo()
      .then((r) => setConsecutivoBase(r.base))
      .catch(() => setConsecutivoBase(""));
  }

  const puedeAvanzar =
    paso === 0
      ? !!(vehiculoId && conductorId && (remolqueId || !llevaRemolque) && monitoreoId)
      : paso === 1
        ? remesas.every((r) => r.plantillaId && r.fechaHoraCargue && r.fechaHoraDescargue)
        : true;

  const cargandoCatalogos = plantillas.cargando || vehiculos.cargando || conductores.cargando || remolques.cargando;

  const contenido = (
    <>
      {mensaje && <div className={`alert ${mensaje.tipo === "success" ? "success" : "danger"}`}>{mensaje.texto}</div>}
      {viajeEnCurso && (
        <div className="alert warning viaje-en-curso">
          <strong>
            Este despacho ya quedo guardado como viaje #{viajeEnCurso.id} ({viajeEnCurso.estado}).
          </strong>{" "}
          Corrige lo que haga falta y vuelve a enviar: se reintenta ESTE mismo viaje, sin repetir el numero ni reenviar lo que ya esta en el RNDC.
          <ul>
            {remesasEnCurso.map((r) => {
              const dup = r.estado !== "CREADA" ? radicadoDuplicado(r.mensajeError) : null;
              return (
                <li key={r.id}>
                  Remesa <strong>{r.consecutivoRemesa}</strong>:{" "}
                  {r.estado === "CREADA" ? (
                    <>creada en el RNDC (radicado {r.numeroRemesaRndc}). No se reenvia ni se puede cambiar.</>
                  ) : dup ? (
                    <>
                      el RNDC dice que YA EXISTE (radicado {dup}).{" "}
                      <button type="button" className="btn-link" onClick={() => usarRemesaExistente(r)}>
                        Es esta misma: usar la que ya existe
                      </button>
                      . Si es otra, cambia el numero en Valores.
                    </>
                  ) : (
                    <>pendiente: se enviara con lo que corrijas.</>
                  )}
                </li>
              );
            })}
            {viajeEnCurso.estado === "MANIFIESTO_ERROR" && radicadoDuplicado(viajeEnCurso.errorCrudo) && (
              <li>
                El RNDC dice que el manifiesto YA EXISTE (radicado {radicadoDuplicado(viajeEnCurso.errorCrudo)}).{" "}
                <button type="button" className="btn-link" onClick={usarManifiestoExistente}>
                  Es este mismo viaje: usar el que ya existe
                </button>
              </li>
            )}
          </ul>
          <div
            style={{
              marginTop: "0.5rem",
              display: "flex",
              gap: "1rem",
              flexWrap: "wrap",
            }}
          >
            <button type="button" className="btn-link" onClick={empezarOtroDespacho}>
              Dejar este viaje en RNDC y empezar otro despacho
            </button>
            {/* RNDC caido y el carro tiene que salir: manifiesto de contingencia (queda con alerta para reintentar). */}
            <button
              type="button"
              className="btn-link"
              onClick={() =>
                window.open(
                  api.urlManifiestoContingencia(viajeEnCurso.id, `No se pudo expedir: ${(viajeEnCurso.mensajeError ?? "error del RNDC").slice(0, 200)}`),
                  "_blank",
                )
              }
            >
              Imprimir manifiesto de contingencia
            </button>
          </div>
          {/* Vehiculo de tercero: el contrato se puede mandar ya, sin esperar al RNDC. */}
          <div className="documentos-viaje" style={{ marginTop: "0.75rem" }}>
            <ContratoPropietario viajeId={viajeEnCurso.id} />
          </div>
        </div>
      )}
      {/* Recien expedido: los documentos que debe llevar el conductor. */}
      {viajeExpedido && (
        <div className="panel panel-body">
          <h3 className="panel-title">Documentos para el conductor</h3>
          <DocumentosViaje viaje={viajeExpedido} />
        </div>
      )}
      <Avisos avisos={avisos} />
      {/* Acceso al GPS del vehiculo en todos los pasos: se planilla con la
          plataforma abierta en otra pestana para ver la hora de salida. */}
      {/* Donde esta ahora segun Satrack (con "Actualizar ahora"), para saber si ya esta en el cargue. */}
      {/* En el paso de las citas va al lado, con el mapa y el recorrido. */}
      {vehiculoId && paso !== 1 && <UbicacionGps vehiculoId={vehiculoId} />}
      {vehiculoId && <AccesoGps vehiculoId={vehiculoId} />}

      {cargandoCatalogos && <Cargando que="catalogos" />}
      {cargandoViaje && <Cargando que={`el viaje #${viajeParaEditar}`} />}

      {/* ---------- PASO 0 ---------- */}
      {!cargandoCatalogos && paso === 0 && (
        <div className="form-section">
          <div>
            <div className="section-title">Vehiculo, remolque y conductor</div>
            <div className="section-desc">El sistema valida SOAT, tecnomecanica y licencia contra la fecha de descargue mas tardia de todas las cargas.</div>
          </div>
          <div>
            {(ordenesPendientes.datos ?? []).length > 0 && !viajeParaEditar && (
              <>
                <label>Orden de carga (opcional)</label>
                <ComboBuscable
                  opciones={ordenesPendientes.datos ?? []}
                  valor={ordenCargaId}
                  alCambiar={(id) => {
                    setOrdenCargaId(id);
                    const o = ordenesPendientes.datos?.find((x) => x.id === id);
                    if (o) usarOrden(o);
                  }}
                  obtenerId={(o) => o.id}
                  obtenerEtiqueta={(o) => `${o.codigo} · ${o.placa} · ${o.conductor} · ${o.cargue.nombre} (${o.citaCargue})`}
                  placeholder="Busca por orden, placa o conductor..."
                />
                <p className="section-desc">
                  {ordenCargaId
                    ? "Vehiculo, conductor, carga y cita vienen de la orden; todo se puede cambiar (otro cliente, destino o peso). Al expedir, el preoperacional que lleno el conductor desde la orden queda como el del viaje."
                    : "Si el viaje sale de una orden de carga, eligela: llena todo y trae el preoperacional que ya hizo el conductor."}
                </p>
              </>
            )}
            <label>Vehiculo</label>
            {ordenDelVehiculo && (
              <div className="alert info" style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
                <span>
                  Este vehiculo tiene la orden de carga <strong>{ordenDelVehiculo.codigo}</strong> ({ordenDelVehiculo.cargue.nombre},{" "}
                  {ordenDelVehiculo.citaCargue}
                  {ordenDelVehiculo.preop ? ", preoperacional listo" : ""}).
                </span>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setOrdenCargaId(ordenDelVehiculo.id);
                    usarOrden(ordenDelVehiculo);
                  }}
                >
                  Usar la orden
                </button>
              </div>
            )}
            <ComboBuscable
              opciones={listaVehiculos}
              valor={vehiculoId}
              alCambiar={setVehiculoId}
              obtenerId={(v) => v.id}
              obtenerEtiqueta={(v) => `${v.placa}${v.configuracion ? ` (${v.configuracion})` : ""}`}
              placeholder="Busca por placa..."
            />

            <label>Empresa de monitoreo (proveedor de GPS)</label>
            <ComboBuscable
              opciones={listaMonitoreo}
              valor={monitoreoId}
              alCambiar={(id) => {
                setMonitoreoEditado(true);
                setMonitoreoId(id);
              }}
              obtenerId={(e) => e.id}
              obtenerEtiqueta={(e) => `${e.nombre} (${e.nit})`}
              placeholder="Busca por nombre o NIT..."
            />
            {vehiculoElegido && !vehiculoElegido.nitMonitoreoFlota && !monitoreoId && (
              <p className="section-desc">
                Este vehiculo no tiene proveedor de GPS por defecto. Eligelo aqui; si siempre es el mismo, asignaselo en Catalogo → Vehiculos para no repetirlo.
              </p>
            )}
            {listaMonitoreo.length === 0 && !empresasMonitoreo.cargando && (
              <p className="section-desc">No hay empresas de monitoreo cargadas. Agregalas en Catalogo → Monitoreo.</p>
            )}

            {!llevaRemolque ? (
              <p className="section-desc">Vehiculo rigido (configuracion {configuracion}): va sin remolque.</p>
            ) : (
              <>
                <label>Remolque (trailer) usado en este viaje</label>
                <ComboBuscable
                  opciones={listaRemolques}
                  valor={remolqueId}
                  alCambiar={(id) => {
                    setRemolqueManual(true);
                    setPorqueRemolque(null);
                    setRemolqueId(id);
                  }}
                  obtenerId={(r) => r.id}
                  obtenerEtiqueta={(r) => r.placa}
                  placeholder="Busca por placa..."
                />
                {porqueRemolque && remolqueId && <p className="section-desc sugerencia">✓ {porqueRemolque}.</p>}
                {otroRemolque && otroRemolque.id !== remolqueId && (
                  <p className="section-desc sugerencia-alterna">
                    Sugerencia: {listaRemolques.find((r) => r.id === otroRemolque.id)?.placa ?? "otro remolque"} ({otroRemolque.origen}).{" "}
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => {
                        setRemolqueManual(true);
                        setRemolqueId(otroRemolque.id);
                        setPorqueRemolque(otroRemolque.origen);
                      }}
                    >
                      Usar este
                    </button>
                  </p>
                )}
              </>
            )}

            <label>Conductor</label>
            <ComboBuscable
              opciones={listaConductores}
              valor={conductorId}
              alCambiar={(id) => {
                setConductorManual(true);
                setPorqueConductor(null);
                setConductorId(id);
              }}
              obtenerId={(c) => c.id}
              obtenerEtiqueta={(c) => `${c.nombre} (${c.cedula})`}
              placeholder="Busca por nombre o cedula..."
            />
            {porqueConductor && conductorId && <p className="section-desc sugerencia">✓ {porqueConductor}.</p>}
            {otroConductor && otroConductor.id !== conductorId && (
              <p className="section-desc sugerencia-alterna">
                Sugerencia: {listaConductores.find((c) => c.id === otroConductor.id)?.nombre ?? "otro conductor"} ({otroConductor.origen}).{" "}
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => {
                    setConductorManual(true);
                    setConductorId(otroConductor.id);
                    setPorqueConductor(otroConductor.origen);
                  }}
                >
                  Usar este
                </button>
              </p>
            )}

            <label>Segundo conductor (opcional)</label>
            <ComboBuscable
              opciones={listaConductores}
              valor={conductor2Id}
              alCambiar={setConductor2Id}
              obtenerId={(c) => c.id}
              obtenerEtiqueta={(c) => `${c.nombre} (${c.cedula})`}
              placeholder="Ninguno — busca por nombre o cedula..."
            />
          </div>
        </div>
      )}

      {/* ---------- PASO 1 ---------- */}
      {/* Las citas se escriben a mano mirando el GPS del carro al lado (si tiene GPS). */}
      {!cargandoCatalogos && paso === 1 && (
        <div className="despacho-con-gps">
          <div className="form-section">
            <div>
              <div className="section-title">Cargas del viaje</div>
              <div className="section-desc">
                Una por cada cliente o parada. Cada una genera su propia remesa, y todas quedan amparadas por un solo manifiesto. Maximo {MAX_REMESAS}.
              </div>
              {esMultiparada && (
                <div className="section-desc" style={{ marginTop: "0.6rem" }}>
                  La primera carga define la ruta y los terminos del manifiesto.
                </div>
              )}
            </div>
            <div>
              {avisoTipoManifiesto && <div className="alert warning">{avisoTipoManifiesto}</div>}

              {hayCargasCreadas && (
                <div className="alert info">
                  Las cargas que ya estan creadas en el RNDC no se pueden cambiar, y no se pueden agregar ni quitar cargas. Si una carga creada tiene un error,
                  anula el viaje desde Viajes y despacha de nuevo.
                </div>
              )}
              {remesas.map((r, i) => (
                <div key={i} className={`bloque-remesa ${cargaCreada(i) ? "bloqueada" : ""}`}>
                  <div className="bloque-remesa-titulo">
                    <strong>
                      Carga {i + 1}
                      {cargaCreada(i) && ` · creada en el RNDC (${remesasEnCurso[i].numeroRemesaRndc})`}
                    </strong>
                    {remesas.length > 1 && !hayCargasCreadas && (
                      <button type="button" className="btn-link" onClick={() => quitarRemesa(i)}>
                        Quitar
                      </button>
                    )}
                  </div>

                  <fieldset disabled={cargaCreada(i)}>
                    <label>Plantilla (cliente y mercancia)</label>
                    <ComboBuscable
                      opciones={plantillasParaCargas}
                      valor={r.plantillaId}
                      alCambiar={(id) =>
                        actualizarFila(i, {
                          plantillaId: id,
                          ...tiemposDePlantilla(listaPlantillas.find((p) => p.id === id)),
                        })
                      }
                      obtenerId={(p) => p.id}
                      obtenerEtiqueta={(p) => p.nombre}
                      placeholder="Busca por nombre de la plantilla..."
                    />

                    {r.plantillaId && (
                      <div className="tiempos-pacto">
                        <div>
                          <label>Tiempo pactado de cargue</label>
                          <span className="estado-abono">
                            <input
                              type="number"
                              min={0}
                              max={99}
                              aria-label="Horas de cargue"
                              value={r.horasPactoCargue ?? ""}
                              onChange={(e) =>
                                actualizarFila(i, {
                                  horasPactoCargue: e.target.value === "" ? null : Number(e.target.value),
                                })
                              }
                            />
                            <span className="dato-sec">h</span>
                            <input
                              type="number"
                              min={0}
                              max={59}
                              aria-label="Minutos de cargue"
                              value={r.minutosPactoCargue ?? ""}
                              onChange={(e) =>
                                actualizarFila(i, {
                                  minutosPactoCargue: e.target.value === "" ? null : Number(e.target.value),
                                })
                              }
                            />
                            <span className="dato-sec">min</span>
                          </span>
                        </div>
                        <div>
                          <label>Tiempo pactado de descargue</label>
                          <span className="estado-abono">
                            <input
                              type="number"
                              min={0}
                              max={99}
                              aria-label="Horas de descargue"
                              value={r.horasPactoDescargue ?? ""}
                              onChange={(e) =>
                                actualizarFila(i, {
                                  horasPactoDescargue: e.target.value === "" ? null : Number(e.target.value),
                                })
                              }
                            />
                            <span className="dato-sec">h</span>
                            <input
                              type="number"
                              min={0}
                              max={59}
                              aria-label="Minutos de descargue"
                              value={r.minutosPactoDescargue ?? ""}
                              onChange={(e) =>
                                actualizarFila(i, {
                                  minutosPactoDescargue: e.target.value === "" ? null : Number(e.target.value),
                                })
                              }
                            />
                            <span className="dato-sec">min</span>
                          </span>
                        </div>
                        <p className="section-desc" style={{ gridColumn: "1 / -1", margin: 0 }}>
                          {(() => {
                            const p = listaPlantillas.find((x) => x.id === r.plantillaId);
                            return p
                              ? `Los de la plantilla: cargue ${p.horasPactoCargue} h ${p.minutosPactoCargue} min, descargue ${p.horasPactoDescargue} h ${p.minutosPactoDescargue} min. Cambialos si esta vez cargan o descargan mas rapido.`
                              : "";
                          })()}
                        </p>
                      </div>
                    )}

                    <label>Cita de cargue</label>
                    <input type="datetime-local" value={r.fechaHoraCargue} onChange={(e) => alCambiarCargue(i, e.target.value)} />

                    <label>Cita de descargue</label>
                    <input
                      type="datetime-local"
                      value={r.fechaHoraDescargue}
                      onChange={(e) =>
                        actualizarFila(i, {
                          fechaHoraDescargue: e.target.value,
                          descargueEditado: true,
                        })
                      }
                    />

                    <label>Peso cargado (kg)</label>
                    <input
                      type="number"
                      value={r.pesoReal ?? ""}
                      onChange={(e) =>
                        actualizarFila(i, {
                          pesoReal: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    />

                    {pideCantidadComercial(r) && (
                      <>
                        <label>{etiquetaCantidad(r)}</label>
                        <input
                          type="number"
                          value={r.cantidadReal ?? ""}
                          onChange={(e) =>
                            actualizarFila(i, {
                              cantidadReal: e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                        />
                      </>
                    )}

                    {cargaCartonesAmerica && (
                      <label className="check-linea" style={{ gridColumn: "1 / -1" }}>
                        <input type="checkbox" checked={r.esComplete} onChange={(e) => actualizarFila(i, { esComplete: e.target.checked })} />
                        ¿Es complete? (lo que le falta al viaje para 32 toneladas: no cuenta como cliente para el reconocido de 4 clientes)
                      </label>
                    )}

                    <label>Orden de servicio del generador (opcional)</label>
                    <input
                      value={r.ordenServicioGenerador}
                      onChange={(e) =>
                        actualizarFila(i, {
                          ordenServicioGenerador: e.target.value,
                        })
                      }
                    />

                    {esMultiparada && (
                      <>
                        <label>Parte del flete de esta carga (opcional)</label>
                        <input
                          type="number"
                          value={r.valorFleteRemesa ?? ""}
                          onChange={(e) =>
                            actualizarFila(i, {
                              valorFleteRemesa: e.target.value === "" ? null : Number(e.target.value),
                            })
                          }
                        />
                        <p className="section-desc">
                          Sirve para repartir la retencion de ICA entre municipios. Si lo dejas vacio, se reparte proporcional al peso.
                        </p>
                      </>
                    )}
                  </fieldset>
                </div>
              ))}

              <button type="button" className="btn-secundario" onClick={agregarRemesa} disabled={remesas.length >= MAX_REMESAS || hayCargasCreadas}>
                + Agregar otra carga
              </button>

              {pesoTotal > 0 && (
                <p className="section-desc" style={{ marginTop: "0.6rem" }}>
                  Peso total del viaje: <strong>{moneda(pesoTotal)} kg</strong>
                </p>
              )}
            </div>
          </div>
          {vehiculoId && <UbicacionGps vehiculoId={vehiculoId} lateral />}
        </div>
      )}

      {/* ---------- PASO 2 ---------- */}
      {!cargandoCatalogos && paso === 2 && (
        <div className="form-section">
          <div>
            <div className="section-title">Valores del manifiesto</div>
            <div className="section-desc">Aplican al viaje completo, no a cada carga.</div>
          </div>
          <div>
            <label>Numero de remesa y manifiesto</label>
            <input value={consecutivoBase} onChange={(e) => setConsecutivoBase(e.target.value)} placeholder="00006692" />
            <p className="section-desc">
              El manifiesto lleva este numero tal cual.
              {esMultiparada ? " Las remesas salen del mismo numero con una letra al final." : " La remesa lleva el mismo numero."} Se sugiere el siguiente
              libre, pero lo puedes cambiar si hubo un documento anulado.
            </p>

            <label>Ruta del viaje</label>
            <div className="alert info" style={{ marginBottom: "0.4rem" }}>
              {municipioOrigen && municipioDestino ? (
                <>
                  <strong>
                    {municipios.nombre(municipioOrigen)} → {municipios.nombre(municipioDestino)}
                  </strong>
                  <div style={{ marginTop: "0.3rem" }}>
                    Origen de la plantilla "{plantillaPrincipal?.nombre}"{esMultiparada ? `, destino de "${plantillaUltima?.nombre}" (ultima carga)` : ""}. Con
                    esta ruta se consultaron las vias y el piso de SICETAC.
                  </div>
                </>
              ) : (
                <>La plantilla no tiene la ruta completa, asi que no se pueden consultar las vias. Completala en Plantillas → Editar.</>
              )}
            </div>
            {avisoRuta && <div className="alert danger">{avisoRuta}</div>}

            {consecutivoBase.trim() && (
              <div className="alert info" style={{ marginBottom: "0.8rem" }}>
                <strong>Quedaria asi:</strong>
                <div style={{ marginTop: "0.3rem" }}>
                  Manifiesto <strong>{consecutivoBase.trim()}</strong>
                </div>
                {remesas.map((_, i) => (
                  <div key={i}>
                    Remesa {i + 1}: <strong>{consecutivoRemesa(consecutivoBase.trim(), i + 1)}</strong>
                  </div>
                ))}
              </div>
            )}

            <label>Via a utilizar</label>
            <select value={codVia ?? ""} onChange={(e) => setCodVia(e.target.value || null)} disabled={vias.length === 0 && !codVia}>
              <option value="">Via estandar de SICETAC (el RNDC la asigna)</option>
              {/* Via guardada en el viaje que SICETAC no devolvio ahora: se muestra
                  igual, para que no parezca que se perdio. */}
              {codVia && !vias.some((v) => v.codVia === codVia) && <option value={codVia}>Via {codVia} (la que tenia el viaje)</option>}
              {vias.map((v) => (
                <option key={v.codVia} value={v.codVia}>
                  {v.esEstandar ? "(estandar) " : ""}
                  {v.descripcion}
                  {v.valorSicetac ? ` — piso ${moneda(v.valorSicetac)}` : ""}
                </option>
              ))}
            </select>

            {cargandoVias && <p className="section-desc">Consultando vias y tarifas en SICETAC...</p>}
            {periodoSicetac && !viasDesdeCache && <p className="section-desc">Valores de SICETAC del periodo {periodoSicetac}.</p>}
            {viasDesdeCache && vias.length > 0 && (
              <div className="alert warning">
                No se pudo consultar SICETAC ahora. Se muestran los ultimos valores consultados, que pueden estar desactualizados.
              </div>
            )}
            {!cargandoVias && vias.length === 0 && municipioOrigen && municipioDestino && (
              <p className="section-desc">
                SICETAC no devolvio vias para {municipios.nombre(municipioOrigen)} → {municipios.nombre(municipioDestino)}. El manifiesto saldra con la via
                estandar que asigne el RNDC.
              </p>
            )}
            {viaSeleccionada?.valorSicetac && (
              <p className="section-desc">
                Piso de esta via: {moneda(viaSeleccionada.valorSicetac)} (movilizacion mas {horasPactadas.toFixed(2)} horas pactadas).
              </p>
            )}
            {avisoPisoSicetac && <div className="alert warning">{avisoPisoSicetac}</div>}

            <label>Valor del flete pactado</label>
            <input
              type="number"
              value={valorFleteReal ?? ""}
              onChange={(e) => {
                setFleteEditado(true);
                setValorFleteReal(e.target.value === "" ? null : Number(e.target.value));
              }}
            />
            {plantillaPrincipal?.valorFleteBase && (
              <p className="section-desc">
                Tarifa de la plantilla: {moneda(plantillaPrincipal.valorFleteBase)}. Puedes cambiarla para este viaje sin afectar la plantilla.
              </p>
            )}

            <label>Retencion FOPAT (0,1% del flete)</label>
            <input
              type="number"
              value={retencionFopat ?? ""}
              onChange={(e) => {
                setFopatEditado(true);
                setRetencionFopat(e.target.value === "" ? null : Number(e.target.value));
              }}
            />
            <p className="section-desc">
              Se calcula solo al escribir el flete. Este es el valor que la empresa le declara a la DIAN el mes siguiente, y queda registrado en el viaje para
              poder cuadrar el pago.
              {fopatEditado && (
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => {
                    setFopatEditado(false);
                    setRetencionFopat(fopatCalculado);
                  }}
                >
                  Volver al calculado ({moneda(fopatCalculado)})
                </button>
              )}
            </p>
            {avisoFopat && <div className="alert warning">{avisoFopat}</div>}

            <label>Valor del anticipo entregado</label>
            <input type="number" value={valorAnticipo ?? ""} onChange={(e) => setValorAnticipo(e.target.value === "" ? null : Number(e.target.value))} />
            <p className="section-desc">No puede superar el neto a pagar, o sea el flete menos las tres retenciones.</p>

            <label>Fecha de pago del saldo</label>
            <input type="date" value={fechaPagoSaldo} onChange={(e) => setFechaPagoSaldo(e.target.value)} />
            <p className="section-desc">
              Por defecto, 30 dias despues del despacho. Si la borras, se toma la fecha del ultimo descargue. El limite es 30 dias habiles despues de la cita de
              descargue.
            </p>

            {pideViajesDia && (
              <>
                <label>Cantidad de viajes en el dia</label>
                <input type="number" value={viajesDia ?? ""} onChange={(e) => setViajesDia(e.target.value === "" ? null : Number(e.target.value))} />
              </>
            )}

            <div style={{ marginTop: "0.8rem" }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  cursor: "pointer",
                }}
              >
                <input type="checkbox" style={{ width: "auto" }} checked={mostrarVacios} onChange={(e) => setMostrarVacios(e.target.checked)} />
                Este viaje tiene trayectos en vacio pactados
              </label>
            </div>

            {mostrarVacios && (
              <div style={{ marginTop: "0.6rem" }}>
                <p className="section-desc">
                  Solo si le pagas al transportador por recorrer un tramo sin carga. Los municipios van con el codigo RNDC de 8 digitos.
                </p>

                <label>Vacio 1 - municipio origen (donde arranca sin carga)</label>
                <input value={vacio1Origen} onChange={(e) => setVacio1Origen(e.target.value)} />
                <label>Vacio 1 - municipio destino (donde carga la primera remesa)</label>
                <input value={vacio1Destino} onChange={(e) => setVacio1Destino(e.target.value)} />
                <label>Vacio 1 - valor pactado</label>
                <input type="number" value={vacio1Valor ?? ""} onChange={(e) => setVacio1Valor(e.target.value === "" ? null : Number(e.target.value))} />

                <label>Vacio 2 - municipio origen (donde descarga la ultima remesa)</label>
                <input value={vacio2Origen} onChange={(e) => setVacio2Origen(e.target.value)} />
                <label>Vacio 2 - municipio destino (donde termina el viaje)</label>
                <input value={vacio2Destino} onChange={(e) => setVacio2Destino(e.target.value)} />
                <label>Vacio 2 - valor pactado</label>
                <input type="number" value={vacio2Valor ?? ""} onChange={(e) => setVacio2Valor(e.target.value === "" ? null : Number(e.target.value))} />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );

  const pie = (
    <>
      {paso > 0 && (
        <button className="btn-secondary" onClick={() => setPaso(paso - 1)}>
          Atras
        </button>
      )}
      {paso < PASOS.length - 1 ? (
        <button className="btn-primary" onClick={() => setPaso(paso + 1)} disabled={!puedeAvanzar}>
          Siguiente
        </button>
      ) : (
        <button className="btn-primary" onClick={generarManifiesto} disabled={enviando}>
          {enviando ? "Enviando al RNDC..." : viajeEnCurso ? `Reintentar viaje #${viajeEnCurso.id}` : "Generar manifiesto"}
        </button>
      )}
    </>
  );

  // Se puede usar como pagina o dentro de una ventana modal.
  if (alCerrar) {
    return (
      <Modal titulo="Nuevo despacho" ancho="wide" pasos={PASOS} pasoActual={paso} alCerrar={alCerrar} pie={pie}>
        {contenido}
      </Modal>
    );
  }

  return (
    <div className="panel">
      <div className="stepper-header">
        {PASOS.map((p, i) => (
          <div key={p} className={i === paso ? "stepper-step active" : i < paso ? "stepper-step done" : "stepper-step"}>
            <span className="dot">{i < paso ? "✓" : i + 1}</span>
            <span>{p}</span>
          </div>
        ))}
      </div>
      {contenido}
      <div className="modal-footer">{pie}</div>
    </div>
  );
}

/** "AAAA-MM-DD" de hoy + n dias, en hora de Colombia (para inputs type="date"). */
function diasDesdeHoy(n: number): string {
  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
  }).format(new Date());
  const [a, m, d] = hoy.split("-").map(Number);
  // Se opera en UTC con el dia de Colombia: sumar dias no se corre por la zona.
  const f = new Date(Date.UTC(a, m - 1, d + n));
  return f.toISOString().slice(0, 10);
}
