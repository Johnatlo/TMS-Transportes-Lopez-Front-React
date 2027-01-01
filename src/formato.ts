/**
 * Formato para mostrar: pesos, fechas, meses y placas. Lo usa toda la
 * aplicacion (antes habia copias en varias pantallas); todo en hora de
 * Colombia.
 */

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
 * soloFecha las pasa a hora de Bogota y quedaban UN DIA ANTES (05/04/2029).
 * Aqui se lee el dia tal cual, sin zona horaria.
 */
export function fechaCorta(valor: string | null | undefined): string {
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

/** "2026-11" -> "Noviembre de 2026". */
export function nombreMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  const t = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, 15)));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** El mes anterior a "AAAA-MM": "2026-01" -> "2025-12". */
export function mesAnterior(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

/** El mes siguiente a "AAAA-MM": "2026-12" -> "2027-01". */
export function mesSiguiente(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
}

/** "SZP339" -> "SZP-339" (como va en la nota y en el cuadro). */
export function placaConGuion(placa: string): string {
  const p = placa.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z]{3}\d/.test(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p;
}
