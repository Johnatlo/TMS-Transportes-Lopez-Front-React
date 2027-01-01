/**
 * Reparto a socios > Ajuste historico (solo el rol total): calculo
 * promediado de lo que no se les cobro a los carros antes de SOFI (aportes y
 * prestaciones de sus conductores y su parte de la oficina), con todo
 * editable porque nada se sabe con certeza (ver calculoAjusteHistorico.ts). Se
 * guarda en el servidor para seguirlo ajustando; el calculo es del navegador.
 */
import { Fragment, useEffect, useMemo, useState } from "react";
import { apiUtilidades } from "../../../api/cliente";
import {
  ajusteInicial,
  anioDeLey,
  calcularAjuste,
  carroNuevo,
  conceptosOficinaEf,
  CONCEPTOS_EF,
  mesesEntre,
  numeroPegado,
  oficinaEfAnio,
  personalDeEf,
} from "./calculoAjusteHistorico";
import type { AjusteHistorico as Ajuste, AnioAjuste, CarroAjuste, ConceptoEf, OtroCargo, PersonaOficina, ResultadoAjuste } from "./calculoAjusteHistorico";
import { moneda, placaConGuion } from "../../../formato";
import { confirmar } from "../../../componentes/Confirmar";

/** Campo numerico que deja el texto mientras se escribe. */
function Numero({
  valor,
  alCambiar,
  ancho = "6rem",
  vacio = false,
}: {
  valor: number | undefined;
  alCambiar: (v: number | undefined) => void;
  ancho?: string;
  vacio?: boolean;
}) {
  const [texto, setTexto] = useState(valor === undefined ? "" : String(valor));
  useEffect(() => setTexto(valor === undefined ? "" : String(valor)), [valor]);
  return (
    <input
      type="text"
      inputMode="decimal"
      style={{ width: ancho, textAlign: "right" }}
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        const limpio = e.target.value.replace(/\./g, "").replace(",", ".").trim();
        if (limpio === "" && vacio) alCambiar(undefined);
        else if (limpio !== "" && Number.isFinite(Number(limpio))) alCambiar(Number(limpio));
      }}
    />
  );
}

