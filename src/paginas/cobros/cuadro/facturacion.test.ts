import { describe, expect, test } from "vitest";
import type { FilaPorFacturar, TarifaFlete } from "../../../api/cliente";
import {
  agruparPorCliente,
  aplicarTarifa,
  convertirMatriz,
  filaInicial,
  normalizarNombre,
  notaFactura,
  pesoAFacturar,
  adicionalDe,
  totalDe,
  totalPorPeso,
  unificarFacturas,
  valorTarifaEn,
} from "./facturacion";
import { placaConGuion } from "../../../formato";

let id = 0;
const tarifa = (
  nombre: string,
  razonSocial: string | null,
  valor: number | null,
  tipo: TarifaFlete["tipo"] = "TON",
  pesoMinimoKg: number | null = null,
): TarifaFlete => ({ id: ++id, nombre, razonSocial, valor, tipo, pesoMinimoKg, pesoFijoKg: null, observaciones: null });

// Nombres reales de la matriz.
const MATRIZ = [
  tarifa("CORAME RECONOCIDO CARTULINA BOGOTA", "CARTONES AMERICA", 165000),
  tarifa("CORAME", "CARTONES AMERICA", 168000),
  tarifa("CORAME URBANO", "CARTONES AMERICA", 15000),
  tarifa("RECOLAM", "RECOLAM", 130000, "TON", 34000),
  tarifa("TOLUA BOGOTA", "TOLUA MADERAS Y HERRAJES S.A.S.", 4569079, "FIJO"),
  tarifa("ECOAMBIENTAL CARTON", "ECOAMBIENTAL RECICLAJES", 122250, "TON", 34000),
  tarifa("RECICLAJES CARTON", "RECICLAJES BOGOTA N.S.", 122250, "TON", 34000),
];

describe("nombres de clientes", () => {
  test("sin sufijos legales, tildes ni puntuacion", () => {
    expect(normalizarNombre("RECOLAM S.EN C.")).toBe("RECOLAM");
    expect(normalizarNombre("Tolúa Maderas y Herrajes S.A.S.")).toBe("TOLUA MADERAS Y HERRAJES");
    expect(normalizarNombre("APROREC S.A.S")).toBe("APROREC");
  });
});

// La tarifa de cada viaje la deduce el backend (src/tarifasFlete.ts y sus pruebas).

describe("peso, total y nota", () => {
  test("por debajo del minimo pactado se factura el minimo", () => {
    const recolam = MATRIZ[3];
    expect(pesoAFacturar(31200, recolam)).toBe(34000);
    expect(pesoAFacturar(35100, recolam)).toBe(35100);
    expect(pesoAFacturar(31200, MATRIZ[1])).toBe(31200);
  });
  test("total por peso: toneladas x valor", () => {
    expect(totalPorPeso(34000, 168000)).toBe(5712000);
    expect(totalPorPeso(null, 168000)).toBeNull();
  });
  test("nota como la del ejemplo", () => {
    expect(placaConGuion("szp339")).toBe("SZP-339");
    expect(notaFactura({ flujoCorame: false, remision: "1111", placa: "SZP339", tipo: "TON", pesoKg: 34000, valorTon: 150000, total: null })).toBe(
      "REMISION 1111 TON 34,000 $150,000 SZP-339",
    );
    // Reconocido de Cartones America: el concepto y su manifiesto en vez de la remision.
    expect(
      notaFactura({
        flujoCorame: true,
        concepto: "RECONOCIDO CORAME",
        reconocidoDe: "00006852",
        remision: "",
        placa: "SZX826",
        tipo: "TON",
        pesoKg: 1638,
        valorTon: 168000,
        total: null,
      }),
    ).toBe("RECONOCIDO CORAME MANIFIESTO 00006852 TON 1,638 $168,000 SZX-826");
    expect(notaFactura({ flujoCorame: true, remision: "1261139", placa: "XJB207", tipo: "TON", pesoKg: 1067, valorTon: 168000, total: null })).toBe(
      "TRANSPORTE 1261139 TON 1,067 $168,000 XJB-207",
    );
    expect(notaFactura({ flujoCorame: false, remision: "88", placa: "TEK298", tipo: "FIJO", pesoKg: 30000, valorTon: null, total: 4569079 })).toBe(
      "REMISION 88 $4,569,079 TEK-298",
    );
  });
});

