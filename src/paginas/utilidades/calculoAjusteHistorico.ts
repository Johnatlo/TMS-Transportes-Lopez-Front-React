/**
 * Ajuste historico (Reparto a socios > Ajuste historico): un calculo
 * promediado de lo que no se les cobro a los carros en los anos anteriores
 * a SOFI: los aportes y prestaciones de sus conductores (la parte de la
 * empresa; los cuadros solo llevaban salud y pension 4 + 4) y su parte de
 * los gastos de la oficina.
 *
 * Nada es fijo porque no se sabe con certeza: los parametros de cada ano, los
 * meses de cada carro, desde y hasta cuando la empresa pago los aportes o se
 * repartio la oficina (en general y por carro), lo que ya se cobraba y a
 * quien se le cobra. El calculo es mes a mes:
 * - Aportes y prestaciones de cada conductor del carro: sobre el basico (el
 *   minimo del ano) mas el % salarial del producido promedio del carro ese
 *   ano; con auxilio de transporte en la base de prima y cesantias si gana
 *   hasta 2 minimos. Menos lo que el cuadro ya le cargaba al carro (% sobre
 *   el basico).
 *   Las liquidaciones de los conductores que salieron ya van aqui: la prima,
 *   las cesantias, sus intereses y las vacaciones se causan mes a mes; lo
 *   extra (indemnizaciones, meses sin conductor) va en otros cargos.
 * - Oficina: el personal de oficina de cada momento (su sueldo con sus
 *   aportes y prestaciones, con los valores de cada ano) mas los otros gastos
 *   de oficina del ano / 12, menos lo que ya se repartia, entre los carros a
 *   los que les toca ese mes segun su peso (1 = parte igual). Les toca
 *   tambien a los que no se les va a cobrar: su parte la asume la empresa.
 *   O, si se elige "por ingresos", a cada carro le toca la parte de la
 *   oficina de su producido frente a los ingresos de la empresa de ese año
 *   (estado de resultados): el resto es de los demas ingresos (otros carros,
 *   terceros) y no depende de que carros esten en el ajuste.
 *   Los gastos de administracion de los estados financieros de cada ano
 *   (nota "Gastos de administracion") tambien van a la oficina: los
 *   conceptos marcados como de oficina (por defecto arriendo, servicios,
 *   honorarios, gastos legales y seguros; no impuestos, depreciaciones ni
 *   diversos) y, si se elige, sus "gastos de personal" como el personal de
 *   oficina de ese ano: en los anos que lo traen la lista de personas no
 *   cuenta (seria contarlo dos veces).
 * - Otros cargos (gastos o creditos que quedaron sin repartir, liquidaciones
 *   extra): su valor en partes iguales en sus meses, entre los carros dados o,
 *   sin carros, entre todos los del mes segun su peso.
 */

/** Parametros de un ano (porcentajes en %). */
export interface AnioAjuste {
  anio: number;
  smmlv: number;
  /** Basico que se les pagaba a los conductores (0 = el minimo). */
  basicoConductor: number;
  auxilio: number;
  pension: number;
  saludEmpresa: number;
  arl: number;
  caja: number;
  prima: number;
  cesantias: number;
  /** % sobre las cesantias. */
  intereses: number;
  vacaciones: number;
  /** % del basico que el cuadro ya le cargaba al carro (salud y pension 4 + 4). */
  yaCargado: number;
  /** ARL del personal de oficina (riesgo 1). */
  arlOficina: number;
  /** Otros gastos de oficina del ano completo, ademas de los de los estados financieros (arriendo, servicios, contador...), sin el personal. */
  oficinaAnual: number;
  /** % de la oficina que ya se les repartia a los carros. */
  oficinaYaRepartida: number;
  /** Gastos de administracion del estado financiero del ano, por concepto (vacio = no hay). */
  ef?: Partial<Record<ConceptoEf, number>>;
  /** Ingresos de la empresa en el ano (estado de resultados), para repartir la oficina por ingresos. */
  ingresos?: number;
}

