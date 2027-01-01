/**
 * Formulario de una factura de proveedor (Cuentas por pagar).
 *
 * - Proveedor (o uno nuevo ahi mismo), numero, fecha y vencimiento (la fecha
 *   mas los dias de credito del proveedor, se puede cambiar).
 * - Subtotal sin IVA e IVA (boton "19 %"). Con el concepto de retencion (el
 *   del proveedor por defecto) se calculan retefuente, ReteIVA y ReteICA
 *   mientras se escribe, con el porque de cada una; "Cambiar a mano" deja
 *   escribirlas.
 * - Abajo, las dos lecturas: el gasto (el total, que va a los carros o a la
 *   empresa) y lo que se le paga al proveedor (el total menos retenciones).
 * - El gasto: categoria, descripcion, si se causa de una vez o diferido, y a
 *   quien se reparte (como en Gastos).
 * - Con `reemplaza` (un gasto a mano del libro con proveedor): arranca lleno
 *   con sus datos y al guardar ese gasto se anula (la factura crea el suyo).
 * - Tipo de factura: a credito (queda por pagar) o de contado (queda pagada
 *   sola en el mismo paso, en la fecha de la factura salvo que se diga otra,
 *   con su forma y referencia).
 */
import { useMemo, useState } from "react";
import { apiCuentasPagar } from "../../../api/cliente";
import type {
  ConceptoRetencion,
  DatosFacturaProveedor,
  EmpresaGasto,
  FacturaProveedor,
  FormaPago,
  Gasto,
  OpcionesGastos,
  Periodicidad,
  Proveedor,
} from "../../../api/cliente";
import ComboBuscable from "../../../componentes/ComboBuscable";
import Modal from "../../../componentes/Modal";
import SelectorDestinos from "../gastos/SelectorDestinos";
import { aDestinos, aSeleccion, SELECCION_VACIA, vistaPrevia } from "../gastos/destinos";
import type { SeleccionDestinos } from "../gastos/destinos";
import { NOMBRE_CATEGORIA } from "../gastos/nombres";
import FormularioProveedor from "./FormularioProveedor";
import { calcularRetenciones, NOMBRE_FORMA_PAGO, vencimientoDe } from "./retenciones";
import { hoyColombia, moneda } from "../../../formato";

/** Numero escrito a pesos (vacio = 0). */
const num = (v: string) => Math.max(0, Number(v) || 0);

