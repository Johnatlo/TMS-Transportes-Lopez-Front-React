/**
 * Las fichas de pendientes del Inicio, una por modulo de la barra lateral (se
 * agregan arrastrando su pestana al Inicio). En vez de la tabla entera, cada
 * una trae fichas de indicador: la cifra principal, dos datos al lado y lo
 * primero por atender, que abre su registro. "Abrir" lleva a la pantalla
 * completa. Cada una pide sus datos a la API de su modulo (las mismas reglas
 * de esa pantalla) solo cuando esta puesta.
 */
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { apiConductores, apiCuadro, apiGastos, apiSeguimiento } from "../../api/cliente";
import { useDatos } from "../../ganchos/useDatos";
import { agruparPorTanqueo } from "../cobros/cuadro/tanqueos";
import { useInicio } from "./DatosInicio";
import { BotonIr, ErrorTarjeta, Esqueleto, Marco } from "./MarcoTarjeta";
import { cifraCorta, Ficha, FichaPesos } from "./FichaInicio";
import { fechaCorta, hoyColombia } from "../../formato";

/** "$19,4 M" corto, para las fichas pequenas. */
const corto = (pesos: number) => {
  const c = cifraCorta(pesos);
  return `$${c.valor}${c.unidad ? ` ${c.unidad}` : ""}`;
};

/**
 * Tarjeta de un modulo: la ficha principal, las fichas pequenas y lo primero
 * por atender (abre su registro). Si no hay nada, "Al dia".
 */
function FichaModulo<T>({
  titulo,
  ruta,
  estado,
  filas,
  principal,
  minis,
  primero,
  vacio,
}: {
  titulo: string;
  ruta: string;
  estado: { cargando: boolean; error: string | null; recargar: () => void };
  filas: T[] | null;
  /** La ficha grande (con todas las filas). */
  principal: (filas: T[]) => ReactNode;
  /** Las fichas pequenas de al lado. */
  minis?: (filas: T[]) => ReactNode;
  /** Lo primero por atender: su texto y a donde lleva. */
  primero?: { texto: (f: T) => string; abrir: (f: T) => string };
  vacio: string;
}) {
  const navegar = useNavigate();
  return (
    <Marco titulo={titulo} acciones={<BotonIr ruta={ruta} texto="Abrir" />}>
      {!filas ? (
        estado.error ? (
          <ErrorTarjeta mensaje={estado.error} alReintentar={estado.recargar} />
        ) : (
          <Esqueleto filas={3} />
        )
      ) : filas.length === 0 ? (
        <Ficha tamano="grande" valor="Al dia" titulo={vacio} etiqueta="Nada pendiente" tono="ok" />
      ) : (
        <div className="ficha-modulo">
          <div className="fichas-fila">
            {principal(filas)}
            {minis?.(filas)}
          </div>
          {primero && (
            <button className="ficha-primero" onClick={() => navegar(primero.abrir(filas[0]))} title="Abrir">
              <span className="dato-sec">Primero:</span> <span className="ficha-primero-texto">{primero.texto(filas[0])}</span>
              <span aria-hidden="true">›</span>
            </button>
          )}
        </div>
      )}
    </Marco>
  );
}

/** Cuadro pagos por facturar: listos para facturar y enviados sin factura (la alerta de facturacion de cada viaje). */
function PorFacturar() {
  const d = useDatos(() => apiSeguimiento.papeles(), []);
  const filas = d.datos ? d.datos.filter((f) => f.alertaFacturacion).sort((a, b) => a.fecha.localeCompare(b.fecha)) : null;
  return (
    <FichaModulo
      titulo="Por facturar"
      ruta="/cuadro"
      estado={d}
      filas={filas}
      vacio="No hay viajes por facturar."
      principal={(f) => {
        const urgentes = f.filter((x) => x.alertaFacturacion!.nivel === "urgente").length;
        return (
          <Ficha
            tamano="grande"
            valor={f.length}
            unidad="viajes"
            titulo="Listos o enviados sin factura"
            etiqueta={urgentes ? `${urgentes} urgentes` : "A tiempo"}
            tono={urgentes ? "alerta" : "aviso"}
          />
        );
      }}
      minis={(f) => <Ficha tamano="mini" valor={corto(f.reduce((s, x) => s + (x.valorFlete ?? 0), 0))} titulo="en fletes" />}
      primero={{ texto: (f) => `${fechaCorta(f.fecha)} · ${f.placa} · ${f.empresa}`, abrir: (f) => `/cuadro?viaje=${f.id}` }}
    />
  );
}