/** Conceptos de "Gastos de administracion" de los estados financieros, en el orden de las notas. */
export const CONCEPTOS_EF = [
  ["personal", "Gastos de personal"],
  ["honorarios", "Honorarios"],
  ["impuestos", "Impuestos"],
  ["arrendamiento", "Arrendamiento"],
  ["seguros", "Seguros"],
  ["servicios", "Servicios"],
  ["depreciaciones", "Depreciaciones"],
  ["legales", "Gastos legales"],
  ["diversos", "Diversos"],
] as const;

/** Un concepto de los gastos de administracion. */
export type ConceptoEf = (typeof CONCEPTOS_EF)[number][0];

/** Los que cuentan como oficina si no se dice otra cosa (el personal va aparte, con efPersonal). */
export const OFICINA_EF_POR_DEFECTO: ConceptoEf[] = ["honorarios", "arrendamiento", "seguros", "servicios", "legales"];

/** Un carro del ajuste. Meses "AAAA-MM"; vacio = lo general. */
export interface CarroAjuste {
  id: string;
  placa: string;
  /** Duenos: "Nombre 50%; Otro 50%" (sin % = partes iguales). */
  socios: string;
  desde: string;
  hasta: string;
  conductores: number;
  /**
   * Basico de sus conductores: vacio o 0 = el del año (el minimo de cada año o
   * el "basico conductor" de ese año); un valor = ese basico fijo en todos los años.
   */
  basicoFijo?: number;
  /** Producido mensual promedio del carro en cada ano (vacio = solo el basico). */
  producido: Record<string, number>;
  aportesDesde: string;
  aportesHasta: string;
  oficinaDesde: string;
  oficinaHasta: string;
  /** Peso en el reparto de la oficina (1 = parte igual). */
  peso: number;
  /** Se le cobra (si no, lo asume la empresa). */
  cobrar: boolean;
  /** Plata del carro que esta sin repartir al final del ajuste (de sus cuadros); de ahi se descuenta el ajuste. */
  saldoSinRepartir?: number;
  nota: string;
}

/** Una persona de la oficina en un periodo (si le cambio el sueldo, otra fila desde ese mes). */
export interface PersonaOficina {
  id: string;
  nombre: string;
  /** true = gana el minimo de cada año (el sueldo se toma de los parametros del año). */
  minimo?: boolean;
  /** Sueldo fijo (cuando no gana el minimo). */
  sueldo: number;
  desde: string;
  hasta: string;
  auxilio: boolean;
  /** false = por prestacion de servicios (solo el pago, sin aportes ni prestaciones). */
  prestaciones: boolean;
}

/** Un cargo que quedo sin repartir (gasto, credito, liquidacion extra). */
export interface OtroCargo {
  id: string;
  concepto: string;
  desde: string;
  /** Vacio = solo el mes desde. */
  hasta: string;
  /** Valor total (se reparte en partes iguales en sus meses). */
  valor: number;
  /** Placas separadas por coma; vacio = todos los carros del mes por su peso. */
  placas: string;
}

/** Todo el ajuste. */
export interface AjusteHistorico {
  desde: string;
  hasta: string;
  pctSalarial: number;
  aportesDesde: string;
  aportesHasta: string;
  oficinaDesde: string;
  oficinaHasta: string;
  anios: AnioAjuste[];
  carros: CarroAjuste[];
  personal?: PersonaOficina[];
  otros?: OtroCargo[];
  /** Conceptos de los estados financieros que son de oficina (sin "personal"; vacio = OFICINA_EF_POR_DEFECTO). */
  efConceptos?: ConceptoEf[];
  /** Los "gastos de personal" de los estados financieros son el personal de oficina de su ano (por defecto si). */
  efPersonal?: boolean;
  /** Como se reparte la oficina: por peso entre los carros del ajuste (por defecto) o por su producido frente a los ingresos de la empresa. */
  oficinaPor?: "peso" | "ingresos";
}

