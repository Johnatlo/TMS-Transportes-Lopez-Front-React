/**
 * Raiz de la aplicacion: sin sesion muestra el login; con clave temporal, el
 * cambio obligatorio de clave; con sesion, el marco (Shell) y las rutas de
 * cada pantalla, que se descargan al abrirlas por primera vez (React.lazy).
 */
import { lazy } from "react";
import type { ReactNode } from "react";
import { puedeRuta } from "./permisos";
import { Navigate, Route, Routes } from "react-router-dom";
import Shell from "./componentes/Shell";
import Login from "./paginas/Login";
import CambiarClave from "./componentes/CambiarClave";
import PantallaAcceso from "./componentes/PantallaAcceso";
import { Cargando } from "./componentes/Estado";
import { useSesion } from "./ganchos/useSesion";

// Cada pantalla se descarga al abrirla por primera vez, no toda la aplicacion
// al entrar: el inicio carga mas rapido (sobre todo en el celular). Shell
// muestra "Cargando" mientras llega (Suspense alrededor de su Outlet).
const Inicio = lazy(() => import("./paginas/inicio/Inicio"));
const Despacho = lazy(() => import("./paginas/operacion/Despacho"));
const Historial = lazy(() => import("./paginas/operacion/Rndc"));
const CuadroCentral = lazy(() => import("./paginas/cobros/cuadro/CuadroCentral"));
const Anticipos = lazy(() => import("./paginas/cobros/cuadro/CuadroAnticipos"));
const Cartera = lazy(() => import("./paginas/cobros/cartera/Cartera"));
const PagoTerceros = lazy(() => import("./paginas/cobros/terceros/PagoTerceros"));
const LiquidacionViajes = lazy(() => import("./paginas/finanzas/liquidacionViajes/LiquidacionViajes"));
const Gastos = lazy(() => import("./paginas/finanzas/gastos/Gastos"));
const CuentasPagar = lazy(() => import("./paginas/finanzas/cuentasPagar/CuentasPagar"));
const Nomina = lazy(() => import("./paginas/finanzas/nomina/Nomina"));
const Rentabilidad = lazy(() => import("./paginas/finanzas/rentabilidad/Rentabilidad"));
const RepartoSocios = lazy(() => import("./paginas/finanzas/rentabilidad/RepartoSocios"));
const LiquidacionConductores = lazy(() => import("./paginas/finanzas/cuentasConductores/LiquidacionConductores"));
const Preoperacional = lazy(() => import("./paginas/flota/preoperacional/Preoperacional"));
const Vehiculos = lazy(() => import("./paginas/flota/vehiculos/Vehiculos"));
const PerfilVehiculo = lazy(() => import("./paginas/flota/vehiculos/PerfilVehiculo"));
const Inventario = lazy(() => import("./paginas/flota/inventario/Inventario"));
const OrdenesCarga = lazy(() => import("./paginas/operacion/OrdenesCarga"));
const Plantillas = lazy(() => import("./paginas/operacion/Plantillas"));
const Catalogo = lazy(() => import("./paginas/catalogos/Catalogo"));
const Usuarios = lazy(() => import("./paginas/admin/Usuarios"));
const ControlInterno = lazy(() => import("./paginas/admin/ControlInterno"));

/** Deja ver la pantalla solo si el rol puede abrir esa ruta (si no, al inicio). */
function ConPermiso({ ruta, children }: { ruta: string; children: ReactNode }) {
  const { usuario } = useSesion();
  return puedeRuta(usuario?.rol, ruta) ? <>{children}</> : <Navigate to="/dashboard" replace />;
}

/**
 * Clientes, Flota, Conductores y Configuracion son el mismo Catalogo con
 * distintas pestanas. La `key` distinta hace que React monte uno nuevo al
 * pasar de una seccion a otra: si no, reutilizaria el anterior y se quedaria
 * con su pestana y su busqueda.
 */
