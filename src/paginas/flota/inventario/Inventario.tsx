/**
 * Flota propia > Inventario (mantenimiento, fase 2).
 *
 * Lo mas sencillo posible, como lo pidio la gerencia: solo que existe, sin
 * bodegas ni ubicaciones. Cada compra es un lote con quien lo compro (un
 * socio o la empresa); las llantas las numera SOFI (LL-0001) y se montan en
 * una posicion del vehiculo (la misma de la vista desde abajo), y los demas
 * repuestos se descuentan del lote al usarlos en un vehiculo. Los km de cada
 * llanta salen del odometro del GPS.
 *
 * Arreglos (30/12/2026): lo que se le hace a un vehiculo sin repuestos del
 * inventario (cambio de aceite, engrase, alineacion, taller), con la pieza,
 * el km, el costo y quien lo pago. Las ventanas de arreglo, montar llanta y
 * usar repuesto tambien se abren desde la pieza elegida en el perfil del
 * vehiculo (PerfilVehiculo.tsx).
 */
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiInventario } from "../../../api/cliente";
import type {
  Arreglo,
  CompraInventario,
  DatosInventario,
  LlantaInventario,
  MovimientoLlanta,
  SalidaRepuesto,
  TipoArreglo,
  VehiculoInventario,
} from "../../../api/cliente";
import { useDatos } from "../../../ganchos/useDatos";
import CuentasSocios from "./CuentasSocios";
import { Cargando, ErrorCarga } from "../../../componentes/Estado";
import Indicador from "../../../componentes/Indicador";
import Modal from "../../../componentes/Modal";
import TablaDatos, { Pastilla } from "../../../componentes/TablaDatos";
import type { Columna } from "../../../componentes/TablaDatos";
import { esquemaCamion, nombreCorto } from "../vehiculos/esquemaCamion";
import { hoyLocal, posicionesLlanta, TIPOS_ARREGLO } from "./inventarioUtil";
import { fechaCorta, moneda } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

type Vista = "llantas" | "repuestos" | "arreglos" | "compras" | "cuentas";
/** Ventana abierta. */
type Ventana =
  | { tipo: "compra"; compra?: CompraInventario }
  | { tipo: "llanta"; llanta: LlantaInventario }
  | { tipo: "montar"; llanta: LlantaInventario | null; vehiculoId?: number; posicion?: string }
  | { tipo: "usar"; compra: CompraInventario | null }
  | { tipo: "arreglo"; tipoArreglo?: TipoArreglo };

const ESTADO: Record<LlantaInventario["estado"], { texto: string; tono: "ok" | "info" | "neutro" }> = {
  DISPONIBLE: { texto: "Disponible", tono: "ok" },
  MONTADA: { texto: "Montada", tono: "info" },
  BAJA: { texto: "De baja", tono: "neutro" },
};

/** Nombre de una posicion de llanta en un vehiculo ("Llanta 16 (eje 2 del remolque...)"). */
function nombrePosicion(vehiculos: VehiculoInventario[], vehiculoId: number | null, posicion: string | null): string {
  if (!posicion) return "";
  const v = vehiculos.find((x) => x.id === vehiculoId);
  const p = esquemaCamion(v?.configuracion).partes.find((x) => x.id === posicion);
  return p ? nombreCorto(p) : posicion;
}

/** Aviso (sin bloquear) si el km escrito se aleja mas de 2.000 del odometro del GPS. */
function AvisoKm({ escrito, odometro }: { escrito: string; odometro: number | null }) {
  const n = Number(escrito.replace(/\D/g, ""));
  if (!escrito.trim() || odometro === null || Math.abs(n - odometro) <= 2000) return null;
  return <div className="texto-aviso">El GPS marca {Math.round(odometro).toLocaleString("es-CO")} km: revisa el numero.</div>;
}

/** Km con punto de miles. */
const km = (n: number | null | undefined) => (n === null || n === undefined ? "-" : `${n.toLocaleString("es-CO")} km`);