/** Lo de un carro en un ano. */
export interface AnioCarro {
  anio: number;
  meses: number;
  mesesAportes: number;
  mesesOficina: number;
  aportes: number;
  oficina: number;
  otros: number;
}

/** Resultado de un carro. */
export interface ResultadoCarro {
  id: string;
  placa: string;
  cobrar: boolean;
  meses: number;
  aportes: number;
  oficina: number;
  otros: number;
  total: number;
  anios: AnioCarro[];
  /** Su plata sin repartir (si se dio) y lo que queda para repartir despues de descontar el ajuste (si se le cobra). */
  saldoSinRepartir?: number;
  quedaParaRepartir?: number;
}

/** Resultado de un socio (solo lo que se cobra). */
export interface ResultadoSocio {
  socio: string;
  carros: string[];
  total: number;
}

/** Resultado del ajuste. */
export interface ResultadoAjuste {
  carros: ResultadoCarro[];
  socios: ResultadoSocio[];
  total: number;
  cobrado: number;
  asumido: number;
  /** Anos con meses en el calculo que no tienen parametros. */
  faltanAnios: number[];
  /** Con la oficina por ingresos: anos con oficina sin los ingresos de la empresa (no suman oficina). */
  faltanIngresos: number[];
  /** Lo de cada persona de la oficina en el periodo. */
  personal: Array<{ id: string; meses: number; costo: number }>;
  /** Lo de la oficina que no le toco a ningun carro (meses sin carros con oficina). */
  sinRepartir: number;
}

/**
 * Salario minimo y auxilio de transporte de cada ano (decretos anuales; tabla
 * historica de gerencie.com). Los porcentajes (anioDeLey) no cambiaron en
 * estos anos: pension del empleador 12 % (Ley 797 de 2003), ARL riesgo IV
 * 4,35 % y riesgo I 0,522 % (Decreto 1772 de 1994), caja 4 % (Ley 21 de
 * 1982), prima y cesantias un mes por ano (8,33 %), intereses 12 % anual,
 * vacaciones 15 dias habiles por ano (4,17 %); salud de la empresa, SENA e
 * ICBF exonerados para sociedades con trabajadores de menos de 10 minimos
 * (Ley 1607 de 2012, art. 114-1 del Estatuto Tributario). Todo editable.
 */
const LEY: Array<[number, number, number]> = [
  [2015, 644_350, 74_000],
  [2016, 689_455, 77_700],
  [2017, 737_717, 83_140],
  [2018, 781_242, 88_211],
  [2019, 828_116, 97_032],
  [2020, 877_803, 102_854],
  [2021, 908_526, 106_454],
  [2022, 1_000_000, 117_172],
  [2023, 1_160_000, 140_606],
  [2024, 1_300_000, 162_000],
  [2025, 1_423_500, 200_000],
  [2026, 1_750_905, 249_095],
];

/** Un ano con los porcentajes de ley (ARL riesgo 4 de los conductores; salud de la empresa exonerada). */
export function anioDeLey(anio: number, smmlv = 0, auxilio = 0): AnioAjuste {
  return {
    anio,
    smmlv,
    basicoConductor: 0,
    auxilio,
    pension: 12,
    saludEmpresa: 0,
    arl: 4.35,
    caja: 4,
    prima: 8.33,
    cesantias: 8.33,
    intereses: 12,
    vacaciones: 4.17,
    yaCargado: 8,
    arlOficina: 0.522,
    oficinaAnual: 0,
    oficinaYaRepartida: 0,
  };
}

/** Un carro nuevo con todo lo general. */
export function carroNuevo(placa = "", socios = ""): CarroAjuste {
  return {
    id: Math.random().toString(36).slice(2, 10),
    placa,
    socios,
    desde: "",
    hasta: "",
    conductores: 1,
    basicoFijo: 0,
    producido: {},
    aportesDesde: "",
    aportesHasta: "",
    oficinaDesde: "",
    oficinaHasta: "",
    peso: 1,
    cobrar: true,
    nota: "",
  };
}