/** Viaje listo para facturar; cada prueba cambia lo que necesita. */
const viaje = (c: Partial<FilaPorFacturar> = {}): FilaPorFacturar =>
  ({
    id: 1,
    fecha: "2026-10-05",
    placa: "SKN250",
    empresa: "RECOLAM S.EN C.",
    conductor: "PEDRO",
    pesoKg: 31200,
    remision: "3964",
    remesa: "00006778",
    flujoCorame: false,
    estado: "RADICADO",
    estadoFactura: "SIN_FACTURAR",
    enviadoFacturarEn: null,
    tipoFlete: "KILO",
    tarifaKilo: null,
    valorFijo: null,
    fleteAdicional: null,
    pesoFacturadoKg: null,
    tarifaFleteId: null,
    notaFactura: null,
    facturaNumero: null,
    radicadoRemesa: "169147717",
    ...c,
  }) as FilaPorFacturar;

describe("fila del cuadro de envio", () => {
  test("con la tarifa deducida en el cuadro: peso minimo, total y nota", () => {
    const e = filaInicial(viaje({ tarifaFleteId: MATRIZ[3].id, tarifaKilo: 130 }), MATRIZ);
    expect(e.incluir).toBe(true);
    expect(e.tarifaId).toBe(MATRIZ[3].id);
    expect(e.pesoFacturadoKg).toBe(34000);
    expect(e.valorTon).toBe(130000);
    expect(totalDe(e)).toBe(4420000);
    expect(e.notaFactura).toBe("REMISION 3964 TON 34,000 $130,000 SKN-250");
    expect(e.razonSocial).toBe("RECOLAM");
  });
  test("sin tarifa exacta: queda sin tarifa para elegirla (no se adivina)", () => {
    const e = filaInicial(viaje(), MATRIZ);
    expect(e.tarifaId).toBeNull();
    expect(e.valorTon).toBeNull();
    expect(totalDe(e)).toBeNull();
  });
  test("flete escrito a mano en el cuadro: se respeta", () => {
    const e = filaInicial(viaje({ tipoFlete: "FIJO", valorFijo: 4000000 }), MATRIZ);
    expect([e.tarifaId, e.tipo, totalDe(e)]).toEqual([null, "FIJO", 4000000]);
  });
  test("flete corregido a mano con tarifa de la matriz: se respeta el de a mano, no el de la matriz", () => {
    const fijo = filaInicial(viaje({ tarifaFleteId: MATRIZ[3].id, fleteManual: true, tipoFlete: "FIJO", valorFijo: 3750000 }), MATRIZ);
    expect([fijo.tarifaId, fijo.tipo, totalDe(fijo)]).toEqual([MATRIZ[3].id, "FIJO", 3750000]);
    const porKilo = filaInicial(viaje({ tarifaFleteId: MATRIZ[3].id, fleteManual: true, tarifaKilo: 85.294117, pesoFacturadoKg: 34000 }), MATRIZ);
    expect(porKilo.valorTon).toBe(85294.117);
    expect(totalDe(porKilo)).toBe(Math.round(34 * 85294.117));
    // Sin tocar a mano (deducida por SOFI): la de la matriz.
    expect(filaInicial(viaje({ tarifaFleteId: MATRIZ[3].id, fleteManual: false, tarifaKilo: 100 }), MATRIZ).valorTon).toBe(130000);
  });
  test("tarifa fija: total fijo y sin valor por tonelada", () => {
    const e = aplicarTarifa(filaInicial(viaje(), MATRIZ), MATRIZ[4]);
    expect(e.tipo).toBe("FIJO");
    expect(e.valorTon).toBeNull();
    expect(totalDe(e)).toBe(4569079);
  });
  test("la nota editada a mano no se pisa al cambiar la tarifa", () => {
    const e = { ...filaInicial(viaje(), MATRIZ), notaFactura: "MI NOTA", notaEditada: true };
    expect(aplicarTarifa(e, MATRIZ[1]).notaFactura).toBe("MI NOTA");
  });
  test("ya enviado: parte de lo guardado y no viene marcado", () => {
    const e = filaInicial(
      viaje({
        enviadoFacturarEn: "2026-10-12T15:00:00Z",
        estado: "RADICADO",
        estadoFactura: "FACTURADO_SIN_DATOS",
        tarifaKilo: 0.15,
        pesoFacturadoKg: 34000,
        notaFactura: "NOTA GUARDADA",
        facturaNumero: "TL 1111",
      }),
      MATRIZ,
    );
    expect(e.incluir).toBe(false);
    expect(e.valorTon).toBe(150);
    expect(e.notaFactura).toBe("NOTA GUARDADA");
    expect(e.facturaNumero).toBe("TL 1111");
  });
});