/** Pantalla de inventario. */
export default function Inventario() {
  const { datos, cargando, error, recargar } = useDatos(() => apiInventario.todo(), []);
  const [propios, setPropios] = useState<DatosInventario | null>(null);
  const [vista, setVista] = useState<Vista>("llantas");
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [params, setParams] = useSearchParams();
  const d = propios ?? datos;

  // Desde el perfil del vehiculo: /inventario?vehiculo=7&posicion=llanta-16 abre "Montar llanta" con eso.
  useEffect(() => {
    const v = Number(params.get("vehiculo"));
    const p = params.get("posicion");
    if (d && v && p) {
      setVentana({ tipo: "montar", llanta: null, vehiculoId: v, posicion: p });
      setParams({}, { replace: true });
    }
  }, [d, params, setParams]);

  if (cargando && !d) return <Cargando que="el inventario" />;
  if (error && !d) return <ErrorCarga mensaje={error} alReintentar={recargar} />;
  if (!d) return null;

  const cambiar = (nuevos: DatosInventario) => {
    setPropios(nuevos);
    setVentana(null);
  };

  const disponibles = d.llantas.filter((l) => l.estado === "DISPONIBLE");
  const montadas = d.llantas.filter((l) => l.estado === "MONTADA");
  const repuestos = d.compras.filter((c) => c.tipo === "REPUESTO");
  const valorDisponible = disponibles.reduce((s, l) => s + l.costo, 0) + repuestos.reduce((s, c) => s + c.disponibles * c.costoUnitario, 0);

  return (
    <>
      <div className="tarjeta indicadores" style={{ marginBottom: "0.75rem" }}>
        <Indicador titulo="Llantas montadas" valor={montadas.length} />
        <Indicador titulo="Llantas disponibles" valor={disponibles.length} />
        <Indicador
          titulo="Repuestos sin usar"
          valor={repuestos.reduce((s, c) => s + c.disponibles, 0)}
          detalle={`${repuestos.filter((c) => c.disponibles > 0).length} referencias`}
        />
        <Indicador titulo="Valor sin usar" valor={valorDisponible} dinero />
      </div>
      <div className="dato-sec" style={{ marginBottom: "0.5rem" }}>
        Lo que existe de llantas y repuestos, sin bodegas: cada compra dice quien la pago (un socio o la empresa) y en que vehiculo termino. SOFI numera cada
        llanta (LL-0001) y cuenta sus km con el odometro del GPS.
      </div>
      <div className="tabla-pestanas selector-vista">
        {(
          [
            ["llantas", "Llantas", d.llantas.filter((l) => l.estado !== "BAJA").length],
            ["repuestos", "Repuestos", repuestos.length],
            ["arreglos", "Arreglos", d.arreglos.length],
            ["compras", "Compras", d.compras.length],
            ["cuentas", "Cuentas entre socios", null],
          ] as const
        ).map(([id, texto, n]) => (
          <button key={id} className={vista === id ? "activa" : ""} onClick={() => setVista(id)}>
            {texto}
            {n !== null && <span className="contador">{n}</span>}
          </button>
        ))}
      </div>

      {vista === "llantas" && (
        <TablaLlantas d={d} alAbrir={(l) => setVentana({ tipo: "llanta", llanta: l })} alComprar={() => setVentana({ tipo: "compra" })} />
      )}
      {vista === "repuestos" && (
        <TablaRepuestos
          d={d}
          alUsar={(c) => setVentana({ tipo: "usar", compra: c })}
          alComprar={() => setVentana({ tipo: "compra" })}
          alEditar={(c) => setVentana({ tipo: "compra", compra: c })}
          alCambiar={setPropios}
        />
      )}
      {vista === "arreglos" && <TablaArreglos d={d} alRegistrar={(t) => setVentana({ tipo: "arreglo", tipoArreglo: t })} alCambiar={setPropios} />}
      {vista === "cuentas" && <CuentasSocios socios={d.socios} />}
      {vista === "compras" && (
        <TablaCompras
          d={d}
          alComprar={() => setVentana({ tipo: "compra" })}
          alEditar={(c) => setVentana({ tipo: "compra", compra: c })}
          alCambiar={setPropios}
        />
      )}

      {ventana?.tipo === "compra" && <VentanaCompra d={d} compra={ventana.compra} alCerrar={() => setVentana(null)} alGuardar={cambiar} />}
      {ventana?.tipo === "llanta" && (
        <VentanaLlanta
          d={d}
          llanta={ventana.llanta}
          alCerrar={() => setVentana(null)}
          alCambiar={cambiar}
          alMontar={() => setVentana({ tipo: "montar", llanta: ventana.llanta, vehiculoId: ventana.llanta.vehiculoId ?? undefined })}
        />
      )}
      {ventana?.tipo === "montar" && (
        <VentanaMontar
          d={d}
          llanta={ventana.llanta}
          vehiculoId={ventana.vehiculoId}
          posicion={ventana.posicion}
          alCerrar={() => setVentana(null)}
          alGuardar={cambiar}
        />
      )}
      {ventana?.tipo === "usar" && <VentanaUsar d={d} compra={ventana.compra} alCerrar={() => setVentana(null)} alGuardar={cambiar} />}
      {ventana?.tipo === "arreglo" && <VentanaArreglo d={d} tipo={ventana.tipoArreglo} alCerrar={() => setVentana(null)} alGuardar={cambiar} />}
    </>
  );
}

/** Llantas con su estado, donde estan y sus km. */
function TablaLlantas({ d, alAbrir, alComprar }: { d: DatosInventario; alAbrir: (l: LlantaInventario) => void; alComprar: () => void }) {
  const columnas: Columna<LlantaInventario>[] = [
    { id: "numero", titulo: "Llanta", valor: (l) => l.numero, celda: (l) => <span className="principal codigo">{l.numero}</span> },
    { id: "marca", titulo: "Marca", filtrable: true, valor: (l) => l.marca, celda: (l) => l.marca, buscar: (l) => l.referencia },
    { id: "medida", titulo: "Medida", filtrable: true, valor: (l) => l.referencia, celda: (l) => l.referencia ?? "-" },
    {
      id: "estado",
      titulo: "Estado",
      filtrable: true,
      valor: (l) => ESTADO[l.estado].texto,
      celda: (l) => <Pastilla tono={ESTADO[l.estado].tono}>{ESTADO[l.estado].texto}</Pastilla>,
    },
    { id: "placa", titulo: "Vehiculo", filtrable: true, valor: (l) => l.placa, celda: (l) => l.placa ?? "-" },
    {
      id: "posicion",
      titulo: "Posicion",
      valor: (l) => nombrePosicion(d.vehiculos, l.vehiculoId, l.posicion),
      celda: (l) => nombrePosicion(d.vehiculos, l.vehiculoId, l.posicion) || "-",
    },
    { id: "km", titulo: "Km rodados", alinear: "derecha", valor: (l) => l.kmRodados, celda: (l) => km(l.kmRodados) },
    { id: "costo", titulo: "Costo", alinear: "derecha", valor: (l) => l.costo, celda: (l) => moneda(l.costo), sumar: "pesos" },
    { id: "socio", titulo: "Compro", filtrable: true, valor: (l) => l.socio ?? "Empresa", celda: (l) => l.socio ?? "Empresa" },
  ];
  return (
    <TablaDatos
      filas={d.llantas}
      columnas={columnas}
      clave={(l) => l.id}
      pestanas={[
        { id: "activas", etiqueta: "En uso y disponibles", incluye: (l) => l.estado !== "BAJA" },
        { id: "MONTADA", etiqueta: "Montadas", incluye: (l) => l.estado === "MONTADA" },
        { id: "DISPONIBLE", etiqueta: "Disponibles", incluye: (l) => l.estado === "DISPONIBLE" },
        { id: "BAJA", etiqueta: "De baja", incluye: (l) => l.estado === "BAJA" },
        { id: "todas", etiqueta: "Todas", incluye: () => true },
      ]}
      nombreArchivo="llantas"
      placeholderBusqueda="Buscar llanta, marca, placa..."
      alClicFila={alAbrir}
      vacio="Aun no hay llantas. Registra una compra de llantas y SOFI las numera."
      acciones={
        <button className="btn-primary" onClick={alComprar}>
          Registrar compra
        </button>
      }
    />
  );
}