/** Campo de mes (AAAA-MM); vacio = lo general. */
function Mes({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  return <input type="month" value={valor} onChange={(e) => alCambiar(e.target.value)} style={{ width: "10.5rem" }} />;
}

const COLUMNAS_ANIO: Array<[keyof AnioAjuste, string, string]> = [
  ["smmlv", "Minimo", "8rem"],
  ["basicoConductor", "Basico conductor (0 = minimo)", "8rem"],
  ["auxilio", "Auxilio", "6.5rem"],
  ["pension", "Pension %", "4rem"],
  ["saludEmpresa", "Salud empresa %", "4rem"],
  ["arl", "ARL %", "4rem"],
  ["caja", "Caja %", "4rem"],
  ["prima", "Prima %", "4rem"],
  ["cesantias", "Cesantias %", "4rem"],
  ["intereses", "Int. cesantias %", "4rem"],
  ["vacaciones", "Vacaciones %", "4rem"],
  ["yaCargado", "Ya cargado % del basico", "4rem"],
  ["arlOficina", "ARL oficina %", "4rem"],
  ["oficinaAnual", "Otros gastos de oficina del año (ademas de los estados financieros)", "9rem"],
  ["oficinaYaRepartida", "Oficina ya repartida %", "4rem"],
];

/** Descarga el ajuste en Excel: por carro, por socio, por carro y año, y los parametros. */
async function exportar(a: Ajuste, r: ResultadoAjuste) {
  const { descargarLibro } = await import("../../../componentes/excelTabla");
  const detalle = r.carros.flatMap((c) => c.anios.map((y) => ({ c, y })));
  await descargarLibro(
    [
      {
        nombre: "Por carro",
        columnas: [
          { titulo: "Carro", valores: r.carros.map((c) => c.placa) },
          { titulo: "Dueños", valores: a.carros.map((c) => c.socios) },
          { titulo: "Conductores", valores: a.carros.map((c) => c.conductores), derecha: true },
          { titulo: "Basico conductores", valores: a.carros.map((c) => (c.basicoFijo ? c.basicoFijo : "El del año (minimo)")), derecha: true },
          { titulo: "Se cobra", valores: r.carros.map((c) => (c.cobrar ? "Si" : "No (lo asume la empresa)")) },
          { titulo: "Meses", valores: r.carros.map((c) => c.meses), derecha: true },
          { titulo: "Aportes y prestaciones", valores: r.carros.map((c) => c.aportes), derecha: true },
          { titulo: "Oficina", valores: r.carros.map((c) => c.oficina), derecha: true },
          { titulo: "Otros cargos", valores: r.carros.map((c) => c.otros), derecha: true },
          { titulo: "Total", valores: r.carros.map((c) => c.total), derecha: true },
          { titulo: "Sin repartir", valores: r.carros.map((c) => c.saldoSinRepartir ?? ""), derecha: true },
          { titulo: "Queda para repartir", valores: r.carros.map((c) => c.quedaParaRepartir ?? ""), derecha: true },
          { titulo: "Nota", valores: a.carros.map((c) => c.nota) },
        ],
      },
      {
        nombre: "Por socio",
        columnas: [
          { titulo: "Socio", valores: r.socios.map((s) => s.socio) },
          { titulo: "Carros", valores: r.socios.map((s) => s.carros.join(", ")) },
          { titulo: "Total a cobrar", valores: r.socios.map((s) => s.total), derecha: true },
        ],
      },
      {
        nombre: "Por carro y año",
        columnas: [
          { titulo: "Carro", valores: detalle.map((d) => d.c.placa) },
          { titulo: "Año", valores: detalle.map((d) => String(d.y.anio)) },
          { titulo: "Meses", valores: detalle.map((d) => d.y.meses), derecha: true },
          { titulo: "Meses con aportes", valores: detalle.map((d) => d.y.mesesAportes), derecha: true },
          { titulo: "Aportes y prestaciones", valores: detalle.map((d) => d.y.aportes), derecha: true },
          { titulo: "Meses con oficina", valores: detalle.map((d) => d.y.mesesOficina), derecha: true },
          { titulo: "Oficina", valores: detalle.map((d) => d.y.oficina), derecha: true },
          { titulo: "Otros cargos", valores: detalle.map((d) => d.y.otros), derecha: true },
          { titulo: "Total", valores: detalle.map((d) => d.y.aportes + d.y.oficina + d.y.otros), derecha: true },
        ],
      },
      {
        nombre: "Personal de oficina",
        columnas: [
          { titulo: "Nombre o cargo", valores: (a.personal ?? []).map((x) => x.nombre) },
          { titulo: "Sueldo", valores: (a.personal ?? []).map((x) => (x.minimo ? "Minimo de cada año" : x.sueldo)), derecha: true },
          { titulo: "Desde", valores: (a.personal ?? []).map((x) => x.desde) },
          { titulo: "Hasta", valores: (a.personal ?? []).map((x) => x.hasta) },
          { titulo: "Con prestaciones", valores: (a.personal ?? []).map((x) => (x.prestaciones ? "Si" : "No")) },
          { titulo: "Meses", valores: r.personal.map((x) => x.meses), derecha: true },
          { titulo: "Costo en el periodo", valores: r.personal.map((x) => x.costo), derecha: true },
        ],
      },
      {
        nombre: "Otros cargos",
        columnas: [
          { titulo: "Concepto", valores: (a.otros ?? []).map((x) => x.concepto) },
          { titulo: "Desde", valores: (a.otros ?? []).map((x) => x.desde) },
          { titulo: "Hasta", valores: (a.otros ?? []).map((x) => x.hasta) },
          { titulo: "Valor", valores: (a.otros ?? []).map((x) => x.valor), derecha: true },
          { titulo: "Carros", valores: (a.otros ?? []).map((x) => x.placas || "Todos") },
        ],
      },
      {
        nombre: "Estados financieros",
        columnas: [
          { titulo: "Concepto", valores: [...CONCEPTOS_EF.map(([, t]) => t), "Va a la oficina del ajuste", "Ingresos de la empresa"] },
          {
            titulo: "Es oficina",
            valores: [
              ...CONCEPTOS_EF.map(([k]) =>
                k === "personal" ? (a.efPersonal !== false ? "Si (personal de oficina)" : "No") : conceptosOficinaEf(a).includes(k) ? "Si" : "No",
              ),
              "",
              a.oficinaPor === "ingresos" ? "La oficina se reparte por ingresos" : "",
            ],
          },
          ...a.anios
            .filter((y) => y.ef || y.ingresos)
            .map((y) => ({
              titulo: String(y.anio),
              valores: [...CONCEPTOS_EF.map(([k]) => y.ef?.[k] ?? 0), oficinaEfAnio(a, y), y.ingresos ?? 0],
              derecha: true,
            })),
        ],
      },
      {
        nombre: "Parametros",
        columnas: [
          { titulo: "Año", valores: a.anios.map((y) => String(y.anio)) },
          ...COLUMNAS_ANIO.map(([k, t]) => ({ titulo: t, valores: a.anios.map((y) => Number(y[k])), derecha: true })),
        ],
      },
    ],
    "ajuste-historico",
  );
}

/**
 * Gastos de administracion de los estados financieros por año: que conceptos
 * son de oficina y cuanto va a la oficina de cada año. Se puede pegar un
 * bloque copiado de Excel (conceptos en filas, años en columnas) desde la
 * celda donde se pega.
 */
function EstadosFinancieros({ a, anios, cambiar }: { a: Ajuste; anios: AnioAjuste[]; cambiar: (n: Partial<Ajuste>) => void }) {
  const marcados = conceptosOficinaEf(a);
  const conPersonal = a.efPersonal !== false;
  const valores = (cambios: Array<{ anio: number; concepto: ConceptoEf; valor: number | undefined }>) =>
    cambiar({
      anios: a.anios.map((y) => {
        const suyos = cambios.filter((c) => c.anio === y.anio);
        if (!suyos.length) return y;
        const ef = { ...(y.ef ?? {}) };
        for (const c of suyos) {
          if (c.valor === undefined) delete ef[c.concepto];
          else ef[c.concepto] = c.valor;
        }
        return { ...y, ef: Object.keys(ef).length ? ef : undefined };
      }),
    });
  const pegar = (fila: number, columna: number, texto: string) => {
    const filas = texto.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
    const cambios: Array<{ anio: number; concepto: ConceptoEf; valor: number | undefined }> = [];
    filas.forEach((linea, i) =>
      linea.split("\t").forEach((celda, j) => {
        const concepto = CONCEPTOS_EF[fila + i]?.[0];
        const anio = anios[columna + j]?.anio;
        if (concepto && anio !== undefined) cambios.push({ anio, concepto, valor: numeroPegado(celda) });
      }),
    );
    valores(cambios);
  };
  const marcar = (k: ConceptoEf, si: boolean) =>
    k === "personal" ? cambiar({ efPersonal: si }) : cambiar({ efConceptos: si ? [...marcados, k] : marcados.filter((x) => x !== k) });
  return (
    <div className="panel ajuste-panel" style={{ marginBottom: "0.8rem" }}>
      <h3>Estados financieros (gastos de administracion)</h3>
      <div className="ajuste-nota">
        Los gastos de administracion de las notas de los estados financieros de cada año. Lo marcado como oficina se suma a la oficina de ese año y se reparte
        entre los carros como los demas gastos de oficina. Si se marca "Gastos de personal", esa cifra es el personal de oficina del año y la lista de personas
        no cuenta en ese año (solo en los años sin estados financieros). Para llenarla rapido: copia en Excel el bloque de valores (conceptos en filas, años en
        columnas, en este mismo orden) y pegalo en la primera casilla.
      </div>
      <div className="ajuste-scroll">
        <table className="tabla tabla-compacta">
          <thead>
            <tr>
              <th>Es oficina</th>
              <th>Concepto</th>
              {anios.map((y) => (
                <th key={y.anio} className="num">
                  {y.anio}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CONCEPTOS_EF.map(([k, titulo], fila) => (
              <tr key={k}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`${titulo} es oficina`}
                    checked={k === "personal" ? conPersonal : marcados.includes(k)}
                    onChange={(e) => marcar(k, e.target.checked)}
                  />
                </td>
                <td>{k === "personal" ? `${titulo} (personal de oficina)` : titulo}</td>
                {anios.map((y, columna) => (
                  <td
                    key={y.anio}
                    className="num"
                    onPaste={(e) => {
                      const texto = e.clipboardData.getData("text");
                      if (!/[\t\n]/.test(texto.trim())) return;
                      e.preventDefault();
                      pegar(fila, columna, texto);
                    }}
                  >
                    <Numero valor={y.ef?.[k]} vacio ancho="8rem" alCambiar={(v) => valores([{ anio: y.anio, concepto: k, valor: v }])} />
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td />
              <td className="dato-sec">Total gastos de administracion</td>
              {anios.map((y) => (
                <td key={y.anio} className="num dato-sec">
                  {y.ef ? moneda(CONCEPTOS_EF.reduce((s, [k]) => s + (y.ef?.[k] ?? 0), 0)) : ""}
                </td>
              ))}
            </tr>
            <tr>
              <td />
              <td>
                <strong>Va a la oficina del ajuste</strong>
              </td>
              {anios.map((y) => (
                <td key={y.anio} className="num">
                  <strong>{y.ef ? moneda(oficinaEfAnio(a, y)) : ""}</strong>
                  {y.ef && personalDeEf(a, y) && <div className="dato-sec">con su personal</div>}
                </td>
              ))}
            </tr>
            <tr>
              <td />
              <td>
                Ingresos de la empresa
                <div className="dato-sec">estado de resultados (para la oficina por ingresos)</div>
              </td>
              {anios.map((y) => (
                <td key={y.anio} className="num">
                  <Numero
                    valor={y.ingresos}
                    vacio
                    ancho="8rem"
                    alCambiar={(v) => cambiar({ anios: a.anios.map((x) => (x.anio === y.anio ? { ...x, ingresos: v } : x)) })}
                  />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Pantalla del ajuste historico. */
export default function AjusteHistorico() {
  const [a, setA] = useState<Ajuste | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [cambiado, setCambiado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);

  /** La flota actual con sus dueños, para arrancar. */
  const desdeFlota = async () => {
    const ps = await apiUtilidades.participaciones();
    return ajusteInicial(ps.map((p) => carroNuevo(p.placa, p.vigentes.map((v) => `${v.socio} ${v.porcentaje}%`).join("; "))));
  };

  useEffect(() => {
    apiUtilidades
      .ajusteHistorico()
      .then(async (g) => {
        if (g?.datos) {
          setA(g.datos as Ajuste);
          setGuardadoEn(g.actualizadoEn);
        } else setA(await desdeFlota());
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const r = useMemo(() => (a ? calcularAjuste(a) : null), [a]);
  if (error && !a) return <div className="alert danger">{error}</div>;
  if (!a || !r) return <div className="dato-sec">Cargando...</div>;

  const cambiar = (n: Partial<Ajuste>) => {
    setA({ ...a, ...n });
    setCambiado(true);
  };
  const cambiarAnio = (anio: number, n: Partial<AnioAjuste>) => cambiar({ anios: a.anios.map((y) => (y.anio === anio ? { ...y, ...n } : y)) });
  const cambiarCarro = (id: string, n: Partial<CarroAjuste>) => cambiar({ carros: a.carros.map((c) => (c.id === id ? { ...c, ...n } : c)) });
  const personal = a.personal ?? [];
  const otros = a.otros ?? [];
  const cambiarPersona = (id: string, n: Partial<PersonaOficina>) => cambiar({ personal: personal.map((x) => (x.id === id ? { ...x, ...n } : x)) });
  const cambiarOtro = (id: string, n: Partial<OtroCargo>) => cambiar({ otros: otros.map((x) => (x.id === id ? { ...x, ...n } : x)) });
  const costoPersona = new Map(r.personal.map((x) => [x.id, x]));
  const aniosRango = [...new Set(mesesEntre(a.desde, a.hasta).map((m) => Number(m.slice(0, 4))))];
  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      const g = await apiUtilidades.guardarAjusteHistorico(a);
      setGuardadoEn(g?.actualizadoEn ?? null);
      setCambiado(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  };
  const carroDe = new Map(r.carros.map((c) => [c.id, c]));
  /** Algun carro tiene su plata sin repartir: el resultado muestra lo que queda despues del ajuste. */
  const conSaldo = r.carros.some((c) => c.saldoSinRepartir !== undefined);
  /** Minimo del ultimo año con parametros (para arrancar un valor fijo). */
  const minimoUltimo = [...a.anios].sort((x, y) => y.anio - x.anio)[0]?.smmlv ?? 0;

  return (
    <>
      <details className="ajuste-nota ajuste-ayuda">
        <summary>¿Que calcula esta herramienta?</summary>
        Calculo promediado de lo que no se les cobro a los carros antes de SOFI: los aportes y prestaciones de la empresa por sus conductores (pension, ARL,
        caja, prima, cesantias e intereses, vacaciones; los cuadros solo llevaban salud y pension 4 + 4, que son del conductor) y su parte de los gastos de la
        oficina (su personal y los otros gastos), mas otros cargos que quedaron sin repartir (gastos, creditos, liquidaciones extra). Todo se puede cambiar: las
        fechas generales y las de cada carro (vacias = las generales), los valores de cada año, a quien se le cobra. Lo que no se le cobra a un carro lo asume
        la empresa. Las liquidaciones de los conductores y del personal que salio ya van incluidas: la prima, las cesantias, sus intereses y las vacaciones se
        cuentan mes a mes; lo extra (indemnizaciones, dias pendientes) va en otros cargos.
      </details>
      <div className="barra-envio" style={{ marginBottom: "0.8rem", flexWrap: "wrap", gap: "0.5rem" }}>
        <button className="btn-primary" disabled={guardando || !cambiado} onClick={guardar}>
          {guardando ? "Guardando..." : "Guardar"}
        </button>
        <span className="dato-sec">{cambiado ? "Hay cambios sin guardar" : guardadoEn ? `Guardado ${guardadoEn}` : "Sin guardar"}</span>
        <button className="btn-secondary" onClick={() => exportar(a, r)}>
          Exportar a Excel
        </button>
        <button
          className="btn-link"
          onClick={async () => {
            if (!(await confirmar("Se vuelve a empezar con la flota actual y los valores de ley (se pierde lo que no este guardado). ¿Seguir?"))) return;
            setA(await desdeFlota());
            setCambiado(true);
          }}
        >
          Empezar de nuevo
        </button>
        {error && <span className="alert danger">{error}</span>}
      </div>

      <div className="panel ajuste-panel" style={{ marginBottom: "0.8rem" }}>
        <h3>Resultado</h3>
        <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap", marginBottom: "0.6rem" }}>
          <div>
            <div className="dato-sec">Total que no se cobro</div>
            <strong style={{ fontSize: "1.3rem" }}>{moneda(r.total)}</strong>
          </div>
          <div>
            <div className="dato-sec">Se cobra a los socios</div>
            <strong style={{ fontSize: "1.3rem" }}>{moneda(r.cobrado)}</strong>
          </div>
          <div>
            <div className="dato-sec">Lo asume la empresa</div>
            <strong style={{ fontSize: "1.3rem" }}>{moneda(r.asumido)}</strong>
          </div>
        </div>
        {r.faltanAnios.length > 0 && (
          <div className="alert warning" style={{ marginBottom: "0.6rem" }}>
            Faltan los valores de {r.faltanAnios.join(", ")}: esos meses no suman. Agregalos en "Valores por año".
          </div>
        )}
        {r.faltanIngresos.length > 0 && (
          <div className="alert warning" style={{ marginBottom: "0.6rem" }}>
            La oficina se reparte por ingresos y faltan los ingresos de la empresa de {r.faltanIngresos.join(", ")}: esos años no suman oficina. Agregalos en
            "Estados financieros".
          </div>
        )}
        {r.sinRepartir > 0 && (
          <div className="alert warning" style={{ marginBottom: "0.6rem" }}>
            {moneda(r.sinRepartir)} de oficina u otros cargos cayeron en meses sin carros a quien darselos (revisa sus fechas): no estan en el total.
          </div>
        )}
        <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", alignItems: "flex-start" }}>
          <div className="ajuste-scroll">
            <table className="tabla tabla-compacta">
              <thead>
                <tr>
                  <th>Socio</th>
                  <th>Carros</th>
                  <th className="num">A cobrar</th>
                </tr>
              </thead>
              <tbody>
                {r.socios.map((s) => (
                  <tr key={s.socio}>
                    <td>{s.socio}</td>
                    <td className="dato-sec">{s.carros.map(placaConGuion).join(", ")}</td>
                    <td className="num">{moneda(s.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ajuste-scroll">
            <table className="tabla tabla-compacta">
              <thead>
                <tr>
                  <th>Carro</th>
                  <th className="num">Meses</th>
                  <th className="num">Aportes y prestaciones</th>
                  <th className="num">Oficina</th>
                  <th className="num">Otros cargos</th>
                  <th className="num">Total</th>
                  {conSaldo && <th className="num">Sin repartir</th>}
                  {conSaldo && <th className="num">Queda para repartir</th>}
                </tr>
              </thead>
              <tbody>
                {r.carros.map((c) => (
                  <Fragment key={c.id}>
                    <tr style={{ cursor: "pointer", opacity: c.cobrar ? 1 : 0.6 }} onClick={() => setAbierto(abierto === c.id ? null : c.id)}>
                      <td>
                        {abierto === c.id ? "▾" : "▸"} {placaConGuion(c.placa)}
                        {!c.cobrar && <span className="dato-sec"> (no se cobra)</span>}
                      </td>
                      <td className="num">{c.meses}</td>
                      <td className="num">{moneda(c.aportes)}</td>
                      <td className="num">{moneda(c.oficina)}</td>
                      <td className="num">{moneda(c.otros)}</td>
                      <td className="num">
                        <strong>{moneda(c.total)}</strong>
                      </td>
                      {conSaldo && <td className="num">{c.saldoSinRepartir === undefined ? "" : moneda(c.saldoSinRepartir)}</td>}
                      {conSaldo && (
                        <td className="num">
                          <strong>{c.quedaParaRepartir === undefined ? "" : moneda(c.quedaParaRepartir)}</strong>
                        </td>
                      )}
                    </tr>
                    {abierto === c.id &&
                      c.anios.map((y) => (
                        <tr key={`${c.id}-${y.anio}`} className="dato-sec-inline">
                          <td style={{ paddingLeft: "1.5rem" }}>{y.anio}</td>
                          <td className="num">{y.meses}</td>
                          <td className="num">
                            {moneda(y.aportes)} ({y.mesesAportes} m)
                          </td>
                          <td className="num">
                            {moneda(y.oficina)} ({y.mesesOficina} m)
                          </td>
                          <td className="num">{moneda(y.otros)}</td>
                          <td className="num">{moneda(y.aportes + y.oficina + y.otros)}</td>
                          {conSaldo && <td />}
                          {conSaldo && <td />}
                        </tr>
                      ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="panel ajuste-panel" style={{ marginBottom: "0.8rem" }}>
        <h3>Fechas generales</h3>
        <div style={{ display: "flex", gap: "1.2rem", flexWrap: "wrap" }}>
          <label>
            Periodo del ajuste <Mes valor={a.desde} alCambiar={(v) => cambiar({ desde: v })} /> a{" "}
            <Mes valor={a.hasta} alCambiar={(v) => cambiar({ hasta: v })} />
          </label>
          <label>
            La empresa pago los aportes de <Mes valor={a.aportesDesde} alCambiar={(v) => cambiar({ aportesDesde: v })} /> a{" "}
            <Mes valor={a.aportesHasta} alCambiar={(v) => cambiar({ aportesHasta: v })} />
          </label>
          <label>
            Oficina que no se repartio, de <Mes valor={a.oficinaDesde} alCambiar={(v) => cambiar({ oficinaDesde: v })} /> a{" "}
            <Mes valor={a.oficinaHasta} alCambiar={(v) => cambiar({ oficinaHasta: v })} />
          </label>
          <label>
            Reparto de la oficina{" "}
            <select value={a.oficinaPor ?? "peso"} onChange={(e) => cambiar({ oficinaPor: e.target.value as "peso" | "ingresos" })}>
              <option value="peso">Entre los carros del ajuste, por su peso</option>
              <option value="ingresos">Por ingresos: producido del carro frente a los ingresos de la empresa</option>
            </select>
          </label>
          <label>
            % salarial del producido <Numero valor={a.pctSalarial} alCambiar={(v) => cambiar({ pctSalarial: v ?? 0 })} ancho="4rem" />
          </label>
        </div>
        <div className="ajuste-nota" style={{ marginTop: "0.6rem", marginBottom: 0 }}>
          Un "a" vacio es hasta el final del periodo. Cada carro puede tener sus propias fechas abajo. Oficina por ingresos: a cada carro le toca la parte de la
          oficina de cada año igual a su producido frente a los ingresos de la empresa ese año (fila "Ingresos de la empresa" en los estados financieros); el
          resto es de los demas ingresos (otros carros y terceros), asi que no importa que carros esten en el ajuste ni su peso.
        </div>
      </div>

      <div className="panel ajuste-panel" style={{ marginBottom: "0.8rem" }}>
        <h3>Valores por año</h3>
        <div className="ajuste-nota">
          Minimo y auxilio de ley de cada año; basico conductor: lo que se les pagaba si no era el minimo (0 = el minimo); porcentajes de la empresa (salud de
          la empresa en 0 por la exoneracion; ARL de los conductores riesgo 4 y de la oficina riesgo 1). "Ya cargado": lo que el cuadro ya le cobraba al carro,
          en % del basico (salud y pension 4 + 4 = 8). Otros gastos de oficina del año: lo que no este en los estados financieros (abajo), sin el personal; "ya
          repartida": lo que ya se les cobraba a los carros. Vienen precargados con los de ley: minimo y auxilio de los decretos de cada año (2015 a 2026);
          pension 12 % (Ley 797 de 2003), ARL riesgo IV 4,35 % y riesgo I 0,522 % (Decreto 1772 de 1994), caja 4 %, prima y cesantias 8,33 %, intereses 12 %,
          vacaciones 4,17 %; salud de la empresa, SENA e ICBF en 0 por la exoneracion de las sociedades (art. 114-1 del Estatuto Tributario, desde 2013). Si la
          empresa no tenia la exoneracion algun año (por ejemplo, si era persona natural), pon salud de la empresa en 8,5.
        </div>
        <div className="ajuste-scroll">
          <table className="tabla tabla-compacta">
            <thead>
              <tr>
                <th>Año</th>
                {COLUMNAS_ANIO.map(([k, t]) => (
                  <th key={k} className="num">
                    {t}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {a.anios.map((y) => (
                <tr key={y.anio}>
                  <td>{y.anio}</td>
                  {COLUMNAS_ANIO.map(([k, , ancho]) => (
                    <td key={k} className="num">
                      <Numero valor={Number(y[k])} alCambiar={(v) => cambiarAnio(y.anio, { [k]: v ?? 0 })} ancho={ancho} />
                    </td>
                  ))}
                  <td>
                    <button className="btn-link" onClick={() => cambiar({ anios: a.anios.filter((x) => x.anio !== y.anio) })}>
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          className="btn-link"
          onClick={() => {
            const anios = a.anios.map((y) => y.anio);
            const nuevo = anios.length ? Math.min(...anios) - 1 : 2020;
            cambiar({ anios: [anioDeLey(nuevo), ...a.anios].sort((x, y) => x.anio - y.anio) });
          }}
        >
          Agregar un año antes
        </button>{" "}
        <button
          className="btn-link"
          onClick={() => {
            const anios = a.anios.map((y) => y.anio);
            const nuevo = anios.length ? Math.max(...anios) + 1 : 2020;
            cambiar({ anios: [...a.anios, anioDeLey(nuevo)].sort((x, y) => x.anio - y.anio) });
          }}
        >
          Agregar un año despues
        </button>
      </div>

      <EstadosFinancieros a={a} anios={a.anios.filter((y) => aniosRango.includes(y.anio))} cambiar={cambiar} />

      <div className="panel ajuste-panel" style={{ overflowX: "auto" }}>
        <h3>Carros</h3>
        <div className="ajuste-nota">
          Dueños: "Nombre 50%; Otro 50%" (sin % se parte igual). Fechas vacias = las generales. Basico: el de cada año (el minimo, o el "basico conductor" de
          los parametros) o un valor fijo para ese carro. Producido: lo que producia el carro en un mes promedio de ese año (vacio = solo el basico). Peso: su
          parte de la oficina (1 = igual a los demas, 0 = nada). Sin "Cobrar", su parte la asume la empresa. Sin repartir: la plata del carro que esta sin
          repartir al final del ajuste (de sus cuadros); el resultado muestra lo que queda para repartir despues de descontarle el ajuste.
        </div>
        <div className="ajuste-scroll">
          <table className="tabla tabla-compacta">
            <thead>
              <tr>
                <th>Cobrar</th>
                <th>Carro</th>
                <th>Dueños</th>
                <th>En la empresa de / a</th>
                <th className="num">Conductores</th>
                <th>Basico conductores</th>
                <th>Aportes de / a</th>
                <th>Oficina de / a</th>
                <th className="num">Peso oficina</th>
                {aniosRango.map((y) => (
                  <th key={y} className="num">
                    Producido {y}
                  </th>
                ))}
                <th className="num">Total</th>
                <th className="num">Sin repartir</th>
                <th>Nota</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {a.carros.map((c) => (
                <tr key={c.id}>
                  <td>
                    <input type="checkbox" checked={c.cobrar} onChange={(e) => cambiarCarro(c.id, { cobrar: e.target.checked })} />
                  </td>
                  <td>
                    <input value={c.placa} onChange={(e) => cambiarCarro(c.id, { placa: e.target.value.toUpperCase() })} style={{ width: "6rem" }} />
                  </td>
                  <td>
                    <input value={c.socios} onChange={(e) => cambiarCarro(c.id, { socios: e.target.value })} style={{ width: "14rem" }} />
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Mes valor={c.desde} alCambiar={(v) => cambiarCarro(c.id, { desde: v })} />{" "}
                    <Mes valor={c.hasta} alCambiar={(v) => cambiarCarro(c.id, { hasta: v })} />
                  </td>
                  <td className="num">
                    <Numero valor={c.conductores} alCambiar={(v) => cambiarCarro(c.id, { conductores: v ?? 0 })} ancho="3rem" />
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <select
                      value={c.basicoFijo ? "FIJO" : "MINIMO"}
                      style={{ width: "11.5rem" }}
                      onChange={(e) => cambiarCarro(c.id, { basicoFijo: e.target.value === "FIJO" ? minimoUltimo : 0 })}
                    >
                      <option value="MINIMO">Minimo de cada año</option>
                      <option value="FIJO">Valor fijo</option>
                    </select>{" "}
                    {!!c.basicoFijo && <Numero valor={c.basicoFijo} alCambiar={(v) => cambiarCarro(c.id, { basicoFijo: v ?? 0 })} ancho="7rem" />}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Mes valor={c.aportesDesde} alCambiar={(v) => cambiarCarro(c.id, { aportesDesde: v })} />{" "}
                    <Mes valor={c.aportesHasta} alCambiar={(v) => cambiarCarro(c.id, { aportesHasta: v })} />
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Mes valor={c.oficinaDesde} alCambiar={(v) => cambiarCarro(c.id, { oficinaDesde: v })} />{" "}
                    <Mes valor={c.oficinaHasta} alCambiar={(v) => cambiarCarro(c.id, { oficinaHasta: v })} />
                  </td>
                  <td className="num">
                    <Numero valor={c.peso} alCambiar={(v) => cambiarCarro(c.id, { peso: v ?? 0 })} ancho="3rem" />
                  </td>
                  {aniosRango.map((y) => (
                    <td key={y} className="num">
                      <Numero
                        valor={c.producido[y]}
                        vacio
                        ancho="8rem"
                        alCambiar={(v) => {
                          const producido = { ...c.producido };
                          if (v === undefined) delete producido[y];
                          else producido[y] = v;
                          cambiarCarro(c.id, { producido });
                        }}
                      />
                    </td>
                  ))}
                  <td className="num">{moneda(carroDe.get(c.id)?.total ?? 0)}</td>
                  <td className="num">
                    <Numero valor={c.saldoSinRepartir} vacio ancho="8rem" alCambiar={(v) => cambiarCarro(c.id, { saldoSinRepartir: v })} />
                  </td>
                  <td>
                    <input value={c.nota} onChange={(e) => cambiarCarro(c.id, { nota: e.target.value })} style={{ width: "12rem" }} />
                  </td>
                  <td>
                    <button
                      className="btn-link"
                      onClick={async () =>
                        (await confirmar(`¿Quitar ${c.placa || "este carro"}?`)) && cambiar({ carros: a.carros.filter((x) => x.id !== c.id) })
                      }
                    >
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="btn-link" onClick={() => cambiar({ carros: [...a.carros, carroNuevo()] })}>
          Agregar carro
        </button>
      </div>

      <div className="panel ajuste-panel" style={{ marginTop: "0.8rem" }}>
        <h3>Personal de oficina</h3>
        <div className="ajuste-nota">
          Cada persona que trabajo en la oficina y desde/hasta cuando. Sueldo: "Minimo de cada año" toma el minimo de los parametros de cada año (no hay que
          cambiarlo a mano); "Valor fijo" para quien ganaba otro sueldo (si le cambio, otra fila desde ese mes). Con contrato: se le suman auxilio (si gana
          hasta 2 minimos y se marca), aportes y prestaciones con los valores de cada año; por servicios, solo el pago. Su costo va a la oficina de cada mes y
          se reparte entre los carros. En los años en que el personal sale de los estados financieros, esta lista no cuenta.
        </div>
        <div className="ajuste-scroll">
          <table className="tabla tabla-compacta">
            <thead>
              <tr>
                <th>Nombre o cargo</th>
                <th>Sueldo mensual</th>
                <th>Desde / hasta</th>
                <th>Auxilio</th>
                <th>Contrato</th>
                <th className="num">Meses</th>
                <th className="num">Costo en el periodo</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {personal.map((x) => (
                <tr key={x.id}>
                  <td>
                    <input value={x.nombre} onChange={(e) => cambiarPersona(x.id, { nombre: e.target.value })} style={{ width: "14rem" }} />
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <select
                      value={x.minimo ? "MINIMO" : "FIJO"}
                      style={{ width: "11.5rem" }}
                      onChange={(e) =>
                        cambiarPersona(x.id, e.target.value === "MINIMO" ? { minimo: true } : { minimo: false, sueldo: x.sueldo || minimoUltimo })
                      }
                    >
                      <option value="MINIMO">Minimo de cada año</option>
                      <option value="FIJO">Valor fijo</option>
                    </select>{" "}
                    {!x.minimo && <Numero valor={x.sueldo} alCambiar={(v) => cambiarPersona(x.id, { sueldo: v ?? 0 })} ancho="8rem" />}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Mes valor={x.desde} alCambiar={(v) => cambiarPersona(x.id, { desde: v })} />{" "}
                    <Mes valor={x.hasta} alCambiar={(v) => cambiarPersona(x.id, { hasta: v })} />
                  </td>
                  <td>
                    <input type="checkbox" checked={x.auxilio} onChange={(e) => cambiarPersona(x.id, { auxilio: e.target.checked })} />
                  </td>
                  <td>
                    <select
                      value={x.prestaciones ? "SI" : "NO"}
                      style={{ width: "15rem" }}
                      onChange={(e) => cambiarPersona(x.id, { prestaciones: e.target.value === "SI" })}
                    >
                      <option value="SI">Con prestaciones</option>
                      <option value="NO">Por servicios (solo el pago)</option>
                    </select>
                  </td>
                  <td className="num">{costoPersona.get(x.id)?.meses ?? 0}</td>
                  <td className="num">{moneda(costoPersona.get(x.id)?.costo ?? 0)}</td>
                  <td>
                    <button className="btn-link" onClick={() => cambiar({ personal: personal.filter((y) => y.id !== x.id) })}>
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          className="btn-link"
          onClick={() =>
            cambiar({
              personal: [
                ...personal,
                {
                  id: Math.random().toString(36).slice(2, 10),
                  nombre: "",
                  minimo: true,
                  sueldo: 0,
                  desde: a.desde,
                  hasta: "",
                  auxilio: true,
                  prestaciones: true,
                },
              ],
            })
          }
        >
          Agregar persona
        </button>
      </div>

      <div className="panel ajuste-panel" style={{ marginTop: "0.8rem" }}>
        <h3>Otros cargos sin repartir</h3>
        <div className="ajuste-nota">
          Gastos o creditos que quedaron volando, liquidaciones o indemnizaciones extra, meses sin conductor que se pagaron... El valor total se reparte en
          partes iguales en sus meses (hasta vacio = solo el mes desde), entre los carros que escribas (placas separadas por coma) o, sin carros, entre todos
          los de cada mes segun su peso.
        </div>
        <div className="ajuste-scroll">
          <table className="tabla tabla-compacta">
            <thead>
              <tr>
                <th>Concepto</th>
                <th>Desde / hasta</th>
                <th className="num">Valor total</th>
                <th>Carros (vacio = todos)</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {otros.map((x) => (
                <tr key={x.id}>
                  <td>
                    <input value={x.concepto} onChange={(e) => cambiarOtro(x.id, { concepto: e.target.value })} style={{ width: "18rem" }} />
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <Mes valor={x.desde} alCambiar={(v) => cambiarOtro(x.id, { desde: v })} />{" "}
                    <Mes valor={x.hasta} alCambiar={(v) => cambiarOtro(x.id, { hasta: v })} />
                  </td>
                  <td className="num">
                    <Numero valor={x.valor} alCambiar={(v) => cambiarOtro(x.id, { valor: v ?? 0 })} ancho="9rem" />
                  </td>
                  <td>
                    <input value={x.placas} onChange={(e) => cambiarOtro(x.id, { placas: e.target.value.toUpperCase() })} style={{ width: "14rem" }} />
                  </td>
                  <td>
                    <button className="btn-link" onClick={() => cambiar({ otros: otros.filter((y) => y.id !== x.id) })}>
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          className="btn-link"
          onClick={() =>
            cambiar({ otros: [...otros, { id: Math.random().toString(36).slice(2, 10), concepto: "", desde: a.desde, hasta: "", valor: 0, placas: "" }] })
          }
        >
          Agregar cargo
        </button>
      </div>
    </>
  );
}