/** El ajuste de arranque: 2019 a julio de 2026, aportes desde 2021, con los carros dados. */
export function ajusteInicial(carros: CarroAjuste[]): AjusteHistorico {
  return {
    desde: "2020-01",
    hasta: "2026-07",
    pctSalarial: 4,
    aportesDesde: "2021-01",
    aportesHasta: "",
    oficinaDesde: "2020-01",
    oficinaHasta: "",
    anios: LEY.map(([a, s, x]) => anioDeLey(a, s, x)),
    carros,
    personal: [],
    otros: [],
  };
}

/** Meses "AAAA-MM" de desde a hasta (incluidos). */
export function mesesEntre(desde: string, hasta: string): string[] {
  const r: string[] = [];
  if (!/^\d{4}-\d{2}$/.test(desde) || !/^\d{4}-\d{2}$/.test(hasta)) return r;
  let [a, m] = desde.split("-").map(Number);
  const fin = hasta;
  for (let i = 0; i < 1200; i++) {
    const s = `${a}-${String(m).padStart(2, "0")}`;
    if (s > fin) break;
    r.push(s);
    m += 1;
    if (m > 12) {
      m = 1;
      a += 1;
    }
  }
  return r;
}

/** true si el mes esta entre desde y hasta (vacios = sin limite). */
const dentro = (mes: string, desde: string, hasta: string) => (!desde || mes >= desde) && (!hasta || mes <= hasta);
/** Redondea a pesos. */
const c0 = (v: number) => Math.round(v);
/** Un numero (lo que no lo sea, 0). */
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Basico de un conductor en un año: el fijo del carro o, sin el, el del año (0 = el minimo). */
export function basicoConductor(p: AnioAjuste, basicoFijo?: number): number {
  return n(basicoFijo) || n(p.basicoConductor) || n(p.smmlv);
}

/** Aportes y prestaciones de la empresa por un conductor en un mes (menos lo que ya se cargaba). */
export function costoConductorMes(p: AnioAjuste, producido: number, pctSalarial: number, basicoFijo?: number): number {
  const basico = basicoConductor(p, basicoFijo);
  const ibc = basico + (n(producido) * n(pctSalarial)) / 100;
  const auxilio = ibc <= 2 * n(p.smmlv) ? n(p.auxilio) : 0;
  const aportes = (ibc * (n(p.pension) + n(p.saludEmpresa) + n(p.arl) + n(p.caja))) / 100;
  const cesantias = ((ibc + auxilio) * n(p.cesantias)) / 100;
  const prestaciones = ((ibc + auxilio) * n(p.prima)) / 100 + cesantias + (cesantias * n(p.intereses)) / 100 + (ibc * n(p.vacaciones)) / 100;
  return Math.max(0, aportes + prestaciones - (basico * n(p.yaCargado)) / 100);
}

/**
 * Parte de la oficina de un mes que le toca a un carro por ingresos: su
 * producido del mes frente a los ingresos de la empresa del mes (maximo
 * todo). Ej.: produce 40.000.000 al mes y la empresa factura 4.800.000.000 al
 * año (400.000.000 al mes) = 10 %. Sin ingresos del año = 0.
 */
export function parteOficinaPorIngresos(producidoMes: number, ingresosAnio: number | undefined): number {
  const ing = n(ingresosAnio);
  return ing > 0 ? Math.min(1, Math.max(0, n(producidoMes)) / (ing / 12)) : 0;
}

/** Conceptos de los estados financieros que cuentan como oficina en el ajuste. */
export function conceptosOficinaEf(a: Pick<AjusteHistorico, "efConceptos">): ConceptoEf[] {
  return (a.efConceptos ?? OFICINA_EF_POR_DEFECTO).filter((c) => c !== "personal");
}

