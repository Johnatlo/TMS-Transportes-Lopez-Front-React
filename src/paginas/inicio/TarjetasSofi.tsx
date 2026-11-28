/**
 * Tarjetas del Inicio que salen del resumen (useResumen): "Sofi te cuenta" y
 * las de dinero (cifras del mes, dias de cobro, rentabilidad y reparto), con
 * fichas de indicador en vez de tablas.
 */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { moneda } from "../../api/cliente";
import type { GrupoSofi, ItemSofi, ParteResumen, PrioridadSofi, ResumenInicio } from "../../api/cliente";
import { BotonIr, ErrorTarjeta, Esqueleto, Marco } from "./MarcoTarjeta";
import { useResumen } from "./ResumenInicio";
import { variacion } from "./reglasInicio";
import { cifraCorta, etiquetaVariacion, Ficha, FichaPesos } from "./FichaInicio";

/** Nombre de un mes: "2026-11" -> "noviembre de 2026". */
export function nombreMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, 15)));
}

/** "2026-11" -> "Noviembre" (para titulos). */
function soloMes(mes: string): string {
  const n = nombreMes(mes).split(" ")[0];
  return n.charAt(0).toUpperCase() + n.slice(1);
}

/** "2026-12-01" -> "lun 01/12". */
export function diaCobro(fecha: string): string {
  const [a, m, d] = fecha.split("-").map(Number);
  const semana = new Intl.DateTimeFormat("es-CO", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, d))).replace(".", "");
  return `${semana} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}

/** $ 634.669.761 -> "$634,7 M" (para cifras grandes en poco espacio). */
export function millones(valor: number): string {
  if (Math.abs(valor) < 1_000_000) return moneda(valor);
  return `$${(valor / 1_000_000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M`;
}

/**
 * La parte del resumen de una tarjeta: el esqueleto mientras llega, el error
 * con reintentar, o la tarjeta con sus datos.
 */
function ConParte<K extends ParteResumen>({
  parte,
  titulo,
  acciones,
  children,
}: {
  parte: K;
  titulo: string | ((datos: NonNullable<ResumenInicio[K]>) => string);
  acciones?: ReactNode;
  children: (datos: NonNullable<ResumenInicio[K]>) => ReactNode;
}) {
  const { resumen, cargando, error, recargar } = useResumen();
  const datos = resumen?.[parte] as NonNullable<ResumenInicio[K]> | undefined;
  return (
    <Marco titulo={typeof titulo === "string" ? titulo : datos ? titulo(datos) : ""} acciones={acciones}>
      {datos ? children(datos) : cargando ? <Esqueleto filas={4} /> : <ErrorTarjeta mensaje={error ?? "No se pudo cargar."} alReintentar={recargar} />}
    </Marco>
  );
}

/** Un recordatorio de Sofi: el pendiente, su grupo y su prioridad. */
export interface Recordatorio {
  item: ItemSofi;
  grupo: GrupoSofi;
  prioridad: PrioridadSofi;
}

/**
 * Los recordatorios uno detras de otro, en orden de prioridad (1. documentos,
 * 2. papeles, 3. facturacion, 4. incidencias) y, dentro de cada grupo, los
 * urgentes primero.
 */
export function recordatorios(prioridades: PrioridadSofi[]): Recordatorio[] {
  return [...prioridades]
    .sort((a, b) => a.numero - b.numero)
    .flatMap((prioridad) =>
      prioridad.grupos.flatMap((grupo) =>
        [...grupo.items].sort((a, b) => Number(b.nivel === "urgente") - Number(a.nivel === "urgente")).map((item) => ({ item, grupo, prioridad })),
      ),
    );
}

/**
 * Sofi: una bolita violeta con ojos que parpadean. Respira tranquila si todo
 * esta al dia, atenta si hay pendientes y en durazno si hay algo urgente.
 */
export function SofiOrbe({ animo }: { animo: "tranquila" | "atenta" | "alerta" }) {
  return (
    <span className={`sofi-orbe ${animo}`} aria-hidden="true">
      <span className="sofi-ojo" />
      <span className="sofi-ojo" />
    </span>
  );
}

/**
 * Sofi te cuenta: un recordatorio a la vez, en orden de prioridad, con
 * flechas para pasar al siguiente y "Ver" para ir a la pantalla que lo
 * resuelve. Si el grupo tiene mas de los que trae, ofrece verlos todos.
 */
function SofiTeCuenta() {
  const { resumen, cargando, error, recargar } = useResumen();
  const navegar = useNavigate();
  const [i, setI] = useState(0);
  const lista = resumen?.sofi ? recordatorios(resumen.sofi) : null;
  const n = lista?.length ?? 0;
  // Si la lista se acorta (se reviso de nuevo), se vuelve al primero.
  useEffect(() => {
    if (i >= n) setI(0);
  }, [i, n]);

  const actual = lista && n ? lista[Math.min(i, n - 1)] : null;
  const urgentes = lista?.filter((r) => r.item.nivel === "urgente").length ?? 0;
  const mover = (paso: number) => setI((x) => (x + paso + n) % n);

  return (
    <section className="tarjeta-inicio sofi-tarjeta" aria-label="Sofi te cuenta">
      <header className="tarjeta-inicio-cabeza">
        <h2 className="titulo-tarjeta">Sofi te cuenta</h2>
        {n > 0 && (
          <span className="sofi-cuenta">
            {Math.min(i, n - 1) + 1} de {n}
            {urgentes > 0 && <span className="texto-vencido"> · {urgentes} urgentes</span>}
          </span>
        )}
        <button className="boton-icono-suave" onClick={recargar} disabled={cargando} title="Revisar de nuevo" aria-label="Revisar de nuevo">
          ↻
        </button>
      </header>
      <div className="sofi-cuerpo">
        {!lista ? (
          cargando ? (
            <>
              <SofiOrbe animo="atenta" />
              <p className="sofi-recordatorio dato-sec">Estoy revisando...</p>
            </>
          ) : (
            <ErrorTarjeta mensaje={error ?? "No se pudo cargar."} alReintentar={recargar} />
          )
        ) : !actual ? (
          <>
            <SofiOrbe animo="tranquila" />
            <p className="sofi-recordatorio">Todo esta al dia. No hay nada pendiente.</p>
          </>
        ) : (
          <>
            <SofiOrbe animo={actual.item.nivel === "urgente" ? "alerta" : "atenta"} />
            {/* key: cada recordatorio entra con su animacion. */}
            <div className="sofi-burbuja" key={i} aria-live="polite">
              <span className={`ficha-etiqueta ${actual.item.nivel === "urgente" ? "alerta" : "aviso"}`}>
                {actual.prioridad.numero} · {actual.prioridad.titulo}
              </span>
              <p className="sofi-recordatorio">{actual.item.texto}</p>
              <p className="sofi-detalle">
                {actual.grupo.titulo}
                {actual.item.detalle ? ` · ${actual.item.detalle}` : ""}
              </p>
            </div>
            <div className="sofi-controles">
              <button className="boton-icono-suave" onClick={() => mover(-1)} disabled={n < 2} aria-label="Recordatorio anterior" title="Anterior">
                ‹
              </button>
              <button className="btn-primary sofi-ir" onClick={() => navegar(actual.item.ruta)}>
                Ver
              </button>
              <button className="boton-icono-suave" onClick={() => mover(1)} disabled={n < 2} aria-label="Siguiente recordatorio" title="Siguiente">
                ›
              </button>
            </div>
            {actual.grupo.total > actual.grupo.items.length && (
              <button className="btn-link sofi-ver-todos" onClick={() => navegar(actual.grupo.ruta)}>
                Ver los {actual.grupo.total} de "{actual.grupo.titulo.toLowerCase()}"
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** Cifras del mes de los carros que el rol ve, contra el mes anterior hasta el mismo dia. */
function CifrasDelMes() {
  return (
    <ConParte parte="cifras" titulo={(c) => soloMes(c.mes)} acciones={<BotonIr ruta="/cuadro" texto="Cuadro pagos" />}>
      {(c) => {
        const vFletes = etiquetaVariacion(variacion(c.fletes, c.fletesMesAnteriorAlDia));
        const vViajes = etiquetaVariacion(variacion(c.viajes, c.viajesMesAnteriorAlDia));
        return (
          <div className="fichas-rejilla">
            <FichaPesos pesos={c.fletes} titulo="Fletes del mes" etiqueta={vFletes?.etiqueta ?? "Fletes"} tono={vFletes?.tono ?? "acento"} />
            <Ficha valor={c.viajes} unidad="viajes" titulo="Viajes del mes" etiqueta={vViajes?.etiqueta ?? "Viajes"} tono={vViajes?.tono ?? "neutro"} />
            <FichaPesos pesos={c.facturado} titulo="Facturado" etiqueta="Facturas" tono="neutro" />
            <FichaPesos pesos={c.cobrado} titulo="Cobrado" etiqueta="Pagado" tono="ok" />
            <FichaPesos pesos={c.porCobrar} titulo="Por cobrar" etiqueta="Cartera" tono="neutro" />
            <FichaPesos
              pesos={c.sinFacturar}
              titulo="Viajes sin factura"
              etiqueta={c.sinFacturar > 0 ? "Atender" : "Al dia"}
              tono={c.sinFacturar > 0 ? "alerta" : "ok"}
              alerta={c.sinFacturar > 0}
            />
          </div>
        );
      }}
    </ConParte>
  );
}

/** Dias de cobro: lo vencido en grande y lo que vence en los proximos 15 dias. */
function DiasDeCobro() {
  const navegar = useNavigate();
  return (
    <ConParte parte="cobros" titulo="Dias de cobro" acciones={<BotonIr ruta="/cartera" texto="Cartera" />}>
      {(c) => (
        <div className="cobros-inicio">
          {c.vencido.facturas > 0 ? (
            <button className="ficha-boton" onClick={() => navegar("/cartera")} title="Ver la cartera">
              <FichaPesos
                tamano="grande"
                pesos={c.vencido.total}
                alerta
                etiqueta={`${c.vencido.facturas} facturas vencidas`}
                tono="alerta"
                titulo={`de ${c.vencido.clientes} cliente(s): llamar y cobrar`}
              />
            </button>
          ) : (
            <Ficha tamano="grande" valor="Al dia" titulo="No hay facturas vencidas" etiqueta="Cartera" tono="ok" />
          )}
          {c.proximos.length === 0 ? (
            <p className="dato-sec">No vence nada en los proximos 15 dias.</p>
          ) : (
            <ul className="cobros-dias">
              {c.proximos.slice(0, 4).map((d) => (
                <li key={d.fecha} title={d.facturas.map((f) => `${f.numero} · ${f.cliente} · ${moneda(f.valor)}`).join("\n")}>
                  <span className="cobro-dia">{diaCobro(d.fecha)}</span>
                  <span className="cobro-clientes dato-sec">{[...new Set(d.facturas.map((f) => f.cliente))].join(", ")}</span>
                  <strong>{millones(d.total)}</strong>
                </li>
              ))}
              {c.proximos.length > 4 && <li className="dato-sec cobros-mas">y {c.proximos.length - 4} dia(s) mas con cobros</li>}
            </ul>
          )}
        </div>
      )}
    </ConParte>
  );
}

/** Rentabilidad del mes: la utilidad en grande, la de cada grupo en fichas y los carros que mas y menos dejan. */
function RentabilidadDelMes() {
  return (
    <ConParte parte="rentabilidad" titulo="Rentabilidad del mes" acciones={<BotonIr ruta="/rentabilidad" texto="Rentabilidad" />}>
      {(r) => (
        <div className="rentabilidad-inicio">
          <div className="fichas-fila">
            <FichaPesos
              tamano="grande"
              pesos={r.total}
              alerta={r.total < 0}
              titulo="Utilidad que va"
              etiqueta={`${soloMes(r.mes)} · en curso`}
              tono={r.total < 0 ? "alerta" : "acento"}
            />
            {r.grupos.length > 1 &&
              r.grupos.map((g) => (
                <FichaPesos
                  key={g.nombre}
                  tamano="mini"
                  pesos={g.utilidad}
                  alerta={g.utilidad < 0}
                  titulo={g.nombre}
                  etiqueta={`${cifraCorta(g.ingresos).valor} ${cifraCorta(g.ingresos).unidad} ingresos`}
                />
              ))}
          </div>
          {r.mejores.length > 0 && (
            <p className="rentabilidad-placas">
              <span className="dato-sec">Mas dejan:</span>
              {r.mejores.map((v) => (
                <span key={v.placa} className="pastilla-placa">
                  {v.placa} {millones(v.utilidad)}
                </span>
              ))}
            </p>
          )}
          {r.peores.length > 0 && (
            <p className="rentabilidad-placas">
              <span className="dato-sec">Menos dejan:</span>
              {r.peores.map((v) => (
                <span key={v.placa} className="pastilla-placa baja">
                  {v.placa} {millones(v.utilidad)}
                </span>
              ))}
            </p>
          )}
        </div>
      )}
    </ConParte>
  );
}

/** Reparto a socios del mes anterior: lo de cada socio y si ya se aprobo. */
function RepartoDelMes() {
  return (
    <ConParte parte="reparto" titulo="Reparto a socios" acciones={<BotonIr ruta="/reparto" texto="Reparto" />}>
      {(r) => (
        <div className="reparto-inicio">
          <span className={`ficha-etiqueta ${r.aprobado ? "ok" : "aviso"}`}>
            {soloMes(r.mes)} · {r.aprobado ? "aprobado" : r.cerrado ? "cerrado, falta aprobarlo" : "falta cerrar el mes en Gastos"}
          </span>
          {r.socios.length === 0 ? (
            <p className="dato-sec">Sin reparto para mostrar.</p>
          ) : (
            <div className="fichas-rejilla">
              {r.socios.map((s) => (
                <FichaPesos key={s.nombre} pesos={s.neto} alerta={s.neto < 0} titulo={s.nombre} />
              ))}
            </div>
          )}
          {r.pendientes.length > 0 && <p className="dato-sec">Meses anteriores sin aprobar: {r.pendientes.map(nombreMes).join(", ")}.</p>}
          {!r.aprobado && <p className="dato-sec">Es lo que da el calculo hoy; cambia hasta que se apruebe.</p>}
        </div>
      )}
    </ConParte>
  );
}

/** Tarjetas del resumen, por id (ver catalogoInicio.ts). */
export const TARJETAS_SOFI: Record<string, () => JSX.Element> = {
  sofi: SofiTeCuenta,
  "cifras-mes": CifrasDelMes,
  "dias-cobro": DiasDeCobro,
  "rentabilidad-mes": RentabilidadDelMes,
  "reparto-mes": RepartoDelMes,
};