/** Anticipos sin cruzar con los vales de la bomba (la pestana "Sin cruzar" de Anticipos). */
function AnticiposSinCruzar() {
  const d = useDatos(() => apiCuadro.cuadroAnticipos(), []);
  const filas = d.datos
    ? agruparPorTanqueo(d.datos)
        .filter((t) => t.cruce === "SIN_CRUZAR")
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
    : null;
  return (
    <FichaModulo
      titulo="Anticipos sin cruzar"
      ruta="/anticipos"
      estado={d}
      filas={filas}
      vacio="Todos los anticipos estan cruzados."
      principal={(f) => (
        <FichaPesos tamano="grande" pesos={f.reduce((s, t) => s + t.total, 0)} titulo="sin cruzar con la bomba" etiqueta="Bomba" tono="aviso" />
      )}
      minis={(f) => <Ficha tamano="mini" valor={f.length} unidad="tanqueos" titulo="por cruzar" />}
      primero={{ texto: (t) => `${fechaCorta(t.fecha)} · ${t.placa} · ${t.bomba ?? "sin bomba"}`, abrir: () => "/anticipos" }}
    />
  );
}

/** Cartera vencida: las facturas vencidas, de la mas vieja a la mas nueva. */
function CarteraVencida() {
  const d = useDatos(() => apiSeguimiento.cartera(), []);
  const filas = d.datos ? d.datos.facturas.filter((f) => f.diasVencida > 0 && f.valor > 0).sort((a, b) => b.diasVencida - a.diasVencida) : null;
  return (
    <FichaModulo
      titulo="Cartera vencida"
      ruta="/cartera"
      estado={d}
      filas={filas}
      vacio="No hay facturas vencidas."
      principal={(f) => (
        <FichaPesos
          tamano="grande"
          pesos={f.reduce((s, x) => s + x.valor, 0)}
          alerta
          titulo="vencido por cobrar"
          etiqueta={`${f.length} facturas`}
          tono="alerta"
        />
      )}
      minis={(f) => <Ficha tamano="mini" valor={f[0].diasVencida} unidad="dias" titulo="la mas vieja" />}
      primero={{
        texto: (f) => `${f.facturaNumero} · ${f.cliente} · hace ${f.diasVencida} dias`,
        abrir: (f) => `/cartera?factura=${encodeURIComponent(f.facturaNumero)}&empresa=${encodeURIComponent(f.empresa)}`,
      }}
    />
  );
}

/** Un pendiente del RNDC: manifiesto de contingencia o viaje entregado sin cumplir. */
interface PendienteRndc {
  id: number;
  placa: string;
  manifiesto: string;
  que: string;
  urgente: boolean;
  contingencia: boolean;
}

/** RNDC: los manifiestos de contingencia (falta el oficial) y los viajes entregados sin cumplir. */
function RndcPendientes() {
  const d = useInicio();
  const placa = (vehiculoId: number | null, placaRndc?: string | null) => d.vehiculo(vehiculoId)?.placa ?? placaRndc ?? "-";
  const contingencias: PendienteRndc[] = d.viajes
    .filter((v) => v.contingenciaEn && v.estado !== "ANULADO")
    .map((v) => ({
      id: v.id,
      placa: placa(v.vehiculoId, v.placaRndc),
      manifiesto: v.consecutivoManifiesto ?? "-",
      que: "contingencia, falta el oficial",
      urgente: true,
      contingencia: true,
    }));
  const porCumplir: PendienteRndc[] = d.porCumplir.map((v) => {
    const p = v.plazoCumplido!;
    return {
      id: v.id,
      placa: placa(v.vehiculoId, v.placaRndc),
      manifiesto: v.consecutivoManifiesto ?? "-",
      que: p.vencido ? "cumplido vencido" : `quedan ${p.diasHabilesRestantes} dias habiles`,
      urgente: p.vencido,
      contingencia: false,
    };
  });
  const filas = d.cargando ? null : [...contingencias, ...porCumplir.sort((a, b) => Number(b.urgente) - Number(a.urgente))];
  return (
    <FichaModulo
      titulo="RNDC"
      ruta="/historial"
      estado={{ cargando: d.cargando, error: d.error, recargar: d.recargar }}
      filas={filas}
      vacio="Nada pendiente en el RNDC."
      principal={(f) => {
        const vencidos = f.filter((x) => x.urgente && !x.contingencia).length;
        return (
          <Ficha
            tamano="grande"
            valor={f.length}
            unidad="pendientes"
            titulo="contingencias y por cumplir"
            etiqueta={vencidos ? `${vencidos} vencidos` : "En plazo"}
            tono={vencidos ? "alerta" : "aviso"}
          />
        );
      }}
      minis={(f) => <Ficha tamano="mini" valor={f.filter((x) => x.contingencia).length} unidad="" titulo="en contingencia" />}
      primero={{ texto: (f) => `${f.manifiesto} · ${f.placa} · ${f.que}`, abrir: (f) => `/historial?documentos=${f.id}` }}
    />
  );
}