/** true si ese ano el personal de oficina sale de los estados financieros (y no de la lista de personas). */
export function personalDeEf(a: Pick<AjusteHistorico, "efPersonal">, p: AnioAjuste | undefined): boolean {
  return a.efPersonal !== false && n(p?.ef?.personal) > 0;
}

/**
 * Oficina de un ano segun los estados financieros: los conceptos de oficina
 * mas, si sale de ahi, el personal. Ej.: arriendo 10.000.000, seguros 2.000.000
 * y personal 5.000.000 (impuestos sin marcar) = 17.000.000.
 */
export function oficinaEfAnio(a: Pick<AjusteHistorico, "efConceptos" | "efPersonal">, p: AnioAjuste | undefined): number {
  if (!p?.ef) return 0;
  const conceptos = conceptosOficinaEf(a).reduce((s, c) => s + n(p.ef?.[c]), 0);
  return conceptos + (personalDeEf(a, p) ? n(p.ef.personal) : 0);
}

/**
 * Un valor en pesos pegado de Excel o de los estados financieros: sin
 * decimales, con puntos o comas de miles ("12.345.678", "12,345,678"),
 * negativo entre parentesis; "-" o vacio = sin valor.
 */
export function numeroPegado(texto: string): number | undefined {
  const t = texto.trim();
  const digitos = t.replace(/[^0-9]/g, "");
  if (!digitos) return undefined;
  const negativo = /^\(.*\)$/.test(t) || t.startsWith("-");
  return Number(digitos) * (negativo ? -1 : 1);
}

/** Sueldo de una persona de la oficina en un año: el minimo de ese año si gana el minimo, si no su sueldo. */
export function sueldoPersona(p: AnioAjuste, x: PersonaOficina): number {
  return x.minimo ? n(p.smmlv) : n(x.sueldo);
}

/** Lo que costaba al mes una persona de la oficina: su sueldo y, si tenia contrato, auxilio, aportes y prestaciones. */
export function costoPersonaMes(p: AnioAjuste, x: PersonaOficina): number {
  const sueldo = sueldoPersona(p, x);
  if (!x.prestaciones) return sueldo;
  const auxilio = x.auxilio && sueldo <= 2 * n(p.smmlv) ? n(p.auxilio) : 0;
  const aportes = (sueldo * (n(p.pension) + n(p.saludEmpresa) + n(p.arlOficina ?? 0.522) + n(p.caja))) / 100;
  const cesantias = ((sueldo + auxilio) * n(p.cesantias)) / 100;
  const prestaciones = ((sueldo + auxilio) * n(p.prima)) / 100 + cesantias + (cesantias * n(p.intereses)) / 100 + (sueldo * n(p.vacaciones)) / 100;
  return sueldo + auxilio + aportes + prestaciones;
}

/** Los duenos de un carro: "Ana 60%; Luis 40%" -> [[Ana, 0.6], [Luis, 0.4]]; sin % reparte lo que falte por partes iguales. */
export function partirSocios(texto: string): Array<[string, number]> {
  const partes = texto
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^(.*?)\s*(\d+(?:[.,]\d+)?)\s*%\s*$/);
      return m ? { nombre: m[1].trim(), pct: Number(m[2].replace(",", ".")) } : { nombre: s, pct: null as number | null };
    });
  if (!partes.length) return [["Sin dueño", 1]];
  const conPct = partes.reduce((s, x) => s + (x.pct ?? 0), 0);
  const sinPct = partes.filter((x) => x.pct === null).length;
  const resto = Math.max(0, 100 - conPct);
  const total = conPct + (sinPct ? resto : 0) || 1;
  return partes.map((x) => [x.nombre || "Sin dueño", (x.pct ?? (sinPct ? resto / sinPct : 0)) / total]);
}