/** Repuestos por lote con lo que queda, y lo que se ha usado en cada vehiculo. */
function TablaRepuestos({
  d,
  alUsar,
  alComprar,
  alEditar,
  alCambiar,
}: {
  d: DatosInventario;
  alUsar: (c: CompraInventario | null) => void;
  alComprar: () => void;
  alEditar: (c: CompraInventario) => void;
  alCambiar: (d: DatosInventario) => void;
}) {
  const [aviso, setAviso] = useState<string | null>(null);
  const lotes = d.compras.filter((c) => c.tipo === "REPUESTO");
  const columnas: Columna<CompraInventario>[] = [
    {
      id: "descripcion",
      titulo: "Repuesto",
      valor: (c) => c.descripcion,
      buscar: (c) => c.referencia,
      celda: (c) => <span className="principal">{c.descripcion}</span>,
    },
    { id: "referencia", titulo: "Referencia", valor: (c) => c.referencia, celda: (c) => c.referencia ?? "-" },
    { id: "quedan", titulo: "Quedan", alinear: "derecha", valor: (c) => c.disponibles, celda: (c) => `${c.disponibles} de ${c.cantidad}` },
    { id: "costo", titulo: "Costo c/u", alinear: "derecha", valor: (c) => c.costoUnitario, celda: (c) => moneda(c.costoUnitario) },
    { id: "socio", titulo: "Compro", filtrable: true, valor: (c) => c.socio ?? "Empresa", celda: (c) => c.socio ?? "Empresa" },
    { id: "fecha", titulo: "Compra", valor: (c) => c.fecha, celda: (c) => fechaCorta(c.fecha) },
    {
      id: "usar",
      titulo: "",
      celda: (c) => (
        <span style={{ whiteSpace: "nowrap" }}>
          {c.disponibles > 0 && (
            <button
              className="btn-link"
              onClick={(e) => {
                e.stopPropagation();
                alUsar(c);
              }}
            >
              Usar en un vehiculo
            </button>
          )}{" "}
          <button
            className="btn-link"
            onClick={(e) => {
              e.stopPropagation();
              alEditar(c);
            }}
          >
            Editar
          </button>
        </span>
      ),
    },
  ];
  const anular = async (s: SalidaRepuesto) => {
    if (!(await confirmar(`¿Anular la salida de ${s.cantidad} ${s.descripcion} a ${s.placa}? Vuelve al lote.`))) return;
    try {
      alCambiar(await apiInventario.anularSalida(s.id));
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo anular.");
    }
  };
  const colSalidas: Columna<SalidaRepuesto>[] = [
    { id: "fecha", titulo: "Fecha", valor: (s) => s.fecha, celda: (s) => fechaCorta(s.fecha) },
    { id: "placa", titulo: "Vehiculo", filtrable: true, valor: (s) => s.placa, celda: (s) => <span className="principal">{s.placa}</span> },
    { id: "descripcion", titulo: "Repuesto", filtrable: true, valor: (s) => s.descripcion, celda: (s) => s.descripcion, buscar: (s) => s.nota },
    { id: "cantidad", titulo: "Cantidad", alinear: "derecha", valor: (s) => s.cantidad, celda: (s) => s.cantidad },
    { id: "costo", titulo: "Costo", alinear: "derecha", valor: (s) => s.costo, celda: (s) => moneda(s.costo), sumar: "pesos" },
    { id: "km", titulo: "Km", alinear: "derecha", valor: (s) => s.km, celda: (s) => km(s.km) },
    {
      id: "anular",
      titulo: "",
      celda: (s) => (
        <button
          className="btn-link"
          onClick={(e) => {
            e.stopPropagation();
            void anular(s);
          }}
        >
          Anular
        </button>
      ),
    },
  ];
  return (
    <>
      {aviso && <div className="alert danger">{aviso}</div>}
      <TablaDatos
        filas={lotes}
        columnas={columnas}
        clave={(c) => c.id}
        pestanas={[
          { id: "quedan", etiqueta: "Con existencias", incluye: (c) => c.disponibles > 0 },
          { id: "todos", etiqueta: "Todos", incluye: () => true },
        ]}
        nombreArchivo="repuestos"
        placeholderBusqueda="Buscar repuesto..."
        vacio="Aun no hay repuestos. Registra una compra (filtros, aceite, bandas...)."
        acciones={
          <>
            <button className="btn-secondary" onClick={() => alUsar(null)} disabled={!lotes.some((c) => c.disponibles > 0)}>
              Usar en un vehiculo
            </button>
            <button className="btn-primary" onClick={alComprar}>
              Registrar compra
            </button>
          </>
        }
      />
      <h3 style={{ margin: "1.2rem 0 0.5rem" }}>Repuestos usados en los vehiculos</h3>
      <TablaDatos
        filas={d.salidas}
        columnas={colSalidas}
        clave={(s) => s.id}
        nombreArchivo="repuestos-usados"
        placeholderBusqueda="Buscar placa o repuesto..."
        vacio="Aun no se ha usado ningun repuesto."
      />
    </>
  );
}

/** Arreglos y servicios sin repuestos del inventario (cambio de aceite, taller...). */
function TablaArreglos({ d, alRegistrar, alCambiar }: { d: DatosInventario; alRegistrar: (t?: TipoArreglo) => void; alCambiar: (d: DatosInventario) => void }) {
  const [aviso, setAviso] = useState<string | null>(null);
  const anular = async (a: Arreglo) => {
    if (!(await confirmar(`¿Anular "${a.descripcion}" de ${a.placa} del ${fechaCorta(a.fecha)}?`))) return;
    try {
      alCambiar(await apiInventario.anularArreglo(a.id));
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo anular.");
    }
  };
  const columnas: Columna<Arreglo>[] = [
    { id: "fecha", titulo: "Fecha", valor: (a) => a.fecha, celda: (a) => fechaCorta(a.fecha) },
    { id: "placa", titulo: "Vehiculo", filtrable: true, valor: (a) => a.placa, celda: (a) => <span className="principal">{a.placa}</span> },
    {
      id: "tipo",
      titulo: "Tipo",
      filtrable: true,
      valor: (a) => TIPOS_ARREGLO[a.tipo]?.nombre ?? a.tipo,
      celda: (a) => TIPOS_ARREGLO[a.tipo]?.nombre ?? a.tipo,
    },
    { id: "descripcion", titulo: "Que se hizo", valor: (a) => a.descripcion, celda: (a) => a.descripcion, buscar: (a) => `${a.nota ?? ""} ${a.taller ?? ""}` },
    {
      id: "parte",
      titulo: "Pieza",
      valor: (a) => nombrePieza(d.vehiculos, a.vehiculoId, a.parte),
      celda: (a) => nombrePieza(d.vehiculos, a.vehiculoId, a.parte) || "-",
    },
    { id: "km", titulo: "Km", alinear: "derecha", valor: (a) => a.km, celda: (a) => km(a.km) },
    { id: "costo", titulo: "Costo", alinear: "derecha", valor: (a) => a.costo, celda: (a) => moneda(a.costo), sumar: "pesos" },
    { id: "socio", titulo: "Pago", filtrable: true, valor: (a) => a.socio ?? "Empresa", celda: (a) => a.socio ?? "Empresa" },
    { id: "taller", titulo: "Taller", valor: (a) => a.taller, celda: (a) => a.taller ?? "-" },
    {
      id: "anular",
      titulo: "",
      celda: (a) => (
        <button
          className="btn-link"
          onClick={(e) => {
            e.stopPropagation();
            void anular(a);
          }}
        >
          Anular
        </button>
      ),
    },
  ];
  return (
    <>
      {aviso && <div className="alert danger">{aviso}</div>}
      <TablaDatos
        filas={d.arreglos}
        columnas={columnas}
        clave={(a) => a.id}
        nombreArchivo="arreglos"
        placeholderBusqueda="Buscar placa, arreglo, taller..."
        vacio="Aun no hay arreglos. Registra un cambio de aceite o un arreglo del taller."
        acciones={
          <>
            <button className="btn-secondary" onClick={() => alRegistrar("ACEITE")}>
              Cambio de aceite
            </button>
            <button className="btn-primary" onClick={() => alRegistrar()}>
              Registrar arreglo
            </button>
          </>
        }
      />
    </>
  );
}