/** Gastos del mes: lo que se causa este mes de cada gasto (sin anulados ni ingresos). */
function GastosDelMes() {
  const mes = hoyColombia().slice(0, 7);
  const d = useDatos(() => apiGastos.listar(), []);
  const filas = d.datos
    ? d.datos
        .filter((g) => !g.anulado && g.tipo === "GASTO")
        .map((g) => ({ g, delMes: g.causaciones.filter((c) => c.fecha.startsWith(mes)).reduce((s, c) => s + c.monto, 0) }))
        .filter((x) => x.delMes > 0)
        .sort((a, b) => b.delMes - a.delMes)
    : null;
  return (
    <FichaModulo
      titulo="Gastos del mes"
      ruta="/gastos"
      estado={d}
      filas={filas}
      vacio="Aun no hay gastos este mes."
      principal={(f) => <FichaPesos tamano="grande" pesos={f.reduce((s, x) => s + x.delMes, 0)} titulo="causado este mes" etiqueta="Gastos" tono="neutro" />}
      minis={(f) => <Ficha tamano="mini" valor={f.length} unidad="gastos" titulo="registrados" />}
      primero={{ texto: (x) => `El mayor: ${x.g.descripcion} · ${corto(x.delMes)}`, abrir: () => "/gastos" }}
    />
  );
}

/** Mes de las cuentas de los conductores que va hoy (corte el 26: del 27 en adelante ya es el siguiente). */
export function mesConductorDeHoy(hoy: string): string {
  const [a, m, dia] = hoy.split("-").map(Number);
  if (dia <= 26) return hoy.slice(0, 7);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
}

/** Cuentas conductores: viajes del periodo que va sin cuenta de viaje. */
function SinCuenta() {
  const mes = mesConductorDeHoy(hoyColombia());
  const d = useDatos(() => apiConductores.viajes(mes), [mes]);
  const filas = d.datos ? d.datos.filter((v) => !v.cuenta).sort((a, b) => a.fecha.localeCompare(b.fecha)) : null;
  return (
    <FichaModulo
      titulo="Viajes sin cuenta"
      ruta="/cuentas-conductores"
      estado={d}
      filas={filas}
      vacio="Todos los viajes del periodo tienen su cuenta."
      principal={(f) => <Ficha tamano="grande" valor={f.length} unidad="viajes" titulo="sin cuenta de viaje" etiqueta="Conductores" tono="aviso" />}
      minis={(f) => <Ficha tamano="mini" valor={new Set(f.map((v) => v.conductor ?? "")).size} unidad="" titulo="conductores" />}
      primero={{ texto: (v) => `${fechaCorta(v.fecha)} · ${v.placa} · ${v.conductor ?? "sin conductor"}`, abrir: () => "/cuentas-conductores" }}
    />
  );
}

/** Fichas por id (ver catalogoInicio.ts; los ids siguen siendo "tabla-..." para no perder los inicios guardados). */
export const TABLAS_INICIO: Record<string, () => JSX.Element> = {
  "tabla-por-facturar": PorFacturar,
  "tabla-anticipos": AnticiposSinCruzar,
  "tabla-cartera": CarteraVencida,
  "tabla-rndc": RndcPendientes,
  "tabla-gastos": GastosDelMes,
  "tabla-sin-cuenta": SinCuenta,
};