export default function App() {
  const { estado, usuario } = useSesion();

  // Sin sesion no se monta nada del sistema: ni el menu ni las pantallas.
  if (estado === "cargando") return <Cargando que="la sesion" />;
  if (estado === "anonimo") return <Login />;
  // Con clave temporal, lo primero es crear una propia.
  if (usuario?.debeCambiarClave) {
    return (
      <PantallaAcceso>
        <CambiarClave obligatorio />
      </PantallaAcceso>
    );
  }

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="/dashboard"
          element={
            <ConPermiso ruta="/dashboard">
              <Inicio />
            </ConPermiso>
          }
        />
        <Route
          path="/ordenes-carga"
          element={
            <ConPermiso ruta="/ordenes-carga">
              <OrdenesCarga />
            </ConPermiso>
          }
        />
        <Route
          path="/despacho"
          element={
            <ConPermiso ruta="/despacho">
              <Despacho />
            </ConPermiso>
          }
        />
        <Route
          path="/historial"
          element={
            <ConPermiso ruta="/historial">
              <Historial />
            </ConPermiso>
          }
        />
        <Route
          path="/cuadro"
          element={
            <ConPermiso ruta="/cuadro">
              <CuadroCentral />
            </ConPermiso>
          }
        />
        <Route
          path="/anticipos"
          element={
            <ConPermiso ruta="/anticipos">
              <Anticipos />
            </ConPermiso>
          }
        />
        {/* Seguimiento de papeles ahora es una ventana del Cuadro pagos. */}
        <Route path="/papeles" element={<Navigate to="/cuadro?papeles=0" replace />} />
        <Route
          path="/cartera"
          element={
            <ConPermiso ruta="/cartera">
              <Cartera />
            </ConPermiso>
          }
        />
        <Route
          path="/terceros"
          element={
            <ConPermiso ruta="/terceros">
              <PagoTerceros />
            </ConPermiso>
          }
        />
        <Route
          path="/liquidacion-viajes"
          element={
            <ConPermiso ruta="/liquidacion-viajes">
              <LiquidacionViajes />
            </ConPermiso>
          }
        />
        <Route
          path="/gastos"
          element={
            <ConPermiso ruta="/gastos">
              <Gastos />
            </ConPermiso>
          }
        />
        <Route
          path="/cuentas-pagar"
          element={
            <ConPermiso ruta="/cuentas-pagar">
              <CuentasPagar />
            </ConPermiso>
          }
        />
        <Route
          path="/nomina"
          element={
            <ConPermiso ruta="/nomina">
              <Nomina />
            </ConPermiso>
          }
        />
        <Route
          path="/rentabilidad"
          element={
            <ConPermiso ruta="/rentabilidad">
              <Rentabilidad />
            </ConPermiso>
          }
        />
        <Route
          path="/reparto"
          element={
            <ConPermiso ruta="/reparto">
              <RepartoSocios />
            </ConPermiso>
          }
        />
        <Route
          path="/cuentas-conductores"
          element={
            <ConPermiso ruta="/cuentas-conductores">
              <LiquidacionConductores />
            </ConPermiso>
          }
        />
        {/* Los nombres de antes: Utilidades es Rentabilidad y Cuentas vehiculos es Cuentas conductores. */}
        <Route path="/utilidades" element={<Navigate to="/rentabilidad" replace />} />
        <Route path="/cuentas-vehiculos" element={<Navigate to="/cuentas-conductores" replace />} />
        <Route
          path="/preoperacional"
          element={
            <ConPermiso ruta="/preoperacional">
              <Preoperacional />
            </ConPermiso>
          }
        />
        <Route
          path="/vehiculos"
          element={
            <ConPermiso ruta="/vehiculos">
              <Vehiculos />
            </ConPermiso>
          }
        />
        <Route
          path="/vehiculos/:placa"
          element={
            <ConPermiso ruta="/vehiculos">
              <PerfilVehiculo />
            </ConPermiso>
          }
        />
        <Route
          path="/inventario"
          element={
            <ConPermiso ruta="/inventario">
              <Inventario />
            </ConPermiso>
          }
        />
        <Route
          path="/plantillas"
          element={
            <ConPermiso ruta="/plantillas">
              <Plantillas />
            </ConPermiso>
          }
        />
        <Route path="/clientes" element={<Catalogo key="clientes" pestanas={["terceros"]} />} />
        <Route path="/flota" element={<Catalogo key="flota" pestanas={["vehiculos", "remolques", "monitoreo"]} />} />
        <Route path="/conductores" element={<Catalogo key="conductores" pestanas={["conductores"]} />} />
        <Route
          path="/configuracion"
          element={
            <ConPermiso ruta="/configuracion">
              <Catalogo key="configuracion" pestanas={["empresa"]} />
            </ConPermiso>
          }
        />
        <Route
          path="/usuarios"
          element={
            <ConPermiso ruta="/usuarios">
              <Usuarios />
            </ConPermiso>
          }
        />
        <Route
          path="/control-interno"
          element={
            <ConPermiso ruta="/control-interno">
              <ControlInterno />
            </ConPermiso>
          }
        />
        {/* La ruta vieja sigue funcionando. */}
        <Route path="/catalogo" element={<Navigate to="/flota" replace />} />
        {/* Lo que no existe vuelve al inicio. */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
