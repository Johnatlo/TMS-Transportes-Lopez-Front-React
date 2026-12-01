import { describe, expect, test } from "vitest";
import {
  anticiposDesdeFilas,
  carteraDesdeFilas,
  fechaCelda,
  limpiarNombreTercero,
  numeroCelda,
  tercerosDesdeHojas,
  clientePagos,
  fechaUltima,
  pagosDesdeHojas,
  pesosCelda,
} from "./cargaExcel";

const fecha = (t: string) => new Date(`${t}T00:00:00Z`);

describe("celdas", () => {
  test("numeros con comas de miles y espacios raros", () => {
    expect(numeroCelda("3,000,000.00 ")).toBe(3000000);
    expect(numeroCelda("624,500.00 ")).toBe(624500);
    expect(numeroCelda(1195840)).toBe(1195840);
    expect(numeroCelda("")).toBeNull();
    expect(numeroCelda("abc")).toBeNull();
  });
  test("fechas de exceljs (UTC) sin correrse de dia", () => {
    expect(fechaCelda(fecha("2026-07-02"))).toBe("2026-07-02");
    expect(fechaCelda("texto")).toBeNull();
  });
});

describe("hoja Cartera Total", () => {
  const filas: unknown[][] = [
    ["Fecha de Factura", "Fecha Vencimiento", "Dias Vencimiento Factura", "N° Factura", "Empresa", "Valor Factura", "V ANT. FACT", "SWO-594", "SZX-826"],
    [fecha("2026-07-02"), fecha("2026-08-01"), -77, 6918, "INGENIERIA DE TUBOS", 1195840, 4000000, null, 5195840],
    [fecha("2026-09-10"), fecha("2026-10-10"), 3, 7300, "RECOLAM", 8840000, null, 4420000, 4420000],
    // Fila de fecha sin numero de factura y totales por dueno: no son facturas.
    [fecha("2026-10-16"), fecha("2026-11-15"), 29, null, null, 0],
    ["CELSO", null, null, 185242009],
    ["TOTAL", null, null, -119279378],
  ];

  test("una factura por fila con fecha y numero, con el valor de cada placa", () => {
    expect(carteraDesdeFilas(filas)).toEqual([
      {
        numero: "6918",
        empresa: "INGENIERIA DE TUBOS",
        fecha: "2026-07-02",
        vence: "2026-08-01",
        valor: 1195840,
        placas: [{ placa: "SZX826", valor: 5195840 }],
      },
      {
        numero: "7300",
        empresa: "RECOLAM",
        fecha: "2026-09-10",
        vence: "2026-10-10",
        valor: 8840000,
        placas: [
          { placa: "SWO594", valor: 4420000 },
          { placa: "SZX826", valor: 4420000 },
        ],
      },
    ]);
  });

  test("sin la fila de titulos avisa", () => {
    expect(() => carteraDesdeFilas([["otra cosa"]])).toThrow(/Cartera Total/);
  });
});

describe("hoja de anticipos de las EDS", () => {
  test("cada fila con fecha y placa es un anticipo", () => {
    const filas: unknown[][] = [
      [
        "FECHA ANTICIPO",
        "PLACA",
        "EMPRESA PROV",
        "EFECTIVO",
        "COMBUST.",
        "GALONES",
        "DESC.",
        "VALOR TOTAL",
        "EDS ",
        "N° FACTURA",
        "FECHA FACTURA",
        "FECHA VENCIMIENTO",
        "EMPRESA DEL VEHICULO",
        "FECHA DE PAGO ",
      ],
      [
        fecha("2026-09-01"),
        "SWO-594",
        "CORONA",
        1100000,
        1099999.7,
        98.39,
        0,
        2199999.7,
        "CHUSACA",
        "AE5043413",
        fecha("2026-09-16"),
        fecha("2026-10-08"),
        "LOPEZ",
        fecha("2026-10-08"),
      ],
      [null, null, null, null],
    ];
    expect(anticiposDesdeFilas(filas)).toEqual([
      {
        fila: 2,
        fecha: "2026-09-01",
        placa: "SWO-594",
        cliente: "CORONA",
        efectivo: 1100000,
        combustible: 1100000,
        galones: 98.39,
        descuento: 0,
        eds: "CHUSACA",
        facturaBomba: "AE5043413",
        fechaFacturaBomba: "2026-09-16",
        fechaPago: "2026-10-08",
      },
    ]);
  });
});