describe("tarifas POR y POR3 (2 y 3 clientes)", () => {
  const dekorando = tarifa("DEKORANDO J&N", "DEKORANDO J&N", 195000, "TON");
  const dos = tarifa("DEKORANDO J&N 2 CLIENTES", "DEKORANDO J&N", 195000, "POR");
  const tres = tarifa("DEKORANDO J&N 3 CLIENTES", "DEKORANDO J&N", 195000, "POR3");
  const fila = () => filaInicial(viaje({ empresa: "DEKORANDO J&N", pesoKg: 30000 }), []);

  test("adicional de 300.000 por cada cliente de mas", () => {
    expect(adicionalDe(dekorando)).toBeNull();
    expect(adicionalDe(dos)).toBe(300000);
    expect(adicionalDe(tres)).toBe(600000);
  });
  test("30 toneladas con 2 clientes: 195.000 x 30 + 300.000 = 6.150.000", () => {
    const e = aplicarTarifa(fila(), dos);
    expect(e.tipo).toBe("TON");
    expect(totalDe(e)).toBe(6150000);
    expect(totalDe(aplicarTarifa(fila(), tres))).toBe(6450000);
    expect(totalDe(aplicarTarifa(fila(), dekorando))).toBe(5850000);
  });
  test("el adicional guardado vuelve al abrir un viaje ya enviado", () => {
    const e = filaInicial(viaje({ enviadoFacturarEn: "2026-10-12T15:00:00Z", tarifaKilo: 195, pesoFacturadoKg: 30000, fleteAdicional: 300000 }), []);
    expect(totalDe(e)).toBe(6150000);
  });
  test("una tarifa sin valor deja el valor vacio para escribirlo a mano", () => {
    const e = aplicarTarifa(aplicarTarifa(fila(), dos), tarifa("RECICLAMAS", null, null, "TON"));
    expect(e.valorTon).toBeNull();
    expect(e.adicional).toBeNull();
    expect(totalDe(e)).toBeNull();
  });
});

describe("una factura por cliente (razon social)", () => {
  test("la misma razon social va junta aunque se escriba distinto", () => {
    const bloques = agruparPorCliente([
      { id: 1, razonSocial: "TOLUA MADERAS Y HERRAJES S.A.S." },
      { id: 2, razonSocial: "RECOLAM" },
      { id: 3, razonSocial: "Tolua Maderas y Herrajes SAS" },
      { id: 4, razonSocial: "PORCELATINOS S.A.S" },
      { id: 5, razonSocial: "recolam s. en c." },
      { id: 6, razonSocial: "" },
    ]);
    expect(bloques.map((b) => b.map((f) => f.id))).toEqual([[1, 3], [2, 5], [4], [6]]);
  });
  test("los viajes del cliente sin numero toman el que ya se escribio", () => {
    const { filas, conflictos } = unificarFacturas([
      { id: 1, razonSocial: "RECOLAM", facturaNumero: "" },
      { id: 2, razonSocial: "RECOLAM S.EN C.", facturaNumero: "tl 1111" },
      { id: 3, razonSocial: "APROREC SAS", facturaNumero: "" },
    ]);
    expect(conflictos).toEqual([]);
    expect(filas.map((f) => f.facturaNumero)).toEqual(["TL 1111", "tl 1111", ""]);
  });
  test("dos numeros distintos para el mismo cliente: se avisa", () => {
    const { conflictos } = unificarFacturas([
      { id: 1, razonSocial: "RECOLAM", facturaNumero: "TL 1111" },
      { id: 2, razonSocial: "RECOLAM", facturaNumero: "TL 1112" },
    ]);
    expect(conflictos).toEqual(["RECOLAM: TL 1111 y TL 1112"]);
  });
});