/** Formulario para registrar o cambiar una factura de proveedor. */
export default function FormularioFactura({
  factura,
  reemplaza,
  opciones,
  conceptos,
  proveedores: proveedoresIniciales,
  soloMyc,
  alCerrar,
  alGuardar,
}: {
  /** La que se edita (null = nueva). */
  factura: FacturaProveedor | null;
  /** Gasto a mano del libro que esta factura reemplaza (se anula al guardarla). */
  reemplaza?: Gasto | null;
  opciones: OpcionesGastos;
  conceptos: ConceptoRetencion[];
  proveedores: Proveedor[];
  /** Transportes M&C solo registra en su empresa. */
  soloMyc: boolean;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const hoy = hoyColombia();
  const [proveedores, setProveedores] = useState(proveedoresIniciales);
  const [nuevoProveedor, setNuevoProveedor] = useState(false);
  const g =
    factura?.gasto ??
    (reemplaza
      ? {
          categoria: reemplaza.categoria,
          destinos: reemplaza.destinos,
          forma: reemplaza.causaCuotas > 1 ? "DIFERIDO" : "UNICO",
          causaDesde: reemplaza.causaDesde,
          causaCuotas: reemplaza.causaCuotas,
          periodicidad: reemplaza.periodicidad,
        }
      : undefined);
  // El proveedor del gasto, si ya esta en Cuentas por pagar con ese nombre.
  const proveedorDelGasto = reemplaza?.proveedor
    ? proveedoresIniciales.find((p) => p.nombre.trim().toUpperCase() === reemplaza.proveedor!.trim().toUpperCase())
    : undefined;
  const [f, setF] = useState({
    empresa: (factura?.empresa ?? reemplaza?.empresa ?? (soloMyc ? "MYC" : "LOPEZ")) as EmpresaGasto,
    proveedorId: factura?.proveedorId ?? proveedorDelGasto?.id ?? (null as number | null),
    numero: factura?.numero ?? reemplaza?.numeroFactura ?? "",
    fecha: factura?.fecha ?? reemplaza?.causaDesde ?? hoy,
    vencimiento: factura?.vencimiento ?? "",
    vencimientoManual: !!factura,
    conceptoId: factura?.conceptoId ?? proveedorDelGasto?.conceptoId ?? (null as number | null),
    subtotal: factura ? String(factura.subtotal) : reemplaza ? String(reemplaza.monto) : "",
    iva: factura ? String(factura.iva) : "",
    retencionesManual: factura?.retencionesManual ?? false,
    retefuente: factura ? String(factura.retefuente) : "",
    reteiva: factura ? String(factura.reteiva) : "",
    reteica: factura ? String(factura.reteica) : "",
    descripcion: factura?.descripcion ?? reemplaza?.descripcion ?? "",
    categoria: g?.categoria ?? "VEHICULO",
    forma: (g?.forma ?? "UNICO") as "UNICO" | "DIFERIDO",
    causaDesde: g?.causaDesde ?? hoy,
    causaCuotas: String(g?.causaCuotas ?? 12),
    periodicidad: (g?.periodicidad ?? "MENSUAL") as Periodicidad,
    soporteUrl: factura?.soporteUrl ?? reemplaza?.soporteUrl ?? "",
    contado: false,
    fechaPago: "",
    formaPago: "TRANSFERENCIA" as FormaPago,
    referencia: "",
  });
  const [destinos, setDestinos] = useState<SeleccionDestinos>(g ? aSeleccion(g.destinos) : SELECCION_VACIA);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const proveedor = proveedores.find((p) => p.id === f.proveedorId) ?? null;
  const concepto = conceptos.find((c) => c.id === f.conceptoId) ?? null;
  const subtotal = num(f.subtotal);
  const iva = num(f.iva);
  const calc = useMemo(() => calcularRetenciones(subtotal, iva, concepto, proveedor), [subtotal, iva, concepto, proveedor]);
  const ret = f.retencionesManual
    ? { retefuente: num(f.retefuente), reteiva: num(f.reteiva), reteica: num(f.reteica) }
    : { retefuente: calc.retefuente, reteiva: calc.reteiva, reteica: calc.reteica };
  const total = subtotal + iva;
  const retenciones = ret.retefuente + ret.reteiva + ret.reteica;
  const neto = total - retenciones;
  const vencimiento = f.vencimientoManual ? f.vencimiento : vencimientoDe(f.fecha, proveedor?.diasCredito ?? 30);
  const previa = vistaPrevia(total, destinos);
  const listo =
    !!proveedor && !!f.numero.trim() && !!f.fecha && subtotal > 0 && neto >= 0 && !previa.problema && (f.forma === "UNICO" || Number(f.causaCuotas) >= 1);

  /** Al elegir proveedor se toma su concepto de retencion. */
  function elegirProveedor(id: number | null) {
    const p = proveedores.find((x) => x.id === id);
    setF({ ...f, proveedorId: id, conceptoId: p?.conceptoId ?? f.conceptoId });
  }

  async function guardar() {
    if (!proveedor) return;
    setGuardando(true);
    setError(null);
    const datos: DatosFacturaProveedor = {
      empresa: f.empresa,
      proveedorId: proveedor.id,
      numero: f.numero.trim(),
      fecha: f.fecha,
      vencimiento,
      conceptoId: f.conceptoId,
      subtotal,
      iva,
      retencionesManual: f.retencionesManual,
      ...ret,
      descripcion: f.descripcion.trim() || `Factura ${f.numero.trim()} ${proveedor.nombre}`,
      categoria: f.categoria,
      destinos: aDestinos(destinos),
      forma: f.forma,
      ...(f.forma === "DIFERIDO" ? { causaDesde: f.causaDesde, causaCuotas: Number(f.causaCuotas) || 1, periodicidad: f.periodicidad } : {}),
      soporteUrl: f.soporteUrl.trim() || null,
      pagoContado: !factura && f.contado ? { fecha: f.fechaPago || f.fecha, forma: f.formaPago, referencia: f.referencia.trim() || null } : null,
      reemplazaGastoId: reemplaza?.id ?? null,
    };
    try {
      if (factura) await apiCuentasPagar.actualizarFactura(factura.id, datos);
      else await apiCuentasPagar.crearFactura(datos);
      alGuardar();
    } catch (exc) {
      setError(exc instanceof Error ? exc.message : "No se pudo guardar.");
      setGuardando(false);
    }
  }

  /** Una retencion: el valor calculado (o el campo, a mano) y su porque. */
  const campoRetencion = (clave: "retefuente" | "reteiva" | "reteica", etiqueta: string) => (
    <div>
      <label>{etiqueta}</label>
      {f.retencionesManual ? (
        <input type="number" min={0} step="any" value={f[clave]} onChange={(e) => setF({ ...f, [clave]: e.target.value })} />
      ) : (
        <div className="valor-calculado">
          <strong>{moneda(ret[clave])}</strong>
          <span className="dato-sec">{calc.motivos[clave]}</span>
        </div>
      )}
    </div>
  );

  return (
    <Modal
      titulo={factura ? `Editar factura ${factura.numero}` : reemplaza ? "Pasar el gasto a Cuentas por pagar" : "Nueva factura de proveedor"}
      ancho="wide"
      alCerrar={alCerrar}
      pie={
        <>
          <button className="btn-secondary" onClick={alCerrar}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={guardar} disabled={!listo || guardando}>
            {guardando ? "Guardando..." : f.contado && !factura ? "Guardar y dejar pagada" : "Guardar"}
          </button>
        </>
      }
    >
      {error && <div className="alert danger">{error}</div>}
      {reemplaza && (
        <div className="alert info">
          Viene del gasto &quot;{reemplaza.descripcion}&quot; ({moneda(reemplaza.monto)}). Al guardar, ese gasto se anula y la factura crea el suyo con el mismo
          reparto. El valor quedo como subtotal: si tenia IVA, separalo.
          {reemplaza.proveedor && !proveedorDelGasto && ` El proveedor "${reemplaza.proveedor}" no esta en Cuentas por pagar: crealo con su NIT.`}
        </div>
      )}
      {factura && factura.pagado > 0 && (
        <div className="alert info">
          Ya se le pagaron {moneda(factura.pagado)}: el neto no puede quedar por debajo, y no se le puede cambiar el proveedor ni la empresa.
        </div>
      )}
      <div className="campos-cuadro">
        <div>
          <label>Empresa</label>
          <select value={f.empresa} disabled={soloMyc} onChange={(e) => setF({ ...f, empresa: e.target.value as EmpresaGasto })}>
            <option value="LOPEZ">Transportes Lopez C SAS</option>
            <option value="MYC">Transportes M&C SAS</option>
          </select>
        </div>
        <div style={{ gridColumn: "span 2" }}>
          <label>
            Proveedor{" "}
            <button type="button" className="btn-link" onClick={() => setNuevoProveedor(true)}>
              + Nuevo
            </button>
          </label>
          <ComboBuscable
            opciones={proveedores.filter((p) => p.activo || p.id === f.proveedorId)}
            valor={f.proveedorId}
            alCambiar={elegirProveedor}
            obtenerId={(p) => p.id}
            obtenerEtiqueta={(p) => `${p.nombre} · NIT ${p.nit}`}
            placeholder="Busca por nombre o NIT..."
          />
        </div>
        <div>
          <label>N° de factura</label>
          <input value={f.numero} maxLength={40} onChange={(e) => setF({ ...f, numero: e.target.value })} placeholder="FE-12345" />
        </div>
        <div>
          <label>Fecha de la factura</label>
          <input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
        </div>
        <div>
          <label>Vence</label>
          <input type="date" value={vencimiento} min={f.fecha} onChange={(e) => setF({ ...f, vencimiento: e.target.value, vencimientoManual: true })} />
          {!f.vencimientoManual && proveedor && <span className="dato-sec">{proveedor.diasCredito} dias de credito</span>}
        </div>
        <div>
          <label>Concepto de retencion</label>
          <select value={f.conceptoId ?? ""} onChange={(e) => setF({ ...f, conceptoId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Sin concepto (sin retenciones)</option>
            {conceptos
              .filter((c) => c.activo || c.id === f.conceptoId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
          </select>
        </div>
        <div>
          <label>Subtotal (sin IVA)</label>
          <input type="number" min={0} step="any" value={f.subtotal} onChange={(e) => setF({ ...f, subtotal: e.target.value })} />
        </div>
        <div>
          <label>
            IVA{" "}
            <button type="button" className="btn-link" disabled={!subtotal} onClick={() => setF({ ...f, iva: String(Math.round(subtotal * 0.19)) })}>
              19 %
            </button>
          </label>
          <input type="number" min={0} step="any" value={f.iva} onChange={(e) => setF({ ...f, iva: e.target.value })} />
        </div>
      </div>

      <h4 style={{ margin: "1rem 0 0.4rem" }}>
        Retenciones{" "}
        <label className="casilla-linea" style={{ display: "inline-flex", fontWeight: 400, marginTop: 0 }}>
          <input
            type="checkbox"
            checked={f.retencionesManual}
            onChange={(e) =>
              setF({
                ...f,
                retencionesManual: e.target.checked,
                retefuente: String(calc.retefuente),
                reteiva: String(calc.reteiva),
                reteica: String(calc.reteica),
              })
            }
          />
          Cambiar a mano
        </label>
      </h4>
      {proveedor?.autorretenedor && <div className="dato-sec">{proveedor.nombre} es autorretenedor: no se le practica retefuente.</div>}
      <div className="campos-cuadro">
        {campoRetencion("retefuente", "Retefuente")}
        {campoRetencion("reteiva", "ReteIVA")}
        {campoRetencion("reteica", "ReteICA")}
      </div>

      <div className="resumen-factura">
        <div>
          <span className="dato-sec">Gasto (va a los carros o a la empresa)</span>
          <strong>{moneda(total)}</strong>
          <span className="dato-sec">
            Subtotal {moneda(subtotal)} + IVA {moneda(iva)}
          </span>
        </div>
        <div>
          <span className="dato-sec">Retenciones (se le deben a la DIAN y al municipio)</span>
          <strong>{moneda(retenciones)}</strong>
        </div>
        <div>
          <span className="dato-sec">Se le paga al proveedor</span>
          <strong className={neto < 0 ? "texto-vencido" : "texto-ok"}>{moneda(neto)}</strong>
        </div>
      </div>

      <h4 style={{ margin: "1rem 0 0.4rem" }}>El gasto</h4>
      <div className="campos-cuadro">
        <div>
          <label>Categoria</label>
          <select value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}>
            {opciones.categorias.map((c) => (
              <option key={c} value={c}>
                {NOMBRE_CATEGORIA[c] ?? c}
              </option>
            ))}
          </select>
        </div>
        <div style={{ gridColumn: "span 2" }}>
          <label>Descripcion</label>
          <input
            value={f.descripcion}
            maxLength={300}
            onChange={(e) => setF({ ...f, descripcion: e.target.value })}
            placeholder={f.numero ? `Factura ${f.numero} ${proveedor?.nombre ?? ""}` : "Llantas SZX-880, repuestos..."}
          />
        </div>
        <div>
          <label>Se causa</label>
          <select value={f.forma} onChange={(e) => setF({ ...f, forma: e.target.value as "UNICO" | "DIFERIDO" })}>
            <option value="UNICO">De una vez (en la fecha de la factura)</option>
            <option value="DIFERIDO">Diferido en cuotas</option>
          </select>
        </div>
        {f.forma === "DIFERIDO" && (
          <>
            <div>
              <label>Se reparte desde</label>
              <input type="date" min={opciones.corte} value={f.causaDesde} onChange={(e) => setF({ ...f, causaDesde: e.target.value })} />
            </div>
            <div>
              <label>En cuantas cuotas</label>
              <input type="number" min={1} max={120} value={f.causaCuotas} onChange={(e) => setF({ ...f, causaCuotas: e.target.value })} />
            </div>
            <div>
              <label>Cada</label>
              <select value={f.periodicidad} onChange={(e) => setF({ ...f, periodicidad: e.target.value as Periodicidad })}>
                <option value="MENSUAL">Mes</option>
                <option value="QUINCENAL">Quincena</option>
              </select>
            </div>
          </>
        )}
        <div style={{ gridColumn: "1 / -1" }}>
          <label>Link del soporte (Drive, opcional)</label>
          <input
            type="url"
            value={f.soporteUrl}
            maxLength={500}
            onChange={(e) => setF({ ...f, soporteUrl: e.target.value })}
            placeholder="https://drive.google.com/..."
          />
        </div>
      </div>
      <h4 style={{ margin: "1rem 0 0.4rem" }}>A quien se le descuenta</h4>
      <SelectorDestinos opciones={opciones} monto={total} valor={destinos} alCambiar={setDestinos} />

      {!factura && (
        <>
          <h4 style={{ margin: "1rem 0 0.4rem" }}>Tipo de factura</h4>
          <div className="selector-vista" role="group" aria-label="Tipo de factura">
            <button type="button" className={!f.contado ? "activo" : ""} onClick={() => setF({ ...f, contado: false, fechaPago: "" })}>
              A credito (queda por pagar)
            </button>
            <button type="button" className={f.contado ? "activo" : ""} onClick={() => setF({ ...f, contado: true })}>
              De contado (queda pagada)
            </button>
          </div>
          {f.contado && (
            <div className="campos-cuadro">
              <div>
                <label>Fecha del pago</label>
                <input
                  type="date"
                  min={f.fecha}
                  max={hoy}
                  value={f.fechaPago || f.fecha}
                  onChange={(e) => setF({ ...f, fechaPago: e.target.value })}
                  aria-label="Fecha en que se hizo el pago"
                />
                <span className="dato-sec">Se paga sola por {moneda(neto)}; la fecha es la de la factura si no la cambias.</span>
              </div>
              <div>
                <label>Forma de pago</label>
                <select value={f.formaPago} onChange={(e) => setF({ ...f, formaPago: e.target.value as FormaPago })}>
                  {Object.entries(NOMBRE_FORMA_PAGO).map(([id, nombre]) => (
                    <option key={id} value={id}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Referencia (opcional)</label>
                <input value={f.referencia} maxLength={60} onChange={(e) => setF({ ...f, referencia: e.target.value })} placeholder="N° de comprobante" />
              </div>
            </div>
          )}
        </>
      )}

      {nuevoProveedor && (
        <FormularioProveedor
          proveedor={null}
          conceptos={conceptos}
          alCerrar={() => setNuevoProveedor(false)}
          alGuardar={(p) => {
            setNuevoProveedor(false);
            setProveedores([...proveedores, p].sort((a, b) => a.nombre.localeCompare(b.nombre)));
            setF({ ...f, proveedorId: p.id, conceptoId: p.conceptoId ?? f.conceptoId });
          }}
        />
      )}
    </Modal>
  );
}