/** Nombre de una pieza de un vehiculo ("Motor", "Llanta 16 (...)"); vacio si no hay. */
function nombrePieza(vehiculos: VehiculoInventario[], vehiculoId: number, parte: string | null): string {
  if (!parte) return "";
  const v = vehiculos.find((x) => x.id === vehiculoId);
  const p = esquemaCamion(v?.configuracion).partes.find((x) => x.id === parte);
  return p ? nombreCorto(p) : parte;
}

/**
 * Registrar un arreglo o servicio que no saca repuestos del inventario. Desde
 * el perfil del vehiculo llega con el vehiculo y la pieza ya puestos.
 */
export function VentanaArreglo({
  d,
  tipo: tipoInicial,
  vehiculoId: vehiculoInicial,
  parte: parteInicial,
  alCerrar,
  alGuardar,
}: {
  d: DatosInventario;
  tipo?: TipoArreglo;
  vehiculoId?: number;
  parte?: string;
  alCerrar: () => void;
  alGuardar: (d: DatosInventario) => void;
}) {
  const [tipo, setTipo] = useState<TipoArreglo>(tipoInicial ?? "ARREGLO");
  const [vehiculoId, setVehiculoId] = useState(vehiculoInicial ? String(vehiculoInicial) : "");
  const [parte, setParte] = useState(parteInicial ?? TIPOS_ARREGLO[tipoInicial ?? "ARREGLO"].parte ?? "");
  const [descripcion, setDescripcion] = useState("");
  const [fecha, setFecha] = useState(hoyLocal());
  const [kmTexto, setKmTexto] = useState("");
  const [costo, setCosto] = useState("");
  const [socioId, setSocioId] = useState("");
  const [taller, setTaller] = useState("");
  const [nota, setNota] = useState("");
  const { enviando, aviso, enviar } = useEnvio(alGuardar);
  const vehiculo = d.vehiculos.find((v) => String(v.id) === vehiculoId) ?? null;
  const partes = vehiculo ? esquemaCamion(vehiculo.configuracion).partes : [];
  const pideTexto = tipo === "ARREGLO" || tipo === "OTRO";
  return (
    <Modal
      titulo={tipo === "ACEITE" ? "Cambio de aceite" : "Registrar arreglo"}
      alCerrar={alCerrar}
      pie={
        <Pie
          alCerrar={alCerrar}
          enviando={enviando}
          texto="Guardar"
          listo={!!vehiculoId && (!pideTexto || !!descripcion.trim())}
          alGuardar={() =>
            enviar(() =>
              apiInventario.arreglo({
                vehiculoId: Number(vehiculoId),
                tipo,
                descripcion: descripcion.trim() || null,
                parte: parte || null,
                fecha,
                km: kmTexto.replace(/\D/g, "") || null,
                costo: costo.replace(/\D/g, "") || 0,
                socioId: socioId ? Number(socioId) : null,
                taller,
                nota,
              }),
            )
          }
        />
      }
    >
      {aviso && <div className="alert danger">{aviso}</div>}
      <div className="inventario-form">
        <div>
          <label>Que se le hizo</label>
          <select
            value={tipo}
            onChange={(e) => {
              const t = e.target.value as TipoArreglo;
              setTipo(t);
              // Al cambiar el tipo se pone su pieza (aceite y filtros al motor), salvo si se llego desde una pieza.
              if (!parteInicial) setParte(TIPOS_ARREGLO[t].parte ?? "");
            }}
          >
            {(Object.keys(TIPOS_ARREGLO) as TipoArreglo[]).map((t) => (
              <option key={t} value={t}>
                {TIPOS_ARREGLO[t].nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>{pideTexto ? "Descripcion" : "Descripcion (opcional)"}</label>
          <input
            value={descripcion}
            placeholder={pideTexto ? "Ej.: soldadura del tanque, cambio de bandas" : TIPOS_ARREGLO[tipo].nombre}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>
        <div>
          <label>Vehiculo</label>
          <select
            value={vehiculoId}
            disabled={!!vehiculoInicial}
            onChange={(e) => {
              setVehiculoId(e.target.value);
              if (!TIPOS_ARREGLO[tipo].parte) setParte("");
            }}
          >
            <option value="">Elige el vehiculo</option>
            {d.vehiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.placa}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Pieza (opcional)</label>
          <select value={parte} onChange={(e) => setParte(e.target.value)} disabled={!vehiculo}>
            <option value="">Todo el vehiculo</option>
            {partes.map((p) => (
              <option key={p.id} value={p.id}>
                {nombreCorto(p)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Fecha</label>
          <input type="date" value={fecha} max={hoyLocal()} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div>
          <label>Km del vehiculo (odometro)</label>
          <input
            inputMode="numeric"
            value={kmTexto}
            placeholder={vehiculo?.odometro != null ? `GPS: ${Math.round(vehiculo.odometro)}` : "Sin GPS"}
            onChange={(e) => setKmTexto(e.target.value)}
          />
          <AvisoKm escrito={kmTexto} odometro={vehiculo?.odometro ?? null} />
        </div>
        <div>
          <label>Costo (mano de obra y lo que se compro alla)</label>
          <input inputMode="numeric" value={costo} placeholder="0" onChange={(e) => setCosto(e.target.value)} />
        </div>
        <div>
          <label>Lo pago</label>
          <select value={socioId} onChange={(e) => setSocioId(e.target.value)}>
            <option value="">La empresa</option>
            {d.socios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Taller o quien lo hizo (opcional)</label>
          <input value={taller} onChange={(e) => setTaller(e.target.value)} />
        </div>
        <div>
          <label>Nota (opcional)</label>
          <input value={nota} onChange={(e) => setNota(e.target.value)} />
        </div>
      </div>
      <div className="dato-sec" style={{ marginTop: "0.6rem" }}>
        Para lo que no sale del inventario: el aceite o los filtros comprados en el taller, la mano de obra, un arreglo. Si se usa un repuesto del inventario,
        registralo con "Usar en un vehiculo". Si dejas el km vacio, SOFI usa el odometro del GPS.
      </div>
    </Modal>
  );
}

/** Todas las compras (lotes). */
function TablaCompras({
  d,
  alComprar,
  alEditar,
  alCambiar,
}: {
  d: DatosInventario;
  alComprar: () => void;
  alEditar: (c: CompraInventario) => void;
  alCambiar: (d: DatosInventario) => void;
}) {
  const [aviso, setAviso] = useState<string | null>(null);
  const anular = async (c: CompraInventario) => {
    if (!(await confirmar(`¿Anular la compra de ${c.cantidad} ${c.descripcion} del ${fechaCorta(c.fecha)}?`))) return;
    try {
      setAviso(null);
      alCambiar(await apiInventario.anularCompra(c.id));
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo anular.");
    }
  };
  const columnas: Columna<CompraInventario>[] = [
    { id: "fecha", titulo: "Fecha", valor: (c) => c.fecha, celda: (c) => fechaCorta(c.fecha) },
    {
      id: "tipo",
      titulo: "Tipo",
      filtrable: true,
      valor: (c) => (c.tipo === "LLANTA" ? "Llantas" : "Repuesto"),
      celda: (c) => (c.tipo === "LLANTA" ? "Llantas" : "Repuesto"),
    },
    {
      id: "descripcion",
      titulo: "Que",
      valor: (c) => c.descripcion,
      buscar: (c) => `${c.referencia ?? ""} ${c.proveedor ?? ""} ${c.nota ?? ""}`,
      celda: (c) => (
        <>
          <span className="principal">{c.descripcion}</span>
          {c.referencia && <span className="dato-sec"> · {c.referencia}</span>}
        </>
      ),
    },
    { id: "cantidad", titulo: "Cantidad", alinear: "derecha", valor: (c) => c.cantidad, celda: (c) => c.cantidad },
    {
      id: "total",
      titulo: "Total",
      alinear: "derecha",
      valor: (c) => c.cantidad * c.costoUnitario,
      celda: (c) => moneda(c.cantidad * c.costoUnitario),
      sumar: "pesos",
    },
    { id: "socio", titulo: "Compro", filtrable: true, valor: (c) => c.socio ?? "Empresa", celda: (c) => c.socio ?? "Empresa" },
    { id: "proveedor", titulo: "Proveedor", filtrable: true, valor: (c) => c.proveedor, celda: (c) => c.proveedor ?? "-" },
    {
      id: "anular",
      titulo: "",
      celda: (c) => (
        <span style={{ whiteSpace: "nowrap" }}>
          <button
            className="btn-link"
            onClick={(e) => {
              e.stopPropagation();
              alEditar(c);
            }}
          >
            Editar
          </button>{" "}
          <button
            className="btn-link"
            onClick={(e) => {
              e.stopPropagation();
              void anular(c);
            }}
          >
            Anular
          </button>
        </span>
      ),
    },
  ];
  return (
    <>
      {aviso && <div className="alert danger">{aviso}</div>}
      <TablaDatos
        filas={d.compras}
        columnas={columnas}
        clave={(c) => c.id}
        nombreArchivo="compras-inventario"
        placeholderBusqueda="Buscar compra, proveedor..."
        vacio="Aun no hay compras."
        acciones={
          <button className="btn-primary" onClick={alComprar}>
            Registrar compra
          </button>
        }
      />
    </>
  );
}

/** Pie comun: cancelar y guardar. */
function Pie({
  alCerrar,
  alGuardar,
  enviando,
  texto,
  listo = true,
}: {
  alCerrar: () => void;
  alGuardar: () => void;
  enviando: boolean;
  texto: string;
  listo?: boolean;
}) {
  return (
    <>
      <button className="btn-secondary" onClick={alCerrar}>
        Cancelar
      </button>
      <button className="btn-primary" onClick={alGuardar} disabled={enviando || !listo}>
        {enviando ? "Guardando..." : texto}
      </button>
    </>
  );
}

/** Envia y muestra el error en la ventana. */
function useEnvio(alGuardar: (d: DatosInventario) => void) {
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const enviar = async (fn: () => Promise<DatosInventario>) => {
    setEnviando(true);
    setAviso(null);
    try {
      alGuardar(await fn());
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setEnviando(false);
    }
  };
  return { enviando, aviso, enviar };
}

/** Registrar una compra (lote de llantas o de un repuesto). */
function VentanaCompra({
  d,
  compra,
  alCerrar,
  alGuardar,
}: {
  d: DatosInventario;
  /** Si viene, se corrige esa compra (el tipo no cambia). */
  compra?: CompraInventario;
  alCerrar: () => void;
  alGuardar: (d: DatosInventario) => void;
}) {
  const [f, setF] = useState(
    compra
      ? {
          tipo: compra.tipo as string,
          fecha: compra.fecha,
          descripcion: compra.descripcion,
          referencia: compra.referencia ?? "",
          cantidad: String(compra.cantidad),
          costoUnitario: String(Math.round(compra.costoUnitario)),
          socioId: compra.socioId === null ? "" : String(compra.socioId),
          proveedor: compra.proveedor ?? "",
          nota: compra.nota ?? "",
        }
      : { tipo: "LLANTA", fecha: hoyLocal(), descripcion: "", referencia: "", cantidad: "1", costoUnitario: "", socioId: "", proveedor: "", nota: "" },
  );
  const { enviando, aviso, enviar } = useEnvio(alGuardar);
  const marcas = useMemo(() => [...new Set(d.llantas.map((l) => l.marca))].sort(), [d.llantas]);
  const medidas = useMemo(() => [...new Set(d.llantas.map((l) => l.referencia).filter(Boolean) as string[])].sort(), [d.llantas]);
  const llanta = f.tipo === "LLANTA";
  const cant = Number(f.cantidad) || 0;
  const costo = Number(f.costoUnitario.replace(/\D/g, "")) || 0;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const ultimo = d.llantas.length ? Math.max(...d.llantas.map((l) => Number(l.numero.slice(3)))) : 0;
  return (
    <Modal
      titulo={compra ? `Editar compra del ${fechaCorta(compra.fecha)}` : "Registrar compra"}
      alCerrar={alCerrar}
      pie={
        <Pie
          alCerrar={alCerrar}
          enviando={enviando}
          texto={compra ? "Guardar cambios" : "Registrar"}
          listo={!!f.descripcion.trim() && cant > 0}
          alGuardar={() => {
            const datos = { ...f, cantidad: cant, costoUnitario: costo, socioId: f.socioId || null };
            return enviar(() => (compra ? apiInventario.editarCompra(compra.id, datos) : apiInventario.comprar(datos)));
          }}
        />
      }
    >
      {aviso && <div className="alert danger">{aviso}</div>}
      {compra && (
        <div className="dato-sec" style={{ marginBottom: "0.6rem" }}>
          {llanta
            ? "La marca y la medida se corrigen en todas las llantas de esta compra. Subir la cantidad agrega llantas nuevas; bajarla quita las ultimas que nunca se han montado."
            : "La cantidad no puede quedar por debajo de lo que ya se uso."}{" "}
          Las cuentas entre socios se recalculan con el costo y el comprador nuevos.
        </div>
      )}
      <div className="grupos-partes" style={{ marginBottom: "0.6rem", display: compra ? "none" : undefined }}>
        <button className={`chip-grupo${llanta ? " activo" : ""}`} aria-pressed={llanta} onClick={() => setF({ ...f, tipo: "LLANTA" })}>
          Llantas
        </button>
        <button className={`chip-grupo${!llanta ? " activo" : ""}`} aria-pressed={!llanta} onClick={() => setF({ ...f, tipo: "REPUESTO" })}>
          Otro repuesto
        </button>
      </div>
      <div className="inventario-form">
        <div>
          <label>Fecha de compra</label>
          <input type="date" value={f.fecha} max={hoyLocal()} onChange={set("fecha")} />
        </div>
        <div>
          <label>Quien compro</label>
          <select value={f.socioId} onChange={set("socioId")}>
            <option value="">La empresa</option>
            {d.socios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>{llanta ? "Marca" : "Que repuesto es"}</label>
          <input
            value={f.descripcion}
            list={llanta ? "marcas-llanta" : undefined}
            placeholder={llanta ? "Michelin, Goodyear..." : "Filtro de aceite, bandas..."}
            onChange={set("descripcion")}
          />
          <datalist id="marcas-llanta">
            {marcas.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>
        <div>
          <label>{llanta ? "Medida (opcional)" : "Referencia (opcional)"}</label>
          <input value={f.referencia} list={llanta ? "medidas-llanta" : undefined} placeholder={llanta ? "295/80R22.5" : ""} onChange={set("referencia")} />
          <datalist id="medidas-llanta">
            {medidas.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>
        <div>
          <label>Cantidad</label>
          <input type="number" min={1} value={f.cantidad} onChange={set("cantidad")} />
        </div>
        <div>
          <label>Costo por unidad</label>
          <input
            inputMode="numeric"
            value={costo ? moneda(costo) : ""}
            placeholder="$ 0"
            onChange={(e) => setF({ ...f, costoUnitario: e.target.value.replace(/\D/g, "") })}
          />
        </div>
        <div>
          <label>Proveedor (opcional)</label>
          <input value={f.proveedor} onChange={set("proveedor")} />
        </div>
        <div>
          <label>Nota (opcional)</label>
          <input value={f.nota} onChange={set("nota")} />
        </div>
      </div>
      <div className="dato-sec" style={{ marginTop: "0.6rem" }}>
        Total: <strong>{moneda(cant * costo)}</strong>
        {llanta && cant > 0 && !compra && (
          <>
            {" "}
            · SOFI las numera de LL-{String(ultimo + 1).padStart(4, "0")} a LL-{String(ultimo + cant).padStart(4, "0")}. Escribe el numero en cada llanta (con
            marcador o pintura) para reconocerla.
          </>
        )}
      </div>
    </Modal>
  );
}

/** Detalle de una llanta: donde esta, sus km, su historial y que hacer con ella. */
function VentanaLlanta({
  d,
  llanta: l,
  alCerrar,
  alCambiar,
  alMontar,
}: {
  d: DatosInventario;
  llanta: LlantaInventario;
  alCerrar: () => void;
  alCambiar: (d: DatosInventario) => void;
  alMontar: () => void;
}) {
  const [movs, setMovs] = useState<MovimientoLlanta[] | null>(null);
  const [accion, setAccion] = useState<"desmontar" | "baja" | null>(null);
  const [fecha, setFecha] = useState(hoyLocal());
  const [kmTexto, setKmTexto] = useState("");
  const [destino, setDestino] = useState<"DISPONIBLE" | "BAJA">("DISPONIBLE");
  const [nota, setNota] = useState("");
  const { enviando, aviso, enviar } = useEnvio(alCambiar);
  const odometro = d.vehiculos.find((v) => v.id === l.vehiculoId)?.odometro ?? null;
  useEffect(() => {
    apiInventario.movimientos(l.id).then(setMovs, () => setMovs([]));
  }, [l.id]);
  const guardar = () =>
    enviar(() =>
      accion === "baja"
        ? apiInventario.baja(l.id, { fecha, nota })
        : apiInventario.desmontar(l.id, { fecha, km: kmTexto.replace(/\D/g, "") || null, destino, nota }),
    );
  return (
    <Modal
      titulo={`Llanta ${l.numero} · ${l.marca}`}
      alCerrar={alCerrar}
      pie={
        accion ? (
          <Pie alCerrar={() => setAccion(null)} alGuardar={guardar} enviando={enviando} texto={accion === "baja" ? "Dar de baja" : "Desmontar"} />
        ) : (
          <>
            {l.estado === "DISPONIBLE" && (
              <button className="btn-secondary" onClick={() => setAccion("baja")}>
                Dar de baja
              </button>
            )}
            {l.estado === "MONTADA" && (
              <button className="btn-secondary" onClick={() => setAccion("desmontar")}>
                Desmontar
              </button>
            )}
            {l.estado !== "BAJA" && (
              <button className="btn-primary" onClick={alMontar}>
                {l.estado === "MONTADA" ? "Mover (rotar)" : "Montar en un vehiculo"}
              </button>
            )}
          </>
        )
      }
    >
      {aviso && <div className="alert danger">{aviso}</div>}
      <p style={{ marginTop: 0 }}>
        <Pastilla tono={ESTADO[l.estado].tono}>{ESTADO[l.estado].texto}</Pastilla>{" "}
        {l.estado === "MONTADA" && (
          <>
            en <strong>{l.placa}</strong>, {nombrePosicion(d.vehiculos, l.vehiculoId, l.posicion)} desde el {fechaCorta(l.montadaDesde)}
          </>
        )}
      </p>
      <div className="dato-sec">
        {l.referencia ? `Medida ${l.referencia} · ` : ""}Comprada el {fechaCorta(l.fechaCompra)} por {l.socio ?? "la empresa"} en {moneda(l.costo)}
        {" · "}
        Km rodados: <strong>{km(l.kmRodados)}</strong>
        {l.estado === "MONTADA" && l.kmMontada === null && " (sin km al montar: no se pueden contar los de este montaje)"}
      </div>

      {accion && (
        <div className="inventario-form" style={{ marginTop: "0.8rem" }}>
          <div>
            <label>Fecha</label>
            <input type="date" value={fecha} max={hoyLocal()} onChange={(e) => setFecha(e.target.value)} />
          </div>
          {accion === "desmontar" && (
            <>
              <div>
                <label>Km del vehiculo (odometro)</label>
                <input
                  inputMode="numeric"
                  value={kmTexto}
                  placeholder={odometro !== null ? `GPS: ${Math.round(odometro)}` : "Sin GPS"}
                  onChange={(e) => setKmTexto(e.target.value)}
                />
                <AvisoKm escrito={kmTexto} odometro={odometro} />
              </div>
              <div>
                <label>Queda</label>
                <select value={destino} onChange={(e) => setDestino(e.target.value as "DISPONIBLE" | "BAJA")}>
                  <option value="DISPONIBLE">Disponible (para montar en otro lado)</option>
                  <option value="BAJA">De baja (no sirve)</option>
                </select>
              </div>
            </>
          )}
          <div>
            <label>Nota (opcional)</label>
            <input value={nota} placeholder={accion === "baja" ? "Desgaste, pinchazo..." : ""} onChange={(e) => setNota(e.target.value)} />
          </div>
          {accion === "desmontar" && <div className="dato-sec">Si dejas el km vacio, SOFI usa el odometro del GPS.</div>}
        </div>
      )}

      <h4 style={{ margin: "1rem 0 0.4rem" }}>Historial</h4>
      {!movs ? (
        <div className="dato-sec">Cargando...</div>
      ) : movs.length === 0 ? (
        <div className="dato-sec">Aun no se ha montado.</div>
      ) : (
        <table className="tabla tabla-compacta">
          <tbody>
            {movs.map((m, i) => (
              <tr key={i}>
                <td>{fechaCorta(m.fecha)}</td>
                <td>{{ MONTAR: "Montada", DESMONTAR: "Desmontada", BAJA: "De baja" }[m.tipo] ?? m.tipo}</td>
                <td>
                  {m.placa ?? ""} {nombrePosicion(d.vehiculos, d.vehiculos.find((v) => v.placa === m.placa)?.id ?? null, m.posicion)}
                </td>
                <td className="dato-sec">
                  {m.km !== null && `odometro ${km(m.km)}`}
                  {m.kmRodados !== null && m.tipo !== "MONTAR" && ` · rodo ${km(m.kmRodados)}`}
                  {m.nota && ` · ${m.nota}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
}

/** Montar (o mover) una llanta en una posicion de un vehiculo. Tambien se abre desde el perfil del vehiculo. */
export function VentanaMontar({
  d,
  llanta,
  vehiculoId: vehiculoInicial,
  posicion: posicionInicial,
  alCerrar,
  alGuardar,
}: {
  d: DatosInventario;
  llanta: LlantaInventario | null;
  vehiculoId?: number;
  posicion?: string;
  alCerrar: () => void;
  alGuardar: (d: DatosInventario) => void;
}) {
  const [llantaId, setLlantaId] = useState(llanta ? String(llanta.id) : "");
  const [vehiculoId, setVehiculoId] = useState(vehiculoInicial ? String(vehiculoInicial) : "");
  const [posicion, setPosicion] = useState(posicionInicial ?? "");
  const [fecha, setFecha] = useState(hoyLocal());
  const [kmTexto, setKmTexto] = useState("");
  const [reemplazada, setReemplazada] = useState<"DISPONIBLE" | "BAJA">("DISPONIBLE");
  const [nota, setNota] = useState("");
  const { enviando, aviso, enviar } = useEnvio(alGuardar);
  const vehiculo = d.vehiculos.find((v) => String(v.id) === vehiculoId) ?? null;
  const posiciones = posicionesLlanta(vehiculo?.configuracion ?? null, d.llantas, vehiculo?.id ?? null);
  const ocupa = posiciones.find((p) => p.id === posicion)?.ocupada ?? null;
  const elegible = d.llantas.filter((l) => l.estado === "DISPONIBLE" || (llanta && l.id === llanta.id));
  const ocupaOtra = ocupa && String(ocupa.id) !== llantaId ? ocupa : null;
  return (
    <Modal
      titulo={llanta?.estado === "MONTADA" ? `Mover la llanta ${llanta.numero}` : "Montar llanta"}
      alCerrar={alCerrar}
      pie={
        <Pie
          alCerrar={alCerrar}
          enviando={enviando}
          texto="Montar"
          listo={!!llantaId && !!vehiculoId && !!posicion}
          alGuardar={() =>
            enviar(() =>
              apiInventario.montar(Number(llantaId), {
                vehiculoId: Number(vehiculoId),
                posicion,
                fecha,
                km: kmTexto.replace(/\D/g, "") || null,
                reemplazada: ocupaOtra ? reemplazada : null,
                nota,
              }),
            )
          }
        />
      }
    >
      {aviso && <div className="alert danger">{aviso}</div>}
      <div className="inventario-form">
        <div>
          <label>Llanta</label>
          <select value={llantaId} onChange={(e) => setLlantaId(e.target.value)} disabled={!!llanta}>
            <option value="">Elige una llanta disponible</option>
            {elegible.map((l) => (
              <option key={l.id} value={l.id}>
                {l.numero} · {l.marca}
                {l.referencia ? ` ${l.referencia}` : ""}
                {l.kmRodados ? ` · ${km(l.kmRodados)}` : " · nueva"}
              </option>
            ))}
          </select>
          {!llanta && elegible.length === 0 && <div className="dato-sec">No hay llantas disponibles: registra primero la compra.</div>}
        </div>
        <div>
          <label>Vehiculo</label>
          <select
            value={vehiculoId}
            onChange={(e) => {
              setVehiculoId(e.target.value);
              setPosicion("");
            }}
          >
            <option value="">Elige el vehiculo</option>
            {d.vehiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.placa}
                {v.configuracion ? ` (${v.configuracion})` : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Posicion</label>
          <select value={posicion} onChange={(e) => setPosicion(e.target.value)} disabled={!vehiculo}>
            <option value="">Elige la posicion</option>
            {posiciones.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
                {p.ocupada ? ` · tiene ${p.ocupada.numero}` : " · libre"}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Fecha</label>
          <input type="date" value={fecha} max={hoyLocal()} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div>
          <label>Km del vehiculo (odometro)</label>
          <input
            inputMode="numeric"
            value={kmTexto}
            placeholder={vehiculo?.odometro != null ? `GPS: ${Math.round(vehiculo.odometro)}` : "Sin GPS"}
            onChange={(e) => setKmTexto(e.target.value)}
          />
          <AvisoKm escrito={kmTexto} odometro={vehiculo?.odometro ?? null} />
        </div>
        {ocupaOtra && (
          <div>
            <label>La llanta {ocupaOtra.numero} que estaba ahi queda</label>
            <select value={reemplazada} onChange={(e) => setReemplazada(e.target.value as "DISPONIBLE" | "BAJA")}>
              <option value="DISPONIBLE">Disponible</option>
              <option value="BAJA">De baja (no sirve)</option>
            </select>
          </div>
        )}
        <div>
          <label>Nota (opcional)</label>
          <input value={nota} onChange={(e) => setNota(e.target.value)} />
        </div>
      </div>
      <div className="dato-sec" style={{ marginTop: "0.6rem" }}>
        Si dejas el km vacio, SOFI usa el odometro del GPS{vehiculo?.odometroEn ? ` (leido el ${fechaCorta(vehiculo.odometroEn)})` : ""}. Con el km de montaje y
        el de desmonte se saben los km que rueda cada llanta.
      </div>
    </Modal>
  );
}

/** Usar repuestos de un lote en un vehiculo. Desde el perfil del vehiculo llega con el vehiculo y la pieza. */
export function VentanaUsar({
  d,
  compra,
  vehiculoId: vehiculoInicial,
  parte: parteInicial,
  alCerrar,
  alGuardar,
}: {
  d: DatosInventario;
  compra: CompraInventario | null;
  vehiculoId?: number;
  parte?: string;
  alCerrar: () => void;
  alGuardar: (d: DatosInventario) => void;
}) {
  const [compraId, setCompraId] = useState(compra ? String(compra.id) : "");
  const [vehiculoId, setVehiculoId] = useState(vehiculoInicial ? String(vehiculoInicial) : "");
  const [cantidad, setCantidad] = useState("1");
  const [fecha, setFecha] = useState(hoyLocal());
  const [kmTexto, setKmTexto] = useState("");
  const [parte, setParte] = useState(parteInicial ?? "");
  const [nota, setNota] = useState("");
  const { enviando, aviso, enviar } = useEnvio(alGuardar);
  const lotes = d.compras.filter((c) => c.tipo === "REPUESTO" && c.disponibles > 0);
  const lote = lotes.find((c) => String(c.id) === compraId) ?? null;
  const vehiculo = d.vehiculos.find((v) => String(v.id) === vehiculoId) ?? null;
  const partes = vehiculo ? esquemaCamion(vehiculo.configuracion).partes.filter((p) => p.grupo !== "llantas") : [];
  return (
    <Modal
      titulo="Usar repuesto en un vehiculo"
      alCerrar={alCerrar}
      pie={
        <Pie
          alCerrar={alCerrar}
          enviando={enviando}
          texto="Guardar"
          listo={!!compraId && !!vehiculoId && Number(cantidad) > 0}
          alGuardar={() =>
            enviar(() =>
              apiInventario.usar({
                compraId: Number(compraId),
                vehiculoId: Number(vehiculoId),
                cantidad: Number(cantidad),
                fecha,
                km: kmTexto.replace(/\D/g, "") || null,
                parte: parte || null,
                nota,
              }),
            )
          }
        />
      }
    >
      {aviso && <div className="alert danger">{aviso}</div>}
      <div className="inventario-form">
        <div>
          <label>Repuesto</label>
          <select value={compraId} onChange={(e) => setCompraId(e.target.value)}>
            <option value="">Elige el repuesto</option>
            {lotes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.descripcion}
                {c.referencia ? ` ${c.referencia}` : ""} · quedan {c.disponibles} · {c.socio ?? "empresa"}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Cantidad</label>
          <input type="number" min={1} max={lote?.disponibles} value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
        </div>
        <div>
          <label>Vehiculo</label>
          <select value={vehiculoId} disabled={!!vehiculoInicial} onChange={(e) => setVehiculoId(e.target.value)}>
            <option value="">Elige el vehiculo</option>
            {d.vehiculos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.placa}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Pieza (opcional)</label>
          <select value={parte} onChange={(e) => setParte(e.target.value)} disabled={!vehiculo}>
            <option value="">Sin pieza</option>
            {partes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Fecha</label>
          <input type="date" value={fecha} max={hoyLocal()} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div>
          <label>Km del vehiculo (odometro)</label>
          <input
            inputMode="numeric"
            value={kmTexto}
            placeholder={vehiculo?.odometro != null ? `GPS: ${Math.round(vehiculo.odometro)}` : "Sin GPS"}
            onChange={(e) => setKmTexto(e.target.value)}
          />
          <AvisoKm escrito={kmTexto} odometro={vehiculo?.odometro ?? null} />
        </div>
        <div>
          <label>Nota (opcional)</label>
          <input value={nota} onChange={(e) => setNota(e.target.value)} />
        </div>
      </div>
      {lote && (
        <div className="dato-sec" style={{ marginTop: "0.6rem" }}>
          Costo: <strong>{moneda((Number(cantidad) || 0) * lote.costoUnitario)}</strong> · lo compro {lote.socio ?? "la empresa"}.
        </div>
      )}
    </Modal>
  );
}