/** Calcula el ajuste mes a mes. */
export function calcularAjuste(a: AjusteHistorico): ResultadoAjuste {
  const anios = new Map(a.anios.map((x) => [x.anio, x]));
  const faltan = new Set<number>();
  const porIngresos = a.oficinaPor === "ingresos";
  const faltanIngresos = new Set<number>();
  const meses = mesesEntre(a.desde, a.hasta);
  const rango = (c: CarroAjuste) => ({ desde: c.desde && c.desde > a.desde ? c.desde : a.desde, hasta: c.hasta && c.hasta < a.hasta ? c.hasta : a.hasta });
  const enMes = (c: CarroAjuste, mes: string) => {
    const r = rango(c);
    return mes >= r.desde && mes <= r.hasta;
  };
  const conOficina = (c: CarroAjuste, mes: string) =>
    enMes(c, mes) && dentro(mes, c.oficinaDesde || a.oficinaDesde, c.oficinaHasta || a.oficinaHasta) && n(c.peso) > 0;
  const conAportes = (c: CarroAjuste, mes: string) => enMes(c, mes) && dentro(mes, c.aportesDesde || a.aportesDesde, c.aportesHasta || a.aportesHasta);
  // Pesos de la oficina en cada mes.
  const pesoMes = new Map<string, number>();
  for (const mes of meses)
    pesoMes.set(
      mes,
      a.carros.reduce((s, c) => s + (conOficina(c, mes) ? n(c.peso) : 0), 0),
    );

  // La oficina de cada mes: el personal de ese momento y los otros gastos del ano.
  const personal = (a.personal ?? []).map((x) => ({ id: x.id, meses: 0, costo: 0 }));
  const oficinaMes = new Map<string, number>();
  for (const mes of meses) {
    const p = anios.get(Number(mes.slice(0, 4)));
    if (!p) continue;
    let total = (n(p.oficinaAnual) + oficinaEfAnio(a, p)) / 12;
    const conLista = !personalDeEf(a, p);
    (a.personal ?? []).forEach((x, i) => {
      if (!conLista || !dentro(mes, x.desde, x.hasta)) return;
      const costo = costoPersonaMes(p, x);
      personal[i].meses += 1;
      personal[i].costo += costo;
      total += costo;
    });
    oficinaMes.set(mes, total * (1 - n(p.oficinaYaRepartida) / 100));
  }
  // Otros cargos: cuanto le toca a cada carro en cada mes.
  const otrosCarro = new Map<string, Map<string, number>>();
  let sinRepartir = 0;
  for (const o of a.otros ?? []) {
    const susMeses = mesesEntre(o.desde, o.hasta || o.desde);
    if (!susMeses.length || !n(o.valor)) continue;
    const placas = o.placas
      .split(/[,;\s]+/)
      .map((p) => p.trim().toUpperCase().replace(/-/g, ""))
      .filter(Boolean);
    for (const mes of susMeses) {
      const valor = n(o.valor) / susMeses.length;
      const elegidos = placas.length ? a.carros.filter((c) => placas.includes(c.placa.toUpperCase().replace(/-/g, ""))) : a.carros;
      const activos = elegidos.filter((c) => enMes(c, mes) && (placas.length || n(c.peso) > 0));
      const destino = activos.length ? activos : placas.length ? elegidos : [];
      const pesos = destino.map((c) => (placas.length ? 1 : n(c.peso)));
      const suma = pesos.reduce((s, w) => s + w, 0);
      if (!suma) {
        sinRepartir += valor;
        continue;
      }
      destino.forEach((c, i) => {
        const m = otrosCarro.get(c.id) ?? new Map<string, number>();
        m.set(mes, (m.get(mes) ?? 0) + (valor * pesos[i]) / suma);
        otrosCarro.set(c.id, m);
      });
    }
  }
  // Por peso, la oficina de un mes sin carros queda sin repartir; por ingresos, lo que no es de los carros es de los demas ingresos.
  if (!porIngresos) for (const mes of meses) if ((oficinaMes.get(mes) ?? 0) > 0 && !pesoMes.get(mes)) sinRepartir += oficinaMes.get(mes)!;

  const carros: ResultadoCarro[] = a.carros.map((c) => {
    const porAnio = new Map<number, AnioCarro>();
    // Los otros cargos del carro (pueden caer en meses fuera de su rango si se le dieron a el).
    for (const [mes, v] of otrosCarro.get(c.id) ?? []) {
      const anio = Number(mes.slice(0, 4));
      const fila = porAnio.get(anio) ?? { anio, meses: 0, mesesAportes: 0, mesesOficina: 0, aportes: 0, oficina: 0, otros: 0 };
      fila.otros += v;
      porAnio.set(anio, fila);
    }
    for (const mes of meses) {
      if (!enMes(c, mes)) continue;
      const anio = Number(mes.slice(0, 4));
      const p = anios.get(anio);
      const fila = porAnio.get(anio) ?? { anio, meses: 0, mesesAportes: 0, mesesOficina: 0, aportes: 0, oficina: 0, otros: 0 };
      fila.meses += 1;
      porAnio.set(anio, fila);
      if (!p) {
        faltan.add(anio);
        continue;
      }
      if (conAportes(c, mes)) {
        fila.mesesAportes += 1;
        fila.aportes += costoConductorMes(p, n(c.producido[anio]), a.pctSalarial, c.basicoFijo) * Math.max(0, n(c.conductores));
      }
      if (conOficina(c, mes)) {
        fila.mesesOficina += 1;
        const oficina = oficinaMes.get(mes) ?? 0;
        if (porIngresos) {
          if (oficina > 0 && !(n(p.ingresos) > 0)) faltanIngresos.add(anio);
          fila.oficina += oficina * parteOficinaPorIngresos(n(c.producido[anio]), p.ingresos);
        } else fila.oficina += (oficina * n(c.peso)) / (pesoMes.get(mes) || 1);
      }
    }
    const filas = [...porAnio.values()]
      .map((f) => ({ ...f, aportes: c0(f.aportes), oficina: c0(f.oficina), otros: c0(f.otros) }))
      .sort((x, y) => x.anio - y.anio);
    const aportes = filas.reduce((s, f) => s + f.aportes, 0);
    const oficina = filas.reduce((s, f) => s + f.oficina, 0);
    const otros = filas.reduce((s, f) => s + f.otros, 0);
    const saldo = c.saldoSinRepartir === undefined || c.saldoSinRepartir === null ? undefined : n(c.saldoSinRepartir);
    return {
      saldoSinRepartir: saldo,
      quedaParaRepartir: saldo === undefined ? undefined : saldo - (c.cobrar ? aportes + oficina + otros : 0),
      id: c.id,
      placa: c.placa || "(sin placa)",
      cobrar: c.cobrar,
      meses: filas.reduce((s, f) => s + f.meses, 0),
      aportes,
      oficina,
      otros,
      total: aportes + oficina + otros,
      anios: filas,
    };
  });

  const socios = new Map<string, ResultadoSocio>();
  a.carros.forEach((c, i) => {
    if (!c.cobrar) return;
    const r = carros[i];
    for (const [socio, f] of partirSocios(c.socios)) {
      const x = socios.get(socio) ?? { socio, carros: [], total: 0 };
      x.total += r.total * f;
      if (!x.carros.includes(r.placa)) x.carros.push(r.placa);
      socios.set(socio, x);
    }
  });
  const total = carros.reduce((s, c) => s + c.total, 0);
  const cobrado = carros.filter((c) => c.cobrar).reduce((s, c) => s + c.total, 0);
  return {
    carros,
    socios: [...socios.values()].map((s) => ({ ...s, total: c0(s.total) })).sort((x, y) => y.total - x.total),
    total,
    cobrado,
    asumido: total - cobrado,
    faltanAnios: [...faltan].sort(),
    faltanIngresos: [...faltanIngresos].sort(),
    personal: personal.map((x) => ({ ...x, costo: c0(x.costo) })),
    sinRepartir: c0(sinRepartir),
  };
}
