/**
 * Iconos de trazo simple (24x24, stroke = currentColor), para el menu y la
 * barra superior. Toman el color del texto que los rodea.
 */
import type { ReactNode } from "react";

/** Lienzo SVG comun de los iconos (24x24, trazo del color del texto, 18 px por defecto). */
function Icono({ children, tamano = 18 }: { children: ReactNode; tamano?: number }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** Icono del menu Inicio. */
export const IconoInicio = () => (
  <Icono>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </Icono>
);

/** Icono del menu Despachar. */
export const IconoCamion = () => (
  <Icono>
    <path d="M3 6h11v10H3z" />
    <path d="M14 10h4l3 3v3h-7" />
    <circle cx="7" cy="17.5" r="1.8" />
    <circle cx="17" cy="17.5" r="1.8" />
  </Icono>
);

/** Icono del menu Viajes. */
export const IconoViajes = () => (
  <Icono>
    <path d="M4 6h16M4 12h16M4 18h10" />
  </Icono>
);

/** Icono del menu Plantillas. */
export const IconoPlantillas = () => (
  <Icono>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M9 8h6M9 12h6M9 16h4" />
  </Icono>
);

/** Icono del menu Ordenes de carga: tablero con una hoja y un visto. */
export const IconoOrdenCarga = () => (
  <Icono>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 4V3h6v1M9 13l2 2 4-4" />
  </Icono>
);

/** Icono del menu Clientes. */
export const IconoClientes = () => (
  <Icono>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5" />
    <circle cx="17" cy="9" r="2.4" />
    <path d="M16 14.6c2.2.2 3.8 1.6 4.5 4.4" />
  </Icono>
);

/** Icono del menu Flota. */
export const IconoFlota = () => (
  <Icono>
    <path d="M2 7h12v9H2z" />
    <path d="M14 11h4l3 3v2h-7" />
    <circle cx="6" cy="17.5" r="1.6" />
    <circle cx="17" cy="17.5" r="1.6" />
    <path d="M5 10h5" />
  </Icono>
);

/** Icono del menu Conductores. */
export const IconoConductores = () => (
  <Icono>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <circle cx="9" cy="11" r="2.3" />
    <path d="M5.5 16c.6-1.7 2-2.6 3.5-2.6s2.9.9 3.5 2.6M15 10h3M15 13.5h3" />
  </Icono>
);

/** Icono del menu Configuracion. */
export const IconoConfiguracion = () => (
  <Icono>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
  </Icono>
);

/** Icono de alertas. */
export const IconoCampana = () => (
  <Icono>
    <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </Icono>
);

/** Icono de flecha a la derecha. */
export const IconoFlecha = () => (
  <Icono tamano={16}>
    <path d="M7 17 17 7M9 7h8v8" />
  </Icono>
);

/** Icono para contraer el menu lateral. */
export const IconoContraer = () => (
  <Icono>
    <path d="M4 6h10M4 12h7M4 18h10M20 8l-4 4 4 4" />
  </Icono>
);

/** Icono del menu en el celular. */
export const IconoMenu = () => (
  <Icono>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </Icono>
);

/** Icono de calendario. */
export const IconoCalendario = () => (
  <Icono tamano={16}>
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </Icono>
);

/** Icono de confirmacion. */
export const IconoCheck = () => (
  <Icono tamano={16}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12 3 3 5-6" />
  </Icono>
);

/** Icono de grafica. */
export const IconoGrafica = () => (
  <Icono tamano={16}>
    <path d="M4 19h16M7 16v-5M12 16V7M17 16v-8" />
  </Icono>
);

/** Icono de mapa. */
export const IconoMapa = () => (
  <Icono tamano={16}>
    <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
    <path d="M9 4v14M15 6v14" />
  </Icono>
);

/** Icono de documento (Cuadro pagos). */
export const IconoDocumento = () => (
  <Icono tamano={18}>
    <path d="M6 3h8l4 4v14H6z" />
    <path d="M14 3v4h4M9 13h6M9 17h4" />
  </Icono>
);

/** Icono del menu Usuarios. */
export const IconoUsuarios = () => (
  <Icono>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c.9-3.5 3.7-5.5 7-5.5s6.1 2 7 5.5" />
  </Icono>
);

/** Icono para mostrar la contrasena. */
export const IconoOjo = () => (
  <Icono tamano={17}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="2.8" />
  </Icono>
);

/** Icono para ocultar la contrasena. */
export const IconoOjoTachado = () => (
  <Icono tamano={17}>
    <path d="M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.3 7.3C3.9 9 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1.1" />
    <path d="M9.9 9.9a2.8 2.8 0 0 0 4 4M3 3l18 18" />
  </Icono>
);

/** Icono del menu Cartera (billete). */
export const IconoCartera = () => (
  <Icono>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M6 9v.01M18 15v.01" />
  </Icono>
);

/** Icono de alertas de seguimiento (reloj). */
export const IconoReloj = () => (
  <Icono>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Icono>
);

/** Icono del menu Anticipos (surtidor de combustible). */
export const IconoBomba = () => (
  <Icono>
    <path d="M4 20V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15M3 20h12M6 9h6" />
    <path d="M14 8h2l3 3v6a1.5 1.5 0 0 1-3 0v-3h-2" />
  </Icono>
);

/** Icono del menu Pago a terceros (transferencia: flechas de ida y vuelta). */
export const IconoTransferencia = () => (
  <Icono>
    <path d="M4 8h14M14 4l4 4-4 4" />
    <path d="M20 16H6M10 12l-4 4 4 4" />
  </Icono>
);

/** Icono del menu Gastos (bolsa de compras). */
export const IconoRecibo = () => (
  <Icono>
    <path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8z" />
    <path d="M9 10V6.5a3 3 0 0 1 6 0V10" />
  </Icono>
);

/** Icono del menu Nomina (persona con una moneda: el pago de los empleados). */
export const IconoNomina = () => (
  <Icono>
    <circle cx="9" cy="7.5" r="3.5" />
    <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5 1.3 0 2.5.3 3.5 1" />
    <circle cx="17.5" cy="16.5" r="4" />
    <path d="M17.5 14.5v4M16.3 15.5h1.9a.8.8 0 0 1 0 1.6h-1.4a.8.8 0 0 0 0 1.6h1.9" />
  </Icono>
);

/** Icono del menu Utilidades (torta: reparto entre socios). */
export const IconoTorta = () => (
  <Icono>
    <path d="M12 3v9h9" />
    <path d="M20.5 15.5A9 9 0 1 1 8.5 3.7" />
    <path d="M12 3a9 9 0 0 1 9 9" />
  </Icono>
);

/** Icono del menu Cuentas vehiculos (hoja de cuenta de viaje con su total). */
export const IconoCuentaViaje = () => (
  <Icono>
    <rect x="5" y="3.5" width="14" height="17" rx="2" />
    <path d="M9 3.5V2.5h6v1" />
    <path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h3.5" />
    <path d="M15 15.5h1.5" />
  </Icono>
);

/** Icono del menu Vehiculos (volante). */
export const IconoVolante = () => (
  <Icono>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="2" />
    <path d="M3.8 10.5 10 12M20.2 10.5 14 12M12 14v6.5" />
  </Icono>
);

/** Llanta: inventario de llantas y repuestos. */
export const IconoLlanta = () => (
  <Icono>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3.5v4.5M12 16v4.5M3.5 12H8M16 12h4.5" />
  </Icono>
);

/** Sol: pasar a modo claro. */
export const IconoSol = () => (
  <Icono>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Icono>
);

/** Luna: pasar a modo oscuro. */
export const IconoLuna = () => (
  <Icono>
    <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />
  </Icono>
);

/** Flecha pequena de los grupos del menu (abierto: hacia abajo). */
export const IconoChevron = ({ abierto }: { abierto: boolean }) => (
  <Icono tamano={14}>
    <path d={abierto ? "M6 9l6 6 6-6" : "M9 6l6 6-6 6"} />
  </Icono>
);