describe("Matriz Terceros", () => {
  const titulos = [null, "FECHA VIAJE", "PLACA", "EMPRESA", "MANIF"];
  const hoja = (nombre: string, arriba: unknown[], placas: string[] = []) => ({
    nombre,
    filas: [arriba, [], titulos, [null, null, null, null, null], ...placas.map((p) => [null, fecha("2026-09-12"), p, "CORAME", "00006699"])],
  });

  test("limpia la cedula que va pegada al nombre", () => {
    expect(limpiarNombreTercero("JAMES C.C 80.163.499")).toBe("JAMES");
    expect(limpiarNombreTercero("WILLIAN JAHIR LOPEZ ESGUERRA  CC 1.019.603.181")).toBe("WILLIAN JAHIR LOPEZ ESGUERRA");
    expect(limpiarNombreTercero("ANTONIO JOSE ACEVEDO CASTAÑEDA C.C ")).toBe("ANTONIO JOSE ACEVEDO CASTAÑEDA");
  });

  test("nombre, cedula y placas de cada hoja; las repetidas se juntan", () => {
    const r = tercerosDesdeHojas([
      hoja("Albeiro UYX-813,ZAP-745", [null, "LUIS ALBEIRO OROZCO TORO ", "CC 70.725.443", "\tUYX-813- ZAP-745\t"], ["UYX-813"]),
      hoja("Albeiro (2)", [null, "LUIS ALBEIRO OROZCO TORO ", "UYX-813"]),
      hoja("Antonio XJB-059", [null, "ANTONIO JOSE ACEVEDO CASTAÑEDA C.C ", 79766534, "XJB-059"]),
      hoja("Soluc CAT LUW-227", [null, "SOLUCIONES CAT S.A.S ", 902025700, "LUW-227"], ["KMY-489"]),
    ]);
    expect(r).toEqual([
      { nombre: "LUIS ALBEIRO OROZCO TORO", cedula: "70725443", placas: ["UYX813", "ZAP745"] },
      { nombre: "ANTONIO JOSE ACEVEDO CASTAÑEDA", cedula: "79766534", placas: ["XJB059"] },
      { nombre: "SOLUCIONES CAT S.A.S", cedula: "902025700", placas: ["LUW227", "KMY489"] },
    ]);
  });

  test("se salta la hoja que empieza con los titulos (Empaques-Celso)", () => {
    expect(tercerosDesdeHojas([{ nombre: "Empaques-Celso", filas: [[null, "FECHA VIAJE", "PLACA", "EMPRESA"]] }])).toEqual([]);
  });
});

describe("Excel de pagos de meses anteriores", () => {
  test("montos con puntos de miles, varias fechas (la ultima) y el cliente sin pesos", () => {
    expect([pesosCelda("$5.396.000 "), pesosCelda(4155802.5), pesosCelda("")]).toEqual([5_396_000, 4_155_802.5, null]);
    expect(fechaUltima("11/03/2026 25/03/2026 06/05/2026")).toBe("2026-05-06");
    expect(clientePagos("CORAME 33,725")).toBe("CARTONES AMERICA");
    expect(clientePagos("PLECARTON 14,890 / CARTON CAJAS 15,107")).toBe("PLECARTON / CARTON CAJAS");
  });

  test("lee los dos formatos de hoja (enero-abril y desde mayo) e ignora las demas hojas", () => {
    const ene = [
      [
        "FECHA",
        "PLACA",
        "EMPRESA",
        "REMISIÓN",
        "MANIFIESTO",
        "VALOR ANTICIPO EMPRESA",
        "FECHA PAGO ANTICIPO",
        "VALOR SALDO EMPRESA",
        "FECHA PAGO SALDO",
        "# FACTURA",
        "FECHA  FACTURA",
        "FECHA PAGO FACTURA",
      ],
      [
        new Date("2026-01-05T00:00:00Z"),
        "TLM-776",
        "RECICLAJES",
        3523,
        null,
        2200000,
        null,
        " $3.899.500 ",
        null,
        5760,
        new Date("2026-01-09T00:00:00Z"),
        new Date("2026-04-06T00:00:00Z"),
      ],
    ];
    const may = [
      [
        "FECHA",
        "PLACA",
        "EMPRESA",
        "MANIFIESTO",
        "REMISIÓN",
        "PESO REMISION",
        "VALOR ANTICIPO BOMBA",
        "VALOR  SALDO EMPRESA",
        "# FACTURA",
        "FECHA  FACTURA",
        "FECHA PAGO FACTURA",
        "FECHA PAGO ANTICIPO",
        "FECHA PAGO SALDO",
        "FACTURAS TERCEROS",
      ],
      [
        new Date("2026-05-01T00:00:00Z"),
        "SZX-880",
        "RECICLAJES ARCHIVO",
        "00005764",
        3731,
        33.79,
        2200000,
        3910476,
        6546,
        new Date("2026-05-05T00:00:00Z"),
        null,
        null,
        null,
        new Date("2026-05-28T00:00:00Z"),
      ],
      ["TOTAL"],
    ];
    const filas = pagosDesdeHojas([
      { nombre: "CORAME", filas: [["FECHA VIAJE", "PLACA"]] },
      { nombre: "ENE 26", filas: ene },
      { nombre: "MAY 26", filas: may },
    ]);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({
      hoja: "ENE 26",
      fila: 2,
      placa: "TLM-776",
      remision: "3523",
      flete: 3_899_500,
      anticipoEmpresa: 2_200_000,
      facturaNumero: "5760",
      facturaFechaPago: "2026-04-06",
    });
    expect(filas[1]).toMatchObject({ manifiesto: "00005764", pesoKg: 33_790, anticipoBomba: 2_200_000, flete: 3_910_476, fechaPagoSaldo: "2026-05-28" });
  });
});