describe("importar la matriz", () => {
  test("las filas '-34 TON' se vuelven peso minimo de la tarifa base", () => {
    const tarifas = convertirMatriz([
      { nombre: "APROREC", razonSocial: "APROREC SAS", valor: 130000, tipo: "TON", observaciones: "si es menor de 34..." },
      { nombre: "APROREC -34 TON", razonSocial: "APROREC SAS", valor: 4080000, tipo: "FIJO", observaciones: null },
      { nombre: "RECOLAM", razonSocial: "RECOLAM", valor: 130000, tipo: "TON", observaciones: null },
      { nombre: "RECOLAM - 34 TON", razonSocial: "RECOLAM", valor: null, tipo: "FIJO", observaciones: null },
      { nombre: "PEGANTE NEIVA", razonSocial: "TP FORMULADOS SAS", valor: "?", tipo: "FIJO", observaciones: null },
      { nombre: "", razonSocial: null, valor: null, tipo: null, observaciones: null },
      { nombre: "CRISTIAN 2 CLIENTES", razonSocial: "CRISTIAN", valor: 200000, tipo: "POR", observaciones: "POR UNA CIUDAD ADICIONAL 300 MIL" },
    ]);
    expect(tarifas.map((t) => [t.nombre, t.pesoMinimoKg, t.valor, t.tipo])).toEqual([
      ["APROREC", 34000, 130000, "TON"],
      ["RECOLAM", 34000, 130000, "TON"],
      ["PEGANTE NEIVA", null, null, "FIJO"],
      ["CRISTIAN 2 CLIENTES", null, 200000, "POR"],
    ]);
  });
  test("PEGANTE URBANO: siempre 33.000 kg y el valor por kilo pasa a valor por tonelada", () => {
    const [pegante] = convertirMatriz([
      {
        nombre: "PEGANTE URBANO",
        razonSocial: "TP FORMULADOS SAS",
        valor: 28.663636,
        tipo: "TON",
        observaciones: "en la factura el peso debe de ser 33,000 en la nota de la factura igual 33,000*28,663636",
      },
    ]);
    expect(pegante.pesoFijoKg).toBe(33000);
    expect(pegante.valor).toBeCloseTo(28663.636, 3);
    expect(pegante.observaciones).toContain("33,000");
    const e = aplicarTarifa(filaInicial(viaje({ empresa: "TP FORMULADOS SAS", pesoKg: 29150 }), []), { ...pegante, id: 99 });
    expect(e.pesoFacturadoKg).toBe(33000);
    expect(totalDe(e)).toBe(945900);
  });
});

describe("matriz con vigencias", () => {
  // Cali-Itagui: 119.400 desde siempre, 122.900 desde el 01/11.
  const cali: TarifaFlete = {
    ...tarifa("ABURRA LIMPIO CALI-ITAGUI", "CORPORACION ABURRA LIMPIO", 122900),
    vigencias: [
      { id: 2, desde: "2026-11-01", valor: 122900, valorAcordado: 120000, tipoAcordado: "TON" },
      { id: 1, desde: "2000-01-01", valor: 119400, valorAcordado: null, tipoAcordado: null },
    ],
  };

  test("cada viaje toma el valor que regia en su fecha", () => {
    expect(valorTarifaEn(cali, "2026-10-31")).toBe(119400);
    expect(valorTarifaEn(cali, "2026-11-01")).toBe(122900);
    // Sin vigencias: el de hoy.
    expect(valorTarifaEn({ ...cali, vigencias: [] }, "2026-10-31")).toBe(122900);
  });

  test("al enviar a facturar, un viaje de octubre se factura con el valor de octubre", () => {
    const e = aplicarTarifa(filaInicial(viaje({ empresa: "CORPORACION ABURRA LIMPIO", fecha: "2026-10-05", pesoKg: 34000 }), [cali]), cali);
    expect(e.valorTon).toBe(119400);
    expect(totalDe(e)).toBe(4059600);
  });
});
