# TMS Transportes López — Frontend

Aplicación web del TMS de **Transportes López C S.A.S.**, hecha en **React +
TypeScript** con **Vite**. Es la pantalla con la que se despachan los viajes
ante el RNDC, se cumplen y anulan, se lleva el **Cuadro pagos** y se
administran los catálogos y los usuarios. Toda la lógica de negocio y la
comunicación con el RNDC están en el backend; el frontend llama a su API.

> **Documentación relacionada**
> - [`../backend/README.md`](../backend/README.md): API, flujos con el RNDC y modelo de datos.
> - [`GUIA-UI.md`](GUIA-UI.md): guía visual (colores, fuentes, tablas, botones).
> - [`PRUEBAS.md`](PRUEBAS.md): pruebas unitarias.
> - Cada función y componente tiene un comentario que explica qué hace y cómo;
>   la [sección 8](#8-referencia-de-funciones-y-componentes) los reúne todos.

## Contenido

1. [Pantallas](#1-pantallas)
2. [Tecnologías](#2-tecnologías)
3. [Cómo correrlo](#3-cómo-correrlo)
4. [Estructura del código](#4-estructura-del-código)
5. [Cómo está hecho](#5-cómo-está-hecho)
6. [Componentes compartidos](#6-componentes-compartidos)
7. [Compilar y desplegar](#7-compilar-y-desplegar)
8. [Referencia de funciones y componentes](#8-referencia-de-funciones-y-componentes)

---

## 1. Pantallas

| Menú | Archivo | Para qué sirve |
|---|---|---|
| **Inicio** | `paginas/inicio/Inicio.tsx` | Inicio personalizable (gridstack.js): cada usuario arrastra, agranda, quita y agrega tarjetas (indicadores, documentos urgentes, viajes por cumplir, hoy, últimos viajes, viajes por semana y la flota en el mapa) y lo guarda en su cuenta; sin guardar ve el inicio de su rol (`catalogoInicio.ts`). En el celular, una columna. |
| **Despachar** | `paginas/Despacho.tsx` | Asistente de tres pasos (vehículo y conductor, cargas, valores) que expide remesas y manifiesto en el RNDC. También corrige y reintenta un viaje fallido (`/despacho?viaje=N`). |
| **Viajes** | `paginas/Historial.tsx` | Todos los despachos con su estado y plazo del cumplido, y sus acciones: imprimir, cumplir, corregir y reintentar, anular. Vista "Consecutivos manifiestos y remesas" (una fila por remesa). Clic en una fila: todo lo registrado al despachar. |
| **Cuadro pagos** | `paginas/cuadro/CuadroCentral.tsx` | Seguimiento de cada viaje, con o sin manifiesto: papeles, radicación, factura, anticipos de bomba, pago al dueño, revisiones y notas. Reemplaza la hoja de Excel "CUADRO CENTRAL". |
| **Plantillas** | `paginas/Plantillas.tsx` | Plantillas de viaje (cliente, ruta, mercancía, tiempos y flete) y actualización de tarifas por ruta. |
| **Clientes**, **Flota**, **Conductores**, **Configuración** | `paginas/Catalogo.tsx` | Catálogos: terceros; vehículos (flota López/MYC o tercero), remolques y empresas de monitoreo; conductores; parámetros de la empresa. |
| **Usuarios** | `paginas/Usuarios.tsx` | Crear usuarios, activarlos o desactivarlos y restablecer su clave. |
| (sin sesión) | `paginas/Login.tsx` | Inicio de sesión y recuperación de contraseña por código al correo. |

**Ventanas principales:**

| Ventana | Archivo | Qué hace |
|---|---|---|
| Cumplir viaje | `componentes/CumplirViaje.tsx` | Cumple cada remesa (tiempos del GPS puestos y editables) y el manifiesto con el piso SICETAC del cumplido. Adopta lo cumplido en el portal. |
| Anular viaje | `componentes/AnularViaje.tsx` | Muestra qué se anulará y en qué orden, pide los motivos y muestra los radicados. |
| Corregir y reintentar | `componentes/ReintentarViaje.tsx` | Explica el error y deja corregir los datos del manifiesto antes de reenviar. |
| Documentos del viaje | `componentes/DocumentosViaje.tsx` | PDF oficial del manifiesto (con o sin logo) y remesas imprimibles. |
| Detalle del viaje | `componentes/DetalleViaje.tsx` | Todo lo registrado al despachar, de solo lectura. |
| Datos enviados al RNDC | `componentes/DatosRndc.tsx` | Los datos exactos del manifiesto y de cada remesa tal como van al RNDC. |
| Alertas de documentos | `componentes/AlertasDocumentos.tsx` | Documentos vencidos o por vencer, con la fecha editable en la misma fila. |
| Detalle del cuadro | `paginas/cuadro/DetalleCuadro.tsx` | Un viaje del cuadro pagos completo. |

---

## 2. Tecnologías

| Uso | Tecnología |
|---|---|
| Interfaz | React 18 con TypeScript |
| Compilación y servidor de desarrollo | Vite |
| Navegación | React Router 6 |
| Mapa | Leaflet |
| Pruebas | Vitest |
| Estilos | CSS propio (`estilos.css` + `tema.css`, ver `GUIA-UI.md`) |

---

## 3. Cómo correrlo

```bash
cd frontend-react
npm install
npm run dev        # http://localhost:4200
```

El backend debe estar corriendo en el puerto 3000. Vite reenvía `/api` hacia
allá (`vite.config.ts`), así que en desarrollo no hay CORS de por medio.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga al guardar |
| `npm run build` | Revisa los tipos (`tsc -b`) y compila a `dist/` |
| `npm run preview` | Sirve `dist/` en local para probar el build |
| `npm test` / `npm run test:watch` | Pruebas unitarias |
| `npm run docs` | Regenera la sección 8 de este README desde los comentarios del código |

---

## 4. Estructura del código

```
frontend-react/src/
├── main.tsx               Arranque: React, enrutador, sesión y estilos
├── App.tsx                Login / cambio de clave / marco y rutas (cada pantalla se carga al abrirla)
├── api/
│   ├── cliente.ts         Todas las llamadas a la API y los formatos (moneda, fechas)
│   ├── tipos.ts           Tipos de datos (espejo de los del backend)
│   └── mercancias.ts      Códigos de mercancía más usados
├── ganchos/
│   ├── useDatos.ts        Cargar datos con estados de carga, error y recarga
│   ├── useSesion.tsx      Sesión del usuario (contexto)
│   └── useMunicipios.ts   Municipios para buscar por nombre
├── componentes/           Piezas compartidas y ventanas (sección 6 y tabla de ventanas)
├── paginas/               Una pantalla por archivo (sección 1)
│   ├── cuadro/            Cuadro pagos: pantalla, detalle, ventanas y estados
│   └── estadosViaje.ts    Nombres y colores de los estados del viaje
├── estilos.css, tema.css  Estilos (tema.css redefine colores y fuentes)
└── **/*.test.ts           Pruebas unitarias
herramientas/
└── generar-referencia.cjs Regenera la sección 8 de este README
```

---

## 5. Cómo está hecho

Conceptos de React que se repiten en todo el código:

- **Cargar datos:** `useDatos(() => api.getAlgo(), [dependencias])` devuelve
  `{ datos, cargando, error, recargar }`. Las pantallas muestran
  `<Cargando />` o `<ErrorCarga />` mientras tanto.
- **Promesas, no observables:** cada llamada de `api` devuelve una Promise y se
  usa con `await`. Si el backend responde con error, se lanza `ErrorApi` con
  el mensaje y el cuerpo completo (por ejemplo, el viaje con el error del RNDC).
- **No se muta el estado:** para cambiar una lista se crea una nueva
  (`setRemesas(remesas.map(...))`); mutarla no redibuja la pantalla.
- **Cálculos en el cuerpo del componente:** un total se calcula con una
  constante antes del `return` y se recalcula en cada render.
- **Sesión:** la cookie la maneja el navegador. Si el backend responde que la
  sesión venció, `cliente.ts` dispara un evento y la aplicación vuelve al login.
- **Fechas:** todo se muestra en hora de Colombia, sin importar la zona del
  equipo. Las fechas sin hora (columnas DATE) se muestran tal cual, sin pasar
  por la zona horaria, para que no se corran un día.
- **Carga por pantalla:** cada página se descarga la primera vez que se abre
  (`React.lazy` en `App.tsx`); mientras tanto el menú sigue visible.

---

## 6. Componentes compartidos

| Componente | Archivo | Uso |
|---|---|---|
| `TablaDatos` | `componentes/TablaDatos.tsx` | Todo listado: pestañas con contador, buscador sin tildes, filtros por columna, orden, páginas de 50 y exportar a CSV. |
| `Pastilla` | `componentes/TablaDatos.tsx` | Estado con color (incluye los colores del cuadro pagos). |
| `Modal` | `componentes/Modal.tsx` | Ventana: se cierra con la X o Escape (no con clic fuera), se maximiza o cambia de tamaño. |
| `ComboBuscable` | `componentes/ComboBuscable.tsx` | Lista desplegable con buscador para muchos registros. |
| `FormularioGenerico` | `componentes/FormularioGenerico.tsx` | Formularios de catálogo a partir de una lista de campos. |
| `Cargando`, `ErrorCarga`, `Vacio`, `Avisos` | `componentes/Estado.tsx` | Mensajes de carga, error, lista vacía y avisos. |
| `Shell` | `componentes/Shell.tsx` | Marco con menú lateral y barra superior. |
| `PantallaAcceso` | `componentes/PantallaAcceso.tsx` | Marco de las pantallas sin sesión. |
| `MapaSeguimiento` | `componentes/MapaSeguimiento.tsx` | Mapa con la posición estimada de los vehículos en camino. |
| Iconos | `componentes/Iconos.tsx` | Íconos SVG del menú y la barra. |

---

## 7. Compilar y desplegar

```bash
npm run build                                          # genera dist/
scp -r dist root@<servidor>:/opt/frontend-react/dist-nuevo
```

En el servidor se respalda la versión actual, se vacía `dist` y se copia
**adentro** la nueva (no se renombran carpetas: Caddy está pegado a esa
carpeta exacta). Los pasos completos están en `../backend/DEPLOY.md`.

---

## 8. Referencia de funciones y componentes

Generada a partir de los comentarios del código con `npm run docs`. Cada
entrada indica la firma, el tipo (función, componente, método) y qué hace y
cómo.

<!-- REFERENCIA:INICIO -->
_1229 funciones, componentes, métodos y rutas en 188 archivos._

- [`src/App.tsx`](#srcapptsx) (2)
- [`src/api/cliente.ts`](#srcapiclientets) (97)
- [`src/api/conductores.ts`](#srcapiconductorests) (28)
- [`src/api/cuadro.ts`](#srcapicuadrots) (62)
- [`src/api/cuentasPagar.ts`](#srcapicuentaspagarts) (13)
- [`src/api/gastos.ts`](#srcapigastosts) (35)
- [`src/api/http.ts`](#srcapihttpts) (7)
- [`src/api/importaciones.ts`](#srcapiimportacionests) (34)
- [`src/api/nomina.ts`](#srcapinominats) (20)
- [`src/api/preoperacional.ts`](#srcapipreoperacionalts) (9)
- [`src/api/utilidades.ts`](#srcapiutilidadests) (26)
- [`src/api/vehiculos.ts`](#srcapivehiculosts) (30)
- [`src/componentes/AccesoGps.tsx`](#srccomponentesaccesogpstsx) (3)
- [`src/componentes/AlertasDocumentos.tsx`](#srccomponentesalertasdocumentostsx) (4)
- [`src/componentes/AlertasSeguimiento.tsx`](#srccomponentesalertasseguimientotsx) (2)
- [`src/componentes/AnticipoEmpresa.tsx`](#srccomponentesanticipoempresatsx) (3)
- [`src/componentes/AnularViaje.tsx`](#srccomponentesanularviajetsx) (3)
- [`src/componentes/CambiarClave.tsx`](#srccomponentescambiarclavetsx) (1)
- [`src/componentes/CampoFecha.tsx`](#srccomponentescampofechatsx) (2)
- [`src/componentes/ComboBuscable.tsx`](#srccomponentescombobuscabletsx) (1)
- [`src/componentes/Confirmar.tsx`](#srccomponentesconfirmartsx) (3)
- [`src/componentes/ContratoPropietario.tsx`](#srccomponentescontratopropietariotsx) (2)
- [`src/componentes/CumplirViaje.tsx`](#srccomponentescumplirviajetsx) (9)
- [`src/componentes/DetalleViaje.tsx`](#srccomponentesdetalleviajetsx) (3)
- [`src/componentes/DocumentosViaje.tsx`](#srccomponentesdocumentosviajetsx) (2)
- [`src/componentes/ErroresRndc.tsx`](#srccomponenteserroresrndctsx) (4)
- [`src/componentes/Estado.tsx`](#srccomponentesestadotsx) (4)
- [`src/componentes/EstadoSincronizacion.tsx`](#srccomponentesestadosincronizaciontsx) (3)
- [`src/componentes/FiltrosTabla.tsx`](#srccomponentesfiltrostablatsx) (2)
- [`src/componentes/FormularioGenerico.tsx`](#srccomponentesformulariogenericotsx) (2)
- [`src/componentes/HistorialCambios.tsx`](#srccomponenteshistorialcambiostsx) (6)
- [`src/componentes/Iconos.tsx`](#srccomponentesiconostsx) (35)
- [`src/componentes/Indicador.tsx`](#srccomponentesindicadortsx) (1)
- [`src/componentes/LeyendaColores.tsx`](#srccomponentesleyendacolorestsx) (1)
- [`src/componentes/LibroConsecutivos.tsx`](#srccomponenteslibroconsecutivostsx) (8)
- [`src/componentes/LinksViaje.tsx`](#srccomponenteslinksviajetsx) (3)
- [`src/componentes/ListaMotivos.tsx`](#srccomponenteslistamotivostsx) (1)
- [`src/componentes/MapaGps.tsx`](#srccomponentesmapagpstsx) (3)
- [`src/componentes/MapaSeguimiento.tsx`](#srccomponentesmapaseguimientotsx) (4)
- [`src/componentes/MenuMas.tsx`](#srccomponentesmenumastsx) (1)
- [`src/componentes/MiniTabla.tsx`](#srccomponentesminitablatsx) (1)
- [`src/componentes/Modal.tsx`](#srccomponentesmodaltsx) (1)
- [`src/componentes/PantallaAcceso.tsx`](#srccomponentespantallaaccesotsx) (2)
- [`src/componentes/PreopConductor.tsx`](#srccomponentespreopconductortsx) (2)
- [`src/componentes/ReintentarViaje.tsx`](#srccomponentesreintentarviajetsx) (3)
- [`src/componentes/Seccion.tsx`](#srccomponentessecciontsx) (1)
- [`src/componentes/Shell.tsx`](#srccomponentesshelltsx) (6)
- [`src/componentes/TablaDatos.tsx`](#srccomponentestabladatostsx) (21)
- [`src/componentes/TrayectoGps.tsx`](#srccomponentestrayectogpstsx) (4)
- [`src/componentes/UbicacionGps.tsx`](#srccomponentesubicaciongpstsx) (1)
- [`src/componentes/clicFuera.ts`](#srccomponentesclicfuerats) (1)
- [`src/componentes/excelConsecutivos.ts`](#srccomponentesexcelconsecutivosts) (9)
- [`src/componentes/excelReporte.ts`](#srccomponentesexcelreportets) (2)
- [`src/componentes/excelTabla.ts`](#srccomponentesexceltablats) (8)
- [`src/componentes/flotante.ts`](#srccomponentesflotantets) (2)
- [`src/componentes/mesDeFecha.ts`](#srccomponentesmesdefechats) (1)
- [`src/componentes/periodos.ts`](#srccomponentesperiodosts) (4)
- [`src/componentes/reglasGps.ts`](#srccomponentesreglasgpsts) (18)
- [`src/formato.ts`](#srcformatots) (10)
- [`src/ganchos/useContador.ts`](#srcganchosusecontadorts) (2)
- [`src/ganchos/useDatos.ts`](#srcganchosusedatosts) (1)
- [`src/ganchos/useMunicipios.ts`](#srcganchosusemunicipiosts) (1)
- [`src/ganchos/useSesion.tsx`](#srcganchosusesesiontsx) (2)
- [`src/modoPantalla.ts`](#srcmodopantallats) (12)
- [`src/paginas/Login.tsx`](#srcpaginaslogintsx) (3)
- [`src/paginas/admin/ControlInterno.tsx`](#srcpaginasadmincontrolinternotsx) (2)
- [`src/paginas/admin/Usuarios.tsx`](#srcpaginasadminusuariostsx) (4)
- [`src/paginas/catalogos/Catalogo.tsx`](#srcpaginascatalogoscatalogotsx) (21)
- [`src/paginas/catalogos/ContratoTerceros.tsx`](#srcpaginascatalogoscontratotercerostsx) (1)
- [`src/paginas/catalogos/DocumentosEmpresas.tsx`](#srcpaginascatalogosdocumentosempresastsx) (3)
- [`src/paginas/cobros/cargaExcel.ts`](#srcpaginascobroscargaexcelts) (16)
- [`src/paginas/cobros/cartera/AnticiposEmpresas.tsx`](#srcpaginascobroscarteraanticiposempresastsx) (4)
- [`src/paginas/cobros/cartera/Cartera.tsx`](#srcpaginascobroscarteracarteratsx) (5)
- [`src/paginas/cobros/cartera/ImportarCartera.tsx`](#srcpaginascobroscarteraimportarcarteratsx) (3)
- [`src/paginas/cobros/cartera/NotasCredito.tsx`](#srcpaginascobroscarteranotascreditotsx) (4)
- [`src/paginas/cobros/cartera/Papeles.tsx`](#srcpaginascobroscarterapapelestsx) (7)
- [`src/paginas/cobros/cuadro/BotonCruceManual.tsx`](#srcpaginascobroscuadrobotoncrucemanualtsx) (1)
- [`src/paginas/cobros/cuadro/CampoValorAnticipo.tsx`](#srcpaginascobroscuadrocampovaloranticipotsx) (1)
- [`src/paginas/cobros/cuadro/CuadroAnticipos.tsx`](#srcpaginascobroscuadrocuadroanticipostsx) (10)
- [`src/paginas/cobros/cuadro/CuadroCentral.tsx`](#srcpaginascobroscuadrocuadrocentraltsx) (4)
- [`src/paginas/cobros/cuadro/DetalleCuadro.tsx`](#srcpaginascobroscuadrodetallecuadrotsx) (10)
- [`src/paginas/cobros/cuadro/EnvioFacturacion.tsx`](#srcpaginascobroscuadroenviofacturaciontsx) (3)
- [`src/paginas/cobros/cuadro/ImportarAnticipos.tsx`](#srcpaginascobroscuadroimportaranticipostsx) (2)
- [`src/paginas/cobros/cuadro/ImportarPagos.tsx`](#srcpaginascobroscuadroimportarpagostsx) (2)
- [`src/paginas/cobros/cuadro/PastillasEstado.tsx`](#srcpaginascobroscuadropastillasestadotsx) (1)
- [`src/paginas/cobros/cuadro/ReporteBomba.tsx`](#srcpaginascobroscuadroreportebombatsx) (1)
- [`src/paginas/cobros/cuadro/VentanaCruceBomba.tsx`](#srcpaginascobroscuadroventanacrucebombatsx) (9)
- [`src/paginas/cobros/cuadro/VentanaRevisionAnticipos.tsx`](#srcpaginascobroscuadroventanarevisionanticipostsx) (3)
- [`src/paginas/cobros/cuadro/VentanasCuadro.tsx`](#srcpaginascobroscuadroventanascuadrotsx) (3)
- [`src/paginas/cobros/cuadro/VigenciasTarifa.tsx`](#srcpaginascobroscuadrovigenciastarifatsx) (4)
- [`src/paginas/cobros/cuadro/VistaTramos.tsx`](#srcpaginascobroscuadrovistatramostsx) (2)
- [`src/paginas/cobros/cuadro/colorFilas.ts`](#srcpaginascobroscuadrocolorfilasts) (8)
- [`src/paginas/cobros/cuadro/estadosCuadro.ts`](#srcpaginascobroscuadroestadoscuadrots) (7)
- [`src/paginas/cobros/cuadro/excelAnticipos.ts`](#srcpaginascobroscuadroexcelanticiposts) (4)
- [`src/paginas/cobros/cuadro/excelFacturacion.ts`](#srcpaginascobroscuadroexcelfacturacionts) (7)
- [`src/paginas/cobros/cuadro/excelVales.ts`](#srcpaginascobroscuadroexcelvalests) (7)
- [`src/paginas/cobros/cuadro/facturacion.ts`](#srcpaginascobroscuadrofacturacionts) (20)
- [`src/paginas/cobros/cuadro/relacionBomba.ts`](#srcpaginascobroscuadrorelacionbombats) (8)
- [`src/paginas/cobros/cuadro/tanqueos.ts`](#srcpaginascobroscuadrotanqueosts) (11)
- [`src/paginas/cobros/terceros/ImportarNombresTerceros.tsx`](#srcpaginascobrostercerosimportarnombrestercerostsx) (1)
- [`src/paginas/cobros/terceros/LiquidarDueno.tsx`](#srcpaginascobrostercerosliquidarduenotsx) (8)
- [`src/paginas/cobros/terceros/PagoTerceros.tsx`](#srcpaginascobrostercerospagotercerostsx) (5)
- [`src/paginas/cobros/terceros/excelLiquidacion.ts`](#srcpaginascobrostercerosexcelliquidacionts) (5)
- [`src/paginas/cobros/terceros/excelLiquidacionDueno.ts`](#srcpaginascobrostercerosexcelliquidacionduenots) (5)
- [`src/paginas/cobros/terceros/liquidacionDuenos.ts`](#srcpaginascobrostercerosliquidacionduenosts) (8)
- [`src/paginas/cobros/terceros/liquidacionPago.ts`](#srcpaginascobrostercerosliquidacionpagots) (3)
- [`src/paginas/cobros/terceros/liquidacionTerceros.ts`](#srcpaginascobrostercerosliquidaciontercerosts) (2)
- [`src/paginas/finanzas/cuentasConductores/CuentasViaje.tsx`](#srcpaginasfinanzascuentasconductorescuentasviajetsx) (4)
- [`src/paginas/finanzas/cuentasConductores/FletesConductor.tsx`](#srcpaginasfinanzascuentasconductoresfletesconductortsx) (5)
- [`src/paginas/finanzas/cuentasConductores/Liquidacion.tsx`](#srcpaginasfinanzascuentasconductoresliquidaciontsx) (11)
- [`src/paginas/finanzas/cuentasConductores/LiquidacionConductores.tsx`](#srcpaginasfinanzascuentasconductoresliquidacionconductorestsx) (1)
- [`src/paginas/finanzas/cuentasConductores/Prestamos.tsx`](#srcpaginasfinanzascuentasconductoresprestamostsx) (2)
- [`src/paginas/finanzas/cuentasConductores/calculos.ts`](#srcpaginasfinanzascuentasconductorescalculosts) (9)
- [`src/paginas/finanzas/cuentasPagar/CuentasPagar.tsx`](#srcpaginasfinanzascuentaspagarcuentaspagartsx) (7)
- [`src/paginas/finanzas/cuentasPagar/FormularioConcepto.tsx`](#srcpaginasfinanzascuentaspagarformularioconceptotsx) (1)
- [`src/paginas/finanzas/cuentasPagar/FormularioFactura.tsx`](#srcpaginasfinanzascuentaspagarformulariofacturatsx) (2)
- [`src/paginas/finanzas/cuentasPagar/FormularioPago.tsx`](#srcpaginasfinanzascuentaspagarformulariopagotsx) (1)
- [`src/paginas/finanzas/cuentasPagar/FormularioProveedor.tsx`](#srcpaginasfinanzascuentaspagarformularioproveedortsx) (1)
- [`src/paginas/finanzas/cuentasPagar/retenciones.ts`](#srcpaginasfinanzascuentaspagarretencionests) (3)
- [`src/paginas/finanzas/gastos/Creditos.tsx`](#srcpaginasfinanzasgastoscreditostsx) (5)
- [`src/paginas/finanzas/gastos/Descontar.tsx`](#srcpaginasfinanzasgastosdescontartsx) (5)
- [`src/paginas/finanzas/gastos/DeudasSocios.tsx`](#srcpaginasfinanzasgastosdeudassociostsx) (3)
- [`src/paginas/finanzas/gastos/FormularioGasto.tsx`](#srcpaginasfinanzasgastosformulariogastotsx) (1)
- [`src/paginas/finanzas/gastos/Gastos.tsx`](#srcpaginasfinanzasgastosgastostsx) (7)
- [`src/paginas/finanzas/gastos/Recurrentes.tsx`](#srcpaginasfinanzasgastosrecurrentestsx) (2)
- [`src/paginas/finanzas/gastos/ReporteFacturas.tsx`](#srcpaginasfinanzasgastosreportefacturastsx) (1)
- [`src/paginas/finanzas/gastos/SelectorDestinos.tsx`](#srcpaginasfinanzasgastosselectordestinostsx) (1)
- [`src/paginas/finanzas/gastos/destinos.ts`](#srcpaginasfinanzasgastosdestinosts) (5)
- [`src/paginas/finanzas/gastos/facturasCredito.ts`](#srcpaginasfinanzasgastosfacturascreditots) (2)
- [`src/paginas/finanzas/liquidacionViajes/ControlExcedentes.tsx`](#srcpaginasfinanzasliquidacionviajescontrolexcedentestsx) (6)
- [`src/paginas/finanzas/liquidacionViajes/LiquidacionViajes.tsx`](#srcpaginasfinanzasliquidacionviajesliquidacionviajestsx) (13)
- [`src/paginas/finanzas/liquidacionViajes/excelRentabilidad.ts`](#srcpaginasfinanzasliquidacionviajesexcelrentabilidadts) (10)
- [`src/paginas/finanzas/nomina/Empleados.tsx`](#srcpaginasfinanzasnominaempleadostsx) (4)
- [`src/paginas/finanzas/nomina/GastoLinea.tsx`](#srcpaginasfinanzasnominagastolineatsx) (1)
- [`src/paginas/finanzas/nomina/Nomina.tsx`](#srcpaginasfinanzasnominanominatsx) (10)
- [`src/paginas/finanzas/nomina/Parametros.tsx`](#srcpaginasfinanzasnominaparametrostsx) (2)
- [`src/paginas/finanzas/nomina/excelNomina.ts`](#srcpaginasfinanzasnominaexcelnominats) (1)
- [`src/paginas/finanzas/rentabilidad/AjusteHistorico.tsx`](#srcpaginasfinanzasrentabilidadajustehistoricotsx) (5)
- [`src/paginas/finanzas/rentabilidad/CuentaVehiculo.tsx`](#srcpaginasfinanzasrentabilidadcuentavehiculotsx) (2)
- [`src/paginas/finanzas/rentabilidad/DesgloseVehiculo.tsx`](#srcpaginasfinanzasrentabilidaddesglosevehiculotsx) (5)
- [`src/paginas/finanzas/rentabilidad/Empresa.tsx`](#srcpaginasfinanzasrentabilidadempresatsx) (3)
- [`src/paginas/finanzas/rentabilidad/FondosReparto.tsx`](#srcpaginasfinanzasrentabilidadfondosrepartotsx) (2)
- [`src/paginas/finanzas/rentabilidad/Participaciones.tsx`](#srcpaginasfinanzasrentabilidadparticipacionestsx) (2)
- [`src/paginas/finanzas/rentabilidad/PeriodoReparto.tsx`](#srcpaginasfinanzasrentabilidadperiodorepartotsx) (1)
- [`src/paginas/finanzas/rentabilidad/PlataSacada.tsx`](#srcpaginasfinanzasrentabilidadplatasacadatsx) (3)
- [`src/paginas/finanzas/rentabilidad/Rentabilidad.tsx`](#srcpaginasfinanzasrentabilidadrentabilidadtsx) (5)
- [`src/paginas/finanzas/rentabilidad/RepartoSocios.tsx`](#srcpaginasfinanzasrentabilidadrepartosociostsx) (1)
- [`src/paginas/finanzas/rentabilidad/ReporteSocio.tsx`](#srcpaginasfinanzasrentabilidadreportesociotsx) (3)
- [`src/paginas/finanzas/rentabilidad/Socios.tsx`](#srcpaginasfinanzasrentabilidadsociostsx) (3)
- [`src/paginas/finanzas/rentabilidad/calculoAjusteHistorico.ts`](#srcpaginasfinanzasrentabilidadcalculoajustehistoricots) (18)
- [`src/paginas/finanzas/rentabilidad/cuadroCarro.ts`](#srcpaginasfinanzasrentabilidadcuadrocarrots) (7)
- [`src/paginas/finanzas/rentabilidad/excelCuadroCarro.ts`](#srcpaginasfinanzasrentabilidadexcelcuadrocarrots) (14)
- [`src/paginas/finanzas/rentabilidad/excelReporteEmpresa.ts`](#srcpaginasfinanzasrentabilidadexcelreporteempresats) (11)
- [`src/paginas/finanzas/rentabilidad/excelReporteSocio.ts`](#srcpaginasfinanzasrentabilidadexcelreportesociots) (3)
- [`src/paginas/finanzas/rentabilidad/excelUtilidades.ts`](#srcpaginasfinanzasrentabilidadexcelutilidadests) (4)
- [`src/paginas/finanzas/rentabilidad/pasos.ts`](#srcpaginasfinanzasrentabilidadpasosts) (1)
- [`src/paginas/flota/inventario/CuentasSocios.tsx`](#srcpaginasflotainventariocuentassociostsx) (3)
- [`src/paginas/flota/inventario/Inventario.tsx`](#srcpaginasflotainventarioinventariotsx) (16)
- [`src/paginas/flota/inventario/inventarioUtil.ts`](#srcpaginasflotainventarioinventarioutilts) (5)
- [`src/paginas/flota/preoperacional/FormularioPreoperacional.tsx`](#srcpaginasflotapreoperacionalformulariopreoperacionaltsx) (1)
- [`src/paginas/flota/preoperacional/Preoperacional.tsx`](#srcpaginasflotapreoperacionalpreoperacionaltsx) (2)
- [`src/paginas/flota/preoperacional/excelPreoperacional.ts`](#srcpaginasflotapreoperacionalexcelpreoperacionalts) (6)
- [`src/paginas/flota/preoperacional/preguntasPreoperacional.ts`](#srcpaginasflotapreoperacionalpreguntaspreoperacionalts) (8)
- [`src/paginas/flota/vehiculos/ChasisAbajo.tsx`](#srcpaginasflotavehiculoschasisabajotsx) (6)
- [`src/paginas/flota/vehiculos/MantenimientoParte.tsx`](#srcpaginasflotavehiculosmantenimientopartetsx) (6)
- [`src/paginas/flota/vehiculos/PerfilVehiculo.tsx`](#srcpaginasflotavehiculosperfilvehiculotsx) (1)
- [`src/paginas/flota/vehiculos/Vehiculos.tsx`](#srcpaginasflotavehiculosvehiculostsx) (4)
- [`src/paginas/flota/vehiculos/VisorCamion.tsx`](#srcpaginasflotavehiculosvisorcamiontsx) (2)
- [`src/paginas/flota/vehiculos/esquemaCamion.ts`](#srcpaginasflotavehiculosesquemacamionts) (6)
- [`src/paginas/flota/vehiculos/geometriaChasis.ts`](#srcpaginasflotavehiculosgeometriachasists) (4)
- [`src/paginas/flota/vehiculos/vistasMantenimiento.ts`](#srcpaginasflotavehiculosvistasmantenimientots) (8)
- [`src/paginas/inicio/DatosInicio.tsx`](#srcpaginasiniciodatosiniciotsx) (2)
- [`src/paginas/inicio/FichaInicio.tsx`](#srcpaginasiniciofichainiciotsx) (5)
- [`src/paginas/inicio/Inicio.tsx`](#srcpaginasinicioiniciotsx) (4)
- [`src/paginas/inicio/MarcoTarjeta.tsx`](#srcpaginasiniciomarcotarjetatsx) (4)
- [`src/paginas/inicio/ResumenInicio.tsx`](#srcpaginasinicioresumeniniciotsx) (2)
- [`src/paginas/inicio/TablasInicio.tsx`](#srcpaginasiniciotablasiniciotsx) (9)
- [`src/paginas/inicio/Tarjetas.tsx`](#srcpaginasiniciotarjetastsx) (19)
- [`src/paginas/inicio/TarjetasSofi.tsx`](#srcpaginasiniciotarjetassofitsx) (12)
- [`src/paginas/inicio/catalogoInicio.ts`](#srcpaginasiniciocatalogoiniciots) (9)
- [`src/paginas/inicio/reglasInicio.ts`](#srcpaginasinicioreglasiniciots) (10)
- [`src/paginas/operacion/Despacho.tsx`](#srcpaginasoperaciondespachotsx) (7)
- [`src/paginas/operacion/FormularioPlantilla.tsx`](#srcpaginasoperacionformularioplantillatsx) (4)
- [`src/paginas/operacion/OrdenesCarga.tsx`](#srcpaginasoperacionordenescargatsx) (5)
- [`src/paginas/operacion/Plantillas.tsx`](#srcpaginasoperacionplantillastsx) (2)
- [`src/paginas/operacion/Rndc.tsx`](#srcpaginasoperacionrndctsx) (2)
- [`src/paginas/operacion/estadosViaje.ts`](#srcpaginasoperacionestadosviajets) (1)
- [`src/permisos.ts`](#srcpermisosts) (3)

### `src/App.tsx`

> Raiz de la aplicacion: sin sesion muestra el login; con clave temporal, el
> cambio obligatorio de clave; con sesion, el marco (Shell) y las rutas de
> cada pantalla, que se descargan al abrirlas por primera vez (React.lazy).

- **`ConPermiso({...})`** · _componente React_
  Deja ver la pantalla solo si el rol puede abrir esa ruta (si no, al inicio).

- **`App()`** · _componente React_
  Clientes, Flota, Conductores y Configuracion son el mismo Catalogo con
  distintas pestanas. La `key` distinta hace que React monte uno nuevo al
  pasar de una seccion a otra: si no, reutilizaria el anterior y se quedaria
  con su pestana y su busqueda.

### `src/api/cliente.ts`

> Cliente de la API del backend.
>
> Reemplaza al ApiService de Angular. La diferencia de fondo: aqui cada
> funcion devuelve una Promise en vez de un Observable, asi que se consume con
> `await` y no con `.subscribe()`.
>
> Las URL son relativas (`/api/...`) y no absolutas a localhost:3000: el proxy
> de Vite las redirige al backend en desarrollo, y en produccion se sirven
> desde el mismo origen. Asi no hay que tocar CORS ni cambiar la URL al
> desplegar.

- **`auth`** · _módulo_
  Sesion y usuarios. La cookie de sesion la maneja el navegador solo.

  - **`auth.sesion()`** · _método_
    Usuario de la sesion actual (401 si no hay sesion).

  - **`auth.login(email, clave)`** · _método_
    Inicia sesion con correo y clave; el backend pone la cookie.

  - **`auth.logout()`** · _método_
    Cierra la sesion y borra la cookie.

  - **`auth.cambiarClave(actual, nueva)`** · _método_
    Cambia la clave propia (pide la actual).

  - **`auth.guardarTema(tema)`** · _método_
    Guarda el modo de la pantalla del usuario conectado.

  - **`auth.inicio()`** · _método_
    Su inicio personalizado (tarjetas: null = usa el inicio de su rol).

  - **`auth.guardarInicio(tarjetas)`** · _método_
    Guarda su inicio personalizado.

  - **`auth.borrarInicio()`** · _método_
    Vuelve al inicio de su rol.

  - **`auth.resumenInicio(partes)`** · _método_
    Resumen del Inicio: solo las partes pedidas que el rol puede ver.

  - **`auth.listarUsuarios()`** · _método_
    Usuarios del sistema.

  - **`auth.crearUsuario(email, nombre, rol)`** · _método_
    La clave temporal se envia por correo. Solo si el correo no esta
    configurado o falla, llega en la respuesta (una sola vez).

  - **`auth.actualizarUsuario(id, datos)`** · _método_
    Cambia nombre, estado activo y/o rol de un usuario.

  - **`auth.restablecerClave(id)`** · _método_
    Genera una clave temporal nueva para un usuario (por correo, o en la respuesta).

  - **`auth.recuperar(email)`** · _método_
    "Olvide mi contraseña": envia un codigo de 6 digitos al correo.

  - **`auth.confirmarRecuperacion(email, codigo, nueva)`** · _método_
    Crea la clave nueva con el codigo de 6 digitos que llego al correo.

- **`api`** · _módulo_
  Llamadas de catalogo, despacho, cumplidos e impresion. Cada una corresponde
  a una ruta del backend (/api/catalogo/... y /api/despacho/...).

  - **`api.getVehiculos()`** · _método_
    Vehiculos del catalogo (activos e inactivos; sin los eliminados).

  - **`api.crearVehiculo(datos)`** · _método_
    Crea un vehiculo (o recupera uno eliminado con la misma placa).

  - **`api.actualizarVehiculo(id, datos)`** · _método_
    Lo que no se mande conserva su valor actual.

  - **`api.eliminarVehiculo(id)`** · _método_
    Borrado logico: el vehiculo sale de todas las listas pero se conserva
    para los viajes que ya lo usaron. Crear otra vez la misma placa lo recupera.

  - **`api.getAccesoGps(id)`** · _método_
    Link, usuario y clave de la plataforma GPS del vehiculo (para ver la hora de salida del cargue).

  - **`api.getGpsFlota()`** · _método_
    Los carros en el mapa (terceros solo con viaje en curso) y el estado de la conexion.

  - **`api.getGpsVehiculo(id)`** · _método_
    Ultima posicion de un vehiculo y cada cuanto reporta.

  - **`api.getGpsTrayecto(id, desde, hasta, minimo)`** · _método_
    Recorrido y paradas de un vehiculo entre dos fechas (del historial de SOFI, no consulta a Satrack).

  - **`api.actualizarGps(id)`** · _método_
    "Actualizar ahora": consulta esa placa en Satrack (maximo una vez cada 30 segundos).

  - **`api.getEmpresasMonitoreo()`** · _método_
    Empresas de monitoreo de flota (GPS) activas.

  - **`api.crearEmpresaMonitoreo(datos)`** · _método_
    Registra una empresa de monitoreo de flota (GPS).

  - **`api.actualizarEmpresaMonitoreo(id, datos)`** · _método_
    Cambia NIT y/o nombre de una empresa de monitoreo.

  - **`api.eliminarEmpresaMonitoreo(id)`** · _método_
    Desactiva una empresa de monitoreo.

  - **`api.fijarMonitoreoVehiculo(vehiculoId, nitMonitoreoFlota)`** · _método_
    Proveedor de GPS por defecto de un vehiculo.

  - **`api.getConductores()`** · _método_
    Conductores del catalogo.

  - **`api.crearConductor(datos)`** · _método_
    Crea un conductor.

  - **`api.actualizarConductor(id, datos)`** · _método_
    Edita un conductor; lo que no se mande no cambia.

  - **`api.getRemolques()`** · _método_
    Remolques del catalogo.

  - **`api.crearRemolque(datos)`** · _método_
    Crea un remolque.

  - **`api.actualizarRemolque(id, datos)`** · _método_
    Edita un remolque; lo que no se mande no cambia.

  - **`api.getTerceros()`** · _método_
    Clientes, remitentes y destinatarios.

  - **`api.crearTercero(datos)`** · _método_
    Crea un tercero. avisoCoordenada trae el problema de su coordenada, si hay.

  - **`api.actualizarTercero(id, datos)`** · _método_
    Edita un tercero. avisoCoordenada trae el problema de su coordenada, si hay.

  - **`api.registrarEnRndc(maestro, id)`** · _método_
    Crea o actualiza en el RNDC un tercero, conductor, vehiculo o remolque con
    los datos que tiene hoy el catalogo (procesos 11 y 12).

  - **`api.getPlantillas()`** · _método_
    Plantillas de viaje activas, con sus terceros.

  - **`api.crearPlantilla(datos)`** · _método_
    Crea una plantilla de viaje.

  - **`api.actualizarPlantilla(id, datos)`** · _método_
    Lo que no se mande conserva su valor actual.

  - **`api.eliminarPlantilla(id)`** · _método_
    "Elimina" (desactiva) una plantilla que ya no se usa.

  - **`api.getMunicipios()`** · _método_
    Catalogo DIVIPOLA. Vacio si aun no se importo el CSV de municipios.

  - **`api.getVias(origen, destino)`** · _método_
    Ultimo resultado guardado, sin consultar al Ministerio.

  - **`api.getViasSicetac(origen, destino, configuracion, horas)`** · _método_
    Vias consultadas en linea a SICETAC, con el piso de cada una.
    `horas` son las horas pactadas de cargue y descargue: entran en el piso.

  - **`api.getRutasConTarifas()`** · _método_
    Rutas de las plantillas activas con cuantas plantillas tiene cada una y su
    rango de tarifas: punto de partida para actualizar tarifas por ruta.

  - **`api.previsualizarTarifa(origen, destino)`** · _método_
    Plantillas que cambiarian al actualizar el flete base de una ruta, con su valor actual.

  - **`api.actualizarTarifaRuta(origen, destino, valorFleteBase)`** · _método_
    Fija el flete base de todas las plantillas de una ruta. Devuelve cuantas cambiaron.

  - **`api.getAlertas(dias, inactivos)`** · _método_
    `inactivos` agrega los documentos de vehiculos, remolques y conductores inactivos.

  - **`api.getParametros()`** · _método_
    Parametros de la empresa (poliza, retencion...) y aviso de vigencia de la poliza.

  - **`api.documentosEmpresa()`** · _método_
    Documentos con vencimiento de Transportes Lopez y M&C.

  - **`api.crearDocumentoEmpresa(d)`** · _método_
    Agrega un documento de una empresa (devuelve la lista).

  - **`api.guardarDocumentoEmpresa(id, d)`** · _método_
    Cambia un documento de una empresa (devuelve la lista).

  - **`api.borrarDocumentoEmpresa(id)`** · _método_
    Borra un documento de una empresa (devuelve la lista).

  - **`api.guardarParametros(datos)`** · _método_
    Guarda los parametros enviados; los demas no cambian.

  - **`api.despachar(datos)`** · _método_
    Despacha un viaje: el backend valida, expide las remesas y el manifiesto en
    el RNDC y devuelve el viaje (con su error si el RNDC lo rechazo).

  - **`api.getHistorial()`** · _método_
    Todos los viajes, con el plazo del cumplido de los que ya descargaron.

  - **`api.getErroresRndc()`** · _método_
    Historial de los errores del RNDC al despachar (del mas reciente al mas viejo).

  - **`api.getConsecutivos()`** · _método_
    Libro de consecutivos: una fila por remesa, como la hoja de control.

  - **`api.guardarCargaSinManifiesto(cuadroViajeId, d)`** · _método_
    Datos de carga escritos a mano de un viaje sin manifiesto (mandan sobre las reglas; vacio = la regla).

  - **`api.getSincronizacion()`** · _método_
    Estado de la sincronizacion automatica con el RNDC (cada 10 minutos).

  - **`api.sincronizarRndc(completa)`** · _método_
    Sincroniza ya: los ultimos dias, o todo desde septiembre con completa=true.

  - **`api.getDetalleViaje(viajeId)`** · _método_
    Todo lo que se registro al despachar un viaje.

  - **`api.getSugerencias(vehiculoId)`** · _método_
    Remolque y conductor que suele usar el vehiculo (historial o catalogo).

  - **`api.getSiguienteConsecutivo()`** · _método_
    Siguiente numero de manifiesto disponible. Es una sugerencia, no una reserva.

  - **`api.reintentarViaje(viajeId, cambios)`** · _método_
    Retoma un viaje a medias: reutiliza las remesas ya creadas en el RNDC y
    envia lo que falte. `cambios` corrige datos del manifiesto (vehiculo,
    conductor, remolque, EMF, valores, numero). Si el RNDC vuelve a rechazar,
    lanza ErrorApi con el viaje actualizado en `cuerpo`.

  - **`api.getPreviaAnulacion(viajeId)`** · _método_
    Que se anularia y en que orden, con los motivos validos y el tope mensual.

  - **`api.anularViaje(viajeId, datos)`** · _método_
    Anula en el RNDC: cumplido inicial (54), manifiesto (32) y remesas (9).
    Si un paso falla, lanza ErrorApi con el viaje actualizado en `cuerpo`.

  - **`api.getRemesasDeViaje(viajeId)`** · _método_
    Remesas de un viaje, en orden.

  - **`api.getViaje(viajeId)`** · _método_
    Un viaje con sus remesas.

  - **`api.getDatosRndc(viajeId)`** · _método_
    Todo lo que el viaje envia al RNDC, sin enviar nada.

  - **`api.usarRemesaExistente(remesaId)`** · _método_
    El RNDC dijo "DUPLICADO": la remesa (o el manifiesto) ya existia de un
    intento anterior. Se toma ese radicado, despues de que la persona confirma
    que es el mismo documento.

  - **`api.usarManifiestoExistente(viajeId)`** · _método_
    Toma el radicado de un manifiesto que el RNDC reporto como ya existente.

  - **`api.cumplirRemesa(remesaId, datos)`** · _método_
    Cumplido normal de una remesa (proceso 5). Fechas en ISO.

  - **`api.getGpsRemesa(remesaId)`** · _método_
    Tiempos que ya reporto el GPS (cumplido inicial, proceso 45). En el
    formulario vienen puestos y se pueden corregir.

  - **`api.getCumplidoRemesa(remesaId)`** · _método_
    Lo que quedo registrado en el cumplido de una remesa (leido del RNDC).

  - **`api.anularCumplidoRemesa(remesaId, motivo, observaciones)`** · _método_
    Anula el cumplido de una remesa (proceso 28) para corregirlo.

  - **`api.getPreviaCumplidoManifiesto(viajeId)`** · _método_
    Valores de partida para la ventana de cumplido del manifiesto.

  - **`api.sincronizarCumplido(viajeId)`** · _método_
    Adopta los cumplidos hechos en el portal del RNDC (solo lectura alla).

  - **`api.cumplirManifiesto(viajeId, datos)`** · _método_
    Cumple el manifiesto (proceso 6) con la fecha de entrega, adicionales,
    descuentos y retenciones. Antes adopta lo cumplido en el portal; el RNDC
    exige todas las remesas cumplidas y lo dice con su error si falta alguna.

  - **`api.getResumenFopat()`** · _método_
    FOPAT causado y pendiente de pago, por mes.

  - **`api.urlPdfManifiesto(viajeId, original)`** · _método_
    PDF oficial del RNDC; por defecto con el logo de la empresa estampado.

  - **`api.resolverContingencia(viajeId)`** · _método_
    Ya se imprimio el manifiesto oficial por fuera de SOFI: quita la contingencia pendiente.

  - **`api.preopConductor(viajeId)`** · _método_
    Preoperacional que llena el conductor por WhatsApp: si hace falta, si ya esta, el enlace y su celular.

  - **`api.enviarPreopConductor(viajeId, d)`** · _método_
    Crea el enlace del preoperacional del conductor y devuelve el de WhatsApp.

  - **`api.contratoViaje(viajeId)`** · _método_
    Contrato del propietario (viajes de terceros): estado y propuesta para mandarlo.

  - **`api.enviarContrato(viajeId, d)`** · _método_
    Arma el contrato del viaje y devuelve el enlace de firma y el de WhatsApp.

  - **`api.urlContratoViaje(viajeId)`** · _método_
    El contrato del viaje para leer o imprimir (con la constancia de firma).

  - **`api.urlOrdenViaje(viajeId)`** · _método_
    La orden de viaje (documento aparte del contrato).

  - **`api.contratoTerceros()`** · _método_
    Plantilla del contrato con los terceros (Configuracion > Empresa).

  - **`api.guardarContratoTerceros(texto)`** · _método_
    Guarda una version nueva de la plantilla del contrato.

  - **`api.urlManifiestoContingencia(viajeId, motivo)`** · _método_
    Manifiesto de contingencia (HTML para imprimir) cuando el RNDC no deja expedir o imprimir el oficial.

  - **`api.urlImprimirRemesa(remesaId)`** · _método_
    Remesa imprimible (HTML con el formato oficial), para abrir en otra pestana.

- **`radicadoDuplicado(texto)`** · _función_
  Radicado que el RNDC informa cuando un documento ya existe ("DUPLICADO:123").

### `src/api/conductores.ts`

> API: Cuentas conductores: fletes, cuentas de viaje, prestamos, liquidacion y control interno. Se reexporta desde api/cliente.ts.

- **`apiConductores`** · _módulo_
  Modulo Cuentas conductores.

  - **`apiConductores.fletes()`** · _método_
    Matriz de fletes conductor.

  - **`apiConductores.viajesSinTarifa()`** · _método_
    Viajes de los ultimos 90 dias sin tarifa (no salen en la matriz ni tienen producido conductor), por cliente.

  - **`apiConductores.guardarFlete(d)`** · _método_
    Guarda el flete conductor de una tarifa desde una fecha.

  - **`apiConductores.borrarFlete(id)`** · _método_
    Borra un valor de la matriz.

  - **`apiConductores.importarFletes(filas, aplicar)`** · _método_
    Importa la matriz del Excel; sin aplicar solo dice cuales encontro.

  - **`apiConductores.viajes(mes)`** · _método_
    Viajes de la flota propia de un mes con su producido conductor y su cuenta.

  - **`apiConductores.guardarCuenta(cuadroViajeId, mes, d)`** · _método_
    Guarda la cuenta de viaje de un viaje.

  - **`apiConductores.borrarCuenta(cuadroViajeId)`** · _método_
    Borra la cuenta de viaje (y su gasto del libro).

  - **`apiConductores.viajesCercanos(mes)`** · _método_
    Viajes del cierre que se pueden traer a la liquidacion de un mes o que se sacaron de ella.

  - **`apiConductores.moverDeMes(cuadroViajeId, d)`** · _método_
    Pasa un viaje a la liquidacion de otro mes (el anterior o el siguiente; null = su mes).

  - **`apiConductores.agregarTransferencia(cuadroViajeId, d)`** · _método_
    Transferencia del gerente para completar el anticipo; devuelve el viaje como queda.

  - **`apiConductores.borrarTransferencia(id)`** · _método_
    Borra una transferencia del gerente; devuelve el viaje como queda.

  - **`apiConductores.prestamos()`** · _método_
    Prestamos.

  - **`apiConductores.crearPrestamo(d)`** · _método_
    Registra un prestamo.

  - **`apiConductores.actualizarPrestamo(id, d)`** · _método_
    Cambia un prestamo.

  - **`apiConductores.borrarPrestamo(id)`** · _método_
    Borra un prestamo.

  - **`apiConductores.descontar(id, mes, valor)`** · _método_
    Lo que se descuenta de un prestamo en un mes (vacio = no se descuenta).

  - **`apiConductores.liquidacion(mes)`** · _método_
    Liquidacion de cada conductor en un mes.

  - **`apiConductores.pagar(empleadoId, mes, fechaPago, carro)`** · _método_
    Marca pagada la liquidacion de un conductor.
    Liquida al conductor; por carro: { vehiculoId, conPrestamos } (descontar ahi los prestamos del mes).

  - **`apiConductores.quitarPago(empleadoId, mes, vehiculoId)`** · _método_
    Quita la marca de pagada.

- **`consultaDe(f)`** · _función_
  Arma la consulta (?a=1&b=2) con los filtros que tienen valor.

- **`apiControl`** · _módulo_
  Control interno: bitacora de cambios, historial de un registro y papelera (solo acceso total).

  - **`apiControl.estado()`** · _método_
    Si la bitacora esta activa en la base (o por que no).

  - **`apiControl.bitacora(f)`** · _método_
    Los cambios con los filtros, los mas recientes primero.

  - **`apiControl.historial(tabla, id)`** · _método_
    Los cambios de un registro y de lo que cuelga de el.

  - **`apiControl.papelera(f)`** · _método_
    Lo borrado con los filtros.

  - **`apiControl.restaurar(id)`** · _método_
    Vuelve a crear un registro borrado (solo los simples).

### `src/api/cuadro.ts`

> API: Cuadro pagos y anticipos (backend src/cuadro.ts). Se reexporta desde api/cliente.ts.

- **`apiCuadro`** · _módulo_
  Llamadas del cuadro pagos (/api/cuadro). Las que cambian algo devuelven el
  viaje actualizado con sus anticipos y notas.

  - **`apiCuadro.listar()`** · _método_
    Todos los viajes del cuadro.

  - **`apiCuadro.obtener(id)`** · _método_
    Un viaje con anticipos y notas.

  - **`apiCuadro.crear(datos)`** · _método_
    Crea un viaje sin manifiesto.

  - **`apiCuadro.actualizar(id, datos)`** · _método_
    Guarda los campos enviados de un viaje.

  - **`apiCuadro.confirmarFlete(id)`** · _método_
    Deja como revisado el flete que puso SOFI (no cambia el valor).

  - **`apiCuadro.unirConReemplazo(id, nuevaId)`** · _método_
    Une un viaje anulado con su reemplazo (le pasa lo registrado y borra el anulado).

  - **`apiCuadro.aplicarTarifa(id, tarifaFleteId)`** · _método_
    Pone el flete de una tarifa de la matriz elegida a mano.

  - **`apiCuadro.borrar(id)`** · _método_
    Borra un viaje creado a mano.

  - **`apiCuadro.revisar(id, quien, revisado, fecha)`** · _método_
    Marca o quita la revision de contabilidad, de gerencia o de Rentabilidad.

  - **`apiCuadro.facturar(ids, facturaNumero, facturaFecha, facturaVence, facturaUrl)`** · _método_
    Asigna una factura (numero y fecha) a varios viajes.

  - **`apiCuadro.agregarNota(id, texto)`** · _método_
    Agrega una nota al viaje.

  - **`apiCuadro.borrarNota(id, notaId)`** · _método_
    Borra una nota.

  - **`apiCuadro.agregarAnticipo(id, datos)`** · _método_
    Registra un anticipo de bomba.

  - **`apiCuadro.revisarAnticipo(id, datos)`** · _método_
    Avisos si el anticipo se repite con los de la misma placa ese dia (no guarda).

  - **`apiCuadro.actualizarAnticipo(id, anticipoId, datos)`** · _método_
    Cambia la fecha de pago a la bomba o la nota de un anticipo.

  - **`apiCuadro.borrarAnticipo(id, anticipoId)`** · _método_
    Quita un anticipo.

  - **`apiCuadro.cuadroAnticipos()`** · _método_
    Cuadro de anticipos: todos los tramos (ida y vuelta), lo mas reciente primero.

  - **`apiCuadro.revisionAnticipos()`** · _método_
    Anticipos para revisar (vueltas viejas o lejanas, sin ida, duplicados...).

  - **`apiCuadro.casoRevisadoOk(clave)`** · _método_
    Marca un caso de la revision "esta bien asi". Devuelve los casos.

  - **`apiCuadro.actualizarTramo(anticipoId, datos)`** · _método_
    Cambia fecha de pago, nota o viaje de un tramo; devuelve el cuadro de anticipos.

  - **`apiCuadro.borrarTramo(anticipoId)`** · _método_
    Borra un tramo de anticipo (sale tambien del Cuadro pagos y de Rentabilidad); devuelve el cuadro de anticipos.

  - **`apiCuadro.resumenBomba()`** · _método_
    Cuentas con la bomba: deuda, pagado, abonado por el socio, pendiente y cupo disponible.

  - **`apiCuadro.juntarTanqueos(ida, vuelta)`** · _método_
    Junta dos tanqueos de la misma placa como ida y vuelta (ids de tanqueo).

  - **`apiCuadro.separarVuelta(tanqueoId)`** · _método_
    Separa la vuelta de un tanqueo de ida y vuelta.

  - **`apiCuadro.relacionesBomba()`** · _método_
    Facturas (relaciones de vales) de la bomba ya cruzadas.

  - **`apiCuadro.previaRelacionBomba(numero, vales)`** · _método_
    Propone el tanqueo de cada vale de una relacion (no guarda).

  - **`apiCuadro.guardarRelacionBomba(datos)`** · _método_
    Guarda la relacion y cruza los tanqueos elegidos.

  - **`apiCuadro.vencimientoRelacionBomba(id, fechaVencimiento)`** · _método_
    Fecha de vencimiento de la factura de la bomba (vacia la quita).

  - **`apiCuadro.pagarRelacionBomba(id, fechaPago)`** · _método_
    Fecha en que se le pago a la bomba la factura (vacia la quita).

  - **`apiCuadro.reporteBomba(desde, hasta)`** · _método_
    Reporte de la bomba entre dos fechas: estado de cuenta, lo prestado y lo pagado.

  - **`apiCuadro.pagosBomba()`** · _método_
    Pagos a la bomba registrados.

  - **`apiCuadro.registrarPagoBomba(datos)`** · _método_
    Registra el pago de la quincena: facturas elegidas menos los abonos elegidos.

  - **`apiCuadro.borrarPagoBomba(id)`** · _método_
    Deshace un pago a la bomba.

  - **`apiCuadro.borrarRelacionBomba(id)`** · _método_
    Borra la relacion y deshace el cruce.

  - **`apiCuadro.guardarParametrosBomba(datos)`** · _método_
    Cambia el cupo con la bomba o el precio por galon sugerido.

  - **`apiCuadro.descuentosGalon(fecha)`** · _método_
    Descuento por galon de cada bomba vigente en una fecha (hoy si no se da).

  - **`apiCuadro.guardarDescuentosGalon(vigenteDesde, descuentos)`** · _método_
    Guarda el descuento por galon de las bombas desde una fecha (los anticipos de antes no cambian).

  - **`apiCuadro.abonosSocio()`** · _método_
    Abonos del socio a la bomba.

  - **`apiCuadro.registrarAbono(datos)`** · _método_
    Registra un abono del socio; devuelve todos.

  - **`apiCuadro.cruzarAbono(id, cruzado, fecha)`** · _método_
    Marca un abono del socio como cruzado (desde la fecha) o lo devuelve a por cruzar; devuelve todos.

  - **`apiCuadro.borrarAbono(id)`** · _método_
    Borra un abono del socio; devuelve los que quedan.

  - **`apiCuadro.actualizarTanqueo(tanqueoId, datos)`** · _método_
    Factura de la bomba (numero, fecha) o bomba de un tanqueo; devuelve el cuadro de anticipos.

  - **`apiCuadro.tarifas()`** · _método_
    La matriz de fletes.

  - **`apiCuadro.importarTarifas(tarifas, vigenteDesde)`** · _método_
    Reemplaza la matriz completa con la importada del Excel.

  - **`apiCuadro.guardarVigencia(tarifaId, d)`** · _método_
    Agrega (o corrige, misma fecha) un valor de la tarifa desde una fecha. Devuelve la matriz.

  - **`apiCuadro.borrarVigencia(tarifaId, id)`** · _método_
    Borra un valor de la tarifa (rige el anterior). Devuelve la matriz.

  - **`apiCuadro.recalculoTarifa(tarifaId)`** · _método_
    Viajes de la tarifa con un flete distinto al de la vigencia de su fecha.

  - **`apiCuadro.aplicarRecalculo(tarifaId, ids)`** · _método_
    Pone en esos viajes el flete de su vigencia (los facturados no se tocan).

  - **`apiCuadro.actualizarTarifa(id, datos)`** · _método_
    Cambia una tarifa.

  - **`apiCuadro.crearTarifa(datos)`** · _método_
    Agrega una tarifa a la matriz sin importar el Excel.

  - **`apiCuadro.porFacturar()`** · _método_
    Viajes listos para facturar y la ultima tarifa usada con cada cliente.

  - **`apiCuadro.quitarDelEnvio(id, motivo)`** · _método_
    Quita un viaje del envio a facturacion (no se factura: p. ej. manifiesto anulado).

  - **`apiCuadro.devolverAlEnvio(id)`** · _método_
    Devuelve al envio a facturacion un viaje quitado.

  - **`apiCuadro.enviarFacturacion(filas)`** · _método_
    Guarda en cada viaje lo que va en el cuadro de la contadora.

  - **`apiCuadro.previaAnticipos(filas)`** · _método_
    Propone el viaje de cada fila del Excel de anticipos (no guarda).

  - **`apiCuadro.previaPagos(filas)`** · _método_
    Propone que hacer con cada fila del Excel de pagos de meses anteriores (no guarda). Solo acceso total.

  - **`apiCuadro.importarPagos(filas)`** · _método_
    Crea y completa los viajes confirmados del Excel de pagos.

  - **`apiCuadro.importarAnticipos(filas)`** · _método_
    Carga los anticipos confirmados (cada fila con su viaje).

  - **`apiCuadro.bombas()`** · _método_
    Catalogo de bombas aliadas.

  - **`apiCuadro.crearBomba(datos)`** · _método_
    Crea una bomba.

  - **`apiCuadro.actualizarBomba(id, datos)`** · _método_
    Cambia nombre, ciudad o si esta activa; devuelve la lista.

### `src/api/cuentasPagar.ts`

> API: Cuentas por pagar. Se reexporta desde api/cliente.ts.

- **`apiCuentasPagar`** · _módulo_
  Cuentas por pagar: proveedores, conceptos de retencion, facturas y pagos.

  - **`apiCuentasPagar.opciones()`** · _método_
    Conceptos de retencion y proveedores.

  - **`apiCuentasPagar.facturas()`** · _método_
    Facturas de proveedor con saldo y pagos.

  - **`apiCuentasPagar.crearFactura(d)`** · _método_
    Registra una factura y su gasto.

  - **`apiCuentasPagar.actualizarFactura(id, d)`** · _método_
    Cambia la factura y su gasto.

  - **`apiCuentasPagar.anularFactura(id)`** · _método_
    Anula una factura sin pagos y su gasto.

  - **`apiCuentasPagar.eliminarFactura(id)`** · _método_
    Elimina la factura del todo, con su gasto y sus pagos (su mes debe estar abierto).

  - **`apiCuentasPagar.pagos()`** · _método_
    Pagos a proveedores.

  - **`apiCuentasPagar.registrarPago(d)`** · _método_
    Registra un pago (abona a las facturas que se digan).

  - **`apiCuentasPagar.actualizarPago(id, d)`** · _método_
    Corrige un pago: fecha, forma, referencia, nota y a que facturas abona (empresa y proveedor no cambian).

  - **`apiCuentasPagar.anularPago(id)`** · _método_
    Anula un pago: sus facturas vuelven a quedar con saldo.

  - **`apiCuentasPagar.guardarProveedor(d, id)`** · _método_
    Crea o cambia un proveedor.

  - **`apiCuentasPagar.guardarConcepto(d, id)`** · _método_
    Crea o cambia un concepto de retencion.

### `src/api/gastos.ts`

> API: Gastos, prorrateo y creditos (backend src/gastos.ts). Se reexporta desde api/cliente.ts.

- **`apiGastos`** · _módulo_
  Libro de gastos, cierres de mes y creditos.

  - **`apiGastos.opciones()`** · _método_
    Vehiculos, socios, categorias, fecha de inicio y meses cerrados.

  - **`apiGastos.listar()`** · _método_
    El libro de gastos (M&C: solo los de su empresa).

  - **`apiGastos.crear(d)`** · _método_
    Registra un gasto y calcula su reparto.

  - **`apiGastos.actualizar(id, d)`** · _método_
    Cambia el gasto y recalcula su reparto (solo en meses abiertos).

  - **`apiGastos.pago(id, d)`** · _método_
    Fecha de pago y link del soporte (no tocan el reparto).

  - **`apiGastos.concepto(id, d)`** · _método_
    Corrige categoria y descripcion de cualquier gasto (no toca valores ni reparto).

  - **`apiGastos.anular(id)`** · _método_
    Anula el gasto: queda en el libro pero deja de contar.

  - **`apiGastos.cerrarMes(mes, cerrado)`** · _método_
    Cierra o abre un mes; devuelve los meses cerrados.

  - **`apiGastos.fijarCorte(corte)`** · _método_
    Cambia la fecha desde la que se registran gastos (solo rol total).

  - **`apiGastos.creditos()`** · _método_
    Creditos con su tabla de amortizacion y saldo.

  - **`apiGastos.crearCredito(d)`** · _método_
    Crea un credito y su tabla de amortizacion.

  - **`apiGastos.actualizarCredito(id, d)`** · _método_
    Cambia el credito (rehace la tabla si aun no tiene cuotas pagadas).

  - **`apiGastos.borrarCredito(id)`** · _método_
    Borra un credito sin cuotas pagadas.

  - **`apiGastos.pagarCuota(id, numero, d)`** · _método_
    Registra el pago de una cuota (crea su gasto con el reparto del credito).

  - **`apiGastos.quitarPagoCuota(id, numero)`** · _método_
    Quita el pago de una cuota y borra su gasto.

  - **`apiGastos.pagarHastaHoy(id)`** · _método_
    Registra el pago de las cuotas sin pagar hasta hoy, cada una en su fecha.

  - **`apiGastos.deudas()`** · _método_
    Deudas de vehiculos y socios con la empresa por cuotas que no pagaron.

  - **`apiGastos.descontar(id, d)`** · _método_
    Saca un vehiculo o socio de cuotas pagadas (los demas carros cubren su parte) y le deja la deuda.

  - **`apiGastos.quitarDescuento(id)`** · _método_
    Quita un descuento: vuelve a pagar su parte de la cuota.

  - **`apiGastos.abonarDeuda(d)`** · _método_
    Abono a la deuda de un vehiculo o socio (ingreso de la empresa).

  - **`apiGastos.quitarAbono(id)`** · _método_
    Quita un abono y su ingreso del libro.

  - **`apiGastos.deudasSocios()`** · _método_
    Deudas de los socios con la empresa (las que pagan sus vehiculos).

  - **`apiGastos.sociosDeudas(fecha)`** · _método_
    Socios con sus vehiculos y su participacion en una fecha.

  - **`apiGastos.previaDeuda(d)`** · _método_
    Como quedaria la deuda repartida entre los vehiculos (no guarda).

  - **`apiGastos.crearDeudaSocio(d)`** · _método_
    Crea una deuda de un socio.

  - **`apiGastos.anularDeudaSocio(id)`** · _método_
    Anula una deuda sin abonos.

  - **`apiGastos.abonarDeudaSocio(id, d)`** · _método_
    Abona a una deuda: descontado en el reparto de un mes (sale de los fondos) o pagado directo.

  - **`apiGastos.quitarAbonoDeudaSocio(id)`** · _método_
    Quita un abono (uno de un reparto, solo si ese mes no esta aprobado).

  - **`apiGastos.duplicados(d)`** · _método_
    Gastos ya guardados que pueden ser el mismo (misma factura, o mismo valor y fecha con descripcion parecida).

  - **`apiGastos.recurrentes()`** · _método_
    Gastos recurrentes.

  - **`apiGastos.crearRecurrente(d)`** · _método_
    Crea un recurrente (genera los periodos que ya tocaron).

  - **`apiGastos.actualizarRecurrente(id, d)`** · _método_
    Cambia los datos de un recurrente (el valor se cambia aparte).

  - **`apiGastos.cambiarValorRecurrente(id, desde, monto)`** · _método_
    El valor cambia desde una fecha (el historico queda).

  - **`apiGastos.estadoRecurrente(id, activo, hasta)`** · _método_
    Termina o reactiva un recurrente.

### `src/api/http.ts`

> Peticiones a la API del backend: pedir (fetch con el manejo de errores y de
> sesion vencida), get, post, put y del. Lo usan todos los archivos de api/.

- **`ErrorApi`** · _clase_
  Error con el cuerpo que devolvio el backend.

  Importa conservarlo: cuando el RNDC rechaza un despacho, el backend responde
  422 con el viaje completo adentro (mensajeError, codigoError, avisos). Si se
  pierde ese cuerpo, la pantalla no puede explicar que paso.

  - **`ErrorApi.constructor(mensaje, estado, cuerpo)`** · _método_
    mensaje: texto para mostrar; estado: codigo HTTP (0 = sin conexion);
    cuerpo: la respuesta completa del backend (por ejemplo el viaje con su error).

- **`pedir(ruta, opciones)`** · _función_
  Hace una peticion a la API (/api + ruta) y devuelve el JSON de respuesta.

  Como funciona:
  1. fetch con Content-Type JSON; la cookie de sesion la manda el navegador.
  2. Sin conexion: ErrorApi con estado 0 y un mensaje claro.
  3. Respuesta vacia (204): devuelve null.
  4. Error HTTP: si es 401 por sesion vencida avisa a toda la aplicacion
     (EVENTO_SESION_VENCIDA, vuelve el login) y lanza ErrorApi con el mensaje
     del backend y el cuerpo completo.

- **`get(ruta)`** · _función_
  GET a la API.

- **`post(ruta, datos)`** · _función_
  POST a la API con el cuerpo en JSON.

- **`put(ruta, datos)`** · _función_
  PUT a la API con el cuerpo en JSON.

- **`del(ruta)`** · _función_
  DELETE a la API.

### `src/api/importaciones.ts`

> API: Carga inicial desde Excel: cartera y anticipos (backend src/importaciones.ts). Se reexporta desde api/cliente.ts.

- **`apiSeguimiento`** · _módulo_
  Llamadas de Seguimiento papeles, Cartera y la campana de seguimiento.

  - **`apiSeguimiento.alertas()`** · _método_
    Alertas de papeles, facturacion y cartera.

  - **`apiSeguimiento.papeles()`** · _método_
    Viajes sin factura con su alerta.

  - **`apiSeguimiento.registrarPapeles(id, datos)`** · _método_
    Registra lo que se supo de los papeles; devuelve el viaje del cuadro.

  - **`apiSeguimiento.cartera(dueno)`** · _método_
    Facturas por cobrar, totales por cliente y facturados sin datos (solo de un dueno, si se pide).

  - **`apiSeguimiento.anticiposEmpresas()`** · _método_
    Viajes con anticipo que da la empresa y lo que debe cada cliente.

  - **`apiSeguimiento.terceros()`** · _método_
    Viajes de vehiculos terceros con lo que se les paga, y el resumen por tercero.

  - **`apiSeguimiento.rentabilidad()`** · _método_
    Rentabilidad: todos los viajes no anulados con su grupo y lo que deja cada uno.

  - **`apiSeguimiento.liquidacionesDuenos()`** · _método_
    Liquidaciones a los duenos ya registradas.

  - **`apiSeguimiento.gastosDueno(grupo, desde, hasta)`** · _método_
    Gastos de los carros de un grupo sin descontar al dueno, causados hasta la fecha de la liquidacion.

  - **`apiSeguimiento.registrarLiquidacionDueno(d)`** · _método_
    Registra la liquidacion a un dueno: marca sus viajes como pagados y los gastos elegidos como descontados.

  - **`apiSeguimiento.anularLiquidacionDueno(id)`** · _método_
    Anula la ultima liquidacion de un grupo: sus viajes vuelven a sin pagar.

  - **`apiSeguimiento.excedentes()`** · _método_
    Acuerdos de excedente con su control y las tarifas de la matriz.

  - **`apiSeguimiento.guardarAcuerdoExcedente(d)`** · _método_
    Crea o cambia el acuerdo de un cliente.

  - **`apiSeguimiento.matricesRentabilidad(fecha)`** · _método_
    Matrices de la rentabilidad (comisiones y retenciones por cliente).

  - **`apiSeguimiento.guardarMatricesRentabilidad(d)`** · _método_
    Guarda las matrices de la rentabilidad desde una fecha (los viajes anteriores conservan sus valores).

  - **`apiSeguimiento.parametrosRentabilidad()`** · _método_
    El "% empresa" (carros de Transportes Lopez) y los despachos por tonelada (Cartones America).

  - **`apiSeguimiento.guardarParametrosRentabilidad(d)`** · _método_
    Cambia el "% empresa" y/o los despachos por tonelada (solo el rol total).

  - **`apiSeguimiento.previaNombresTerceros(terceros)`** · _método_
    Propone a que vehiculos se le pone cada nombre de la Matriz Terceros (no guarda).

  - **`apiSeguimiento.importarNombresTerceros(terceros)`** · _método_
    Pone los nombres de la matriz como titular de los vehiculos.

  - **`apiSeguimiento.pagarTerceros(ids, fecha, cuentaCobro)`** · _método_
    Se le pago al tercero esos viajes (con el numero de su cuenta de cobro, si se escribe).

  - **`apiSeguimiento.pagarAnticiposEmpresa(ids, fecha)`** · _método_
    La empresa pago el anticipo de esos viajes.

  - **`apiSeguimiento.notasCredito(filtro)`** · _método_
    Las notas credito (todas, o las de una factura).

  - **`apiSeguimiento.agregarNotaCredito(d)`** · _método_
    Registra la nota credito de una factura anulada.

  - **`apiSeguimiento.borrarNotaCredito(id)`** · _método_
    Borra una nota credito (si se digito mal).

  - **`apiSeguimiento.anticiposCliente(facturaNumero, empresa)`** · _método_
    Los anticipos del cliente de una factura (uno por transferencia).

  - **`apiSeguimiento.agregarAnticipoCliente(facturaNumero, empresa, valor, fecha)`** · _método_
    Registra un anticipo del cliente: valor y fecha en que transfirio.

  - **`apiSeguimiento.borrarAnticipoCliente(id)`** · _método_
    Borra un anticipo del cliente (si se digito mal).

  - **`apiSeguimiento.previaCartera(facturas)`** · _método_
    Propone como cargar las facturas del Excel "Cartera Total" (no guarda).

  - **`apiSeguimiento.importarCartera(facturas)`** · _método_
    Carga las facturas confirmadas.

  - **`apiSeguimiento.guardarPlazo(datos)`** · _método_
    Guarda el plazo y el contacto de cobro de un cliente; devuelve todos.

  - **`apiSeguimiento.gestiones(facturaNumero, empresa)`** · _método_
    Gestiones de cobro de una factura.

  - **`apiSeguimiento.agregarGestion(datos)`** · _método_
    Anota una gestion de cobro; devuelve las de esa factura.

  - **`apiSeguimiento.registrarPago(facturaNumero, empresa, fecha)`** · _método_
    Registra el pago de una factura (todos sus viajes).

### `src/api/nomina.ts`

> API: Empleados y nomina (backend src/nomina.ts). Se reexporta desde api/cliente.ts.

- **`apiNomina`** · _módulo_
  Empleados, parametros y nominas.

  - **`apiNomina.descontarPrestamo(prestamoId, mes, valor)`** · _método_
    Lo que se descuenta de un prestamo en un mes (vacio = no se descuenta); el mismo dato que en Conductores.

  - **`apiNomina.parametros()`** · _método_
    Parametros por ano.

  - **`apiNomina.guardarParametros(p)`** · _método_
    Crea o cambia los parametros de un ano (solo rol total).

  - **`apiNomina.empleados()`** · _método_
    Empleados (M&C: los suyos).

  - **`apiNomina.crearEmpleado(d)`** · _método_
    Crea un empleado.

  - **`apiNomina.actualizarEmpleado(id, d)`** · _método_
    Cambia un empleado.

  - **`apiNomina.borrarEmpleado(id)`** · _método_
    Borra un empleado que no esta en nominas.

  - **`apiNomina.asignarVehiculo(id, vehiculoId, desde)`** · _método_
    El conductor pasa a otro vehiculo desde una fecha.

  - **`apiNomina.quitarAsignacion(id, asignacion)`** · _método_
    Quita una asignacion de vehiculo.

  - **`apiNomina.nominas()`** · _método_
    Nominas con sus lineas.

  - **`apiNomina.crear(desde, hasta, nota)`** · _método_
    Crea una nomina con los empleados activos del periodo.

  - **`apiNomina.borrar(id)`** · _método_
    Borra una nomina en borrador.

  - **`apiNomina.aprobar(id)`** · _método_
    Aprueba: guarda el calculo y crea los gastos.

  - **`apiNomina.reabrir(id)`** · _método_
    Reabre: borra sus gastos.

  - **`apiNomina.agregarLinea(id, empleadoId)`** · _método_
    Agrega un empleado a la nomina.

  - **`apiNomina.actualizarLinea(id, linea, d)`** · _método_
    Cambia dias, producido, vehiculo o ajuste de una linea.

  - **`apiNomina.quitarLinea(id, linea)`** · _método_
    Quita a un empleado de la nomina.

  - **`apiNomina.periodoProducido(id, producidoDesde, producidoHasta)`** · _método_
    Cambia de donde sale el producido.

  - **`apiNomina.viajesLinea(id, linea)`** · _método_
    Los viajes del sistema que suman el producido de una linea.

### `src/api/preoperacional.ts`

> API: Preoperacional. Se reexporta desde api/cliente.ts.

- **`apiPreoperacional`** · _módulo_
  Inspeccion preoperacional de vehiculos.

  - **`apiPreoperacional.listar()`** · _método_
    Todas las inspecciones, las mas recientes primero.

  - **`apiPreoperacional.pendientes()`** · _método_
    Viajes con manifiesto sin inspeccion.

  - **`apiPreoperacional.sugerido(d)`** · _método_
    Respuestas sugeridas para un viaje (o una placa y conductor).

  - **`apiPreoperacional.guardar(viajeId, respuestas)`** · _método_
    Guarda una inspeccion (si el viaje ya tenia una, la reemplaza).

  - **`apiPreoperacional.actualizar(id, viajeId, respuestas)`** · _método_
    Corrige una inspeccion.

  - **`apiPreoperacional.revisado(id)`** · _método_
    La oficina reviso lo que reporto el conductor (quita el aviso).

  - **`apiPreoperacional.borrar(id)`** · _método_
    Borra una inspeccion.

  - **`apiPreoperacional.importarBase(d)`** · _método_
    Reemplaza la base de respuestas importada de la Matriz Control Integral.

### `src/api/utilidades.ts`

> API: Rentabilidad y reparto a socios (backend src/utilidades.ts). Se reexporta desde api/cliente.ts.

- **`apiUtilidades`** · _módulo_
  Rentabilidad y Reparto a socios: cascada, empresa, tendencia, fondos, reparto, participaciones y socios.

  - **`apiUtilidades.mes(mes)`** · _método_
    Cascada, fondos y reparto del mes ("AAAA-MM").

  - **`apiUtilidades.fijarCierre(mes, hasta)`** · _método_
    Cambia el cierre del reparto de un mes (null = el 26, como los conductores). Solo total.

  - **`apiUtilidades.tendencia(hasta, meses)`** · _método_
    Lo que dejaron los carros y la empresa en los ultimos meses hasta `hasta`.

  - **`apiUtilidades.cuentasVehiculos(mes)`** · _método_
    La cuenta de cada vehiculo del mes (viajes, descuentos, conductor y lo que queda).

  - **`apiUtilidades.simular(mes, repartimos)`** · _método_
    El mes con lo que se reparte de cada vehiculo (sin guardar).

  - **`apiUtilidades.aprobados()`** · _método_
    Meses con reparto aprobado.

  - **`apiUtilidades.aprobarVehiculo(mes, vehiculoId, repartimos)`** · _método_
    Aprueba el reparto de un carro con lo que de verdad se le repartio (puede ser 0).

  - **`apiUtilidades.anularVehiculo(mes, vehiculoId)`** · _método_
    Anula la aprobacion de un carro (su ultimo mes aprobado).

  - **`apiUtilidades.aprobar(mes, repartimos)`** · _método_
    Aprueba todos los carros que falten del mes con lo que se reparte de cada uno.

  - **`apiUtilidades.anular(mes)`** · _método_
    Anula la aprobacion (solo el ultimo mes aprobado).

  - **`apiUtilidades.fondos()`** · _método_
    Base y saldo inicial del fondo de cada vehiculo.

  - **`apiUtilidades.ajusteHistorico()`** · _método_
    El ajuste historico guardado (solo total; null si nunca se ha guardado).

  - **`apiUtilidades.guardarAjusteHistorico(datos)`** · _método_
    Guarda el ajuste historico (solo total).

  - **`apiUtilidades.guardarFondo(vehiculoId, d)`** · _método_
    Cambia la base y el saldo inicial del fondo de un vehiculo.

  - **`apiUtilidades.guardarGmf(gmfPorMil)`** · _método_
    Cambia el 4 x 1000 que se descuenta al repartir.

  - **`apiUtilidades.participaciones()`** · _método_
    Vehiculos con su participacion.

  - **`apiUtilidades.guardarParticipacion(vehiculoId, desde, partes)`** · _método_
    Nueva participacion de un vehiculo desde una fecha (debe sumar 100 %).

  - **`apiUtilidades.socios()`** · _método_
    Socios.

  - **`apiUtilidades.crearSocio(d)`** · _método_
    Crea un socio (de la empresa o externo).

  - **`apiUtilidades.actualizarSocio(id, d)`** · _método_
    Cambia los datos de un socio.

  - **`apiUtilidades.activarSocio(id, activo)`** · _método_
    Activa o desactiva un socio.

  - **`apiUtilidades.cuentas()`** · _método_
    Cuenta de cada socio mes a mes.

  - **`apiUtilidades.plataSacada(filtro, desde, hasta)`** · _método_
    Todo lo que le salio a un socio o a los duenos de un carro entre dos fechas (viajes pagados, liquidaciones, pagos, prestamos y gastos propios).

  - **`apiUtilidades.registrarPago(socioId, d)`** · _método_
    Registra un pago a un socio (negativo = lo que el socio devolvio).

  - **`apiUtilidades.borrarPago(id)`** · _método_
    Borra un pago registrado por error.

### `src/api/vehiculos.ts`

> API: Vehiculos: perfil, mantenimiento, inventario y ordenes de carga. Se reexporta desde api/cliente.ts.

- **`apiCuentasRepuestos`** · _módulo_
  Cuentas entre socios por repuestos (solo quien ve el reparto de los socios).

  - **`apiCuentasRepuestos.ver()`** · _método_
    Saldos, pagos y lo usado sin dueno.

  - **`apiCuentasRepuestos.pagar(d)`** · _método_
    Registra un pago entre socios.

  - **`apiCuentasRepuestos.anular(id)`** · _método_
    Anula un pago.

- **`apiOrdenesCarga`** · _módulo_
  Ordenes de carga: crear, mandar al conductor (con el preoperacional), enlace para el cliente y anular.

  - **`apiOrdenesCarga.listar()`** · _método_
    Las ultimas ordenes.

  - **`apiOrdenesCarga.pendientes()`** · _método_
    Las pendientes (sin manifiesto), para elegirlas al despachar.

  - **`apiOrdenesCarga.crear(d)`** · _método_
    Crea una orden.

  - **`apiOrdenesCarga.editar(id, d)`** · _método_
    Corrige una orden pendiente; si cambio el vehiculo o el conductor hay que volver a mandarla.

  - **`apiOrdenesCarga.enviar(id, d)`** · _método_
    Arma el mensaje de WhatsApp para el conductor: la orden y el enlace del preoperacional.

  - **`apiOrdenesCarga.enlace(id)`** · _método_
    El enlace publico de la orden (para el cliente).

  - **`apiOrdenesCarga.anular(id)`** · _método_
    Anula una orden pendiente.

  - **`apiOrdenesCarga.urlDocumento(id)`** · _método_
    La orden para leer o imprimir.

- **`apiInventario`** · _módulo_
  Inventario de mantenimiento: compras por lote, llantas y repuestos.

  - **`apiInventario.todo()`** · _método_
    Compras, llantas, salidas, vehiculos y socios.

  - **`apiInventario.vehiculo(id)`** · _método_
    Llantas montadas, repuestos usados y arreglos de un vehiculo, con su odometro.

  - **`apiInventario.arreglo(d)`** · _método_
    Registra un arreglo o servicio (cambio de aceite, taller...) sin repuestos del inventario.

  - **`apiInventario.anularArreglo(id)`** · _método_
    Anula un arreglo mal registrado.

  - **`apiInventario.movimientos(id)`** · _método_
    Historial de una llanta.

  - **`apiInventario.comprar(d)`** · _método_
    Registra una compra (si son llantas, SOFI las numera).

  - **`apiInventario.editarCompra(id, d)`** · _método_
    Corrige una compra (el tipo no cambia).

  - **`apiInventario.anularCompra(id)`** · _método_
    Anula una compra sin usar.

  - **`apiInventario.montar(id, d)`** · _método_
    Monta (o mueve) una llanta en una posicion de un vehiculo.

  - **`apiInventario.desmontar(id, d)`** · _método_
    Desmonta una llanta (queda disponible o de baja).

  - **`apiInventario.baja(id, d)`** · _método_
    Da de baja una llanta disponible.

  - **`apiInventario.usar(d)`** · _método_
    Usa repuestos de un lote en un vehiculo.

  - **`apiInventario.anularSalida(id)`** · _método_
    Anula una salida (el repuesto vuelve al lote).

- **`apiVehiculos`** · _módulo_
  Perfiles de los vehiculos.

  - **`apiVehiculos.perfiles()`** · _método_
    Todos los vehiculos de los socios y la flota propia.

  - **`apiVehiculos.perfil(placa)`** · _método_
    El perfil de un vehiculo (con sus ultimos 10 viajes).

### `src/componentes/AccesoGps.tsx`

> Acceso a la plataforma GPS del vehiculo elegido en el despacho: link (abre
> en otra pestana), usuario y clave con boton de copiar. Sirve para revisar a
> que hora salio del sitio de cargue mientras se planilla.

- **`esLinkSeguro(url)`** · _función_
  Solo se enlaza un http(s): el backend ya lo exige, esto es una segunda barrera.

- **`Copiar({...})`** · _componente React_
  Boton que copia un texto al portapapeles y dice "Copiado" un momento.

- **`AccesoGps({...})`** · _componente React_
  Panel con el acceso al GPS del vehiculo. La clave se muestra oculta hasta
  pulsar "Ver". Si no hay nada guardado, explica donde agregarlo.

### `src/componentes/AlertasDocumentos.tsx`

> Ventana de documentos vencidos o por vencer (SOAT, tecnomecanica, licencia,
> poliza), con la fecha editable en la misma fila para ponerla al dia.

- **`llave(a)`** · _función_
  Llave estable de una alerta: el registro y el campo del que sale. Con el
  indice de la lista como llave, al refrescar (el documento corregido sale de
  la lista) React le pasaria el estado de edicion a la fila de abajo.

- **`actualizarOrigen(origen, cambio)`** · _función_
  Aplica un cambio al registro del que sale la alerta: la nueva fecha de
  vencimiento, o `activo: true` para reactivarlo.

- **`AlertasDocumentos({...})`** · _componente React_
  Documentos vencidos o por vencer, en una ventana aparte para no ocupar la
  pantalla de inicio. Se abre desde el boton "Documentos" de la barra
  superior o desde el indicador del Inicio.

  Cada fila se puede actualizar ahi mismo: se escribe la nueva fecha de
  vencimiento y se guarda en el vehiculo, remolque, conductor o empresa.

- **`FilaAlerta({...})`** · _componente React_
  Una alerta. Tiene su propio estado de edicion: cada fila se edita por
  separado sin afectar a las demas.

### `src/componentes/AlertasSeguimiento.tsx`

> Ventana de alertas de seguimiento (boton del reloj en la barra superior):
> papeles que hay que perseguir despues del descargue, viajes por facturar y
> facturas por cobrar. Clic en una alerta lleva a su pantalla con ese viaje o
> esa factura abiertos.

- **`rutaDe(a)`** · _función_
  Ruta de la pantalla que resuelve la alerta, con el viaje o la factura a abrir.

- **`AlertasSeguimiento({...})`** · _componente React_
  Lista de alertas por grupo. Abre en el grupo pedido (el boton de la barra
  que se toco) o en el primero que tenga algo.

### `src/componentes/AnticipoEmpresa.tsx`

> Anticipo de la empresa (cliente) en un viaje, como dato para contabilidad en
> Liquidacion de viajes y en la Cuenta del vehiculo: el valor y su estado
> (pagado, por cobrar o falta registrar) y la fecha en que lo pago, igual que en el Cuadro pagos.

- **`textoAnticipoEmpresa(v)`** · _función_
  El estado en texto (para filtrar y exportar).

- **`EstadoAnticipoEmpresaCelda({...})`** · _componente React_
  Celda del estado: pastilla; "-" si el viaje no lleva anticipo de la empresa.

- **`columnasAnticipoEmpresa()`** · _función_
  Las tres columnas (valor que suma, estado filtrable y fecha de pago), para cualquier tabla de viajes.

### `src/componentes/AnularViaje.tsx`

> Ventana para anular un viaje en el RNDC: muestra que se anulara y en que
> orden, pide los motivos y muestra los radicados de anulacion.

- **`esAnulable(v)`** · _función_
  true si el viaje se puede anular desde Viajes (estados de ESTADOS_ANULABLES).

- **`AnularViaje({...})`** · _componente React_
  Ventana para anular un viaje en el RNDC.

  Primero muestra que se va a anular y en que orden (lo calcula el backend),
  los motivos que acepta el RNDC y como va el tope mensual. Anular no se puede
  deshacer y el numero del viaje no se puede volver a usar, por eso se pide
  una confirmacion explicita.

- **`ResultadoAnulado({...})`** · _componente React_
  Mensaje final de una anulacion correcta, con los radicados de anulacion del
  manifiesto y de cada remesa.

### `src/componentes/CambiarClave.tsx`

> Formulario para cambiar la propia contrasena (obligatorio con clave
> temporal, o voluntario desde el menu del avatar).

- **`CambiarClave({...})`** · _componente React_
  Formulario para cambiar la propia contrasena. Se usa en dos lugares:
  - Obligatorio, a pantalla completa, cuando se entra con una clave temporal.
  - Voluntario, desde el menu del avatar.

### `src/componentes/CampoFecha.tsx`

> Campo de fecha que guarda solo (en tablas y detalles, sin boton Guardar).
>
> Un <input type="date"> avisa en cada tecla: al escribir el año pasa por
> "0002", "0020", "0202" antes de "2026". Si cada cambio se guardaba, se
> guardaban fechas a medias y la pantalla se refrescaba mientras se escribia
> (el campo "se portaba extraño"). Aqui:
> - lo escrito se queda en el campo (no lo pisa el refresco mientras se edita);
> - guarda al salir del campo, o solo un momento despues si la fecha esta
>   completa (lo que pasa al elegirla en el calendario);
> - nunca guarda un año a medias (fuera de 2000-2100); vacio si se guarda
>   (quita la fecha).

- **`fechaCompleta(v)`** · _función_
  "AAAA-MM-DD" con un año de verdad; "" (quitar la fecha) tambien vale.

- **`CampoFecha({...})`** · _componente React_
  Campo de fecha que guarda solo, sin guardar fechas a medias (ver arriba).

### `src/componentes/ComboBuscable.tsx`

> Lista desplegable con buscador, para elegir entre muchos registros
> (vehiculos, conductores, terceros, plantillas, municipios, viajes).
>
> La lista abierta NO se cierra con un clic afuera (ni en la barra de
> desplazamiento): quien no tiene rueda en el raton arrastra la barra para
> llegar a las opciones de abajo. Se cierra al elegir, con Escape, con
> "Cerrar lista" o al pasar a otro campo.

- **`ComboBuscable({...})`** · _componente React_
  Select con busqueda: en vez de desplegar la lista completa (placas, nombres
  de clientes, cedulas...), se escribe encima y se filtra.

  Reemplaza los <select> que se llenan con datos de la base (vehiculos,
  conductores, remolques, terceros, plantillas). Los <select> de opciones fijas
  (tipo de identificacion, tipo de manifiesto) no necesitan esto: son pocas
  opciones y no hace falta buscar entre ellas.

  El id suele ser numerico (el id de la base), pero puede ser texto: los
  codigos DIVIPOLA empiezan por cero (05001000) y como numero lo perderian.
  `K` es ese tipo; TypeScript lo deduce de `obtenerId`, asi que los usos
  existentes con ids numericos no cambian.

### `src/componentes/Confirmar.tsx`

> Confirmacion con el estilo de SOFI, en lugar de window.confirm (que sale
> gris, distinta en cada navegador y sin el estilo de la aplicacion).
>
> confirmar(mensaje) abre la ventana y devuelve una promesa: true con el boton
> principal, false con "Cancelar", la X o Escape. El boton principal dice el
> verbo de la pregunta ("¿Borrar el prestamo?" -> "Borrar") y sale en rojo si
> borra, anula o quita algo. Enter acepta. <VentanaConfirmacion /> va una sola
> vez (main.tsx); sin ella (pruebas) se usa window.confirm.

- **`botonDe(mensaje)`** · _función_
  El texto del boton: el primer verbo en infinitivo de la pregunta
  ("¿Anular la factura...?" -> "Anular"); si no hay, "Aceptar".

- **`confirmar(mensaje, opciones)`** · _función_
  Pide confirmacion: true si acepta, false si cancela o cierra.

- **`VentanaConfirmacion()`** · _componente React_
  La ventana de las confirmaciones (una a la vez, en orden).

### `src/componentes/ContratoPropietario.tsx`

> Contrato del propietario de un viaje de tercero: la oficina le manda por
> WhatsApp el enlace para que firme (con el dedo) el contrato de transporte de
> ese cargue, cuando lo decida: desde el despacho apenas se guarda el viaje o
> despues desde los documentos del viaje. No bloquea nada.
>
> Todo el contrato sale del viaje; al mandarlo solo se pide el celular (la
> primera vez, luego se recuerda). Tambien abre la orden de viaje (documento
> aparte) y el contrato para leerlo o imprimirlo con su firma.

- **`ContratoPropietario({...})`** · _componente React_
  Fila "Contrato del propietario": estado, mandar por WhatsApp, ver contrato y orden. No se muestra si al viaje no le toca.

- **`MandarContrato({...})`** · _componente React_
  Ventana para mandar el contrato: solo el celular del propietario.

### `src/componentes/CumplirViaje.tsx`

> Ventana para cumplir un viaje en el RNDC: cada remesa (proceso 5) con sus
> tiempos (los del GPS vienen puestos) y luego el manifiesto (proceso 6) con
> valores, retenciones y el piso SICETAC del cumplido. Al abrir trae del RNDC
> lo que ya se cumplio en el portal.

- **`esCumplible(v)`** · _función_
  Solo se cumplen viajes con manifiesto vigente (ver despacho.ts).

- **`formularioInicial(r)`** · _función_
  Valores iniciales de una remesa: lo cargado y las citas que se pusieron al
  despachar. Llegada y entrada a la hora de la cita, salida una hora despues.
  Nada puede ser futuro: si la cita del descargue aun no llega, se propone la
  hora actual. Todo se puede corregir antes de enviar.

- **`CumplirViaje({...})`** · _componente React_
  Ventana para cumplir un viaje en el RNDC: primero cada remesa (proceso 5) y,
  cuando todas estan cumplidas, el manifiesto (proceso 6). Es el orden que
  exige el RNDC [Guia Cumplido de Remesa y Manifiesto, pag. 3].

  Cada remesa tiene su propio formulario y su propio estado de envio: se
  guardan en un objeto indexado por el id de la remesa, asi cumplir una no
  reinicia lo que se escribio en otra.

- **`FormularioCumplido({...})`** · _componente React_
  Formulario del cumplido de UNA remesa: kilos entregados y los seis tiempos
  logisticos.

  Los tiempos que reporto el GPS vienen puestos con la pastilla "GPS"; si se
  cambian, se marcan "Editado" con el valor original y un boton para volver
  al del GPS. Ninguna hora puede ser futura. El boton se habilita con kilos y
  las seis horas llenas.

- **`PisoSicetac({...})`** · _componente React_
  Piso SICETAC contra el valor a pagar del cumplido. El RNDC rechaza un valor
  a pagar menor [Guia Cumplido 3.4 y 3.9.1], salvo flota propia (valor 0).

- **`AvisoPlazo({...})`** · _componente React_
  Aviso del plazo de 5 dias habiles, con el tono segun lo que falte.

- **`duracion(min)`** · _función_
  63 -> "1 h 3 min".

- **`TablaTiempos({...})`** · _componente React_
  Tiempos logisticos del manifiesto: pactados contra los que registro el GPS
  (o los del cumplido de cada remesa), y el valor que eso suma o resta con el
  valor hora de SICETAC. Es la misma comparacion que muestra el portal al
  cumplir; el valor es una sugerencia que se aplica con un clic.

- **`DetalleCumplido({...})`** · _componente React_
  Lo que quedo registrado en el cumplido de una remesa, leido del RNDC, para
  revisar que esta bien. Si algo esta mal, se anula el cumplido (proceso 28)
  y la remesa vuelve al formulario con esos mismos datos para corregirlos.

### `src/componentes/DetalleViaje.tsx`

> Ventana de solo lectura con todo lo registrado al despachar un viaje.

- **`Datos({...})`** · _componente React_
  Pares etiqueta / valor en dos columnas. Lo vacio se muestra como "-".

- **`tercero(t)`** · _función_
  Nombre de un tercero y debajo su identificacion, sede y ciudad.

- **`DetalleViaje({...})`** · _componente React_
  Todo lo que se registro al despachar un viaje, de solo lectura: documentos
  y radicados, vehiculo y conductores, valores, cada remesa con sus partes y
  su mercancia, y quien expidio, cumplio o anulo.

### `src/componentes/DocumentosViaje.tsx`

> Documentos de un viaje expedido: PDF oficial del manifiesto (con o sin logo)
> y remesas imprimibles. Si el RNDC no deja imprimir o expedir el manifiesto,
> el manifiesto de contingencia.

- **`DocumentosViaje({...})`** · _componente React_
  Documentos que el conductor debe llevar en el viaje: el manifiesto
  electronico de carga (PDF oficial del RNDC, con el logo de la empresa) y la
  remesa de cada carga.

  El manifiesto es el documento que exige la autoridad en via: el policia
  escanea su QR para verificar que es el original del RNDC. El logo se
  estampa lejos del QR, que queda intacto.

  Contingencia: si el RNDC no entrega el PDF (o el viaje no se ha podido
  expedir), se ofrece el manifiesto de contingencia de la empresa. El viaje
  queda con alerta hasta que se imprime el oficial.

  Viajes de terceros: arriba va el contrato del propietario (para mandarlo
  por WhatsApp cuando se decida; no bloquea la impresion).

  Preoperacional del conductor (23/12/2026): el manifiesto (oficial o de
  contingencia) no se entrega hasta que el conductor llene el preoperacional
  del viaje desde el enlace de WhatsApp. El servidor tambien lo bloquea.

- **`VentanaDocumentosViaje({...})`** · _componente React_
  Los mismos documentos en una ventana, para abrirlos desde una lista.

### `src/componentes/ErroresRndc.tsx`

> Historial de los errores del RNDC al despachar (pantalla RNDC > Errores del
> RNDC). Cada rechazo de una remesa o del manifiesto queda con la hora, el
> codigo, el mensaje, la placa, el conductor, quien despacho y si el viaje
> paso despues (y cuanto tardo). Arriba, cuantas veces salio cada codigo.
>
> "Registrado en el RNDC desde SOFI" es la ultima vez que el conductor se
> registro alla con el boton del catalogo antes del error. Lo que se haga en
> el portal del RNDC (abrir el conductor y darle guardar) no se ve aqui.

- **`tiempoEntre(desde, hasta)`** · _función_
  Tiempo entre dos fechas ISO en texto corto: "5 min", "2 h 10 min", "3 d 4 h".

- **`pasoDespues(e)`** · _función_
  Si el viaje paso despues del error: "Si, a los 5 min", "Si" (por otro camino), "Anulado" o "Aun no".

- **`conteoPorCodigo(errores)`** · _función_
  Cuantas veces salio cada codigo (los que no traen codigo van como "Sin código"), de mas a menos.

- **`ErroresRndc({...})`** · _componente React_
  Historial de errores del RNDC. Clic en una fila abre el viaje.

### `src/componentes/Estado.tsx`

> Bloques que se repiten en toda pantalla que consulta la API: el mensaje de
> "cargando", el de error y el de lista vacia.

- **`Cargando({...})`** · _componente React_
  Mientras llegan los datos: un esqueleto gris que brilla (la forma de una
  tabla: barra, encabezado y filas), en vez de un texto. Los lectores de
  pantalla oyen "Cargando ...".

- **`ErrorCarga({...})`** · _componente React_
  Mensaje de error al cargar datos, con boton "Reintentar" si se da alReintentar.

- **`Vacio({...})`** · _componente React_
  Mensaje para una lista sin resultados.

- **`Avisos({...})`** · _componente React_
  Los avisos del backend no son errores: la operacion salio bien pero hay algo
  que el despachador debe saber (manifiesto tardio, coordenada sin precision).

### `src/componentes/EstadoSincronizacion.tsx`

> Barra con el estado de la sincronizacion automatica con el RNDC: cuando
> corrio por ultima vez, que trajo (manifiestos del portal, cumplidos,
> anulaciones) y un boton para sincronizar ya sin esperar la siguiente vuelta.

- **`hace(iso)`** · _función_
  "hace 3 min", "hace 2 h"... desde una fecha ISO.

- **`textoResumen(r)`** · _función_
  Frase con lo que cambio en la ultima sincronizacion, o null si no cambio nada.

- **`EstadoSincronizacion({...})`** · _componente React_
  Estado de la sincronizacion. `alSincronizar` se llama despues de una
  sincronizacion manual, para recargar la lista de la pantalla.

### `src/componentes/FiltrosTabla.tsx`

> Ventana de filtros de una tabla (TablaDatos), como en el ejemplo de
> docs/filtros y comportamiento de las tablas ui.mp4: se abre a la derecha,
> la pagina se pone gris detras, y cada filtro es una lista de seleccion
> multiple con "chips". Los cambios se aplican con "Filtrar"; "Limpiar"
> quita todos. Escape o "Cerrar" la cierran sin aplicar. Un clic afuera no la
> cierra (ni la ventana ni las listas de cada filtro): quien no tiene rueda en
> el raton usa la barra de desplazamiento sin perder lo que estaba eligiendo.

- **`FiltrosTabla({...})`** · _componente React_
  Ventana de filtros.

- **`SeleccionMultiple({...})`** · _componente React_
  Lista de seleccion multiple: muestra los elegidos como chips (con x para
  quitarlos) y, al abrirla, las opciones con casillas y un buscador si son
  muchas.

### `src/componentes/FormularioGenerico.tsx`

> Formulario construido a partir de una descripcion de campos.
>
> Equivale a form-modal.component de Angular. Se conserva el enfoque para las
> pantallas de catalogo, donde los formularios son listas planas de campos sin
> dependencias entre si. Para el despacho NO se usa: alli los campos dependen
> unos de otros y conviene escribirlos a mano.

- **`FormularioGenerico({...})`** · _componente React_
  Pinta un formulario por secciones (titulo y descripcion a la izquierda,
  campos a la derecha) a partir de la lista de campos. Cada cambio entrega un
  modelo NUEVO a alCambiar (nunca se muta el actual, para que React redibuje).

- **`Campo({...})`** · _componente React_
  Un campo segun su tipo: casilla, lista desplegable o caja de texto, numero o
  fecha, con su ayuda debajo si la tiene.

### `src/componentes/HistorialCambios.tsx`

> Historial de cambios de un registro (un viaje del cuadro, un gasto...):
> quien cambio que y cuando, con el valor de antes y el de despues, incluidos
> los cambios de lo que cuelga de el (los anticipos y notas de un viaje). Lo
> guarda la bitacora de Control interno. Solo lo ve el rol de acceso total.
>
> Tambien exporta lo que usan las pantallas de Control interno para mostrar
> los cambios: el nombre de un campo, un valor y la lista de cambios.

- **`nombreCampo(campo)`** · _función_
  "valorFlete" -> "Valor flete"; "facturaFechaPago" -> "Factura fecha pago".

- **`valorTexto(v)`** · _función_
  Un valor guardado, legible: vacio, numeros con miles, fechas dd/mm/aaaa.

- **`ListaCambios({...})`** · _componente React_
  Los campos de un registro de la bitacora: "Campo: antes -> despues" (al crear o borrar, el valor).

- **`cuandoTexto(iso)`** · _función_
  Fecha y hora de un registro, en hora de Colombia.

- **`VentanaHistorial({...})`** · _componente React_
  Ventana con el historial de un registro.

- **`HistorialCambios({...})`** · _componente React_
  Boton "Historial de cambios" (solo acceso total) que abre el historial del registro.

### `src/componentes/Iconos.tsx`

> Iconos de trazo simple (24x24, stroke = currentColor), para el menu y la
> barra superior. Toman el color del texto que los rodea.

- **`Icono({...})`** · _componente React_
  Lienzo SVG comun de los iconos (24x24, trazo del color del texto, 18 px por defecto).

- **`IconoInicio()`** · _componente React_
  Icono del menu Inicio.

- **`IconoCamion()`** · _componente React_
  Icono del menu Despachar.

- **`IconoViajes()`** · _componente React_
  Icono del menu Viajes.

- **`IconoPlantillas()`** · _componente React_
  Icono del menu Plantillas.

- **`IconoOrdenCarga()`** · _componente React_
  Icono del menu Ordenes de carga: tablero con una hoja y un visto.

- **`IconoClientes()`** · _componente React_
  Icono del menu Clientes.

- **`IconoFlota()`** · _componente React_
  Icono del menu Flota.

- **`IconoConductores()`** · _componente React_
  Icono del menu Conductores.

- **`IconoConfiguracion()`** · _componente React_
  Icono del menu Configuracion.

- **`IconoCampana()`** · _componente React_
  Icono de alertas.

- **`IconoFlecha()`** · _componente React_
  Icono de flecha a la derecha.

- **`IconoContraer()`** · _componente React_
  Icono para contraer el menu lateral.

- **`IconoMenu()`** · _componente React_
  Icono del menu en el celular.

- **`IconoCalendario()`** · _componente React_
  Icono de calendario.

- **`IconoCheck()`** · _componente React_
  Icono de confirmacion.

- **`IconoGrafica()`** · _componente React_
  Icono de grafica.

- **`IconoMapa()`** · _componente React_
  Icono de mapa.

- **`IconoDocumento()`** · _componente React_
  Icono de documento (Cuadro pagos).

- **`IconoUsuarios()`** · _componente React_
  Icono del menu Usuarios.

- **`IconoOjo()`** · _componente React_
  Icono para mostrar la contrasena.

- **`IconoOjoTachado()`** · _componente React_
  Icono para ocultar la contrasena.

- **`IconoCartera()`** · _componente React_
  Icono del menu Cartera (billete).

- **`IconoReloj()`** · _componente React_
  Icono de alertas de seguimiento (reloj).

- **`IconoBomba()`** · _componente React_
  Icono del menu Anticipos (surtidor de combustible).

- **`IconoTransferencia()`** · _componente React_
  Icono del menu Pago a terceros (transferencia: flechas de ida y vuelta).

- **`IconoRecibo()`** · _componente React_
  Icono del menu Gastos (bolsa de compras).

- **`IconoNomina()`** · _componente React_
  Icono del menu Nomina (persona con una moneda: el pago de los empleados).

- **`IconoTorta()`** · _componente React_
  Icono del menu Utilidades (torta: reparto entre socios).

- **`IconoCuentaViaje()`** · _componente React_
  Icono del menu Cuentas vehiculos (hoja de cuenta de viaje con su total).

- **`IconoVolante()`** · _componente React_
  Icono del menu Vehiculos (volante).

- **`IconoLlanta()`** · _componente React_
  Llanta: inventario de llantas y repuestos.

- **`IconoSol()`** · _componente React_
  Sol: pasar a modo claro.

- **`IconoLuna()`** · _componente React_
  Luna: pasar a modo oscuro.

- **`IconoChevron({...})`** · _componente React_
  Flecha pequena de los grupos del menu (abierto: hacia abajo).

### `src/componentes/Indicador.tsx`

- **`Indicador({...})`** · _componente React_
  Tarjeta de indicador (Inicio, Cartera, Anticipos): titulo, valor grande y,
  opcional, un icono, la variacion frente al periodo anterior (con signo y
  flecha, no solo color) y un detalle al lado.

  `dinero` usa la letra de montos; `alerta` pinta el valor en rojo (mismo tamano).
  Los valores numericos cuentan hasta su cifra al aparecer (useContador).

### `src/componentes/LeyendaColores.tsx`

> Leyenda de los colores de las filas de un cuadro (ver
> paginas/cobros/cuadro/colorFilas.ts): un cuadrito de cada color con lo que quiere
> decir en ese cuadro.

- **`LeyendaColores({...})`** · _componente React_
  La leyenda: los colores que usa el cuadro, en orden.

### `src/componentes/LibroConsecutivos.tsx`

> Libro de consecutivos de manifiestos y remesas: una fila por remesa, con
> las columnas de la hoja de control de la empresa. Desde el 31/12/2026 van
> tambien los viajes del Cuadro pagos sin manifiesto (urbanos...) con sus
> datos de carga (municipios, producto, remitente y destinatario), para el
> reporte a la UIAF: pestana "Sin manifiesto" y en el mismo Excel. Clic en
> uno de ellos abre "Datos de carga" para completarlos o corregirlos a mano
> (remitente y destinatario del catalogo de terceros, con su municipio).

- **`estadoFila(f)`** · _función_
  Estado de la fila: el del viaje, salvo que la remesa ya este cumplida.

- **`tonoFila(f)`** · _función_
  Color de la pastilla de estado: gris si anulado, verde si cumplido, y si no
  el tono del estado del viaje.

- **`dia(fecha)`** · _función_
  Dia en hora de Colombia (el servidor guarda en UTC: de noche ya es el dia siguiente).

- **`mesDe(fecha)`** · _función_
  "julio de 2026", para filtrar por mes como las hojas mensuales del Excel.

- **`persona(tipo, nit, nombre)`** · _función_
  Nombre de remitente o destinatario y debajo su NIT o CC.

- **`LibroConsecutivos({...})`** · _componente React_
  Libro de consecutivos de manifiestos y remesas: una fila por remesa, con
  las columnas de la hoja de control que llevaba la empresa. El viaje de
  varias remesas ocupa varias filas (00006193, 00006193B...); el valor del
  manifiesto y el FOPAT van solo en la primera. Clic en una fila abre todo lo
  que se registro al despachar.

- **`etiquetaTercero(t)`** · _función_
  Etiqueta de un tercero en el buscador: nombre, sede o ciudad y NIT.

- **`VentanaCarga({...})`** · _componente React_
  Datos de carga de un viaje sin manifiesto, para completarlos o corregirlos:
  al elegir el remitente o el destinatario del catalogo se ponen su NIT y el
  municipio de cargue o descargue (se pueden cambiar). Lo que se deje vacio
  vuelve a lo que sale de las reglas.

### `src/componentes/LinksViaje.tsx`

> Botones para abrir la remision y la factura de un viaje (links al Drive
> dedicado que se llena a diario; se escriben en el viaje del Cuadro pagos).
> Van en todas las listas de viajes. Sin link, el boton se ve apagado y dice
> que aun no se ha subido. El sistema no guarda los archivos: solo el link.
> Con `cuadroViajeId`, ademas un boton "Cuadro pagos" que abre la ventana del
> viaje (la misma del Cuadro pagos) encima de la pantalla actual: se revisa o
> corrige y al cerrarla se sigue donde se estaba.

- **`lista(l)`** · _función_
  Separa los links (vienen uno o varios separados por espacio).

- **`Boton({...})`** · _componente React_
  Un boton por link (o uno apagado si no hay).

- **`LinksViaje({...})`** · _componente React_
  Botones "Remision" y "Factura" de un viaje (y "Cuadro pagos" si se da su id).

### `src/componentes/ListaMotivos.tsx`

> Motivos de una alerta (por que un viaje o una factura pide atencion), uno
> por renglon con su vineta y aire entre ellos, en el color del texto (no en
> gris pequeno), para que se lean de un vistazo.

- **`ListaMotivos({...})`** · _componente React_
  Lista de motivos; `tono` colorea la vineta como la pastilla de la alerta.

### `src/componentes/MapaGps.tsx`

> Mapa (Leaflet) con la posicion REAL de los carros segun Satrack.
>
> - Icono: lejos, la flecha de rumbo (color del estado, anillo violeta de
>   SOFI); de cerca (zoom >= ZOOM_ETIQUETA), la etiqueta con la placa. Ver
>   reglasGps.ts. Tarjeta del carro al pasar el mouse; clic = elegirlo.
> - Nuestros sitios (remitentes y destinatarios con coordenadas) como
>   cuadritos violeta con su nombre, desde ZOOM_SITIOS.
> - El recorrido de un carro (si se da): la linea en azul y sus detenciones
>   de DETENCION_MAPA_S o mas (naranja con el motor prendido, gris apagado);
>   al llegar uno nuevo, el mapa lo encuadra. El tramo elegido se resalta (en
>   verde si iba en movimiento) y se encuadra. foco centra un punto.
> - Boton Mapa / Satelite (imagenes de Esri con los nombres de lugares encima).
>
> Encuadra los carros solo cuando cambia cuales se muestran (no en cada
> actualizacion, para no mover el mapa mientras alguien lo mira). Al elegir
> un carro desde afuera (seleccionada), lo centra.

- **`marcaDetencion(t, elegida)`** · _función_
  Marcador de una detencion del recorrido.

- **`escapar(t)`** · _función_
  Escapa texto para la tarjeta del sitio.

- **`MapaGps({...})`** · _componente React_
  El mapa con los carros dados; seleccionada resalta y centra uno; sitios = nuestros lugares con nombre.

### `src/componentes/MapaSeguimiento.tsx`

> Mapa (Leaflet) con la posicion ESTIMADA de los vehiculos en camino: en
> linea recta entre cargue y descargue segun el tiempo entre las citas.

- **`escapar(t)`** · _función_
  Escapa texto para meterlo en el HTML de la tarjeta de Leaflet.

- **`tarjetaCarro(p)`** · _función_
  Tarjeta del carro (al pasar el mouse): placa, ruta, cliente, conductor y una
  barra con el avance entre la cita de cargue y la de descargue. Sin los datos
  opcionales queda la placa y el detalle.

- **`coordenadaValida(lat, lon)`** · _función_
  Colombia continental, aproximado: descarta coordenadas de relleno (999...).

- **`MapaSeguimiento({...})`** · _componente React_
  Mapa con los vehiculos en camino.

  El sistema no recibe GPS: la posicion es ESTIMADA, en linea recta entre el
  sitio de cargue y el de descargue, segun el tiempo transcurrido entre las
  dos citas. Sirve para ver de un vistazo que viaje va por donde; la posicion
  real la tiene la empresa de monitoreo.

  Leaflet maneja el mapa por su cuenta (no es un componente de React): se crea
  una sola vez en un useEffect y en otro se redibujan los puntos cuando
  cambian. El cleanup destruye el mapa al salir de la pantalla.

### `src/componentes/MenuMas.tsx`

> Menu "Más": agrupa las acciones que se usan poco para que la barra no se
> llene de botones. Se abre con clic; un clic afuera, Escape o elegir una
> opcion lo cierran. La lista va directo en la pagina (ver flotante.ts): asi
> no la recorta la tabla cuando tiene pocas filas.

- **`MenuMas({...})`** · _componente React_
  Boton con su lista desplegable.

### `src/componentes/MiniTabla.tsx`

> Lista de varios registros dentro de una celda o un detalle (los viajes de
> un abono, las causaciones de un gasto...) como una tabla pequena: con
> encabezado, una linea por registro separada de la siguiente, letra legible
> y los valores alineados a la derecha. Reemplaza los renglones grises pegados
> ("Remesa 123 · SZP-339 · CLIENTE (16/10/2026) · 2.200.000") que eran dificiles
> de leer. Con muchos registros muestra los primeros y un boton para ver todos.

- **`MiniTabla({...})`** · _componente React_
  Tabla pequena; con mas de `visibles` filas muestra esas y "Ver los N ..." para desplegar el resto.

### `src/componentes/Modal.tsx`

> Ventana modal comun: se cierra con la X o Escape (no con clic fuera), se
> puede maximizar o cambiar de tamano, y puede mostrar pasos de un asistente.

- **`Modal({...})`** · _componente React_
  Ventana modal. Equivale a modal.component de Angular y reutiliza sus mismas
  clases de CSS (.modal-overlay, .modal-card, .stepper-header).

  `pasos` dibuja el indicador del asistente cuando la ventana tiene varios
  pasos; si se omite, la ventana es simple.

  Solo se cierra con la X o con Escape: un clic fuera no la cierra, para no
  perder lo escrito. Se puede maximizar con el boton de la cabecera o cambiar
  de tamano arrastrando la esquina inferior derecha.

### `src/componentes/PantallaAcceso.tsx`

> Marco de las pantallas sin sesion: tarjeta con logo y formulario a la
> izquierda y video (de dia o de noche) a la derecha.

- **`conVideo()`** · _función_
  Si se muestra el video: solo en pantallas anchas (en el celular la mitad de
  la foto se oculta y asi no se gastan datos) y si el computador no pide
  reducir el movimiento.

- **`PantallaAcceso({...})`** · _componente React_
  Marco de las pantallas sin sesion (login, recuperar contrasena y el cambio
  obligatorio de la clave temporal).

  Una tarjeta centrada sobre una imagen del video (desenfocada, con degradado), partida en dos: a la izquierda
  el logo de SOFI y el formulario que llegue como `children`; a la derecha un
  video de un vehiculo en carretera, con el nombre del sistema encima.

  Siempre va en modo automatico: claro de dia y oscuro de noche (a las 5 a.m.
  y a las 5 p.m., ver modoPantalla.ts). Con el modo cambian el logo y el video
  (solo se descarga el que toca). Mientras carga se ve su primera imagen.

  En pantallas angostas la mitad del video se oculta y queda solo el formulario.

### `src/componentes/PreopConductor.tsx`

> Preoperacional del conductor de un viaje: la oficina le manda por WhatsApp
> el enlace para que haga la revision del vehiculo en el celular (ver
> backend/src/preopConductor.ts). Hasta que lo llene, el manifiesto no se
> entrega (lo dice `alCambiarBloqueo` a los documentos del viaje).
>
> "Llenar en la oficina" abre el formulario completo, para cuando el
> conductor no puede (la pagina del conductor no lo menciona).

- **`PreopConductor({...})`** · _componente React_
  Fila "Preoperacional del conductor". No se muestra si el viaje no lo necesita y no tiene.

- **`MandarPreop({...})`** · _componente React_
  Ventana para mandar el enlace: solo el celular del conductor.

### `src/componentes/ReintentarViaje.tsx`

> Ventana para retomar un viaje fallido: explica el error, muestra que
> remesas ya estan en el RNDC y deja corregir los datos del manifiesto.

- **`esReintentable(v)`** · _función_
  true si el viaje quedo en un estado de error desde el que se puede reintentar.

- **`correccionDe(v)`** · _función_
  Valores iniciales del formulario de correccion: los datos actuales del manifiesto.

- **`ReintentarViaje({...})`** · _componente React_
  Ventana para retomar un viaje que quedo a medias.

  Muestra el error, que remesas ya estan en el RNDC y deja corregir los datos
  del manifiesto. Lo que se corrija en el Catalogo (por ejemplo el titular del
  vehiculo) tambien se toma: el backend relee todo al reintentar.

### `src/componentes/Seccion.tsx`

- **`Seccion({...})`** · _componente React_
  Bloque con titulo (y, opcional, algo al lado del titulo) dentro de un detalle.

### `src/componentes/Shell.tsx`

> Marco de la aplicacion con sesion: menu lateral, barra superior (alertas,
> usuario) y el contenido de la pantalla actual.

- **`leerPlegados()`** · _función_
  Grupos del menu que el usuario dejo plegados. Solo es comodidad: si falla, se ignora.

- **`usarShell()`** · _función_
  Las paginas leen el contexto del marco con este gancho. Es el mecanismo de
  React Router para pasar datos del layout a las rutas hijas sin props: el
  Shell lo entrega en <Outlet context={...}> y la pagina lo recibe aqui.

- **`leerContraido()`** · _función_
  Preferencia del menu contraido. Solo es comodidad: si falla, se ignora.

- **`saludoDeLaHora(hora)`** · _función_
  Saludo segun la hora: "Buenos dias" hasta las 12, "Buenas tardes" hasta las 7 de la noche.

- **`primerNombre(nombre)`** · _función_
  "MARIA fernanda lopez" -> "Maria" (el primer nombre, para el saludo).

- **`Shell()`** · _componente React_
  Marco de la aplicacion, siguiendo el template de docs/template de ejemplo.png:
  menu lateral claro con iconos, la empresa abajo y el boton para contraerlo;
  barra superior con el titulo, "+" (nuevo despacho), la campana de alertas y
  el avatar.

  Las alertas de documentos se cargan aqui una sola vez: la campana se ve en
  todas las pantallas y el Inicio reutiliza los mismos datos.

### `src/componentes/TablaDatos.tsx`

- **`esTodas(id)`** · _función_
  La pestana "Todos"/"Todas" (sin filtrar), si la tabla la tiene.

- **`usarFilasPorPagina()`** · _función_
  Filas por pagina que eligio el usuario (la misma para todas las tablas). Es
  solo comodidad del navegador: si no se puede leer, 15.

- **`texto(v)`** · _función_
  Valor de una celda como texto (null y undefined -> "").

- **`sinTildes(s)`** · _función_
  Texto sin tildes y en minuscula, para buscar sin importar acentos ni mayusculas.

- **`contieneBusqueda(texto, q)`** · _función_
  true si el texto contiene lo buscado (ya pasado por sinTildes). Tambien sin
  guiones de ningun lado: "SPS-199" encuentra "SPS199" y al reves.

- **`esEsencial(c, i, fijas)`** · _función_
  Columna que nunca se oculta sola (ver Columna.prioridad).

- **`ordenParaOcultar(columnas, fijas)`** · _función_
  Orden en que se ocultan las columnas cuando la tabla no cabe: primero la de mayor prioridad (sin darla, la de mas a la derecha).

- **`sumaColumna(filas, c)`** · _función_
  Suma de una columna en las filas dadas (solo valores numericos).

- **`formatoTotal(n, tipo)`** · _función_
  Total con formato: "$1.234.567" (pesos) o "1.234,5" (numero).

- **`usarDensidad()`** · _función_
  Altura de las filas que eligio el usuario (la misma para todas las tablas). Solo comodidad del navegador.

- **`usarColumnasOcultas(clave)`** · _función_
  Columnas que el usuario oculto en esta tabla (se recuerdan en el navegador, por tabla).

- **`esComputador()`** · _función_
  true en el computador (en el celular las filas son tarjetas: ahi no se oculta nada).

- **`TablaDatos({...})`** · _componente React_
  Tabla de listados con pestanas, busqueda, filtros, orden, exportacion y paginas.

  Como funciona (en este orden, con useMemo para no recalcular de mas):
  1. Pestanas: filtra por la pestana activa y cuenta las filas de cada una.
  2. Busqueda: compara el texto sin tildes contra el 'valor' de cada columna.
  3. Filtros: un desplegable por columna 'filtrable' con sus valores reales.
  4. Orden: clic en el encabezado (ascendente, descendente, sin orden).
  5. Paginas de 15 filas (o las que se elijan en "Filas por pagina"); al
     cambiar busqueda, filtros u orden vuelve a la primera.
  La tabla no tiene scroll vertical propio: crece con la pagina (una sola
  barra). Los textos largos se cortan con "..." y se leen completos al pasar
  el mouse (title con el valor de la columna).
  6. Cabe en el ancho: si no, se ocultan solas las columnas menos importantes
     (ver ordenParaOcultar; el estado, los documentos y los botones nunca) y
     se ven en el panel de la fila (clic en la fila, o el boton "..." si la
     fila ya abre otra cosa). "Columnas" deja elegir que ver (se recuerda).
  7. El encabezado queda fijo arriba y la barra de abajo (paginas, totales de
     las columnas que suman, Comoda / Compacta) fija abajo, al desplazar.
  8. Los filtros puestos se ven encima de la tabla, cada uno con su X.
  Exportar descarga un Excel organizado (ver excelTabla.ts: encabezado azul,
  pesos, fechas y totales) con todo lo filtrado, no solo la pagina visible.

- **`PanelFila({...})`** · _componente React_
  Panel de la derecha con la fila completa: todas las columnas (tambien las
  que no caben en la tabla), cada una con su titulo y como se pinta en la
  tabla (pastillas, links de remision y factura, botones).

- **`Paginacion({...})`** · _componente React_
  Pie de la tabla: "Filas por pagina", "1-15 de 312" y los botones de pagina
  (primera, anterior, numeros, siguiente, ultima). Tambien la usan tablas que
  no son TablaDatos.

- **`Pastilla({...})`** · _componente React_
  Pastilla de estado con punto de color (ver GUIA-UI.md, "Estados").

- **`BuscadorLupa({...})`** · _componente React_
  Buscador que no ocupa espacio mientras no se usa: se ve la lupa y al hacerle
  clic se abre el campo; vacio y sin foco, se vuelve a cerrar. Lo usan
  TablaDatos y las tablas que no son TablaDatos (catalogo).

- **`IconoBuscar()`** · _componente React_
  Icono del boton Buscar (lupa).

- **`IconoFiltro()`** · _componente React_
  Icono del boton Filtros.

- **`IconoColumnas()`** · _componente React_
  Icono del boton Columnas.

- **`IconoExportar()`** · _componente React_
  Icono del boton Exportar.

### `src/componentes/TrayectoGps.tsx`

> Recorrido de un vehiculo, como lo muestra Satrack: arriba los totales
> (primer encendido, km, velocidad maxima y el tiempo en movimiento, detenido
> con el motor prendido y apagado) y abajo el detalle por tramos (en
> movimiento, detenido en ralenti, apagado) con su lapso exacto, duracion,
> km y velocidad maxima. Tocar un tramo lo resalta en el mapa (alElegir); el
> recorrido lo dibuja el mapa de quien lo usa (alCargar).
>
> Los carros con historial en Satrack traen todos sus eventos (unos cada 2
> minutos); los demas, lo que SOFI guarda cada 5 minutos (las horas son
> aproximadas). Se pide solo al abrirlo, al cambiar el rango o con el boton
> de actualizar: no se refresca solo.

- **`inicioDia(dia)`** · _función_
  Inicio de un dia de Colombia (UTC-5, sin horario de verano).

- **`rangoDe(dia, horas)`** · _función_
  El rango pedido: un dia (hasta ahora si es hoy) o las ultimas horas.

- **`claveTramo(t)`** · _función_
  Clave de un tramo (su inicio y tipo son unicos en el recorrido).

- **`TrayectoGps({...})`** · _componente React_
  El recorrido con sus totales y tramos; alCargar recibe el recorrido para el mapa y alElegir el tramo tocado.

### `src/componentes/UbicacionGps.tsx`

> Ubicacion de un vehiculo segun Satrack, con "Actualizar ahora".
>
> - compacta: una linea (para el despacho): donde esta, estado y hace cuanto.
> - con mapa: el mapa pequeno, los datos y el recorrido (para el perfil del
>   vehiculo).
> - lateral: al lado del formulario al planillar: el mapa centrado en el
>   carro, donde esta y cuanto lleva ahi, y su recorrido de las ultimas 24 h,
>   para ver a que hora arranco y escribir las citas a mano. Sin GPS no
>   muestra nada (el formulario usa todo el ancho).
>
> "Actualizar ahora" pide esa placa a Satrack; el servidor deja maximo una
> consulta cada 30 segundos por placa (si varios oprimen, va una sola). Si
> el vehiculo no tiene GPS de Satrack (o es un tercero sin viaje en curso),
> no muestra nada en compacta y un aviso con mapa.

- **`UbicacionGps({...})`** · _componente React_
  La ubicacion del vehiculo: compacta (una linea), con mapa o al lado del formulario (lateral).

### `src/componentes/clicFuera.ts`

> Clics que no deben cerrar una lista abierta: los que caen en una barra de
> desplazamiento (la de la pagina o la de una ventana). Quien no tiene rueda
> en el raton arrastra esa barra para bajar y ver la lista; si eso la cerrara,
> no podria llegar a las opciones de abajo.

- **`esClicEnBarra(e)`** · _función_
  true si el clic cayo en la barra de desplazamiento de la pagina o de un elemento con scroll.

### `src/componentes/excelConsecutivos.ts`

> Excel del libro de consecutivos de manifiestos y remesas, como
> docs/Ejemplo consecutivos Manifiestos & Remesas.xlsx: una hoja por mes
> ("JULIO 2026"), una fila por remesa y encabezado en negrita con filtro. Junto
> a la empresa va su NIT, y el valor es el de la factura (lo que se le cobra
> al cliente); el FOPAT sigue siendo el del manifiesto (valor del manifiesto x 0,1 %).
>
> filaExcel no depende de exceljs y se prueba aparte (excelConsecutivos.test.ts);
> exceljs se carga solo al descargar.

- **`partes(fecha)`** · _función_
  Partes de una fecha en hora de Colombia (el servidor guarda en UTC).

- **`hojaDelMes(fecha)`** · _función_
  "JULIO 2026": nombre de la hoja del mes (como en el ejemplo).

- **`tipoId(t)`** · _función_
  "(31) NIT" o "(13) Cedula de ciudadania", como en el ejemplo.

- **`codigoMunicipio(c)`** · _función_
  Codigo DANE del municipio como numero (el RNDC lo da con tres ceros al final: 25754000 -> 25754).

- **`estado(f)`** · _función_
  Estado como en el ejemplo (CUMPLIDO, ANULADO...).

- **`empresa(f)`** · _función_
  Empresa como en el ejemplo: Cartones America con sus toneladas ("CORAME 33,298").

- **`nit(n)`** · _función_
  NIT como numero si son solo digitos (como en el ejemplo).

- **`filaExcel(f)`** · _función_
  Valores de una fila del Excel.

- **`descargarConsecutivos(filas, nombreArchivo)`** · _función_
  Arma y descarga el Excel: una hoja por mes (del mas reciente al mas viejo, como el ejemplo).

### `src/componentes/excelReporte.ts`

> Excel de un reporte (estado de cuenta, totales por mes...): una hoja por
> tabla, con titulo, periodo, encabezados en azul, valores con su formato
> (pesos, fechas) y fila de totales. Es generico: lo usan los reportes de
> cualquier cuadro. exceljs se carga solo al descargar.

- **`fechaExcel(f)`** · _función_
  "2026-10-05" -> Date a mediodia local (que Excel no lo corra de dia).

- **`descargarReporte(d, nombreArchivo)`** · _función_
  Arma y descarga el Excel del reporte.

### `src/componentes/excelTabla.ts`

> Excel de cualquier tabla del sistema (el boton "Exportar" de TablaDatos),
> con el mismo estilo que el de Rentabilidad: encabezado azul con filtro y
> congelado, pesos con separador de miles, fechas como fecha de Excel y una
> fila de totales en las columnas de numeros.
>
> columnaExcel y tipoDe no dependen de exceljs y se prueban aparte
> (excelTabla.test.ts); exceljs se carga solo al descargar.

- **`tipoDe(c)`** · _función_
  Tipo de una columna por sus valores: numeros -> pesos si son enteros y la
  columna va a la derecha (montos), si no numero; "2026-10-05" -> fecha; lo
  demas, texto. Las vacias no cuentan.

- **`fechaExcel(f)`** · _función_
  "2026-10-05" (o con hora) -> Date a mediodia local, para que Excel no la corra de dia.

- **`valorCelda(v, tipo)`** · _función_
  Valor de una celda segun el tipo de su columna.

- **`letra(n)`** · _función_
  Letra de la columna n (1 = A, 27 = AA).

- **`descargarTabla(columnas, nombreHoja, nombreArchivo)`** · _función_
  Arma y descarga el Excel: una hoja con las filas que se pasan (las que estan en pantalla con los filtros).

- **`nombreHoja(n)`** · _función_
  Nombre valido de hoja de Excel (sin caracteres prohibidos, 31 letras).

- **`descargarLibro(hojas, nombreArchivo)`** · _función_
  Arma y descarga un Excel de varias hojas (tablas con el estilo de descargarTabla u hojas armadas a mano).

- **`agregarHoja(libro, columnas, titulo)`** · _función_
  Agrega al libro una hoja con las columnas (encabezado, filas y totales).

### `src/componentes/flotante.ts`

> Listas y menus que se abren desde un boton de una tabla (Columnas, Filtros,
> Mas) van directo en la pagina (createPortal a document.body), no dentro de
> la tabla: el panel de la tabla recorta lo que se sale (overflow: clip) y,
> con una sola fila, el menu quedaba cortado. Este gancho los pone pegados a
> su boton, con posicion fija en la ventana, y los sigue al desplazar.

- **`posicionFlotante(r, ventana, alinear, separacion, anchoMinimo)`** · _función_
  Donde va el menu: debajo del boton, alineado a su borde derecho (o al
  izquierdo si se pide o si a la izquierda no cabe), y con alto maximo hasta
  el fondo de la ventana (lo demas se desplaza dentro del menu).

- **`usePosicionFlotante(ancla, abierto, alinear)`** · _función_
  La posicion del menu mientras esta abierto; se recalcula al desplazar o cambiar el tamano de la ventana.

### `src/componentes/mesDeFecha.ts`

> Mes ("2026-11") de una fecha, para el filtro "Mes" de las tablas. Acepta
> "2026-11-05" o una fecha con hora ("2026-11-01T03:00:00.000Z"), que se pasa
> a hora de Colombia (asi un viaje de la noche del 31 no cae en el mes
> siguiente). Lo que no es fecha da "".

- **`mesDeFecha(v)`** · _función_
  Mes ("2026-11") de una fecha, para el filtro "Mes" de las tablas. Acepta
  "2026-11-05" o una fecha con hora ("2026-11-01T03:00:00.000Z"), que se pasa
  a hora de Colombia (asi un viaje de la noche del 31 no cae en el mes
  siguiente). Lo que no es fecha da "".

### `src/componentes/periodos.ts`

> Periodos rapidos de los reportes (como en los programas contables): ultimos
> dos meses, este mes, el mes anterior, esta quincena y este año. Trabajan con
> fechas "AAAA-MM-DD" sin pasar por la zona horaria.

- **`ultimoDia(anio, mes)`** · _función_
  Ultimo dia de un mes (mes de 1 a 12).

- **`dos(n)`** · _función_
  5 -> "05".

- **`fecha(a, m, d)`** · _función_
  Año, mes y dia -> "AAAA-MM-DD".

- **`periodosRapidos(hoy)`** · _función_
  Los periodos rapidos a partir de hoy ("AAAA-MM-DD").

### `src/componentes/reglasGps.ts`

> Reglas del GPS en la pantalla (sin React ni Leaflet: se prueban aparte):
> color y nombre de cada estado, "hace cuanto", filtros del mapa y la
> tarjeta del carro al pasar el mouse.

- **`haceCuanto(iso, ahora)`** · _función_
  "hace 5 min", "hace 2 h 10 min", "hace 3 dias" (vacio sin fecha).

- **`tiempoQuieto(min)`** · _función_
  Minutos en el mismo sitio en texto ("45 min", "3 h 20 min"); vacio si se esta moviendo.

- **`horaGps(iso)`** · _función_
  Fecha y hora de Colombia corta: "18/12 13:24".

- **`soloHora(iso)`** · _función_
  Solo la hora de Colombia: "13:24".

- **`textoArranque(p)`** · _función_
  Cuando arranco: "Arranco entre 18/12 13:01 y 13:24", "Arranco a las 18/12 13:24" o "Sigue ahi".

- **`duracionGps(segundos)`** · _función_
  Duracion como en Satrack: "2h 17min 50s", "52min 28s", "40s".

- **`horaSegGps(iso)`** · _función_
  Hora de Colombia con segundos: "10:02:56 a. m.".

- **`fechaGps(iso)`** · _función_
  Fecha de Colombia: "21/12/2026".

- **`lapsoTramo(t)`** · _función_
  El lapso de un tramo: "21/12/2026 - 10:01:04 a. m. a 10:02:56 a. m." (con la otra fecha si cambia de dia).

- **`lugarParada(p)`** · _función_
  Donde fue la parada: nuestro sitio cercano o la direccion y ciudad.

- **`filtrarGps(unidades, filtro)`** · _función_
  Los carros que deja ver el filtro.

- **`placaConGuion(p)`** · _función_
  Placa con guion para mostrar ("XJB207" -> "XJB-207").

- **`escapar(t)`** · _función_
  Escapa texto para el HTML de la tarjeta de Leaflet.

- **`textoCerca(u)`** · _función_
  "En Planta A (cargue)" o "A 300 m de Bodega B"; vacio si no esta cerca de ninguno de nuestros sitios.

- **`lugarGps(u)`** · _función_
  Donde esta, en una linea: "Viterbo, Caldas · Aut Conexion Pacifico 3".

- **`iconoFlecha(u, elegida)`** · _función_
  Icono A, la flecha de rumbo: circulo del color del estado con anillo
  violeta de SOFI; flecha hacia donde va si se mueve, punto blanco si no.

- **`iconoEtiqueta(u, elegida)`** · _función_
  Icono C, la etiqueta con la placa: punto de estado con flecha pequena de rumbo y la placa.

- **`tarjetaGps(u, ahora)`** · _función_
  Tarjeta del carro al pasar el mouse por el mapa (HTML para Leaflet).

### `src/formato.ts`

> Formato para mostrar: pesos, fechas, meses y placas. Lo usa toda la
> aplicacion (antes habia copias en varias pantallas); todo en hora de
> Colombia.

- **`aInputLocal(fecha)`** · _función_
  Formato que entiende <input type="datetime-local">: YYYY-MM-DDTHH:mm.
  Se arma con los componentes locales y no con toISOString(), que convierte a
  UTC y en Colombia adelantaria el reloj cinco horas.

- **`moneda(valor)`** · _función_
  Valor en pesos con punto de miles (4.019.761); "-" sin valor.

- **`fechaHora(valor)`** · _función_
  Fecha para mostrar, en hora de Colombia.

  Se fija la zona a proposito: el backend guarda y entrega en UTC, y dejar que
  el navegador use la suya haria que un cargue de madrugada se viera con otra
  fecha segun donde este el equipo.

- **`fechaCorta(valor)`** · _función_
  Para columnas DATE (vencimientos de SOAT, tecnomecanica, licencia...).

  El backend las entrega como medianoche UTC ("2029-04-06T00:00:00.000Z").
  soloFecha las pasa a hora de Bogota y quedaban UN DIA ANTES (05/04/2029).
  Aqui se lee el dia tal cual, sin zona horaria.

- **`hoyColombia()`** · _función_
  Hoy en Colombia como "AAAA-MM-DD", para comparar contra columnas DATE.

- **`soloFecha(valor)`** · _función_
  Solo la fecha (DD/MM/AAAA) de un instante, en hora de Colombia; "-" sin valor.

- **`nombreMes(mes)`** · _función_
  "2026-11" -> "Noviembre de 2026".

- **`mesAnterior(mes)`** · _función_
  El mes anterior a "AAAA-MM": "2026-01" -> "2025-12".

- **`mesSiguiente(mes)`** · _función_
  El mes siguiente a "AAAA-MM": "2026-12" -> "2027-01".

- **`placaConGuion(placa)`** · _función_
  "SZP339" -> "SZP-339" (como va en la nota y en el cuadro).

### `src/ganchos/useContador.ts`

> Cifra que "cuenta" hasta su valor al aparecer o al cambiar (Inicio y
> tarjetas de indicadores).

- **`sinMovimiento()`** · _función_
  Si el computador pide reducir el movimiento (o no hay matchMedia, como en las pruebas).

- **`useContador(valor, ms)`** · _función_
  Devuelve el numero que se muestra mientras sube (o baja) desde el valor
  anterior hasta `valor` en `ms` milisegundos, frenando al final. Sin
  animacion si se pide reducir el movimiento. Los decimales se redondean
  como el valor final (enteros si el valor es entero).

### `src/ganchos/useDatos.ts`

> Gancho para cargar datos de la API con estados de carga, error y recarga.

- **`useDatos(cargar, dependencias)`** · _función_
  Carga datos de la API y expone los tres estados que toda pantalla necesita:
  cargando, error y datos.

  En Angular esto se resolvia con `subscribe()` dentro de `ngOnInit`. Aqui se
  encapsula para no repetir el mismo `useState` triple en cada pantalla.

  `recargar` sirve despues de guardar algo: vuelve a pedir sin recargar la
  pagina.

  Ojo con `dependencias`: es el arreglo que decide cuando se vuelve a pedir,
  igual que en useEffect. Si la funcion usa una variable que cambia (el id de
  un vehiculo, por ejemplo), esa variable tiene que estar aqui.

### `src/ganchos/useMunicipios.ts`

> Gancho con los municipios DIVIPOLA para buscar por nombre.

- **`useMunicipios(terceros)`** · _función_
  Municipios para elegir y mostrar la ruta de una plantilla.

  La fuente principal es el catalogo DIVIPOLA del backend. Si todavia no se
  importo (tabla vacia), se arma una lista con los municipios de los terceros
  que ya se conocen, para que el despachador pueda buscar por nombre igual.

  `useMemo` evita recalcular la lista en cada render: solo se rehace cuando
  cambia el catalogo o la lista de terceros. Sin el, cada tecla escrita en
  cualquier campo del formulario volveria a recorrer cientos de terceros.

### `src/ganchos/useSesion.tsx`

> Sesion del usuario: proveedor de contexto y gancho para leerla. Vuelve al
> login cuando el backend avisa que la sesion vencio.

- **`ProveedorSesion({...})`** · _componente React_
  Guarda quien esta conectado y lo comparte con toda la aplicacion.

  Es un Context de React: un valor que cualquier componente de adentro puede
  leer con useSesion(), sin pasarlo de mano en mano por props. Al montarse
  pregunta al backend "quien soy" (la cookie la manda el navegador solo); y
  escucha el evento de sesion vencida que dispara el cliente de la API ante
  un 401, para volver al login sin importar en que pantalla se estaba.

- **`useSesion()`** · _función_
  Sesion actual (estado, usuario, entrar, salir). Debe usarse dentro de <ProveedorSesion>.

### `src/modoPantalla.ts`

> Modo de la pantalla: claro u oscuro (tema.css define los colores de cada uno
> sobre el atributo data-tema de <html>).
>
> Por defecto es AUTOMATICO segun la hora de Colombia: de dia (5:00 a.m. a
> 4:59 p.m.) claro y de noche (5:00 p.m. a 4:59 a.m.) oscuro. El cambio pasa
> solo, aunque la aplicacion este abierta. El login siempre va en automatico.
>
> Cada usuario puede fijar uno con el boton sol/luna (o volver a automatico
> desde su menu): se guarda en su usuario (PUT /auth/preferencias) y lo sigue
> a cualquier computador. El navegador recuerda la ultima eleccion para pintar
> bien desde el primer instante (index.html usa la misma clave y la misma regla).

- **`temaValido(t)`** · _función_
  El texto si es un modo fijo valido; si no, null.

- **`preferenciaValida(p)`** · _función_
  La preferencia guardada; cualquier otra cosa (o nada) es automatico.

- **`otroTema(t)`** · _función_
  El otro modo (lo que hace el boton sol/luna).

- **`horaColombia(fecha)`** · _función_
  Hora (0 a 23) en Colombia, sin importar la zona del computador.

- **`temaPorHora(fecha)`** · _función_
  El modo que toca a esa hora: claro de 5 a.m. a 5 p.m., oscuro el resto.

- **`temaDe(p, fecha)`** · _función_
  El modo que se ve con una preferencia, en ese momento.

- **`preferenciaActual()`** · _función_
  Lo que eligio el usuario (o automatico).

- **`temaActual()`** · _función_
  El modo que se ve ahora.

- **`aplicarPreferencia(p)`** · _función_
  Pinta la aplicacion con esa preferencia y la recuerda en este navegador.

- **`pintarAutomatico()`** · _función_
  Pinta en automatico (por la hora) SIN cambiar lo que recuerda el navegador:
  lo usa el login, que siempre va con el dia y la noche.

- **`vigilarHora()`** · _función_
  En automatico, revisa la hora cada minuto: a las 5 cambia solo.

- **`useTema()`** · _función_
  El modo que se ve y la preferencia; se vuelve a pintar cuando cambian (o cuando llega la hora).

### `src/paginas/Login.tsx`

> Pantalla de inicio de sesion y recuperacion de contrasena por codigo al correo.

- **`Login()`** · _componente React_
  Pantalla de inicio de sesion: email y contrasena.

  Es un <form> de verdad (no botones sueltos): asi Enter envia, el navegador
  ofrece guardar la contrasena y los gestores de claves la reconocen.

- **`CampoClave({...})`** · _componente React_
  Campo de contrasena con el boton del ojo para verla. El boton solo cambia el
  `type` del input entre "password" y "text"; el valor es el mismo.

- **`Recuperar({...})`** · _componente React_
  Recuperar la contraseña en dos pasos: pedir un codigo al correo y luego,
  con ese codigo, crear la contraseña nueva.

### `src/paginas/admin/ControlInterno.tsx`

> Control interno (solo acceso total): que se cambio en SOFI, quien y cuando.
>
> - Bitacora: cada creacion, cambio y borrado de lo sensible (viajes del
>   cuadro, anticipos, bomba, cartera, notas credito, gastos, nomina,
>   prestamos, socios, repartos, usuarios, vehiculos...), con el valor de antes
>   y el de despues, quien lo hizo y desde que pantalla. Se filtra por fecha,
>   por que, por usuario y por accion, y se descarga en Excel.
> - Papelera: lo borrado, con todos sus datos. Lo simple (notas, anticipos
>   del cliente, notas credito, pagos a socios, fletes conductor,
>   participaciones) se puede restaurar; lo demas se borro con otros datos
>   relacionados y queda para consultarlo.
> Lo guarda la base (triggers), asi que tambien queda lo que hacen las
> importaciones y los procesos automaticos ("Sistema").

- **`haceDias(n)`** · _función_
  Fecha "AAAA-MM-DD" de hace n dias.

- **`ControlInterno()`** · _componente React_
  Pantalla de Control interno.

### `src/paginas/admin/Usuarios.tsx`

> Pantalla Usuarios (solo el rol total): crear usuarios con su rol,
> cambiarles el nombre o el rol, activarlos o desactivarlos y restablecer su
> clave (temporal, por correo o en pantalla).

- **`Usuarios()`** · _componente React_
  Administracion de usuarios y sus roles: TOTAL (todo), ADMINISTRATIVO (lo
  operativo sin cuentas de vehiculos) y MYC (RNDC y las cuentas de sus
  vehiculos). Siempre queda al menos un usuario con acceso total.

  Las contrasenas temporales las genera el servidor y se muestran UNA sola
  vez: hay que copiarlas y entregarlas al usuario, que debera cambiarla en su
  primer ingreso.

- **`NuevoUsuario({...})`** · _componente React_
  Ventana para crear un usuario con correo y nombre. Al crearlo devuelve como
  se entrego la clave temporal (por correo o en pantalla).

- **`CambiarNombre({...})`** · _componente React_
  Ventana para cambiar el nombre de un usuario (el propio o el de otro).

- **`ClaveTemporal({...})`** · _componente React_
  Muestra UNA vez la clave temporal cuando no se envio por correo (con el
  motivo, si lo hay), para dictarla o copiarla.

### `src/paginas/catalogos/Catalogo.tsx`

> Pantallas de catalogo: Flota (vehiculos, remolques, monitoreo),
> Conductores, Clientes (terceros) y Configuracion (parametros de la
> empresa). Listas con su estado de documentos y formularios de crear/editar.

- **`tituloRegistro(p, m)`** · _función_
  "Vehiculo SKN250", "Conductor PEDRO PEREZ"... para los avisos del registro.

- **`Catalogo({...})`** · _componente React_
  El catalogo se usa desde varias entradas del menu (Flota, Conductores,
  Clientes, Configuracion): cada una muestra solo sus pestanas. Sin la prop,
  se ven todas.

- **`Tabla({...})`** · _componente React_
  Tabla simple del catalogo con paginas de 15 (o las elegidas): muestra
  "Cargando" o el error mientras corresponde, y vuelve a la primera pagina
  cuando cambia la lista. Cabe en el ancho como TablaDatos: si no cabe, se
  ocultan columnas desde la derecha (nunca la primera, Estado ni RNDC); al
  hacer clic en la fila se ve todo en el formulario.

- **`EstadoRndc({...})`** · _componente React_
  Estado del registro en el RNDC: registrado (con radicado), rechazado (con el
  mensaje en el titulo) o sin registrar desde la aplicacion. `detallado`
  muestra el mensaje completo (en la ventana de edicion).

- **`EstadoRegistro({...})`** · _componente React_
  Insignia del registro: Inactivo, Al dia o Revisar (documento vencido).

- **`Vencimiento({...})`** · _componente React_
  Fecha de vencimiento, en rojo si ya paso.

- **`PanelEmpresa()`** · _componente React_
  Parametros de la empresa: poliza, FOPAT y tarifa de retefuente, y los
  documentos con vencimiento de las dos empresas (DocumentosEmpresas).
  Es una sola fila, no una lista, asi que se edita en linea.

- **`aModelo(registro)`** · _función_
  Copia del registro lista para el formulario.

- **`soloCambios(original, actual)`** · _función_
  Solo lo que cambio respecto al original. Mandar el registro completo
  revalidaria campos que nadie toco (por ejemplo una configuracion vieja) y
  haria fallar una edicion que no tenia nada que ver.

- **`coincide(texto, ...campos)`** · _función_
  Busca el texto en cualquiera de los campos (sin distinguir mayusculas).

- **`titularEsEmpresa(v, nitEmpresa)`** · _función_
  Misma regla que mismaIdentificacion() del backend: iguales, o distintos solo
  por el digito de verificacion al final.

- **`configuracionValida(c)`** · _función_
  true si la configuracion del vehiculo es una de las que acepta SICETAC.

- **`vigente(fecha)`** · _función_
  Vigente si no tiene fecha o si vence hoy o despues (comparando el dia, no la hora).

- **`kg(valor)`** · _función_
  Kilos con punto de miles y "kg"; "-" sin valor.

- **`iniciales(nombre)`** · _función_
  Iniciales de las dos primeras palabras de un nombre (para el avatar).

- **`textoNuevo(p)`** · _función_
  Texto del boton de crear de cada pestana: "Nuevo vehiculo", "Nueva empresa de monitoreo"...

- **`tituloModal(p, edicion, modelo)`** · _función_
  Titulo de la ventana: "Nuevo vehiculo" o "Editar vehiculo SKN250".

- **`seccionEstado(que)`** · _función_
  Seccion "Estado" del formulario (casilla Activo): un registro inactivo no
  aparece en el despacho pero se conserva para el historial.

- **`seccionesDe(p, empresas, edicion, administra)`** · _función_
  Secciones del formulario segun la pestana. Al editar se agrega la seccion
  de estado (activo/inactivo), que al crear no tiene sentido.

- **`seccionesVehiculo(empresas, administra)`** · _función_
  El formulario de vehiculos incluye el proveedor de GPS, cuyas opciones salen
  del catalogo de empresas de monitoreo y por eso no pueden ser fijas.

- **`SelectorGps({...})`** · _componente React_
  Cambia en linea el proveedor de GPS de un vehiculo ya registrado. Es lo que
  permite completar la flota que ya estaba cargada sin reimportarla.

### `src/paginas/catalogos/ContratoTerceros.tsx`

> Configuracion > Empresa: plantilla del contrato de transporte que firma el
> propietario de cada vehiculo de tercero en cada cargue (ver
> backend contratosTerceros.ts). Texto con marcadores ({propietario},
> {placa}...) que SOFI llena con los datos del viaje. Cada guardado es una
> version nueva; los contratos ya mandados conservan la suya. Hasta que se
> guarda la primera, no aparece el boton de mandar contrato.

- **`ContratoTerceros()`** · _componente React_
  Editor de la plantilla del contrato con los terceros.

### `src/paginas/catalogos/DocumentosEmpresas.tsx`

> Configuracion > Empresa: documentos con vencimiento de las dos empresas
> (Transportes Lopez y M&C), como la camara de comercio, la habilitacion o
> las polizas. Se guarda el nombre, el numero y la fecha (no el archivo) y
> avisan en "Sofi te cuenta" 30 dias antes de vencer.

- **`diasHasta(fecha)`** · _función_
  Dias que faltan para una fecha "AAAA-MM-DD" (negativo si ya paso).

- **`Vence({...})`** · _componente React_
  El vencimiento con su aviso: rojo si vencio o faltan 7 dias o menos, amarillo a 30.

- **`DocumentosEmpresas()`** · _componente React_
  Lista y formulario de los documentos de las empresas.

### `src/paginas/cobros/cargaExcel.ts`

> Lectura de los Excel de la carga inicial: "Cartera Total" (facturas
> pendientes con su valor por placa), la hoja de anticipos de las EDS y los
> nombres de los terceros de la "Matriz Terceros" y el Excel de pagos de
> meses anteriores ("PAGOS LOPEZ", una hoja por mes).
>
> leerHojas convierte el archivo en tablas de valores (con exceljs, cargado
> solo cuando se usa); carteraDesdeFilas y anticiposDesdeFilas no dependen de
> exceljs y se prueban aparte (cargaExcel.test.ts).

- **`leerHojas(archivo)`** · _función_
  Lee todas las hojas del archivo. Las formulas llegan con su resultado.

- **`titulo(v)`** · _función_
  Titulo de columna comparable: mayusculas, sin tildes, espacios simples.

- **`fechaCelda(v)`** · _función_
  Fecha de una celda como "AAAA-MM-DD" (exceljs da Date en UTC); null si no es fecha.

- **`numeroCelda(v)`** · _función_
  Numero de una celda: acepta texto con comas de miles ("3,000,000.00 ").

- **`placaDe(v)`** · _función_
  Placa de un titulo de columna ("SWO-594" o "SWO594") sin guion; null si no es placa.

- **`filaTitulos(filas, requeridos)`** · _función_
  Busca la fila de titulos: la primera que tiene todas las columnas pedidas.

- **`carteraDesdeFilas(filas)`** · _función_
  Facturas pendientes de la hoja "Cartera Total": una por fila con fecha y
  numero de factura. Las columnas de placas (SWO-594, SRO-029...) traen el
  valor de cada placa; "Valor Factura" es lo que debe el cliente (placas
  menos su anticipo). Se ignoran las filas de totales por dueno y por placa.

- **`anticiposDesdeFilas(filas)`** · _función_
  Anticipos de la hoja de las EDS: una fila por anticipo con fecha y placa.
  Columnas por titulo: FECHA ANTICIPO, PLACA, EMPRESA PROV (cliente del
  viaje), EFECTIVO, COMBUST., GALONES, DESC., EDS, N° FACTURA, FECHA FACTURA
  y FECHA DE PAGO (a la bomba).

- **`placasEn(v)`** · _función_
  Placas que aparecen en un texto ("UYX-813- ZAP-745" -> UYX813, ZAP745).

- **`limpiarNombreTercero(v)`** · _función_
  Nombre del titular escrito en la matriz, sin la cedula que a veces lo
  acompana: "JAMES C.C 80.163.499" -> "JAMES". Espacios simples.

- **`tercerosDesdeHojas(hojas)`** · _función_
  Nombres de los terceros de la "Matriz Terceros" (una hoja por tercero). En
  la fila 1 de cada hoja va el nombre, a veces la cedula ("CC 4.414.451" o un
  numero) y la placa; las placas tambien salen del nombre de la hoja y de la
  columna PLACA de los viajes. Las hojas repetidas ("(2)", "(3)") se juntan
  por nombre. Se saltan las hojas sin nombre arriba (Empaques-Celso empieza
  con los titulos).

- **`pesosCelda(v)`** · _función_
  Pesos de una celda: numero, o texto con puntos de miles y signo ("$5.396.000 ").

- **`fechaUltima(v)`** · _función_
  Fecha de una celda; si trae varias ("11/03/2026 25/03/2026"), la ultima. Acepta dd/mm/aaaa.

- **`clientePagos(v)`** · _función_
  Cliente sin los pesos que trae el Excel ("CORAME 33,725" -> "CARTONES AMERICA";
  "PLECARTON 14,890 / CARTON CAJAS 15,107" -> "PLECARTON / CARTON CAJAS").

- **`pesoPagos(columna, empresa)`** · _función_
  Peso en kg: el de la columna (toneladas si es menor a 1.000) o la suma de los pesos escritos junto al cliente ("CORAME 33,725").

- **`pagosDesdeHojas(hojas)`** · _función_
  Viajes del Excel de pagos: una hoja por mes ("ENE 26", "FEB 26"...; las
  demas, como "CORAME", se ignoran). De enero a abril trae el anticipo de la
  empresa en su columna y la bomba aparte; desde mayo, solo el anticipo de la
  bomba y el peso de la remision. Las columnas se buscan por su titulo (en
  cualquier orden). Sin fecha o sin placa, la fila no cuenta.

### `src/paginas/cobros/cartera/AnticiposEmpresas.tsx`

> Anticipos que dan las empresas (clientes) en sus viajes: los del Zorro
> (Ecoambiental, Reciclajes Bogota, Bodegas de Reciclaje; 2.200.000 por
> defecto), Aburra Limpio, Villapapel y los viajes sin manifiesto (salvo urbanos). Aqui se registra cuanto dio cada
> empresa y cuando lo pago, y se ve lo que debe cada una.
>
> Solo el Zorro abona el anticipo a la bomba: esos se ven en Anticipos
> (destino "BOMBA"). Los demas nos lo pagan a nosotros y no tocan la bomba:
> se ven en Cartera (destino "NOSOTROS").

- **`motivo(f)`** · _función_
  Por que el viaje lleva anticipo de la empresa.

- **`AnticiposEmpresas({...})`** · _componente React_
  Vista completa: totales, lo que debe cada empresa (con "registrar pago" de
  todos sus anticipos) y los viajes. Clic en un viaje abre su anticipo. Con
  `abrirViaje` abre de una ese viaje (desde la alerta de la campana).

- **`EditarAnticipo({...})`** · _componente React_
  El anticipo de un viaje: valor, fecha de pago o "no aplica".

- **`PagarEmpresa({...})`** · _componente React_
  Registra el pago de todos los anticipos por cobrar de una empresa.

### `src/paginas/cobros/cartera/Cartera.tsx`

> Pantalla Cartera: todo lo que los clientes le deben a la empresa. Cada
> factura con numero y fecha entra aqui sola (desde el cuadro pagos) hasta
> que se registra la fecha pago factura. Tambien los saldos de antes de
> septiembre cargados sin viaje, y se puede ver solo lo de un dueno. Vence en la fecha pago cliente (o, si
> no esta escrita, a los dias de credito del cliente); pasada, avisa para
> llamar y cobrar.
>
> Notas credito: cada factura anulada se reemplaza con una nota credito
> (consecutivo, fecha y la factura que la reemplaza). Se registra desde el
> detalle de la factura y todas quedan en la pestana Notas credito, con su
> reporte (ver NotasCredito.tsx).

- **`totalFactura(f)`** · _función_
  Lo que debe el cliente en total (sin filtro por dueno).

- **`textoVencimiento(f)`** · _función_
  "Vencida hace 12 dias", "Vence hoy", "Vence en 8 dias".

- **`Cartera()`** · _componente React_
  Cartera: totales, edades por cliente y facturas por cobrar. Clic en una
  factura abre sus viajes, las gestiones de cobro y el registro del pago.
  Abre directo una factura con ?factura=<numero>&empresa=<cliente>.

- **`DetalleFactura({...})`** · _componente React_
  Una factura por cobrar: sus viajes, el contacto de cobro del cliente, las
  gestiones (con la fecha que prometio pagar) y el registro del pago.

- **`PlazosClientes({...})`** · _componente React_
  Plazo de credito y contacto de cobro de cada cliente. Se listan los
  clientes con plazo guardado y los que tienen facturas por cobrar; los que no
  tienen plazo usan 30 dias.

### `src/paginas/cobros/cartera/ImportarCartera.tsx`

> Carga inicial de la cartera desde el Excel "Cartera Total" (una sola vez).
>
> 1. Se elige el archivo; el navegador lee las facturas pendientes.
> 2. El servidor propone como cargar cada una: las de antes de septiembre
>    como saldo sin viaje; las de septiembre en adelante ligadas a sus viajes
>    del cuadro pagos (el viaje de cada placa).
> 3. Se revisan las dudosas (cliente distinto, varios viajes posibles, placa
>    sin viajes) y se confirma. Reimportar no duplica.

- **`etiquetaViaje(c)`** · _función_
  Texto de un viaje del cuadro para la lista.

- **`ImportarCartera({...})`** · _componente React_
  Ventana de la carga de cartera: leer el Excel, revisar cada factura y cargar.

- **`FilasFactura({...})`** · _componente React_
  Las filas de una factura: su cabecera (modo) y una linea por placa.

### `src/paginas/cobros/cartera/NotasCredito.tsx`

> Notas credito (Cartera > Notas credito): por ley, cada factura anulada se
> reemplaza con una nota credito. Aqui estan todas, con su consecutivo,
> fecha, cliente, la factura que anulan y la que la reemplaza, para
> consultarlas y descargar el reporte en Excel. Tambien se registran (para
> una factura que ya no este en la cartera) y se borran si se digitaron mal.
> Desde el detalle de una factura de la cartera se registra la suya. La
> factura con nota credito sale de la cartera: se entiende que otra la
> reemplazo.

- **`FormularioNotaCredito({...})`** · _componente React_
  Formulario de una nota credito. Con factura (desde la cartera), el cliente y la factura anulada ya vienen.

- **`NotasDeFactura({...})`** · _componente React_
  Las notas credito de una factura de la cartera (en su detalle), con el formulario para registrar la suya.

- **`BorrarNota({...})`** · _componente React_
  Boton para borrar una nota credito (si se digito mal).

- **`NotasCredito()`** · _componente React_
  La pestana de las notas credito: todas, con su reporte en Excel.

### `src/paginas/cobros/cartera/Papeles.tsx`

> Seguimiento de papeles (ventana del Cuadro pagos): los viajes que ya descargaron y aun no
> estan facturados. Muestra donde estan los papeles, quien los tiene, si
> estan completos y a que conductores hay que llamar hoy (sobre todo en
> CORAME / Cartones America).

- **`diasDescargue(f)`** · _función_
  Dias desde el descargue (null si no hay fecha o aun no llega).

- **`alertaDe(f)`** · _función_
  La alerta mas grave del viaje (papeles o facturacion).

- **`motivosDe(f)`** · _función_
  Motivos de las dos alertas juntos.

- **`descargado(f)`** · _función_
  Ya descargo: los papeles salieron de "en ruta" o paso la fecha de descargue.

- **`listos(f)`** · _función_
  Papeles listos para facturar: "listo para facturar" o, en CORAME, ya radicados.

- **`Papeles({...})`** · _componente React_
  Seguimiento de papeles (se abre como ventana desde el Cuadro pagos): clic en
  un viaje abre "Registrar seguimiento" para anotar lo que dijo el conductor.
  `viajeInicial` (id del cuadro) abre directo ese viaje: asi llegan las
  alertas de la campana. `alCambiarCuadro` refresca el cuadro pagos de atras.

- **`RegistrarPapeles({...})`** · _componente React_
  Ventana para registrar lo que se supo de los papeles (normalmente al
  llamar al conductor): donde estan, quien los tiene, si estan completos,
  que falta y una nota. Guardar apaga la alerta de "comunicarse" por hoy.

### `src/paginas/cobros/cuadro/BotonCruceManual.tsx`

> Boton "Cruzar a mano" de la columna Cruce de Anticipos (por tanqueo y por
> tramo): cruza el tanqueo sin la relacion de la bomba, o quita ese cruce.

- **`BotonCruceManual({...})`** · _componente React_
  Cruzar a mano (o quitarlo) desde la fila: todos los tramos del tanqueo
  quedan con la fecha de hoy como cruzados, sin la relacion de la bomba.

### `src/paginas/cobros/cuadro/CampoValorAnticipo.tsx`

> Efectivo o combustible de un tramo de anticipo, editable ahi mismo (en el
> Cuadro pagos y en el cuadro de anticipos). Sirve para reemplazar el valor
> autorizado cuando el vale de la bomba llega con otro: se guarda al salir
> del campo (o con Enter) como el valor registrado, sin borrar el anticipo.
> Los dos cuadros leen el mismo tramo, asi que el cambio se ve en ambos (y en
> Rentabilidad y Utilidades).

- **`CampoValorAnticipo({...})`** · _componente React_
  Campo de efectivo o combustible de un tramo. `alGuardar` recibe el valor nuevo con reemplazar: true.

### `src/paginas/cobros/cuadro/CuadroAnticipos.tsx`

> Pantalla Anticipos (como el Excel "cuadro de anticipos"): un solo cuadro
> con todos los anticipos de efectivo y combustible, uno por tanqueo (lo que
> se entrego de una vez en la bomba: la ida y, si la hay, su vuelta).
>
> - Arriba: deuda con la bomba, pagado, abonado por el socio (el Zorro) y cupo
>   de credito disponible.
> - Pestanas como en el Cuadro pagos: sin cruzar, cruzados, con diferencia,
>   deuda con la bomba, pagados, ida y vuelta, vueltas pendientes, posibles
>   vueltas y solo efectivo. Filtros por placa, bomba y empresa del vehiculo.
> - Clic en un tanqueo lo despliega: la ida y la vuelta con su viaje, el
>   cruce (vale, galones, precio, descuento, diferencia), la factura y el
>   pago a la bomba, y la posible vuelta (indicio) para juntarla con un clic.
> - Cada bomba tiene su color; los tanqueos cruzados con la bomba van en verde.
> - Botones: cruce con la bomba (la relacion quincenal de vales, en PDF,
>   Excel o a mano), abonos del socio y anticipos de empresas.

- **`vistaGuardada()`** · _función_
  La vista que el usuario dejo la ultima vez (por tramo si no hay o no se puede leer).

- **`flotaTexto(f)`** · _función_
  "LOPEZ", "M&C" o "TERCERO" para la columna Empresa del vehiculo.

- **`Viaje({...})`** · _componente React_
  Viaje de un tramo: empresa y manifiesto, o la vuelta pendiente con el viaje
  que SOFI sugiere y su boton para asignarla (no se asigna sola).

- **`CuadroAnticipos()`** · _componente React_
  Pantalla Anticipos. Los anticipos se registran en cada viaje del Cuadro
  pagos (o se cargan del Excel); aqui se ven todos en un solo cuadro.

- **`DetalleTanqueo({...})`** · _componente React_
  Lo que se ve al desplegar un tanqueo: cada tramo (ida y vuelta) con su
  viaje, valores, cruce y pago; la factura de la bomba; los abonos del socio
  en esos viajes y la posible vuelta para juntarla.

- **`CorregirTramo({...})`** · _componente React_
  Corregir un tramo cuyo cruce con la bomba no coincide: aceptar lo que cobro
  la bomba, o escribir a mano el efectivo y el combustible acordados. En los
  dos casos la diferencia queda resuelta.

- **`VentanaAbonos({...})`** · _componente React_
  Abonos del socio: la lista y el boton para registrar uno nuevo.

- **`EstadoCruceAbono({...})`** · _componente React_
  Estado del abono: cruzado (con su fecha) o por cruzar, con el boton para
  cambiarlo a mano. Los usados en un pago a la bomba quedan cruzados con el pago.

- **`VentanaCupo({...})`** · _componente React_
  Cupo de credito con la bomba, precio por galon sugerido y la matriz del
  descuento por galon de cada bomba (solo Chuzaca lo tiene), que rige desde una
  fecha: los anticipos de antes y los ya cruzados no cambian.

- **`VentanaAbono({...})`** · _componente React_
  Abono del socio directamente a la bomba: quien, cuando y cuanto a cada viaje
  (los que se cargaron con el). El total es la suma de los viajes.

### `src/paginas/cobros/cuadro/CuadroCentral.tsx`

> Pantalla Cuadro pagos: seguimiento de cada viaje (con o sin manifiesto)
> desde que carga hasta que todo queda pagado. Reemplaza la hoja de Excel
> "CUADRO CENTRAL".

- **`cobroVencido(f)`** · _función_
  Ya paso la fecha pago cliente y la factura no se ha pagado.

- **`RutaCuadro({...})`** · _componente React_
  "ORIGEN → DESTINO" en dos lineas: el origen arriba y el destino debajo.

- **`enCurso(f)`** · _función_
  Ni anulado ni todo pagado.

- **`CuadroCentral()`** · _componente React_
  Cuadro pagos: el control de cada viaje desde que carga hasta que todo
  queda pagado, tenga o no manifiesto. Reemplaza la hoja "CUADRO PAGOS".

### `src/paginas/cobros/cuadro/DetalleCuadro.tsx`

> Ventana de un viaje del cuadro pagos: papeles, datos, flete, factura, pago
> al dueno, revisiones, anticipos (efectivo y combustible) y notas.

- **`diaColombia(instante)`** · _función_
  El dia (AAAA-MM-DD) de un instante, en hora de Colombia.

- **`aFormulario(d)`** · _función_
  Viaje -> valores del formulario, todos como texto (asi trabajan los inputs).

- **`DetalleCuadro({...})`** · _componente React_
  Un viaje del cuadro pagos: papeles, datos, flete, factura, pagos,
  revisiones, anticipos y notas. Papeles, revisiones, anticipos y
  notas se guardan al instante; los demas datos con "Guardar cambios".

- **`anticipoVacio(fechaViaje)`** · _función_
  Formulario vacio de un anticipo nuevo, con la fecha del viaje (el anticipo
  se da al cargar). Antes era la de hoy: al registrar tarde el anticipo de un
  viaje viejo quedaba con la fecha de hoy y parecia de otro mes.

- **`pesos(v)`** · _función_
  Numero de un campo de pesos ("" -> 0).

- **`nombreFila(x)`** · _función_
  Como se nombra una fila del viaje en el aviso: cliente y remesa (o remision).

- **`AvisoMismoViaje({...})`** · _componente React_
  Aviso de un viaje con varias filas en el cuadro (remesas del mismo manifiesto o reconocidos):
  las cuentas del viaje (anticipos y cuenta de viaje) se llevan juntas, por viaje y no por
  remesa, y dice en que fila esta la cuenta de viaje y cuanto hay de anticipos en cada una.

- **`Anticipos({...})`** · _componente React_
  Anticipos del viaje (aparte del anticipo del manifiesto): cada tramo con su
  efectivo y su combustible (bomba / EDS). Si el anticipo es de ida y vuelta,
  el de vuelta queda guardado y se suma solo al proximo viaje de la placa.

- **`Notas({...})`** · _componente React_
  Notas con autor y fecha, la mas reciente arriba.

- **`AcuerdoExcedente({...})`** · _componente React_
  Acuerdo de excedente (Liquidacion de viajes > Control de excedentes): con
  algunos clientes se factura el SICETAC pero el viaje vale lo acordado (eso
  es lo que se liquida al vehiculo y cuenta en la rentabilidad); y los viajes
  de cruce no se facturan: se pagan con el excedente. Sin acuerdo, se abre con
  un clic (para escribir el valor a mano o marcar un cruce).

### `src/paginas/cobros/cuadro/EnvioFacturacion.tsx`

> Envio a facturacion: arma el cuadro que se le manda a la contadora (factura
> en World Office) con los viajes listos para facturar. Cada fila trae la
> tarifa sugerida de la matriz de fletes y todo se puede ajustar antes de
> descargar el Excel. Tambien: importar y editar la matriz de fletes.

- **`EnvioFacturacion({...})`** · _componente React_
  Ventana del envio a facturacion. Al "Guardar y descargar Excel" guarda en
  cada viaje marcado lo que se envia (tarifa, peso, valor, remision, nota,
  factura) y descarga el cuadro con un bloque por cliente (razon social), con
  un mismo numero de factura para todos sus viajes.

- **`FilaEditable({...})`** · _componente React_
  Una fila editable del cuadro de envio.

- **`VentanaMatriz({...})`** · _componente React_
  Matriz de fletes: importar el Excel "MATRIZ FLETES" (reemplaza la actual) y
  ajustar valor, tipo y peso minimo de cada tarifa.

### `src/paginas/cobros/cuadro/ImportarAnticipos.tsx`

> Carga inicial de los anticipos desde el Excel de las EDS (una sola vez).
>
> 1. Se elige el archivo; el navegador lee las filas de anticipos.
> 2. El servidor propone el viaje de cada anticipo (misma placa, fecha
>    cercana y mismo cliente: "EMPRESA PROV").
> 3. Se revisan las dudosas y se confirma. Las que ya estaban cargadas (misma
>    placa, fecha y valores) se saltan; las que quedan sin viaje no se cargan.

- **`etiquetaViaje(c)`** · _función_
  Texto de un viaje del cuadro para la lista (fecha, cliente, manifiesto).

- **`ImportarAnticipos({...})`** · _componente React_
  Ventana de la carga de anticipos: leer el Excel, revisar el viaje de cada fila y cargar.

### `src/paginas/cobros/cuadro/ImportarPagos.tsx`

> Carga del Excel de pagos de meses anteriores ("PAGOS LOPEZ": una hoja por
> mes) al cuadro pagos, con revision antes de guardar:
>
> 1. Se elige el archivo; el navegador lee los viajes de cada hoja.
> 2. El servidor propone que hacer con cada uno:
>    - Completar: ya esta en el cuadro; se llena solo lo vacio (factura,
>      fechas de pago, anticipo...). Lo distinto se muestra y no se toca.
>    - Crear como historial: de antes de septiembre y no esta. Se ve en el
>      cuadro, Rentabilidad y Liquidacion de viajes, pero no va a Cartera,
>      alertas, envio a facturacion ni Cuentas conductores.
>    - Sin cargar: de septiembre en adelante y no se encontro (puede estar con
>      otro dato): se crea solo si se marca.
>    - Sin cambios: ya esta igual (o ya se cargo antes).
> 3. Se revisa y se confirma. Reimportar no duplica.

- **`valorTexto(v)`** · _función_
  Valor de un cambio como texto.

- **`ImportarPagos({...})`** · _componente React_
  Ventana de la carga del Excel de pagos.

### `src/paginas/cobros/cuadro/PastillasEstado.tsx`

- **`PastillasEstado({...})`** · _componente React_
  Estado de un viaje del cuadro: la pastilla de los papeles y, al lado, la de
  la factura si ya se facturo. "Todo pagado" y "Anulado" van solos.

### `src/paginas/cobros/cuadro/ReporteBomba.tsx`

> Reportes de la bomba (como un programa contable), por periodo:
> - Resumen: deuda al inicio, lo que presto la bomba (efectivo y combustible),
>   lo que se le pago (la empresa y los abonos de los socios) y la deuda al
>   final.
> - Por mes, por bomba y por empresa del vehiculo.
> - Estado de cuenta: cada movimiento con el saldo de la deuda.
> Todo se exporta a Excel (una hoja por tabla).

- **`ReporteBomba({...})`** · _componente React_
  Ventana de reportes de la bomba.

### `src/paginas/cobros/cuadro/VentanaCruceBomba.tsx`

> Cruce con la bomba (quincenal). La bomba manda una relacion de vales por
> cada factura (AE5044797) con los tanqueos de ese periodo; aqui se compara
> con lo registrado en el TMS y se cruza.
>
> - Lista de facturas ya cruzadas: total, vales, fecha de pago (al pagarle a
>   la bomba) y borrar (deshace el cruce).
> - Nueva relacion: desde el PDF o el Excel de la bomba (se leen los vales y
>   el sistema propone el tanqueo de cada uno) o armada a mano (se eligen los
>   tanqueos de un periodo). Se revisa vale por vale y se guarda.
> - Pago de la quincena: se pagan varias facturas de una vez (6 o 7) y se
>   descuentan los abonos de los socios; "Exportar Excel" saca el reporte
>   VALES (como docs/Vales Coesco EJEMPLO.pdf) y "Registrar pago" deja las
>   facturas pagadas y los abonos usados.
> - La bomba da combustible y efectivo: cada vale es de uno de los dos y se
>   compara con ese valor del tanqueo. Los que no coinciden tienen "Corregir":
>   cambiar el valor o el tipo del vale (si se leyo mal) o lo registrado en
>   el TMS (si se registro mal).

- **`montoDe(t, tipo)`** · _función_
  Lo que el tramo tiene registrado del tipo del vale.

- **`libreParaTipo(t, tipo)`** · _función_
  El tramo aun puede tomar un vale de ese tipo (tiene ese valor y no tiene vale).

- **`estadoDe(valor, t, tipo)`** · _función_
  Estado de un vale frente al tramo elegido.

- **`etiquetaTramo(t, tipo)`** · _función_
  Texto de un tramo en la lista para elegir el de un vale.

- **`VentanaCruceBomba({...})`** · _componente React_
  Ventana del cruce: facturas cruzadas y nueva relacion.

- **`PagoQuincena({...})`** · _componente React_
  Pago de la quincena: las facturas sin pagar (se marcan las que se pagan,
  casi siempre todas) menos los abonos de los socios que aun no se han
  descontado. Exportar saca el Excel VALES; Registrar deja todo pagado.

- **`NuevaRelacion({...})`** · _componente React_
  Nueva relacion: leer el archivo (o armarla a mano), revisar vale por vale y guardar.

- **`ArmarAMano({...})`** · _componente React_
  Relacion armada a mano: los tanqueos de un periodo, marcando los que trae la factura.

- **`CorregirVale({...})`** · _componente React_
  Corregir un vale que no coincide: el tipo y el valor del vale (si se leyo
  mal del archivo) o lo registrado en el TMS en su tanqueo (si se registro
  mal); esto ultimo se guarda de una vez en el tanqueo.

### `src/paginas/cobros/cuadro/VentanaRevisionAnticipos.tsx`

> Revisar anticipos: los que probablemente estan en el viaje equivocado
> (vueltas de mas de 15 dias sin viaje, vueltas lejos de su ida, vueltas sin
> ida, idas lejos de su tanqueo, viajes anulados, viajes con 3 o mas
> anticipos y posibles duplicados), con el viaje donde se registro y los
> viajes que podrian ser los correctos.
>
> Cada caso se arregla aqui mismo: asignar o mover a otro viaje (avisa si ese
> viaje ya tiene anticipos), pasar una vuelta a ida, quitar el viaje de una
> vuelta, borrar un anticipo repetido, o "Esta bien asi" para que no vuelva a
> salir. Nada se cambia solo.

- **`textoViaje(v)`** · _función_
  Viaje en una linea: empresa, manifiesto y fecha.

- **`yaTiene(c)`** · _función_
  Lo que ya tiene un viaje candidato.

- **`VentanaRevisionAnticipos({...})`** · _componente React_
  Ventana "Revisar anticipos": los casos por tipo, cada uno con sus botones para arreglarlo.

### `src/paginas/cobros/cuadro/VentanasCuadro.tsx`

> Ventanas auxiliares del cuadro pagos: nuevo viaje sin manifiesto, facturar
> varios viajes y catalogo de bombas aliadas.

- **`NuevoViajeCuadro({...})`** · _componente React_
  Viaje sin manifiesto de la empresa: urbanos, o viajes que planilla el mismo
  generador de carga. Solo lo minimo; el resto se completa en el detalle.

- **`FacturarVarios({...})`** · _componente React_
  Una factura para varios viajes a la vez (los urbanos se facturan juntos).
  Lista los viajes sin numero de factura; se filtran por empresa y se marcan.

- **`VentanaBombas({...})`** · _componente React_
  Bombas aliadas que entregan anticipos.

### `src/paginas/cobros/cuadro/VigenciasTarifa.tsx`

> Vigencias de una tarifa de la matriz de fletes: lo que se factura (y, con
> acuerdo de excedente, lo acordado) desde cada fecha. Cambiar un precio es
> agregar un valor desde una fecha, no sobrescribir: cada viaje toma el que
> regia en su fecha. Despues de cambiar, muestra los viajes de la tarifa que
> quedaron con otro flete para actualizarlos (los facturados no se tocan).
> Se usa en la Matriz de fletes y en el Control de excedentes.

- **`textoDesde(d)`** · _función_
  "Desde siempre" para la primera (01/01/2000).

- **`leer(t)`** · _función_
  Numero escrito ("120.000" o "120000"); vacio -> null; NaN si no es numero.

- **`unidad(tipo)`** · _función_
  "por tonelada" o "por viaje" segun el tipo de la tarifa.

- **`VigenciasTarifa({...})`** · _componente React_
  La ventana de valores (vigencias) de una tarifa, con los viajes por recalcular.

### `src/paginas/cobros/cuadro/VistaTramos.tsx`

> Anticipos por tramo, como el cuadro que lleva la empresa: una fila por
> anticipo entregado (la ida y la vuelta por separado), con fecha, placa,
> empresa, efectivo, combustible, galones, total, EDS, factura, empresa del
> vehiculo, pago a la bomba y cruce.
>
> - Ida / Vuelta se cambia a mano en cada fila (cuando quedo mal marcado).
> - Columna "Ida / vuelta sugerida": el otro tramo del mismo tanqueo, o el
>   tramo suelto de la misma placa ese dia (indicio) con el boton para
>   juntarlos.
> - Clic en la fila: el detalle de su tanqueo (cruce, factura, pago).

- **`resumenTramo(t)`** · _función_
  Texto corto de un tramo: empresa, manifiesto y valor.

- **`VistaTramos({...})`** · _componente React_
  Cuadro de anticipos con una fila por tramo.

### `src/paginas/cobros/cuadro/colorFilas.ts`

> Color de la fila de un viaje en cada cuadro, para que quien revisa sepa que
> ya reviso sin entrar al viaje:
>
> - Cuadro pagos: naranja = revisado por contabilidad; amarillo = revisado por
>   la gerencia; verde = el cliente pago la factura (fecha pago factura).
> - Cartera: naranja y amarillo igual (la factura toma el color de su viaje
>   menos avanzado). Cuando el cliente paga, la factura sale de cartera.
> - Liquidacion de viajes: naranja y amarillo igual; amarillo tambien cuando el
>   cliente pago; verde cuando se revisaron los descuentos del viaje (la marca
>   "Revisado" de la liquidacion).
> - Pago a terceros: amarillo cuando el cliente pago; verde cuando se le pago
>   al tercero.
> - Cuentas de los conductores y de los vehiculos: verde cuando el cliente pago.
>
> Los viajes anulados no llevan color.

- **`claseColor(c)`** · _función_
  Clase CSS de la fila (fila-naranja, fila-amarillo, fila-verde).

- **`porRevision(contabilidad, gerencia)`** · _función_
  Lo que dicen las revisiones de contabilidad y de la gerencia.

- **`colorCuadroPagos(f)`** · _función_
  Cuadro pagos: verde si el cliente pago; si no, amarillo (gerencia) o naranja (contabilidad).

- **`colorViajeCartera(v)`** · _función_
  Un viaje de una factura de cartera: amarillo (gerencia) o naranja (contabilidad).

- **`colorFacturaCartera(f)`** · _función_
  Una factura de cartera: el color de su viaje menos avanzado (sin viajes o con uno sin revisar, sin color).

- **`colorLiquidacion(f)`** · _función_
  Liquidacion de viajes: verde si se revisaron sus descuentos; amarillo si el cliente pago o lo reviso la gerencia; naranja si contabilidad.

- **`colorTercero(v)`** · _función_
  Pago a terceros: verde si ya se le pago al tercero; amarillo si el cliente pago.

- **`colorPagadoCliente(v)`** · _función_
  Cuentas de los conductores y de los vehiculos: verde si el cliente pago.

### `src/paginas/cobros/cuadro/estadosCuadro.ts`

> Nombres, colores y reglas de presentacion del cuadro pagos (estados,
> papeles, flota, fechas y vencimiento de saldos).

- **`tonoEstadoCuadro(f)`** · _función_
  Color de la pastilla de estado, con el significado de los colores del Excel.
  Todo pagado siempre es verde.

- **`etiquetaEstadoCuadro(f)`** · _función_
  Nombre del estado para mostrar; "Todo pagado" cuando ya se pago todo.

- **`tonoEstadoFactura(e)`** · _función_
  Color de la pastilla de la factura: azul sin datos, celeste facturado.

- **`muestraFactura(f)`** · _función_
  Pastilla de factura que se muestra junto a la de papeles: ninguna si aun no
  se facturo, ni cuando ya esta todo pagado o anulado (esos reemplazan a todo).

- **`textoEstados(f)`** · _función_
  Los dos estados en un texto ("Listo para facturar · Facturado"), para buscar y filtrar.

- **`pasosPapeles(flujoCorame)`** · _función_
  Pasos de los papeles. Parqueadero, oficina y "radicados" (el ultimo, ya
  radicados en el cliente) solo para CORAME / Cartones America.

- **`saldoVencido(f)`** · _función_
  Saldo de un tercero sin pagar y ya vencido (su viernes de pago ya llego).

### `src/paginas/cobros/cuadro/excelAnticipos.ts`

> Excel del cuadro de anticipos (el boton Exportar), como la hoja "EDS
> CHUSACA - RETORNO - S ESTE" de docs/ejemplo cuadro anticipos.xlsx: una fila
> por anticipo entregado, con la ida y la vuelta en filas aparte (en pantalla
> van juntas en el tanqueo, pero en ningun lado se suman). Solo lo que esta en
> pantalla con los filtros.
>
> filasAnticipos y columnasAnticipos no dependen de exceljs y se prueban
> aparte (excelAnticipos.test.ts).

- **`flotaTexto(f)`** · _función_
  "LOPEZ", "M&C" o "TERCERO" (como en el Excel de anticipos).

- **`filasAnticipos(tanqueos)`** · _función_
  Los tramos de los tanqueos (ida y vuelta por separado), por fecha, placa e ida antes que vuelta.

- **`columnasAnticipos(tramos)`** · _función_
  Columnas del Excel (titulos del ejemplo) con los valores de cada tramo.

- **`descargarAnticipos(tanqueos, nombreArchivo)`** · _función_
  Descarga el Excel de los tanqueos en pantalla, una fila por ida y otra por vuelta.

### `src/paginas/cobros/cuadro/excelFacturacion.ts`

> Excel del envio a facturacion (igual a docs/EJEMPLO CUADRO ENVIO DE
> FACTURACION.png) y lectura del Excel de la matriz de fletes.
>
> exceljs se carga solo cuando se usa (import dinamico): es pesado y la
> mayoria de las pantallas no lo necesitan.

- **`fechaExcel(f)`** · _función_
  "2026-10-05" -> Date a mediodia local (que Excel no lo corra de dia).

- **`remisionExcel(r)`** · _función_
  Remision como numero si es solo digitos (como en el ejemplo); si no, texto.

- **`encabezado(hoja)`** · _función_
  Pinta el encabezado de un bloque (fondo azul, negrita, centrado).

- **`viaje(hoja, e)`** · _función_
  Agrega un viaje al bloque con los formatos de cada columna.

- **`descargarCuadroEnvio(bloques, nombreArchivo)`** · _función_
  Arma el Excel del envio: un bloque por factura (encabezado azul y sus
  viajes), separados por una fila vacia, como el ejemplo. Lo descarga.

- **`valorCelda(v)`** · _función_
  Valor de una celda de exceljs: el resultado si es formula, el texto si es enriquecido.

- **`leerMatrizFletes(archivo)`** · _función_
  Lee el Excel "MATRIZ FLETES": busca la fila de titulos (EMPRESA, RAZON
  SOCIAL, VALOR, TIPO, OBSERVACIONES) y devuelve las filas de abajo.
  Lanza Error si el archivo no tiene esa forma.

### `src/paginas/cobros/cuadro/excelVales.ts`

> Excel "VALES" del pago a la bomba (igual a docs/Vales Coesco EJEMPLO.pdf):
> lo que la gerente arma cada quincena para pagarle a la bomba.
>
> - Membrete de la empresa (logo, nombre, VALES, las estaciones, NIT,
>   version, numero y fecha).
> - Una fila por anticipo de las facturas de la quincena con lo que cobro la
>   bomba: fecha, placa, efectivo, combustible, descuento, total, EDS, factura,
>   fecha y vencimiento de la factura, empresa del vehiculo y fechas de pago.
> - Totales, los abonos de los socios restados y el valor a pagar.
>
> filasVales y resumenPago no dependen de exceljs y se prueban aparte
> (excelVales.test.ts); exceljs se carga solo al descargar.

- **`flotaTexto(f)`** · _función_
  "LOPEZ", "M&C" o "TERCERO" (como en el Excel de anticipos).

- **`filasVales(relaciones, tramos, fechaPago)`** · _función_
  Filas del Excel con lo que cobro la bomba en cada factura: una por tanqueo
  (tramo) y factura, con el efectivo y el combustible de sus vales; los vales
  sin tanqueo en el TMS salen solos. Por fecha y placa.

- **`resumenPago(filas, abonos)`** · _función_
  Totales del pago: lo de las facturas, los abonos de los socios y lo que queda por pagar.

- **`fechaExcel(f)`** · _función_
  "2026-10-05" -> Date a mediodia local (que Excel no lo corra de dia).

- **`logoBase64()`** · _función_
  El logo de la empresa como data URL (para meterlo en el Excel).

- **`membrete(hoja, libro, d)`** · _función_
  Membrete: logo, nombre, VALES, estaciones, NIT, version, numero y fecha.

- **`descargarVales(d, nombreArchivo)`** · _función_
  Arma y descarga el Excel VALES del pago a la bomba.

### `src/paginas/cobros/cuadro/facturacion.ts`

> Reglas del envio a facturacion (cuadro para la contadora): sugerir la
> tarifa de la matriz de fletes, el peso a facturar, el total y la nota de la
> factura, y agrupar los viajes por factura. Sin React: se prueban aparte
> (facturacion.test.ts).

- **`normalizarNombre(s)`** · _función_
  Nombre comparable: mayusculas, sin tildes, sin puntuacion y sin sufijos
  legales. "RECOLAM S.EN C." -> "RECOLAM"; "TOLUA ... S.A.S." -> "TOLUA ...".

- **`palabras(s)`** · _función_
  Palabras del nombre, sin la "S" final para que RECICLAJE y RECICLAJES coincidan.

- **`parecido(empresa, tarifa)`** · _función_
  Que tanto se parece una tarifa al cliente del viaje (0 = nada). Se compara
  contra la razon social de la tarifa y contra su nombre:
  3 = igual, 2 = uno contiene al otro, 1 = comparten la mayoria de palabras.

- **`tarifasDelCliente(empresa, tarifas)`** · _función_
  Las tarifas del cliente, la mas parecida primero y luego la de nombre mas corto.

- **`valorTarifaEn(tarifa, fecha)`** · _función_
  El valor de la tarifa que regia en una fecha (matriz con vigencias: la mas
  reciente que empezo en o antes). Sin vigencias, o fecha anterior a todas, el de hoy.

- **`pesoAFacturar(pesoKg, tarifa)`** · _función_
  Peso a facturar: el fijo de la tarifa si lo tiene (33000 kg, sin importar el
  tiquete); si no, el real, o el minimo pactado si fue por menos (34000 kg).

- **`totalPorPeso(pesoKg, valorTon)`** · _función_
  Total por peso: toneladas x valor por tonelada, en pesos enteros.

- **`adicionalDe(tarifa)`** · _función_
  Adicional de la tarifa, como en la formula del Excel: POR (2 clientes) suma
  300.000 y POR3 (3 clientes) 600.000 al valor x toneladas. null en las demas.

- **`miles(n)`** · _función_
  34000 -> "34,000" (asi escriben las cifras en la nota).

- **`notaFactura(d)`** · _función_
  Nota de la factura, como la escriben a mano:
  "REMISION 1111 TON 34,000 $150,000 SZP-339" (por peso) o
  "REMISION 1111 $4,500,000 SZP-339" (fijo). CORAME / Cartones America van
  con el numero del "transporte" en vez de la remision. Un reconocido de
  Cartones America va con su concepto y el manifiesto que lo origino:
  "RECONOCIDO CORAME MANIFIESTO 00006852 TON 1,638 $168,000 SZX-826".

- **`totalDe(e)`** · _función_
  Total de una fila: el fijo, o toneladas x valor + el adicional por clientes.

- **`notaDe(e)`** · _función_
  La nota que corresponde a los datos de la fila.

- **`aplicarTarifa(e, tarifa)`** · _función_
  Aplica una tarifa a la fila: tipo, valor, adicional, peso a facturar y razon
  social. Una tarifa sin valor (vacio o "?" en la matriz) deja el valor vacio
  para escribirlo a mano. La nota se rearma si no se edito a mano.

- **`filaInicial(f, tarifas)`** · _función_
  Fila inicial del cuadro de envio:
  - ya enviado, o con el flete escrito a mano en el cuadro (aunque tenga tarifa:
    el flete se corrigio a mano porque tuvo variacion): parte de lo guardado,
    para no volver a poner el valor de la matriz;
  - con tarifa de la matriz en el cuadro (deducida sola o elegida): esa tarifa;
  - sin flete: sin tarifa, para elegirla (las posibles vienen en f.tarifasPosibles).
  No se adivina: un flete que no es exacto se elige a mano.

- **`claveCliente(razonSocial)`** · _función_
  Llave para juntar los viajes de un mismo cliente: la razon social sin
  tildes, puntuacion ni sufijos legales ("TOLUA ... S.A.S." = "Tolua ... SAS").

- **`agruparPorCliente(filas)`** · _función_
  Bloques del cuadro: los viajes con la misma razon social van juntos, en un
  solo bloque (una factura por cliente), en el orden en que aparece cada
  cliente. Los que no tienen razon social van cada uno aparte.

- **`unificarFacturas(filas)`** · _función_
  Un mismo numero de factura para todos los viajes de un cliente: los que no
  lo tienen toman el que ya se escribio en otro viaje de la misma razon
  social. Si un cliente tiene dos numeros distintos no se puede decidir solo:
  se devuelve en `conflictos` (uno por cliente) para que lo corrijan.

- **`convertirMatriz(filas)`** · _función_
  Convierte las filas del Excel "MATRIZ FLETES" en tarifas.

  - Sin nombre: se ignora. Valor no numerico ("?"): sin valor.
  - Las filas "X -34 TON" (fijo cuando va por menos de 34 toneladas) no son
    una tarifa aparte: se convierten en peso minimo de 34000 kg de "X".
  - "el peso debe de ser 33,000" en las observaciones: peso fijo de 33000 kg.
  - Un valor por tonelada menor de 1.000 esta escrito por kilo (PEGANTE
    URBANO: 28,663636 x 33.000 kg = 945.900): se pasa a valor por tonelada.

- **`enInput(n)`** · _función_
  Texto de un numero para un input ("" si no hay).

- **`deInput(s)`** · _función_
  Valor de un input numerico (null si esta vacio o no es numero).

### `src/paginas/cobros/cuadro/relacionBomba.ts`

> Lectura de la relacion quincenal de la bomba ("RELACION VALES DESPACHO -
> CONSUMO" de COESCO, una por factura: AE5044797). Llega en PDF o en Excel;
> de los dos se sacan el numero de la factura, su fecha y los vales (EDS,
> numero de vale, fecha, hora, placa, galones y valor). La bomba da
> combustible y efectivo: el producto del vale dice cual es (ver tipoDeVale).
>
> leerPdf usa pdfjs (cargado solo cuando se usa) y devuelve los textos de
> cada pagina con su posicion; valesDesdePdf y valesDesdeFilas no dependen de
> ninguna libreria y se prueban aparte (relacionBomba.test.ts).

- **`leerPdf(archivo)`** · _función_
  Lee los textos de cada pagina del PDF (pdfjs se descarga solo al usarlo).

- **`fechaDma(t)`** · _función_
  "30/09/2026" -> "2026-09-30"; null si no es fecha.

- **`galonesTexto(t)`** · _función_
  Galones como los escribe la bomba: "89,767" son 89.767 galones (coma decimal).

- **`valorTexto(t)`** · _función_
  Valor en pesos: "1,000,000.00" -> 1000000.

- **`tipoDeVale(producto, galones)`** · _función_
  Tipo de un vale por su producto: EFECTIVO / ANTICIPO / DINERO es efectivo;
  BIODIESEL, ACPM, GASOLINA... es combustible. Sin producto, es combustible
  si trae galones y efectivo si no.

- **`valesDesdePdf(paginas)`** · _función_
  Vales del PDF de la relacion. Cada vale es una fila que empieza en su
  numero (V...). En la misma linea van la EDS, la fecha, la hora, la placa,
  los galones y el valor (el numero mas a la derecha). La placa a veces sigue
  en la linea de abajo ("SWN62" + "3"): se junta lo que esta en la columna de
  la placa hasta la siguiente fila.

- **`titulo(v)`** · _función_
  Titulo comparable: mayusculas, sin tildes ni puntos, espacios simples.

- **`valesDesdeFilas(filas)`** · _función_
  Vales del Excel de la relacion: la fila de titulos tiene "Nro. Docu" (o
  "Vale"), "Placa" y "Valor"; las demas columnas (EDS, Fecha, Hora, Cant.)
  se toman si estan. El numero de la factura se busca arriba de los titulos.

### `src/paginas/cobros/cuadro/tanqueos.ts`

> El cuadro de anticipos por tanqueo: lo que se entrego de una vez en una
> bomba (la ida y, si la hay, su vuelta), con su estado frente a la bomba.
> Sin dependencias de React: se prueba aparte (tanqueos.test.ts).

- **`diferenciaCombustible(t)`** · _función_
  Lo que cambio el combustible de un tramo al cruzarlo: valor del vale (o de los galones) - lo registrado.

- **`diferenciaEfectivo(t)`** · _función_
  Lo que cambio el efectivo de un tramo al cruzarlo con el vale de efectivo.

- **`diferenciaTramo(t)`** · _función_
  Lo que un tramo cambio al cruzarlo (combustible y efectivo).

- **`faltaCruzar(t)`** · _función_
  Lo que le falta a un tramo para quedar cruzado: el vale de combustible y/o
  el de efectivo (solo de lo que dio la bomba).

- **`agruparPorTanqueo(tramos)`** · _función_
  Agrupa los tramos por tanqueo (los anticipos viejos sin tanqueo quedan solos).

- **`posiblesVueltas(g, todos)`** · _función_
  Posibles vueltas de un tanqueo (indicio): otros tanqueos de un solo tramo
  de la misma placa y el mismo dia que no se juntaron solos (pasa cuando hay
  3 o mas ese dia, o en distinta bomba). Se juntan a mano con un clic.

- **`coloresBombas(nombres)`** · _función_
  Color de cada bomba: por orden alfabetico, uno distinto a cada una (con
  mas de 5 bombas se repiten). El mismo nombre siempre da el mismo color
  mientras no se agreguen bombas.

- **`estadoTramo(t)`** · _función_
  Estado de un solo tramo frente a la bomba (la vista por tramo, como el
  cuadro de la empresa), con las mismas reglas del tanqueo: marcado a mano,
  diferencia con el vale, con factura y pagado, o con sus vales (sin ningun
  vale, la factura de la bomba basta).

- **`accionCruceManual(tramos, estado)`** · _función_
  Boton de la columna Cruce para cruzar a mano un tanqueo (sus tramos) sin la
  relacion de la bomba (diferencias pequenas, un anticipo que hubo que
  borrar): "Cruzar a mano" si tiene bomba y no esta cruzado; si ya lo esta a
  mano, "Quitar". null si no aplica.

- **`sugerenciasTramo(t, todos)`** · _función_
  El otro tramo de un anticipo: su pareja en el tanqueo, o (indicio) los
  tramos sueltos de la misma placa el mismo dia que estan en otro tanqueo de
  un solo tramo, para juntarlos con un clic.

- **`combustibleDelTramo(t, precioSugerido, descuentoGalon)`** · _función_
  Combustible de un tramo segun lo escrito: si se escribio el valor, ese; si
  no, con los galones y la formula de la bomba (galones x precio - descuento,
  redondeado). Precio vacio = el de la bomba; descuento vacio = galones x el
  descuento por galon de la bomba elegida en esa fecha.

### `src/paginas/cobros/terceros/ImportarNombresTerceros.tsx`

> Nombres de los terceros desde la "Matriz Terceros" de Excel.
>
> 1. Se elige el archivo; el navegador lee de cada hoja el nombre, la cedula
>    y las placas del tercero.
> 2. El servidor propone a que vehiculos de Flota se le pone cada nombre (por
>    placa o, si no, por la cedula del tenedor).
> 3. Al confirmar, el nombre queda como "Nombre del titular" del vehiculo
>    (se puede cambiar en Flota) y Pago a terceros lo muestra asi.

- **`ImportarNombresTerceros({...})`** · _componente React_
  Ventana: leer la matriz, ver a que vehiculos va cada nombre y confirmar.

### `src/paginas/cobros/terceros/LiquidarDueno.tsx`

> Liquidacion a un dueno (docs/Liq duenos ejemplo.xlsx), como la de Pago a
> terceros: se elige el grupo (y, si se quiere, un solo carro del grupo: los
> carros en sociedad tienen duenos distintos y se pagan aparte) y sus viajes, se escriben los conceptos, se ve el
> total y se descarga en Excel; "Registrar pago" ademas marca los viajes como
> pagados al dueno y guarda la liquidacion. Lo que no se pague pasa como saldo
> pendiente a la siguiente.
>
> Gastos de los carros (Celso, Miller, Luisa: se les paga cada semana): salen
> los gastos del libro que le tocaron a los carros del grupo y aun no se le han
> descontado; se marcan los que se descuentan ahora y los demas quedan para la
> siguiente liquidacion.
>
> Salen los viajes sin fecha de pago al dueno y los que ya la tienen (la fecha
> en que se le va a pagar, de los ultimos 30 dias o futura) pero no estan en
> ninguna liquidacion; se filtran por esa fecha.
>
> Los conceptos que se van escribiendo quedan como borrador en este navegador
> hasta que se registra.

- **`claveBorrador(grupo)`** · _función_
  Donde queda el borrador de un grupo en este navegador.

- **`leerBorrador(grupo)`** · _función_
  Borrador guardado de un grupo (el navegador puede no dejar leerlo).

- **`guardarBorrador(grupo, conceptos)`** · _función_
  Guarda o borra el borrador de un grupo.

- **`llaveGasto(g)`** · _función_
  Llave de un gasto pendiente (la causacion de un gasto en un carro).

- **`esFecha(f)`** · _función_
  Fecha valida "AAAA-MM-DD".

- **`conceptoValido(c)`** · _función_
  Sirve el concepto para liquidar: tiene descripcion y una cuenta que se entiende.

- **`conceptoIncompleto(c)`** · _función_
  Renglon a medio escribir o con una cuenta que no se entiende.

- **`LiquidarDueno({...})`** · _componente React_
  Ventana de la liquidacion a un dueno.

### `src/paginas/cobros/terceros/PagoTerceros.tsx`

> Pago a terceros: lo que se le paga al dueno de cada vehiculo tercero por sus
> viajes. Reemplaza la "Matriz Terceros" de Excel (una hoja por tercero).
>
> Por viaje se escribe lo pactado con el tercero (por tonelada o fijo), el
> adicional por transferencia, cuando entrego los documentos y su cuenta de
> cobro. El efectivo y el combustible salen de los anticipos de la bomba. Las
> retenciones se ven siempre y se descuentan solo si se marca. Se le paga el
> viernes (descargue lunes o martes: el de esa semana; de miercoles en
> adelante: el de la siguiente). "Por tercero" junta lo que se le debe a cada
> uno para registrar el pago de una vez.

- **`listo(v)`** · _función_
  Listo para pagar: pactado, con documentos y sin pagar.

- **`toneladas(kg)`** · _función_
  Kilos a toneladas para mostrar (34000 -> "34"); sin peso, "-".

- **`PagoTerceros()`** · _componente React_
  Pagina completa: totales, viajes o resumen por tercero, editor del viaje y registro de pago.

- **`EditarPago({...})`** · _componente React_
  Formulario del pago de un viaje: lo pactado, la transferencia, documentos, retenciones y fechas.

- **`LiquidarTercero({...})`** · _componente React_
  Liquidacion del pago a un tercero (docs/Liq Viaje Pago ejemplo.xlsx): se
  eligen el tercero y sus viajes, se ve el cuadro (viajes, descuentos,
  avances y flete total) y se descarga en Excel; "Registrar pago" ademas
  marca los viajes como pagados con la fecha y la cuenta de cobro.

### `src/paginas/cobros/terceros/excelLiquidacion.ts`

> Excel de la liquidacion del pago a un tercero, con el formato de
> docs/Liq Viaje Pago ejemplo.xlsx: fecha y placa arriba, los viajes, los
> DESCUENTOS, los AVANCES DEL VEHICULO y el flete total. Los totales van con
> formula (como en el ejemplo) para que se puedan ajustar en el Excel.
>
> exceljs se carga solo al descargar (import dinamico).

- **`fechaExcel(f)`** · _función_
  "2026-10-05" -> Date a mediodia local (que Excel no lo corra de dia).

- **`seccion(hoja, nombre)`** · _función_
  Titulo de una seccion (DESCUENTOS, AVANCES DEL VEHICULO) y su encabezado Descripcion / Valor.

- **`renglon(hoja, descripcion, valor, negrita)`** · _función_
  Un renglon "descripcion | valor" (B:F y G:H unidas). Devuelve la fila.

- **`agregarRenglones(hoja, renglones)`** · _función_
  Celdas de valor (columna G) de unos renglones, para las formulas.

- **`descargarLiquidacion(l, nombreArchivo)`** · _función_
  Arma y descarga el Excel de la liquidacion.

### `src/paginas/cobros/terceros/excelLiquidacionDueno.ts`

> Excel de la liquidacion a un dueno, con el formato de docs/Liq duenos
> ejemplo.xlsx: titulo "CUENTAS ... A ...", los viajes con sus 20 columnas, la
> suma, los conceptos y el total. Los totales van con formula, y las cuentas
> escritas en un concepto tambien, para poder ajustarlos en el Excel.
>
> exceljs se carga solo al descargar (import dinamico).

- **`fechaExcel(f)`** · _función_
  "2026-10-05" -> Date a mediodia local (que Excel no lo corra de dia).

- **`valorConcepto(c)`** · _función_
  Valor de un concepto: con la cuenta escrita como formula, si es una cuenta.

- **`renglon(hoja, descripcion, valor)`** · _función_
  Un renglon de conceptos: descripcion en K:Q y valor en R.

- **`suma(hoja, formula, resultado)`** · _función_
  Una suma sin borde, en la columna del saldo.

- **`descargarLiquidacionDueno(l)`** · _función_
  Arma y descarga el Excel de la liquidacion a un dueno.

### `src/paginas/cobros/terceros/liquidacionDuenos.ts`

> Liquidacion a un dueno (igual a docs/Liq duenos ejemplo.xlsx): sus viajes
> con el saldo de cada uno, los conceptos que se le suman o descuentan y lo
> que se le paga; lo que no se pague queda pendiente para la siguiente.
>
> No depende de exceljs: se prueba aparte (liquidacionDuenos.test.ts) y el
> Excel lo arma excelLiquidacionDueno.ts.

- **`fechaCuenta(fecha)`** · _función_
  "2026-07-08" -> "08-JULIO - 2026", como en el titulo del ejemplo.

- **`tituloCuenta(nombre, fecha)`** · _función_
  Titulo de la hoja: "CUENTAS MILLER A 08-JULIO - 2026".

- **`limpiarExpresion(texto)`** · _función_
  Deja una cuenta escrita como la entiende Excel: sin espacios ni puntos de mil y con punto decimal.

- **`evaluarExpresion(texto)`** · _función_
  Valor de una cuenta sencilla ("82000/12*2", "(5711800/14)*4"): numeros, + - *
  / y parentesis. null si no se entiende o da algo que no es un numero.

- **`filaDeViaje(f)`** · _función_
  La foto de un viaje para la liquidacion: su saldo sin los otros descuentos, que van como conceptos.

- **`conceptosAutomaticos(viajes, anterior)`** · _función_
  Los conceptos que salen solos: el saldo de la liquidacion anterior y los otros descuentos de los viajes.

- **`conceptoDeGasto(g, monto)`** · _función_
  Concepto de la liquidacion por un gasto del carro que se descuenta (el mismo texto que guarda el servidor).

- **`armarLiquidacionDueno(viajes, conceptos, {...})`** · _función_
  Arma la liquidacion. Sin valor pagado se le paga todo; con total negativo, nada (queda debiendo).

### `src/paginas/cobros/terceros/liquidacionPago.ts`

> Liquidacion del pago a un tercero (igual a docs/Liq Viaje Pago ejemplo.xlsx):
> el cuadro que se arma cada vez que se le paga, con sus viajes, los
> descuentos (retenciones y gestion financiera) y los avances (anticipos y
> poliza). Flete total = total de los viajes - descuentos - avances.
>
> No depende de exceljs: se prueba aparte (liquidacionPago.test.ts) y el
> Excel lo arma excelLiquidacion.ts.

- **`porMil(n)`** · _función_
  "1.234,5" del por mil para la descripcion del ICA.

- **`titulo(s)`** · _función_
  Nombre del cliente como en el ejemplo ("Ecoambiental").

- **`armarLiquidacion(viajes, {...})`** · _función_
  Arma la liquidacion de unos viajes (de un mismo tercero, ya pactados).
  - descontar: retenciones (retefuente 1 %, FOPAT 0,1 %, ICA por cliente),
    gestion financiera y la poliza RCE de cada manifiesto. Sin marcar solo se
    restan los anticipos.
  - cuenta: cuenta de cobro para los viajes que no tienen la suya.

### `src/paginas/cobros/terceros/liquidacionTerceros.ts`

> Cuentas del pago a terceros en el navegador, para que el formulario muestre
> el valor a pagar mientras se escribe. Son las mismas del backend
> (src/terceros.ts: liquidar); lo que se guarda lo calcula siempre el backend.

- **`liquidarTercero(d, bomba)`** · _función_
  Valor del tercero, retenciones y valor a pagar (efectivo y combustible salen de la bomba).

- **`numeroONulo(t)`** · _función_
  Texto del formulario a numero; vacio = null.

### `src/paginas/finanzas/cuentasConductores/CuentasViaje.tsx`

> Cuentas de viaje, por vehiculo: arriba cada carro de la flota propia con
> sus viajes del mes, lo gastado y el saldo con el conductor (clic para ver
> solo ese carro); abajo sus viajes con su producido conductor y su hoja de
> gastos (la que llena el conductor). El rol total filtra por empresa (Lopez
> o M&C) para las cuentas de cada dueno; M&C solo ve sus carros. Clic en un viaje
> abre la hoja: lo que recibio (anticipo de la bomba y transferencia, del
> Cuadro pagos, y las transferencias del gerente que se agregan aqui para
> completar el anticipo) y lo que gasto por concepto. El rojo de cada viaje es
> gastos - lo recibido (como en el cuadro SWK-973). El ACPM sale del combustible del
> anticipo y se puede corregir. Al guardar, los gastos quedan en el libro de
> gastos (gasto del vehiculo) y en Utilidades el viaje cuenta lo gastado.

- **`Saldo({...})`** · _componente React_
  Saldo con su color: verde si se le debe al conductor, rojo si el debe.

- **`porVehiculo(viajes)`** · _función_
  Resumen de cada vehiculo (por placa), en orden de placa.

- **`CuentasViaje({...})`** · _componente React_
  Cuentas de viaje del mes, por vehiculo.

- **`FormularioCuenta({...})`** · _componente React_
  La hoja de cuenta de un viaje.

### `src/paginas/finanzas/cuentasConductores/FletesConductor.tsx`

> Matriz de fletes conductor: para cada tarifa de la matriz de fletes de la
> empresa (la misma con que se cobra el viaje), lo que vale el viaje para el
> conductor (por tonelada o fijo), con su vigencia. Con ella se calcula el
> producido conductor de cada viaje. Solo se ve en este modulo. Se puede
> cargar del Excel (hoja con el bloque "FLETES CONDUCTOR", como TABLAS de
> SWK-973): cada nombre se busca entre las tarifas de la empresa.

- **`valorTexto(valor, tipo)`** · _función_
  Valor de la matriz como texto ("4.200.000 fijo" / "100.000 por ton" / "200.000 integro").

- **`FletesConductor()`** · _componente React_
  La matriz de fletes conductor.

- **`VentanaAgregar({...})`** · _componente React_
  Agregar un flete conductor a mano: se busca la tarifa (cliente y ruta) entre
  las de la matriz de la empresa y se abre su ventana para ponerle el valor.

- **`VentanaFlete({...})`** · _componente React_
  El flete conductor de una tarifa: historial y nuevo valor desde una fecha.

- **`VentanaImportar({...})`** · _componente React_
  Importar la matriz del Excel: lee el bloque "FLETES CONDUCTOR", muestra cuales encontro y las guarda.

### `src/paginas/finanzas/cuentasConductores/Liquidacion.tsx`

> Liquidacion de los conductores del mes (la que hace el gerente general):
> por conductor, el producido conductor de sus viajes (sobre el que van el %
> salarial y el de viaticos), lo de la nomina (sueldo, % y salud y pension),
> el rojo de sus cuentas de viaje y lo que se descuenta de sus prestamos.
> Total a pagar = neto de la nomina + rojo - prestamos.
>
> No espera la nomina: si la del mes aun no existe, SOFI hace el calculo
> provisional con las mismas reglas (ver nomina.provisional en el backend).
> "Liquidar" guarda la fecha en que el gerente lo liquida, aparte de la
> nomina. La "Hoja para el conductor" es lo que se le envia: sus viajes con
> anticipo, gastos y rojo, y el resumen (la parte gris del cuadro SWK-973);
> se imprime o se guarda en PDF. Una liquidacion hecha se muestra como quedo
> (la foto guardada), y sus cuentas de viaje y prestamos de ese mes no cambian
> sin quitarla antes.
>
> Viajes entre meses: "Quitar de este mes" saca un viaje que ya se le pago el
> mes anterior (por ejemplo el 28/10, que antes del corte del 27 al 26 entro
> en octubre) o lo pasa a otro mes; "Traer viajes" trae a este mes cualquier
> viaje del mes anterior o del siguiente (los que no se pueden, con la razon);
> "Salieron de este mes" muestra los que se pasaron a otro, con "Devolver".
>
> Los conductores sin viajes en el mes tambien salen (para traerles viajes),
> al final y en gris; no suman al total a pagar mientras no se liquiden.

- **`Liquidacion({...})`** · _componente React_
  Liquidacion de todos los conductores de un mes.

- **`Razon({...})`** · _componente React_
  Por que no se puede mover un viaje: en varias lineas y con el nombre del mes (el servidor manda "2026-11").

- **`sinViajes(c)`** · _función_
  Sin viajes en el mes y sin liquidar: sale al final, en gris, y no suma al total.

- **`intentar(accion, fn)`** · _función_
  Corre un cambio con accion (que recarga) y devuelve el error, o null si
  salio bien: para mostrarlo dentro de una ventana (el aviso de la pagina
  queda detras de ella).

- **`Renglon({...})`** · _componente React_
  Un renglon del desglose.

- **`DetalleLiquidacion({...})`** · _componente React_
  El desglose de la liquidacion de un conductor, sus prestamos y sus viajes.

- **`QuitarDelMes({...})`** · _componente React_
  Saca un viaje de la liquidacion de este mes: al mes anterior (si ya esta
  liquidado, ya se le pago ahi y no se le vuelve a pagar; si no, entra a esa
  liquidacion y se le paga ahi) o al siguiente. Con una nota del porque; si no
  se puede, el aviso sale en la ventana.

- **`TraerViajes({...})`** · _componente React_
  Viajes del conductor del mes anterior y del siguiente que cuentan en otro
  mes, por mes: "Traer aqui" los pasa a la liquidacion de este mes. Los que no
  se pueden (la liquidacion de donde salen ya esta hecha) salen con la razon;
  si algo falla, el aviso sale en la ventana.

- **`LiquidacionPorCarro({...})`** · _componente React_
  Liquidacion por carro de un conductor que manejo varios en el mes: cada
  dueno paga lo de su carro: sus viajes con cuenta (su % y su rojo); lo fijo
  de la nomina se reparte por los dias de cada carro. Los prestamos del mes se
  descuentan en el carro que se elija (si no, en el ultimo que se liquide).

- **`HojaConductor({...})`** · _componente React_
  La hoja que se le envia al conductor (la parte gris del cuadro SWK-973):
  sus viajes con el flete conductor, lo que recibio (anticipos y
  transferencias), lo que gasto y el rojo; y el resumen de su liquidacion: el
  %, el rojo, el sueldo, el seguro (salud y pension), los prestamos y el total.
  Abajo, "DEBE": cada prestamo que le queda pendiente (concepto y valor),
  se le haya descontado algo este mes o no.
  "Imprimir" la imprime o la guarda en PDF (solo la hoja, en blanco y negro).

- **`FilaPrestamo({...})`** · _componente React_
  Un prestamo: saldo y cuanto se descuenta este mes (vacio = no se descuenta).

### `src/paginas/finanzas/cuentasConductores/LiquidacionConductores.tsx`

> Pantalla Cuentas conductores: las cuentas de viaje de cada vehiculo de la
> flota propia y la liquidacion de sus conductores, mes a mes. Solo el rol
> total y M&C (M&C solo ve sus vehiculos; el rol total filtra por empresa,
> Lopez o M&C, para llevar las cuentas de cada dueno).
>
> La cuenta de cada vehiculo (el cuadro SWK-973) esta en Rentabilidad.
> - Cuentas de viaje: por vehiculo, la hoja de gastos de cada viaje (ver
>   CuentasViaje.tsx).
> - Liquidacion: por conductor, el producido conductor de sus viajes, lo de
>   la nomina, el saldo de sus cuentas de viaje y los prestamos; el total a
>   pagar y la marca de pagado (ver Liquidacion.tsx).
> - Prestamos: monto, saldo y lo descontado cada mes (ver Prestamos.tsx).
> - Fletes conductor: la matriz con que se calcula el producido conductor
>   (ver FletesConductor.tsx). Solo se ve aqui.

- **`LiquidacionConductores()`** · _componente React_
  Pantalla del modulo.

### `src/paginas/finanzas/cuentasConductores/Prestamos.tsx`

> Prestamos a los empleados: el monto, la cuota sugerida y lo descontado mes
> a mes, con su saldo. Cada mes se decide si se descuenta y cuanto (aqui, en
> la liquidacion del conductor o en la nomina: es el mismo dato).

- **`Prestamos({...})`** · _componente React_
  Lista de prestamos.

- **`FormularioPrestamo({...})`** · _componente React_
  Registrar o cambiar un prestamo.

### `src/paginas/finanzas/cuentasConductores/calculos.ts`

> Calculos del modulo Conductores en el navegador (los mismos de
> backend/src/calculoConductores.ts, para ver el resultado mientras se
> escribe) y lectura de la matriz de fletes conductor desde el Excel.

- **`c2(v)`** · _función_
  Centavos exactos.

- **`numero(v)`** · _función_
  Numero de un campo (vacio = 0).

- **`totalesCuenta(valores, combustible, recibido)`** · _función_
  Totales de la cuenta de viaje mientras se escribe: el ACPM vacio es el
  combustible de los anticipos; el saldo es gastos - lo recibido (positivo:
  se le debe al conductor; negativo: el conductor debe).

- **`textoSaldo(saldo)`** · _función_
  Texto del saldo con el conductor.

- **`texto(v)`** · _función_
  Texto de una celda para comparar encabezados.

- **`fecha(v)`** · _función_
  Fecha de una celda (Date o "AAAA-MM-DD") en "AAAA-MM-DD", o null.

- **`leerMatrizConductor(filas)`** · _función_
  La matriz de fletes conductor de una hoja (filas x columnas, como el Excel
  "SWK-973" hoja TABLAS): busca el titulo "FLETES CONDUCTOR", toma los
  encabezados de la fila de abajo (EMPRESA, VALOR, FECHA VIGENCIA, TIPO) y lee
  las filas hasta la primera sin nombre. Sin ese titulo, busca directamente
  una fila con EMPRESA y VALOR. Devuelve [] si no la encuentra.

- **`periodoConductores(mes)`** · _función_
  Fechas del periodo de un mes ("AAAA-MM"), para mostrarlas.

- **`textoPeriodo(mes)`** · _función_
  "del 27/10 al 26/11"

### `src/paginas/finanzas/cuentasPagar/CuentasPagar.tsx`

> Pantalla Cuentas por pagar (fase 1): facturas de proveedor, pagos y cartera
> de proveedores de Transportes Lopez y Transportes M&C.
>
> - Facturas: cada una con su total (el gasto), retenciones, neto a pagar,
>   lo pagado, el saldo y su estado. Clic muestra el detalle, sus pagos y las
>   acciones (editar, pagar, anular). Toda factura pasa por aqui, de credito o
>   de contado, y crea su gasto en el libro de Gastos.
> - Por proveedor: lo que se le debe a cada uno por edades (por vencer, 1-30,
>   31-60, 61-90 y mas de 90 dias de vencida).
> - Pagos: los comprobantes de egreso y a que facturas abonaron.
> - Proveedores y conceptos de retencion (las tarifas y bases minimas).
> - Facturas credito: el reporte de la contadora por mes o quincena (antes
>   estaba en Gastos).
> - Pasar un gasto a mano del libro (con proveedor) a una factura: se abre
>   el formulario lleno con ?reemplazar=<id del gasto>; al guardarla el gasto
>   a mano se anula (la factura crea el suyo).
> - Transportes M&C ve todo y registra, cambia y paga solo lo de su empresa;
>   los conceptos no los cambia.

- **`CuentasPagar()`** · _componente React_
  Pantalla de cuentas por pagar.

- **`DetalleFactura({...})`** · _componente React_
  Detalle de una factura: retenciones, gasto, pagos y acciones.

- **`PorEdades({...})`** · _componente React_
  Lo que se le debe a cada proveedor por edades de la deuda.

- **`TablaPagos({...})`** · _componente React_
  Pagos a proveedores con las facturas que abonaron.

- **`TablaProveedores({...})`** · _componente React_
  Proveedores con lo que se les debe.

- **`TablaConceptos({...})`** · _componente React_
  Conceptos de retencion: tarifas y bases minimas.

- **`ReporteCredito({...})`** · _componente React_
  Facturas credito para la contadora (mes o quincena): las del libro de gastos marcadas como credito.

### `src/paginas/finanzas/cuentasPagar/FormularioConcepto.tsx`

> Formulario de un concepto de retencion: tarifa de retefuente y su base
> minima (sobre el subtotal sin IVA), si lleva ReteIVA y con que tarifa, y la
> tarifa de ReteICA por mil con su base. Cambiarlo no toca las facturas ya
> registradas.

- **`FormularioConcepto({...})`** · _componente React_
  Formulario para crear o cambiar un concepto de retencion.

### `src/paginas/finanzas/cuentasPagar/FormularioFactura.tsx`

> Formulario de una factura de proveedor (Cuentas por pagar).
>
> - Proveedor (o uno nuevo ahi mismo), numero, fecha y vencimiento (la fecha
>   mas los dias de credito del proveedor, se puede cambiar).
> - Subtotal sin IVA e IVA (boton "19 %"). Con el concepto de retencion (el
>   del proveedor por defecto) se calculan retefuente, ReteIVA y ReteICA
>   mientras se escribe, con el porque de cada una; "Cambiar a mano" deja
>   escribirlas.
> - Abajo, las dos lecturas: el gasto (el total, que va a los carros o a la
>   empresa) y lo que se le paga al proveedor (el total menos retenciones).
> - El gasto: categoria, descripcion, si se causa de una vez o diferido, y a
>   quien se reparte (como en Gastos).
> - Con `reemplaza` (un gasto a mano del libro con proveedor): arranca lleno
>   con sus datos y al guardar ese gasto se anula (la factura crea el suyo).
> - Tipo de factura: a credito (queda por pagar) o de contado (queda pagada
>   sola en el mismo paso, en la fecha de la factura salvo que se diga otra,
>   con su forma y referencia).

- **`num(v)`** · _función_
  Numero escrito a pesos (vacio = 0).

- **`FormularioFactura({...})`** · _componente React_
  Formulario para registrar o cambiar una factura de proveedor.

### `src/paginas/finanzas/cuentasPagar/FormularioPago.tsx`

> Registrar o corregir un pago a un proveedor (comprobante de egreso):
> empresa, proveedor, CUANDO se hizo el pago (se pregunta siempre, no se
> asume hoy), forma de pago y referencia (sin datos bancarios), y cuanto se
> abona a cada factura con saldo. "Pagar todo" llena el saldo de cada una; un
> abono no puede pasar del saldo de su factura.
>
> Al corregir (pago): empresa y proveedor quedan fijos; se cambian la fecha,
> la forma, la referencia, la nota y a que facturas abona. El saldo de cada
> factura cuenta de nuevo lo que este pago le habia abonado.

- **`FormularioPago({...})`** · _componente React_
  Formulario de un pago. inicial: la factura desde la que se abrio (se preselecciona). pago: el que se corrige.

### `src/paginas/finanzas/cuentasPagar/FormularioProveedor.tsx`

> Formulario de un proveedor: NIT, nombre, lo que cambia sus retenciones
> (responsable de IVA, autorretenedor, si se le retiene ICA y su concepto por
> defecto), los dias de credito y un contacto. Sin datos bancarios.

- **`FormularioProveedor({...})`** · _componente React_
  Formulario para crear o cambiar un proveedor.

### `src/paginas/finanzas/cuentasPagar/retenciones.ts`

> Retenciones de una factura de proveedor, para verlas mientras se escribe.
> Es la misma regla del servidor (backend/src/retenciones.ts), que es el que
> las guarda: si cambia alla, cambia aqui.
>
> - Retefuente: tarifa del concepto sobre el subtotal SIN IVA, si llega a la
>   base minima. Al autorretenedor no se le practica.
> - ReteIVA: tarifa sobre el IVA, si el concepto la lleva, el proveedor es
>   responsable de IVA y el subtotal llega a la base minima.
> - ReteICA: por mil sobre el subtotal, si el proveedor la lleva y llega a la
>   base minima de ICA.

- **`pesos(n)`** · _función_
  Pesos con puntos de miles.

- **`calcularRetenciones(subtotal, iva, concepto, proveedor)`** · _función_
  Retenciones de una factura segun el concepto y el proveedor.

- **`vencimientoDe(fecha, diasCredito)`** · _función_
  Vencimiento: la fecha de la factura mas los dias de credito.

### `src/paginas/finanzas/gastos/Creditos.tsx`

> Creditos de las dos empresas: monto, plazo, la cuota que cobra el banco, la
> tasa mensual (opcional: si no se escribe se deduce de la cuota), el
> 4 x 1000 que se le descuenta a cada cuota y a quien se reparte cada
> cuota. Clic en un credito muestra su tabla de amortizacion (capital,
> interes y saldo) y deja registrar el pago de cada cuota: al pagarla se crea
> su gasto en el libro con el reparto del credito. Las cuotas anteriores a la
> fecha de inicio de los gastos solo se marcan pagadas (para que el saldo
> cuadre). La tabla se exporta a Excel.
>
> Si la primera cuota es del pasado, al crear el credito se registran pagadas
> todas las cuotas hasta hoy, cada una en su fecha y por el valor de la tabla
> (lo mismo con el boton "Registrar pagos hasta hoy" de cada credito). Si un
> dueno no pago alguna, se saca en la pestana Descontar.

- **`tasaSegunCuota(monto, plazo, cuota)`** · _función_
  Tasa mensual (en fraccion) que da la cuota del banco, como la calcula el
  servidor (prorrateo.ts, tasaImplicita), solo para mostrarla; null si la
  cuota no alcanza a pagar el monto.

- **`exportarTabla(c)`** · _función_
  Descarga la tabla de amortizacion del credito.

- **`Creditos({...})`** · _componente React_
  Lista de creditos con su tabla de amortizacion.

- **`TablaAmortizacion({...})`** · _componente React_
  Tabla de amortizacion de un credito con el pago de cada cuota.

- **`FormularioCredito({...})`** · _componente React_
  Formulario para crear o cambiar un credito.

### `src/paginas/finanzas/gastos/Descontar.tsx`

> Descontar: cuando un dueno o socio no tiene con que pagar su parte de una
> cuota de un credito, la pagan los demas carros. Aqui se saca ese vehiculo
> (o socio) de las cuotas que no pago: su parte se le carga al resto de los
> carros de la cuota (se rehace el reparto de su gasto, si el mes esta
> abierto) y queda como deuda con la empresa, a nombre del mismo vehiculo o
> de un socio (el dueno). Abajo, la deuda de cada uno con lo que ha abonado;
> cada abono entra como ingreso de la empresa en el libro.

- **`clave(tipo, id)`** · _función_
  Clave de un vehiculo o socio.

- **`deClave(c)`** · _función_
  Tipo e id de una clave.

- **`Descontar({...})`** · _componente React_
  Pestana Descontar del modulo de gastos.

- **`FormularioDescontar({...})`** · _componente React_
  Saca un vehiculo o socio de un rango de cuotas pagadas de un credito.

- **`DetalleDeuda({...})`** · _componente React_
  Las cuotas que no pago, sus abonos y el formulario para abonar.

### `src/paginas/finanzas/gastos/DeudasSocios.tsx`

> Deudas de socios: lo que cada socio le debe a la empresa (una cuenta por
> cobrar), que pagan sus vehiculos.
>
> - Una deuda es del socio; al crearla se eligen sus vehiculos y se divide
>   entre ellos por su participacion en cada uno o en partes iguales. Es una
>   sola deuda: se ve a nombre del socio y en cada vehiculo con su parte.
> - Gasto aplazado: el socio pidio no asumir un gasto ese mes; la empresa lo
>   cubre y en el reparto de ese mes vuelve al fondo de sus vehiculos. La
>   rentabilidad no cambia (el gasto si ocurrio).
> - Prestamo o anticipo, y saldo anterior (lo que ya debia).
> - Abonar: descontarlo en el reparto de un mes (sale del fondo de los
>   vehiculos de la deuda) o un pago directo del socio. El reparto no lo
>   descuenta solo: avisa de las deudas y aqui se decide cuanto.

- **`DeudasSocios()`** · _componente React_
  Vista Deudas de socios del libro de gastos.

- **`DetalleDeuda({...})`** · _componente React_
  Detalle de una deuda: la parte de cada vehiculo, los abonos y el formulario para abonar.

- **`FormularioDeuda({...})`** · _componente React_
  Formulario de una deuda nueva: socio, tipo, sus vehiculos y como se divide.

### `src/paginas/finanzas/gastos/FormularioGasto.tsx`

> Formulario de un gasto. Arriba se elige como es el gasto y los campos
> cambian:
> - Pago unico (lo normal): solo la fecha de pago (o, si aun no se paga, la
>   fecha del gasto). Sin causacion ni cuotas.
> - Recurrente (arriendo, honorarios, servicios): el valor, cada cuanto se
>   repite (mes o quincena), desde cuando y hasta cuando. El sistema genera
>   el gasto de cada periodo por pagar; si el valor cambia, se cambia en
>   Recurrentes desde una fecha y el historico queda.
> - Diferido (se paga una vez y se causa en cuotas, como un seguro anual):
>   fecha de pago, desde cuando se causa y en cuantas cuotas (mensuales o
>   quincenales).
> Las facturas de proveedor van en Cuentas por pagar (retenciones, vencimiento
> y abonos): aqui ya no se escribe proveedor ni factura (solo se ven en los
> gastos viejos que los tienen). Un recurrente se puede atar a un proveedor de
> Cuentas por pagar: cada periodo crea alla su factura. Siempre: el link del
> soporte. Antes de guardar se buscan
> gastos repetidos (la factura que llega por correo y en fisico): si hay uno
> parecido se pregunta si es el mismo, y si lo es no se guarda otra vez.

- **`FormularioGasto({...})`** · _componente React_
  Formulario para crear, editar o duplicar un gasto, o crear o cambiar un recurrente.

### `src/paginas/finanzas/gastos/Gastos.tsx`

> Pantalla Gastos: el libro unico de gastos de Transportes Lopez y
> Transportes M&C (fase 1 del modulo de gastos, prorrateo y reparto).
>
> - Libro: cada gasto con su empresa, categoria, causacion (a que mes
>   corresponde), pago y a quien se reparte. Clic en un gasto muestra cuanto
>   le toco a cada vehiculo o socio. Exportar saca lo que esta en pantalla.
> - Por vehiculo: lo que le toco a cada vehiculo y socio en un mes.
> - Recurrentes: los gastos que se repiten cada mes o quincena, con el
>   historial de su valor (ver Recurrentes.tsx).
> - Deudas de socios: lo que cada socio le debe a la empresa, que pagan sus
>   vehiculos; se descuenta en los repartos (ver DeudasSocios.tsx).
> - Las facturas de proveedor (y su reporte de facturas credito) van en
>   Cuentas por pagar; un gasto a mano con proveedor se puede pasar alla.
> - Creditos: tabla de amortizacion y pago de cuotas (ver Creditos.tsx).
> - Descontar: sacar de cuotas pagadas al vehiculo o socio que no pago; su
>   parte la cubren los demas carros y queda como deuda con la empresa, con
>   sus abonos (ver Descontar.tsx).
> - El formulario cambia segun como es el gasto (ver FormularioGasto.tsx).
> - El rol total cierra meses (sus gastos ya no cambian) y fija la fecha
>   desde la que se registran. Transportes M&C solo ve lo de su empresa.

- **`resumenDestino(g)`** · _función_
  A quien va el gasto, en pocas palabras ("CELSO + 13 vehiculos").

- **`deVehiculosDeTodos(destinos, opciones)`** · _función_
  El gasto va solo a vehiculos visibles para todos (XGJ-197): M&C lo puede cambiar aunque sea de T. Lopez.

- **`Gastos()`** · _componente React_
  Pantalla de gastos.

- **`DetalleGasto({...})`** · _componente React_
  Lo que le toco a cada vehiculo o socio, las causaciones y las acciones del gasto.

- **`PorVehiculo({...})`** · _componente React_
  Lo que le toco a cada vehiculo y socio en un mes (por fecha de causacion).

- **`VentanaCierres({...})`** · _componente React_
  Cierre de meses y fecha desde la que se registran gastos (solo el rol total).

- **`VentanaConcepto({...})`** · _componente React_
  Corrige la categoria y la descripcion de un gasto (cualquier origen; no cambia valores ni reparto).

### `src/paginas/finanzas/gastos/Recurrentes.tsx`

> Vista Recurrentes del libro de gastos: los gastos que se repiten cada mes o
> quincena (arriendo, honorarios, servicios). El sistema crea el gasto de
> cada periodo por pagar con el valor vigente. Cuando el valor cambia se
> registra desde una fecha: los periodos anteriores conservan el suyo y el
> historial queda a la vista.

- **`Recurrentes({...})`** · _componente React_
  Lista de recurrentes con su historial de valores.

- **`VentanaNuevoValor({...})`** · _componente React_
  El valor de un recurrente cambia desde una fecha (el historial queda).

### `src/paginas/finanzas/gastos/ReporteFacturas.tsx`

> Vista "Facturas credito" del libro de gastos: el reporte que pide la
> contadora cada mes o quincena, con las facturas marcadas como credito.
> Se ve en pantalla y se descarga en Excel.

- **`ReporteFacturas({...})`** · _componente React_
  Reporte de facturas credito de un mes o una quincena.

### `src/paginas/finanzas/gastos/SelectorDestinos.tsx`

> A quien va un gasto (o la cuota de un credito): se marcan los vehiculos uno
> por uno, con los atajos "Lopez", "M&C" y "Todos" (cada carro marcado asume una
> parte, o las que se le escriban al lado: "x 2"), y se agregan partes
> directas a socios (valor fijo, porcentaje, o una parte igual a la de un
> carro). "La empresa" toma una parte de lo que la empresa asume (no se le
> carga a ningun carro: baja la rentabilidad de la empresa). Debajo, la vista
> previa de cuanto le toca a cada uno.

- **`SelectorDestinos({...})`** · _componente React_
  Selector de vehiculos y socios de un gasto.

### `src/paginas/finanzas/gastos/destinos.ts`

> Destinos de un gasto en el formulario: los vehiculos marcados (una parte
> cada uno, o las que se le pongan: un carro puede asumir 2 o mas partes) y las
> partes directas a socios. Sin React: se prueba aparte
> (destinos.test.ts). El reparto de verdad lo hace el backend al guardar;
> aqui solo se arma lo que se envia y una vista previa.

- **`vehiculosDe(opciones, empresa)`** · _función_
  Ids de los vehiculos activos de una empresa (o de las dos): los atajos "Lopez", "M&C" y "Todos".

- **`aDestinos(s)`** · _función_
  La seleccion del formulario como destinos para enviar (se omiten las partes de socio incompletas).

- **`partesDe(s, id)`** · _función_
  Las partes que asume un vehiculo marcado (1 si no se escribio otra cosa o no es valida).

- **`aSeleccion(destinos)`** · _función_
  Los destinos guardados de vuelta a la seleccion del formulario (para editar o duplicar).

- **`vistaPrevia(monto, s)`** · _función_
  Vista previa: cuanto va directo a socios, cuanto queda para repartir y
  cuanto le toca a cada parte (vehiculo marcado, la empresa o socio "por partes").
  `problema` dice por que no se puede guardar todavia.

### `src/paginas/finanzas/gastos/facturasCredito.ts`

> Reporte de facturas credito para la contadora: las facturas marcadas como
> credito de un mes o de una quincena (del 1 al 15, o del 16 a fin de mes),
> por la fecha del gasto (la de la factura).

- **`rangoDe(periodo)`** · _función_
  Primer y ultimo dia de un periodo del reporte.

- **`facturasCredito(gastos, periodo, empresa)`** · _función_
  Las facturas credito (no anuladas) de una empresa (o de las dos) en el periodo, por fecha.

### `src/paginas/finanzas/liquidacionViajes/ControlExcedentes.tsx`

> Control de excedentes (Liquidacion de viajes): con algunos clientes (Aburra
> Limpio) se factura el SICETAC pero el viaje vale lo ACORDADO; la diferencia
> se le debe al cliente y se devuelve con viajes de CRUCE (sin factura). Como
> el Excel "Control fletes Aburra": cada viaje con su factura, lo acordado, la
> diferencia y el saldo a favor del cliente, y aviso cuando alcanza para un
> cruce. El rol total arma el acuerdo (desde cuando, saldo inicial) y los
> valores acordados de cada tarifa con su vigencia.

- **`toneladas(kg)`** · _función_
  Toneladas con dos decimales ("32,70").

- **`leerNumero(t)`** · _función_
  Numero escrito ("120.000" o "120000") o null.

- **`ControlExcedentes({...})`** · _componente React_
  La ventana: un acuerdo por cliente (pestanas si hay varios).

- **`Acuerdo({...})`** · _componente React_
  Un acuerdo: saldo, tabla de viajes y (rol total) su configuracion.

- **`Configuracion({...})`** · _componente React_
  El acuerdo (desde, saldo inicial) y los valores acordados de cada tarifa del cliente.

- **`NuevoAcuerdo({...})`** · _componente React_
  Crear el acuerdo de otro cliente (rol total): la razon social de sus tarifas, desde cuando y el saldo inicial.

### `src/paginas/finanzas/liquidacionViajes/LiquidacionViajes.tsx`

> Liquidacion de viajes: cuanto se le paga a cada quien por cada viaje (el
> dueno o el tercero) despues de los impuestos y descuentos de la factura
> (reemplaza el Excel "ejemplo rentabilidad"). Lo que deja cada carro y la
> empresa esta en Rentabilidad. Una pestana por grupo de
> carros (TERCEROS, CELSO, MAURICIO, MILLER, SOCIEDAD, JTY-221, SWK-973,
> XGJ-197); las cuentas las hace el backend (src/rentabilidad.ts) con lo que
> ya esta en el Cuadro pagos, Anticipos y Pago a terceros.
>
> Clic en un viaje: se corrigen a mano la comision, T. Lopez, el descargue,
> la poliza, el ReteICA del cliente y la fecha en que se repartio la ganancia.
> De entrada se ven todos los grupos juntos. Exportar descarga en Excel solo
> lo que esta en pantalla (pestana, busqueda y filtros), una hoja por grupo. "Liquidar dueno" arma las cuentas de un
> dueno (ver LiquidarDueno.tsx).

- **`descuentosEmpresa(f)`** · _función_
  Retenciones del flete de la empresa (retefuente y FOPAT, ICA y Supertransporte; la comision bancaria no).

- **`fechaO(f)`** · _función_
  Fecha corta o "-".

- **`dias(fechas)`** · _función_
  Dias de entrega de un anticipo (un viaje puede tener varios).

- **`celdaAnticipo(valor, fechas)`** · _función_
  Valor de un anticipo con los dias en que se entrego.

- **`columnasInicio(terceros)`** · _función_
  Columnas comunes al principio de las dos tablas.

- **`columnasFin(terceros)`** · _función_
  Fechas al final (terceros: "Pago al tercero" y reparto de la ganancia; socios: "Pago al dueno").

- **`estadoRevision(f)`** · _función_
  "Revisado" o "Sin revisar" (para filtrar y ordenar).

- **`celdaRevision(f)`** · _función_
  Estado de revision con la fecha (y quien, al pasar el mouse) debajo.

- **`Rentabilidad()`** · _componente React_
  Pagina de la rentabilidad.

- **`enCampo(n)`** · _función_
  Texto de un numero para un campo (null = vacio).

- **`EditarRentabilidad({...})`** · _componente React_
  Lo que se corrige a mano en un viaje para la rentabilidad. Vacio = el valor
  de siempre (el que se muestra en gris).

- **`VentanaMatrices({...})`** · _componente React_
  Matrices de la rentabilidad: comision y T. Lopez por cliente, y ReteICA por
  cliente. Se pueden cargar del Excel (hojas "Matriz Comisiones" y "Matriz
  Retenciones") y corregir aqui. El nombre del cliente se busca dentro del de
  la empresa del viaje (CORAME tambien encuentra CARTONES AMERICA). Cada
  comision puede llevar municipio de cargue y/o de descargue (por sitio o ruta).

- **`VentanaParametros({...})`** · _componente React_
  El "% empresa" (lo que Transportes Lopez le descuenta a cada viaje de sus
  carros, 5 % del flete) y los "despachos" de Cartones America (pesos por
  tonelada del viaje, 3.000): valen para todos los viajes; en cada viaje se
  pueden corregir o quitar.

### `src/paginas/finanzas/liquidacionViajes/excelRentabilidad.ts`

> Excel de la rentabilidad con las columnas de docs/ejemplo rentabilidad.xlsx:
> una hoja por grupo (TERCEROS, CELSO, MAURICIO...). Los saldos, la
> rentabilidad y la ganancia van con formula (como en el ejemplo) para que se
> puedan ajustar en el Excel; al final, los totales.
>
> exceljs se carga solo al descargar (import dinamico).

- **`m(id, titulo, valor, formula)`** · _función_
  Columna de plata (se suma en los totales); con formula si se da.

- **`t(id, titulo, valor)`** · _función_
  Columna de texto.

- **`d(id, titulo, valor)`** · _función_
  Columna de fecha.

- **`dias(fechas)`** · _función_
  Dias de entrega de un anticipo (un viaje puede tener varios).

- **`columnasSocio(grupo)`** · _función_
  Columnas de la hoja de un socio o carro propio (saldo = lo que se le paga al dueno).

- **`fechaExcel(f)`** · _función_
  "2026-10-05" -> Date a mediodia local (que Excel no lo corra de dia).

- **`letra(n)`** · _función_
  Letra de la columna n (1 = A, 27 = AA).

- **`hojaGrupo(hoja, grupo, filas)`** · _función_
  Escribe una hoja: encabezado azul, una fila por viaje (con sus formulas) y los totales.

- **`descargarRentabilidad(grupos, nombreArchivo)`** · _función_
  Arma y descarga el Excel con una hoja por grupo (en el orden dado).

- **`leerMatrices(archivo)`** · _función_
  Lee las matrices del Excel de rentabilidad: "Matriz Comisiones" (CLIENTES,
  COM, LOPEZ) y "Matriz Retenciones" (EMPRESA, RETEFUENTE, RETEICA, LUGAR).
  Las filas sin cliente o sin numero se saltan.

### `src/paginas/finanzas/nomina/Empleados.tsx`

> Empleados de las dos empresas: conductores (con su vehiculo por fechas,
> riesgo ARL IV y su % del producido) y personal de oficina (con a quien se
> reparte su costo: vehiculos y/o socios, como un gasto).

- **`salarioTexto(e)`** · _función_
  Salario del empleado en texto ("Minimo + 200.000").

- **`Empleados({...})`** · _componente React_
  Lista de empleados con su formulario.

- **`DetalleEmpleado({...})`** · _componente React_
  Historial de vehiculos (conductor) o reparto (oficina) y acciones.

- **`FormularioEmpleado({...})`** · _componente React_
  Formulario de un empleado.

### `src/paginas/finanzas/nomina/GastoLinea.tsx`

> Lo que una linea de nomina carga al gasto (los vehiculos o el reparto del
> empleado de oficina):
> - Un checkbox por concepto (sueldo, auxilio, % y viaticos, cada aporte y
>   cada provision): marcado va al gasto, desmarcado no (por ejemplo, de un
>   empleado solo cesantias e intereses). Lo que se le paga no cambia. Se
>   recuerda para la nomina siguiente.
> - UPC adicional: lo que se paga por cada beneficiario adicional en salud
>   (puede no ser empleado, por ejemplo un familiar del conductor): su cedula,
>   su nombre, el valor y el vehiculo al que se carga. El cotizante es el
>   empleado de la linea. Va con la salud en la planilla y la paga la empresa.
> - Conductor: el porcentaje de su costo que va a cada vehiculo que manejo
>   (lo que produjo en cada uno y los dias que tuvo cada uno, aunque en
>   alguno no haya hecho viajes). Se puede corregir y queda guardado.

- **`GastoLinea({...})`** · _componente React_
  El bloque del gasto de una linea.

### `src/paginas/finanzas/nomina/Nomina.tsx`

> Pantalla Nomina (fase 2 del modulo de gastos): liquidaciones por periodo,
> empleados y parametros por ano.
>
> - Liquidacion: se crea con desde y hasta y trae a los empleados activos.
>   El producido de cada conductor es su PRODUCIDO CONDUCTOR (matriz de fletes
>   conductor del modulo Cuentas vehiculos; no el flete de la empresa).
>   Cada conductor muestra tambien el saldo de sus cuentas de viaje, sus
>   prestamos (lo que se descuenta el mes, editable: es el mismo dato que en
>   la liquidacion) y el total a pagar.
>   El producido sale de los viajes del sistema (de
>   los vehiculos que manejaba en el mes del producido; por defecto el mes en
>   que empieza la nomina) y se puede ver viaje por viaje. Si hace falta se
>   escribe a mano y se puede volver al del sistema. En cada linea tambien
>   van los dias, el vehiculo y un ajuste con nota. Se ve lo que se le paga al empleado y el
>   costo del empleador (aportes redondeados a la centena + provisiones).
> - Los conductores se liquidan en Cuentas conductores > Liquidacion: al
>   liquidarlo su costo ya se carga a sus vehiculos, y aqui su linea queda con
>   esos valores (aviso "Liquidado", sin editar) y los viajes que se tomaron.
> - Cerrar la nomina la deja para planillas y contabilidad: guarda el calculo
>   y lleva a gastos a los que aun no tienen el suyo (oficina y conductores
>   sin liquidar), causado por dias entre los meses del periodo: el del
>   conductor a su vehiculo, el de oficina a su reparto. Reabrir los borra
>   (no los de las liquidaciones de conductores).
> - Exportar saca el Excel con las columnas del modelo de nomina.

- **`Nomina()`** · _componente React_
  Pantalla de nomina.

- **`periodo(n)`** · _función_
  "21/10 - 20/11/2026".

- **`Liquidaciones({...})`** · _componente React_
  Liquidaciones: elegir una nomina, editar sus lineas, aprobar o reabrir.

- **`CampoValor({...})`** · _componente React_
  Numero que se guarda al salir del campo (si cambio).

- **`FilaLinea({...})`** · _componente React_
  Una linea de la nomina y, al abrirla, el detalle de cada concepto.

- **`Titulo({...})`** · _componente React_
  Titulo de un bloque del detalle.

- **`Renglon({...})`** · _componente React_
  Un renglon del detalle: en cero sale apagado; el total, resaltado.

- **`PeriodoProducido({...})`** · _componente React_
  De donde sale el producido (por defecto el mes en que empieza la nomina); se puede cambiar en borrador.

- **`VentanaViajes({...})`** · _componente React_
  Los viajes del sistema que suman el producido de un conductor, por vehiculo.

- **`NuevaNomina({...})`** · _componente React_
  Crear una nomina: por defecto el periodo que sigue a la ultima.

### `src/paginas/finanzas/nomina/Parametros.tsx`

> Parametros de nomina por ano: minimo, auxilio de transporte y todos los
> porcentajes (empleado y empleador, ARL por nivel de riesgo). La nomina usa
> los del ano en que termina el periodo. Solo el rol total los cambia.

- **`Parametros({...})`** · _componente React_
  Tabla de parametros por ano.

- **`FormularioParametros({...})`** · _componente React_
  Formulario de los parametros de un ano.

### `src/paginas/finanzas/nomina/excelNomina.ts`

> Excel de una nomina con las mismas columnas del "Modelo Nomina" que se
> llevaba a mano (empleado y empleador), pero con los aportes ya redondeados
> una sola vez y el costo del empleador sin contar dos veces pension, ARL y
> caja. Una fila por empleado y la fila de totales que agrega descargarTabla.
> Trae tambien la UPC adicional y la salud total con UPC (para la planilla),
> el gasto que va a los vehiculos y el reparto de cada conductor.

- **`exportarNomina(n)`** · _función_
  Descarga el Excel de la nomina.

### `src/paginas/finanzas/rentabilidad/AjusteHistorico.tsx`

> Reparto a socios > Ajuste historico (solo el rol total): calculo
> promediado de lo que no se les cobro a los carros antes de SOFI (aportes y
> prestaciones de sus conductores y su parte de la oficina), con todo
> editable porque nada se sabe con certeza (ver calculoAjusteHistorico.ts). Se
> guarda en el servidor para seguirlo ajustando; el calculo es del navegador.

- **`Numero({...})`** · _componente React_
  Campo numerico que deja el texto mientras se escribe.

- **`Mes({...})`** · _componente React_
  Campo de mes (AAAA-MM); vacio = lo general.

- **`exportar(a, r)`** · _función_
  Descarga el ajuste en Excel: por carro, por socio, por carro y año, y los parametros.

- **`EstadosFinancieros({...})`** · _componente React_
  Gastos de administracion de los estados financieros por año: que conceptos
  son de oficina y cuanto va a la oficina de cada año. Se puede pegar un
  bloque copiado de Excel (conceptos en filas, años en columnas) desde la
  celda donde se pega.

- **`AjusteHistorico()`** · _componente React_
  Pantalla del ajuste historico.

### `src/paginas/finanzas/rentabilidad/CuentaVehiculo.tsx`

> Cuenta del vehiculo (lo que era el cuadro SWK-973 en Excel): arriba cada
> carro de la flota propia con lo que produjo y lo que le queda en el mes
> (clic para verlo); abajo, del carro elegido:
> - Sus viajes: flete de la empresa, descuentos, producido (flete -
>   descuentos), anticipo, saldo al dueno con su fecha de pago y, del
>   conductor, su flete conductor (integro o no), lo que gana (el % o el
>   integro), lo que gasto y el rojo.
> - El resumen del mes: la cascada de Utilidades (fletes, descuentos,
>   anticipos y gastos directos, nomina del conductor, generales y lo que
>   queda), con los colores de Rentabilidad.
> - Lo de cada conductor por los viajes de este carro.
> Todo sale de lo que ya esta en el sistema (Rentabilidad, Cuentas de viaje,
> Gastos y Nomina); si el mes esta aprobado en Utilidades, es la foto aprobada.

- **`gastosDe(c)`** · _función_
  Gastos del carro en el mes: anticipos y directos, conductor y generales.

- **`CuentaVehiculo({...})`** · _componente React_
  Cuentas de los vehiculos del mes.

### `src/paginas/finanzas/rentabilidad/DesgloseVehiculo.tsx`

> Desglose de un carro en el mes con la forma del cuadro de antes (SWK-973),
> el mismo en Rentabilidad, en Reparto a socios y en la cuenta del vehiculo:
> 1. Producido: lo que pagan los clientes menos los descuentos del viaje.
> 2. Lo del conductor: los anticipos (lo que se le dio en los viajes), el
>    sueldo (% + rojo + sueldo: el rojo lo asume el conductor, se le descuenta
>    al liquidarlo) y lo que la empresa paga por el (pension, ARL, caja, prima,
>    cesantias, intereses, vacaciones...), uno por uno.
> 3. Arreglos y gastos del carro, y 4. gastos generales, por tipo de gasto.
> 5. Queda: producido - todo lo anterior (la utilidad del carro).
> 6. El fondo: + mes anterior = antes de repartir; la base que se deja en el
>    carro; - repartimos = lo que queda. Lo pagado al dueno es solo dato.
> Los colores son los del desglose de Rentabilidad.

- **`Renglon({...})`** · _componente React_
  Un renglon: los que restan con "-", los ingresos repartidos (negativos) con "+"; "=" es un total.

- **`Titulo({...})`** · _componente React_
  Titulo de un bloque.

- **`GastosPorTipo({...})`** · _componente React_
  Los gastos del libro de un paso, por tipo de gasto: la categoria con su subtotal y debajo cada gasto.

- **`FilasCategoria({...})`** · _componente React_
  Una categoria: su pastilla de color y subtotal; sus gastos debajo (si son varios).

- **`DesgloseVehiculo({...})`** · _componente React_
  El desglose de un carro en el mes, como el cuadro SWK-973 (ver arriba).

### `src/paginas/finanzas/rentabilidad/Empresa.tsx`

> Estado de resultados de la empresa en el mes (lo que es de la empresa y no
> se reparte entre socios), con los colores del desglose de Rentabilidad:
>   + rentabilidad de los viajes de terceros (antes del anticipo de renta)
>   + reconocidos de todos los carros (convenio entre empresas: son de la
>     empresa, con los descuentos de su factura)
>   + T. Lopez cobrado en los viajes
>   - gastos que asume la empresa (los que en el libro van a "Empresa")
>   = utilidad de la empresa.
> El anticipo de renta va aparte: es impuesto pagado por adelantado que se
> cruza en la declaracion (el de terceros y reconocidos lo asume la empresa;
> el de los carros de socios se les descuenta a ellos).
> Transportes M&C no ve lo de los terceros (se lo quita el servidor).
> "Generar reporte" descarga el Excel completo, con cada descuento de los
> viajes de terceros y de los reconocidos (ver excelReporteEmpresa.ts).

- **`Renglon({...})`** · _componente React_
  Un renglon del estado de resultados: "+" suma, "-" resta, "=" total.

- **`Titulo({...})`** · _componente React_
  Titulo de un bloque.

- **`Empresa({...})`** · _componente React_
  Estado de resultados de la empresa del mes.

### `src/paginas/finanzas/rentabilidad/FondosReparto.tsx`

> Fondos y reparto del mes (como la hoja de la SWK-973): por vehiculo, el
> saldo del mes anterior + la utilidad = lo que hay antes de repartir (lo que
> se le pago al dueno por los viajes se muestra como dato: no resta); menos la base (lo que se deja por si
> el carro se accidenta o necesita un arreglo mayor) = disponible. El rol
> total escribe cuanto se reparte de cada carro ("Repartimos"; se sugiere el
> disponible), recalcula y aprueba carro por carro (o todos los que falten).
> Un carro sin aprobar no repartio nada: su saldo pasa completo al mes
> siguiente. Debajo, lo que le toca a cada socio:
> su parte de lo repartido menos el 4 x 1000, menos sus gastos propios = neto
> del mes (lo pagado por los viajes y lo que el recibio, solo como dato).

- **`FondosReparto({...})`** · _componente React_
  Fondos, "Repartimos", aprobacion y reparto por socio del mes.

- **`VentanaFondos({...})`** · _componente React_
  Base y saldo inicial del fondo de cada vehiculo, y el 4 x 1000 (rol total).

### `src/paginas/finanzas/rentabilidad/Participaciones.tsx`

> Participaciones: de quien es cada vehiculo de la flota propia y en que
> porcentaje (100 % del dueno, o una sociedad), con vigencia. Una nueva
> participacion empieza en una fecha y la anterior se cierra el dia antes;
> los meses anteriores no cambian. Los socios (tambien los externos) se crean
> en la pestana Socios. Solo el
> rol total cambia algo.

- **`Participaciones({...})`** · _componente React_
  Lista de vehiculos con su participacion.

- **`FormularioParticipacion({...})`** · _componente React_
  Nueva participacion de un vehiculo desde una fecha (por defecto, 50/50 si se agrega un segundo socio).

### `src/paginas/finanzas/rentabilidad/PeriodoReparto.tsx`

> El periodo de un mes del reparto (Reparto a socios y Rentabilidad): va del
> dia siguiente al cierre del mes anterior hasta el cierre de este, como las
> cuentas de los conductores (por defecto el 26: noviembre = del 27 de octubre
> al 26 de noviembre). El rol total puede mover el cierre de un mes; el mes
> siguiente arranca al dia siguiente.

- **`PeriodoReparto({...})`** · _componente React_
  Linea con el periodo del mes y, para el rol total, el cambio del cierre.

### `src/paginas/finanzas/rentabilidad/PlataSacada.tsx`

> "Plata que saco": ventana con todo lo que le salio a un socio (Reparto a
> socios > Socios) o a los duenos de un carro (Rentabilidad > Cuenta del
> vehiculo) en un rango de fechas: viajes pagados al dueno, liquidaciones a
> duenos, pagos de su cuenta, prestamos y gastos propios, en orden de fecha,
> con el total por tipo y en Excel. El calculo es del servidor (ver
> backend/src/plataSacada.ts).

- **`inicioDeMes(f)`** · _función_
  Primer dia del mes de una fecha "AAAA-MM-DD".

- **`exportar(d, titulo, nombreArchivo, porSocio)`** · _función_
  Descarga el Excel: los movimientos y los totales por tipo.

- **`PlataSacada({...})`** · _componente React_
  La ventana. Por socio (socioId) o por carro (vehiculoId).

### `src/paginas/finanzas/rentabilidad/Rentabilidad.tsx`

> Rentabilidad: cuanto deja cada carro y cuanto deja la empresa, mes a mes.
> Lee lo que calculan los demas modulos (Liquidacion de viajes, Gastos,
> Nomina, Cuentas conductores); no calcula nada aparte.
>
> - Consolidado: los carros de T. Lopez, los de T. M&C y la empresa, con el
>   total del mes (lo de los carros es de sus duenos y socios; lo de la
>   empresa no se reparte), y como vienen los ultimos 6 meses.
> - Empresa: el estado de resultados (terceros + reconocidos + T. Lopez -
>   gastos de la empresa) y el anticipo de renta aparte (ver Empresa.tsx).
> - Vehiculos: la cascada de cada carro (fletes, descuentos, directos,
>   conductor, generales y utilidad); clic para ver cada paso.
> - Cuenta del vehiculo: lo que era el cuadro SWK-973, viaje por viaje (ver
>   CuentaVehiculo.tsx).
> El rol total ve todo y filtra los carros por empresa. M&C solo ve la cuenta
> de sus vehiculos (y de los visibles para todos): ni la empresa, ni el
> consolidado, ni la cascada de los demas carros. Las administrativas no
> entran a Rentabilidad.
> El reparto entre socios esta en Reparto a socios.

- **`Rentabilidad()`** · _componente React_
  Pantalla de rentabilidad.

- **`Consolidado({...})`** · _componente React_
  Los carros de T. Lopez, los de T. M&C y la empresa, con el total del mes.

- **`Variacion({...})`** · _componente React_
  Variacion contra el mes anterior: flecha y valor, verde si sube y rojo si baja.

- **`Tendencia({...})`** · _componente React_
  Como vienen los ultimos 6 meses: la utilidad de los carros de cada empresa, la de la empresa y el total.

- **`Vehiculos({...})`** · _componente React_
  Cascada por vehiculo (filtrada por empresa).

### `src/paginas/finanzas/rentabilidad/RepartoSocios.tsx`

> Reparto a socios: como se reparte lo que dejaron los carros, mes a mes.
> Lo que deja cada carro sale de Rentabilidad (su cascada).
>
> - Fondos y reparto: el fondo de cada vehiculo, lo que se reparte y lo que
>   le toca a cada socio; aprobar el mes (ver FondosReparto.tsx).
> - Participaciones: quien es dueno de cada vehiculo (sociedades).
> - Socios: la cuenta de cada socio (saldo, netos de cada mes y pagos).
> - Reporte por socio: lo de un socio en el mes (sus carros, su reparto y su
>   cuenta) para mostrarselo o descargarlo en Excel (ver ReporteSocio.tsx).
> - Ajuste historico (solo total): lo que no se les cobro a los carros antes
>   de SOFI (aportes, prestaciones y oficina), promediado (ver AjusteHistorico.tsx).
> Las administrativas solo ven las participaciones (el reparto es del area
> REPARTO). Aprobar y cambiar fondos, participaciones y socios: rol total.

- **`RepartoSocios()`** · _componente React_
  Pantalla del reparto a socios.

### `src/paginas/finanzas/rentabilidad/ReporteSocio.tsx`

> Reporte del mes para un socio (Reparto a socios > Reporte por socio): lo
> que produjeron sus carros, lo que le toca, el reparto y su cuenta, para
> mostrarselo o mandarselo en Excel.
>
> - Sus carros: los que tiene en Participaciones en el mes, con su parte
>   (ponderada por los dias), la cascada de cada uno (fletes, descuentos,
>   gastos, utilidad) y su parte de la utilidad, y el fondo del carro.
> - El reparto del mes: su parte de lo repartido - 4 x 1000 - sus gastos
>   propios = neto (lo liquidado por los viajes, solo como dato).
> - Su cuenta: mes a mes, saldo anterior + neto - pagos = saldo.
> - El Excel abre con una hoja Resumen (lo que le toca, sus carros y su
>   cuenta) y trae una hoja por carro: resumen con signos, fondo, conductor,
>   arreglos, gastos generales y los viajes (ver excelReporteSocio.ts).
> Todo sale de Rentabilidad y del reparto (si el mes esta aprobado, la foto).

- **`Renglon({...})`** · _componente React_
  Un renglon del desglose: "+" suma, "-" resta, "=" total.

- **`sociosDelMes(u)`** · _función_
  Los socios del mes: los que tienen parte en algun carro (con su nombre).

- **`ReporteSocio({...})`** · _componente React_
  El reporte de un socio en el mes.

### `src/paginas/finanzas/rentabilidad/Socios.tsx`

> Socios y su cuenta: los de la empresa y los externos (los que solo estan en
> una sociedad de un vehiculo). La cuenta va mes a mes: saldo anterior + el
> neto del reparto aprobado del mes - los pagos = saldo, que pasa al mes
> siguiente. Asi, si un mes al socio no le alcanza para sus gastos, queda
> debiendo y se le descuenta despues. Los pagos llevan fecha, valor, nota y el
> link del soporte (Drive); el sistema no guarda datos bancarios. Un pago
> negativo es lo que el socio le devolvio a la empresa. Solo el rol total
> crea socios y registra pagos.

- **`Socios({...})`** · _componente React_
  Lista de socios con su cuenta.

- **`DetalleSocio({...})`** · _componente React_
  Lo repartido por mes, los pagos y el formulario de pago de un socio.

- **`FormularioSocio({...})`** · _componente React_
  Formulario para crear o cambiar un socio.

### `src/paginas/finanzas/rentabilidad/calculoAjusteHistorico.ts`

> Ajuste historico (Reparto a socios > Ajuste historico): un calculo
> promediado de lo que no se les cobro a los carros en los anos anteriores
> a SOFI: los aportes y prestaciones de sus conductores (la parte de la
> empresa; los cuadros solo llevaban salud y pension 4 + 4) y su parte de
> los gastos de la oficina.
>
> Nada es fijo porque no se sabe con certeza: los parametros de cada ano, los
> meses de cada carro, desde y hasta cuando la empresa pago los aportes o se
> repartio la oficina (en general y por carro), lo que ya se cobraba y a
> quien se le cobra. El calculo es mes a mes:
> - Aportes y prestaciones de cada conductor del carro: sobre el basico (el
>   minimo del ano) mas el % salarial del producido promedio del carro ese
>   ano; con auxilio de transporte en la base de prima y cesantias si gana
>   hasta 2 minimos. Menos lo que el cuadro ya le cargaba al carro (% sobre
>   el basico).
>   Las liquidaciones de los conductores que salieron ya van aqui: la prima,
>   las cesantias, sus intereses y las vacaciones se causan mes a mes; lo
>   extra (indemnizaciones, meses sin conductor) va en otros cargos.
> - Oficina: el personal de oficina de cada momento (su sueldo con sus
>   aportes y prestaciones, con los valores de cada ano) mas los otros gastos
>   de oficina del ano / 12, menos lo que ya se repartia, entre los carros a
>   los que les toca ese mes segun su peso (1 = parte igual). Les toca
>   tambien a los que no se les va a cobrar: su parte la asume la empresa.
>   O, si se elige "por ingresos", a cada carro le toca la parte de la
>   oficina de su producido frente a los ingresos de la empresa de ese año
>   (estado de resultados): el resto es de los demas ingresos (otros carros,
>   terceros) y no depende de que carros esten en el ajuste.
>   Los gastos de administracion de los estados financieros de cada ano
>   (nota "Gastos de administracion") tambien van a la oficina: los
>   conceptos marcados como de oficina (por defecto arriendo, servicios,
>   honorarios, gastos legales y seguros; no impuestos, depreciaciones ni
>   diversos) y, si se elige, sus "gastos de personal" como el personal de
>   oficina de ese ano: en los anos que lo traen la lista de personas no
>   cuenta (seria contarlo dos veces).
> - Otros cargos (gastos o creditos que quedaron sin repartir, liquidaciones
>   extra): su valor en partes iguales en sus meses, entre los carros dados o,
>   sin carros, entre todos los del mes segun su peso.

- **`anioDeLey(anio, smmlv, auxilio)`** · _función_
  Un ano con los porcentajes de ley (ARL riesgo 4 de los conductores; salud de la empresa exonerada).

- **`carroNuevo(placa, socios)`** · _función_
  Un carro nuevo con todo lo general.

- **`ajusteInicial(carros)`** · _función_
  El ajuste de arranque: 2019 a julio de 2026, aportes desde 2021, con los carros dados.

- **`mesesEntre(desde, hasta)`** · _función_
  Meses "AAAA-MM" de desde a hasta (incluidos).

- **`dentro(mes, desde, hasta)`** · _función_
  true si el mes esta entre desde y hasta (vacios = sin limite).

- **`c0(v)`** · _función_
  Redondea a pesos.

- **`n(v)`** · _función_
  Un numero (lo que no lo sea, 0).

- **`basicoConductor(p, basicoFijo)`** · _función_
  Basico de un conductor en un año: el fijo del carro o, sin el, el del año (0 = el minimo).

- **`costoConductorMes(p, producido, pctSalarial, basicoFijo)`** · _función_
  Aportes y prestaciones de la empresa por un conductor en un mes (menos lo que ya se cargaba).

- **`parteOficinaPorIngresos(producidoMes, ingresosAnio)`** · _función_
  Parte de la oficina de un mes que le toca a un carro por ingresos: su
  producido del mes frente a los ingresos de la empresa del mes (maximo
  todo). Ej.: produce 40.000.000 al mes y la empresa factura 4.800.000.000 al
  año (400.000.000 al mes) = 10 %. Sin ingresos del año = 0.

- **`conceptosOficinaEf(a)`** · _función_
  Conceptos de los estados financieros que cuentan como oficina en el ajuste.

- **`personalDeEf(a, p)`** · _función_
  true si ese ano el personal de oficina sale de los estados financieros (y no de la lista de personas).

- **`oficinaEfAnio(a, p)`** · _función_
  Oficina de un ano segun los estados financieros: los conceptos de oficina
  mas, si sale de ahi, el personal. Ej.: arriendo 10.000.000, seguros 2.000.000
  y personal 5.000.000 (impuestos sin marcar) = 17.000.000.

- **`numeroPegado(texto)`** · _función_
  Un valor en pesos pegado de Excel o de los estados financieros: sin
  decimales, con puntos o comas de miles ("12.345.678", "12,345,678"),
  negativo entre parentesis; "-" o vacio = sin valor.

- **`sueldoPersona(p, x)`** · _función_
  Sueldo de una persona de la oficina en un año: el minimo de ese año si gana el minimo, si no su sueldo.

- **`costoPersonaMes(p, x)`** · _función_
  Lo que costaba al mes una persona de la oficina: su sueldo y, si tenia contrato, auxilio, aportes y prestaciones.

- **`partirSocios(texto)`** · _función_
  Los duenos de un carro: "Ana 60%; Luis 40%" -> [[Ana, 0.6], [Luis, 0.4]]; sin % reparte lo que falte por partes iguales.

- **`calcularAjuste(a)`** · _función_
  Calcula el ajuste mes a mes.

### `src/paginas/finanzas/rentabilidad/cuadroCarro.ts`

> El cuadro de un carro en el mes como la hoja de Excel de antes (SWK-973):
> la tabla de viajes, los arreglos, el resumen "producido - anticipos -
> sueldo - ... = queda" y el bloque de cada conductor. Lo nuevo frente al
> Excel: los aportes y las prestaciones de la nomina (pension, ARL, caja,
> prima, cesantias, intereses, vacaciones...) y los gastos generales que le
> tocan al carro, que antes no se contaban.
>
> El resumen sale de la cascada de Utilidades, asi que "queda" es la utilidad
> del carro del reparto:
> - anticipos: los anticipos de los viajes sin cuenta de viaje + lo que
>   cargan los viajes con cuenta (lo que recibio el conductor; si su rojo aun
>   no paso a la nomina, sus gastos);
> - sueldo: % + rojo + sueldo (el rojo de los viajes es un adelanto o un
>   reembolso del sueldo y va en la nomina del conductor al liquidarlo);
> - los aportes y prestaciones, uno por uno;
> - arreglos (gastos directos del carro) y gastos generales.
> Este archivo no depende de exceljs (se prueba aparte).

- **`c2(v)`** · _función_
  Centavos exactos.

- **`suma(xs)`** · _función_
  Suma a centavos exactos.

- **`esCuentaViaje(p)`** · _función_
  El gasto que es la cuenta de viaje de un viaje (lo que carga el viaje).

- **`nominaPorConcepto(carro)`** · _función_
  Lo de la nomina del carro sumado por concepto.

- **`arreglosDe(carro)`** · _función_
  Los arreglos (gastos directos del carro que no son cuentas de viaje).

- **`resumenCarro(carro)`** · _función_
  El resumen del carro como en el Excel, de producido a queda (la utilidad del carro del reparto).

- **`lineasFondo(f)`** · _función_
  Lo del fondo del carro despues de "queda", como en el Excel: + mes anterior
  = antes de repartir; - repartimos = lo que queda en el fondo. Lo liquidado
  al dueno por los viajes va al final, solo como dato (no resta). La base (lo que se deja en el carro) no se resta:
  dice cuanto se puede repartir (disponible = antes de repartir - base).

### `src/paginas/finanzas/rentabilidad/excelCuadroCarro.ts`

> Hoja de Excel del cuadro de un carro en el mes (reporte del socio):
>
> - Arriba: la placa, el mes y el dueno; si el mes no esta aprobado, que es
>   preliminar.
> - A la izquierda, el resumen con signos: producido - anticipos - sueldo del
>   conductor (y "de los cuales" % / rojo / basico) - prestaciones - arreglos
>   - gastos generales = utilidad del carro, y su parte. A la derecha, el
>   fondo del carro en palabras: utilidad + mes anterior = disponible (lo
>   liquidado al dueno, solo como dato); - se reparte = queda para el mes siguiente; debajo el bloque
>   de cada conductor (%, rojo, sueldo, seguro, prestamo y total).
> - Los arreglos y los gastos generales del carro, con su total.
> - Al final los viajes: flete, cada descuento en su columna (retencion,
>   ICA, 3,5 %, 4 x 1000, comision, poliza...; al peso: flete - descuentos =
>   producido en cada fila), producido, anticipo y saldo. Lo del conductor
>   por viaje queda agrupado y plegado (se abre con el "+" de Excel). Las
>   columnas que salen en cero en todo el mes no se ponen.
>
> Todo va con valores (no formulas), para que se vea igual en el celular.
> Los estilos (estiloReporte, tituloHoja, seccion, renglon, tabla) los usa
> tambien la hoja Resumen del socio (excelReporteSocio.ts).

- **`fechaExcel(f)`** · _función_
  "2026-10-05" -> Date a mediodia (Excel no la corre de dia).

- **`p(v)`** · _función_
  Pesos enteros.

- **`normal(s)`** · _función_
  Nombre sin tildes en mayusculas (para cruzar el conductor del viaje con el de la liquidacion).

- **`conTildes(s)`** · _función_
  Tildes de los textos que vienen del calculo (viaticos, basico, nomina...).

- **`mayuscula(s)`** · _función_
  Primera letra en mayuscula.

- **`placaGuion(placa)`** · _función_
  Placa con guion (SWK973 -> SWK-973).

- **`tituloHoja(hoja, titulo, subtitulo, hasta)`** · _función_
  Titulo de la hoja (fila 1, de la columna 1 a `hasta`) y subtitulo (fila 2); se repiten al imprimir.

- **`seccion(hoja, fila, desde, hasta, texto)`** · _función_
  Encabezado de una seccion (fila, de la columna `desde` a `hasta`).

- **`renglon(hoja, fila, desde, hasta, texto, valor, tipo)`** · _función_
  Un renglon "texto ... valor": el texto unido de `desde` a `hasta - 1` y el
  valor en `hasta`. info: gris y en cursiva (no suma); total: en negrilla con
  fondo; neto: verde (a favor) o rojo (en contra).

- **`nota(hoja, fila, desde, hasta, texto)`** · _función_
  Una nota en gris unida de `desde` a `hasta`.

- **`tabla(hoja, fila, columnas, filas, total)`** · _función_
  Tabla con encabezado, filas en cebra y fila de total (valores, sin
  formulas), desde la fila `fila` y la columna 1. Pone el ancho de cada
  columna y pliega las de detalle. Devuelve la fila siguiente a la tabla.

- **`descuentosAlPeso(v)`** · _función_
  Los descuentos del viaje en pesos enteros, cuadrados al peso: suman
  exactamente flete - producido (redondeados), y la diferencia del redondeo
  (centavos) se le pone al descuento mas grande.

- **`columnasViajes(viajes)`** · _función_
  Columnas de los viajes: flete, cada descuento, producido, anticipo y saldo; plegado, lo del conductor (sin las que salen en cero).

- **`armarCuadroCarro(hoja, d)`** · _función_
  Arma en la hoja el cuadro del carro. parte: % del socio en el carro; liquidaciones: las del mes de los conductores.

### `src/paginas/finanzas/rentabilidad/excelReporteEmpresa.ts`

> Excel del reporte de la empresa en el mes (Rentabilidad > Empresa >
> Generar reporte), con el mismo estilo del reporte por socio:
>
> - Hoja "Resumen": el estado de resultados con signos (+ rentabilidad de
>   los viajes de terceros, + reconocidos, + T. Lopez, + % empresa = total
>   ingresos; - gastos de la empresa por categoria = total gastos; = utilidad
>   en verde o rojo), el anticipo de renta aparte y lo que le queda a la
>   empresa; luego el T. Lopez y el % empresa por vehiculo.
> - "Viajes de terceros": cada descuento en su columna. Flete - retencion -
>   ReteICA - Supertransporte - comision - T. Lopez - despachos = saldo
>   empresa; flete pactado - sus descuentos = saldo tercero; saldo empresa -
>   saldo tercero - otros descuentos = rentabilidad; - anticipo de renta =
>   ganancia.
> - "Reconocidos": flete - retencion - ReteICA - Supertransporte - otros =
>   para la empresa, y su anticipo de renta.
> - "Gastos de la empresa": cada gasto (los ingresos en negativo).
>
> Las columnas que salen en cero en todo el mes no se ponen. Todo con
> valores (no formulas). Los meses aprobados antes de guardar el detalle de
> los descuentos solo traen los totales: se avisa en la hoja.

- **`hoy()`** · _función_
  Hoy en Colombia, dd/mm/aaaa.

- **`fecha(f)`** · _función_
  "2026-11-27" -> "27/11/2026".

- **`n(v)`** · _función_
  Un valor opcional (las fotos viejas no lo traen) como numero.

- **`gastosPorCategoria(gastos)`** · _función_
  Gastos de la empresa sumados por categoria (los ingresos restan), de mayor a menor.

- **`sinCeros(columnas, filas)`** · _función_
  Solo las columnas con algun dato: sin las de pesos en cero ni las de texto vacias en todo el mes (las "siempre" van siempre).

- **`conDetalle(v)`** · _función_
  El viaje trae los descuentos uno por uno (las fotos de meses aprobados antes no).

- **`columnasTerceros(viajes)`** · _función_
  Columnas de los viajes de terceros.

- **`columnasReconocidos(filas)`** · _función_
  Columnas de los reconocidos.

- **`armarResumenEmpresa(hoja, u, verTerceros)`** · _función_
  Arma la hoja Resumen de la empresa.

- **`hojaDetalle(hoja, titulo, subtitulo, columnas, filas, avisos, vacio)`** · _función_
  Hoja con una tabla de detalle: titulo, una nota y la tabla.

- **`exportarReporteEmpresa(u, verTerceros)`** · _función_
  Descarga el reporte de la empresa del mes. verTerceros: false para quien no ve los viajes de terceros.

### `src/paginas/finanzas/rentabilidad/excelReporteSocio.ts`

> Excel del reporte de un socio en el mes (Reparto a socios > Reporte por
> socio):
>
> - Hoja "Resumen" (lo primero que se abre): si el mes es definitivo o
>   preliminar; lo que le toca (su parte de lo repartido - 4 x 1000 - sus
>   gastos propios = neto; lo liquidado por los viajes va como dato; en verde si se le
>   debe o en rojo si lo debe el); sus carros (su %, viajes, producido,
>   gastos, utilidad, su parte, lo repartido y lo que queda en el fondo) y
>   su cuenta de los ultimos 6 meses.
> - Una hoja por carro (ver excelCuadroCarro.ts): resumen con signos, fondo,
>   conductor, arreglos, gastos generales y los viajes.
>
> Todo con valores (no formulas), para que se vea bien en el celular.

- **`hoy()`** · _función_
  Hoy en Colombia, dd/mm/aaaa.

- **`armarResumenSocio(hoja, d)`** · _función_
  Arma la hoja Resumen del socio.

- **`exportarReporteSocio(d)`** · _función_
  Descarga el reporte del socio en el mes.

### `src/paginas/finanzas/rentabilidad/excelUtilidades.ts`

> Excel de las utilidades de un mes: la cascada (un vehiculo por fila con
> cada paso y cada descuento) y el detalle (cada viaje y cada partida del
> libro con su paso), para cuadrarlo contra el Excel de la empresa; los
> fondos de los vehiculos y el reparto por socio.

- **`exportarCascada(u)`** · _función_
  Descarga la cascada por vehiculo del mes.

- **`exportarDetalle(u)`** · _función_
  Descarga el detalle del mes: cada viaje y cada partida del libro con su paso.

- **`exportarFondos(u)`** · _función_
  Descarga los fondos del mes: por vehiculo, saldo anterior, utilidad, lo pagado al dueno, base, disponible, lo repartido y el saldo final.

- **`exportarReparto(u)`** · _función_
  Descarga el reparto por socio del mes.

### `src/paginas/finanzas/rentabilidad/pasos.ts`

> Nombres de los pasos de la cascada y de los descuentos del viaje (los
> mismos de backend/src/calculoUtilidades.ts), para la pantalla y el Excel.

- **`porCategoria(partidas, orden)`** · _función_
  Agrupa los gastos de un paso por categoria (vehiculo, seguros, impuestos...)
  para el desglose: las categorias en el orden del libro de gastos y, dentro
  de cada una, los gastos de mayor a menor.

### `src/paginas/flota/inventario/CuentasSocios.tsx`

> Inventario > Cuentas entre socios: lo que cada socio le debe a otro (o a la
> empresa) por llantas y repuestos que uso en sus vehiculos y que compro el
> otro. Se paga por aparte del reparto de utilidades (decision de la gerencia,
> 23/12/2026). La ven todos los que ven el inventario, tambien las
> administrativas. El calculo esta en el backend (cuentasRepuestos.ts).

- **`CuentasSocios({...})`** · _componente React_
  Pestana de cuentas entre socios.

- **`FilaSaldo({...})`** · _componente React_
  Un saldo con su detalle desplegable.

- **`VentanaPago({...})`** · _componente React_
  Registrar un pago de un socio a otro (o a la empresa).

### `src/paginas/flota/inventario/Inventario.tsx`

> Flota propia > Inventario (mantenimiento, fase 2).
>
> Lo mas sencillo posible, como lo pidio la gerencia: solo que existe, sin
> bodegas ni ubicaciones. Cada compra es un lote con quien lo compro (un
> socio o la empresa); las llantas las numera SOFI (LL-0001) y se montan en
> una posicion del vehiculo (la misma de la vista desde abajo), y los demas
> repuestos se descuentan del lote al usarlos en un vehiculo. Los km de cada
> llanta salen del odometro del GPS.
>
> Arreglos (30/12/2026): lo que se le hace a un vehiculo sin repuestos del
> inventario (cambio de aceite, engrase, alineacion, taller), con la pieza,
> el km, el costo y quien lo pago. Las ventanas de arreglo, montar llanta y
> usar repuesto tambien se abren desde la pieza elegida en el perfil del
> vehiculo (PerfilVehiculo.tsx).

- **`nombrePosicion(vehiculos, vehiculoId, posicion)`** · _función_
  Nombre de una posicion de llanta en un vehiculo ("Llanta 16 (eje 2 del remolque...)").

- **`AvisoKm({...})`** · _componente React_
  Aviso (sin bloquear) si el km escrito se aleja mas de 2.000 del odometro del GPS.

- **`km(n)`** · _función_
  Km con punto de miles.

- **`Inventario()`** · _componente React_
  Pantalla de inventario.

- **`TablaLlantas({...})`** · _componente React_
  Llantas con su estado, donde estan y sus km.

- **`TablaRepuestos({...})`** · _componente React_
  Repuestos por lote con lo que queda, y lo que se ha usado en cada vehiculo.

- **`TablaArreglos({...})`** · _componente React_
  Arreglos y servicios sin repuestos del inventario (cambio de aceite, taller...).

- **`nombrePieza(vehiculos, vehiculoId, parte)`** · _función_
  Nombre de una pieza de un vehiculo ("Motor", "Llanta 16 (...)"); vacio si no hay.

- **`VentanaArreglo({...})`** · _componente React_
  Registrar un arreglo o servicio que no saca repuestos del inventario. Desde
  el perfil del vehiculo llega con el vehiculo y la pieza ya puestos.

- **`TablaCompras({...})`** · _componente React_
  Todas las compras (lotes).

- **`Pie({...})`** · _componente React_
  Pie comun: cancelar y guardar.

- **`useEnvio(alGuardar)`** · _función_
  Envia y muestra el error en la ventana.

- **`VentanaCompra({...})`** · _componente React_
  Registrar una compra (lote de llantas o de un repuesto).

- **`VentanaLlanta({...})`** · _componente React_
  Detalle de una llanta: donde esta, sus km, su historial y que hacer con ella.

- **`VentanaMontar({...})`** · _componente React_
  Montar (o mover) una llanta en una posicion de un vehiculo. Tambien se abre desde el perfil del vehiculo.

- **`VentanaUsar({...})`** · _componente React_
  Usar repuestos de un lote en un vehiculo. Desde el perfil del vehiculo llega con el vehiculo y la pieza.

### `src/paginas/flota/inventario/inventarioUtil.ts`

> Calculos de la pantalla de inventario sin React (se prueban aparte en
> inventarioUtil.test.ts).

- **`hoyLocal()`** · _función_
  Hoy "AAAA-MM-DD" en hora de Colombia.

- **`posicionesLlanta(configuracion, llantas, vehiculoId)`** · _función_
  Posiciones de llanta de un vehiculo segun su configuracion (las mismas de
  la vista desde abajo), con la llanta montada en cada una.

- **`historialParte(m, parte)`** · _función_
  Lo que se le ha hecho a una pieza del vehiculo, lo mas reciente primero:
  sus arreglos, los repuestos del inventario puestos en ella y, si es una
  posicion de llanta, el montaje de la llanta que tiene. El primero es el
  ultimo arreglo o cambio.

- **`ultimoArreglo(m, tipo)`** · _función_
  Ultimo arreglo de un tipo en el vehiculo (p. ej. el ultimo cambio de aceite), o null.

- **`kmDesde(km, odometro)`** · _función_
  Km recorridos desde un evento segun el odometro del GPS (null si falta alguno o no tiene sentido).

### `src/paginas/flota/preoperacional/FormularioPreoperacional.tsx`

> Ventana de la inspeccion preoperacional de un viaje (o suelta): las 38
> preguntas del formulario por secciones, ya contestadas con lo sugerido (todo
> en Si / Cumple, con los datos del vehiculo y el conductor). Desde el
> 23/12/2026 lo llena el conductor por WhatsApp (componentes/PreopConductor);
> este es el de la oficina, para cuando el conductor no puede o para corregir.

- **`FormularioPreoperacional({...})`** · _componente React_
  Ventana del formulario. Con `existente` corrige esa inspeccion.

### `src/paginas/flota/preoperacional/Preoperacional.tsx`

> Modulo Preoperacional: el historico de inspecciones preoperacionales (antes
> en el Excel de respuestas del Google Forms) y los viajes despachados que aun
> no la tienen. Exportar descarga el Excel con una columna por pregunta.
>
> Desde el 30/12/2026 la revision es diaria: la del dia sirve para los demas
> manifiestos del mismo vehiculo y conductor (quedan como copia, "la del
> dia", y no salen en el Excel).
> Desde el 23/12/2026 lo llena el conductor desde el enlace de WhatsApp
> (columna "Lo lleno"). Lo que reporta queda con aviso en "Sofi te cuenta"
> hasta que alguien lo marque revisado (?ver=id abre esa inspeccion).
>
> "Cargar matriz" importa la MATRIZ CONTROL INTEGRAL CONDUCTORES (enlaces
> precargados, mantenimientos, extintores y EPS / ARL / pension) para que el
> formulario venga contestado.

- **`novedades(p)`** · _función_
  Items con novedad: los que no quedaron en Si / Cumple / No aplica, o con algo escrito en su novedad.

- **`Preoperacional()`** · _componente React_
  Pagina del modulo.

### `src/paginas/flota/preoperacional/excelPreoperacional.ts`

> Excel del preoperacional:
> - leerMatriz: lee la "MATRIZ CONTROL INTEGRAL CONDUCTORES" (los enlaces
>   precargados de la hoja RESPUESTAS, el ultimo mantenimiento de "Documentos
>   Vehiculo", el vencimiento del extintor de "Equipo Carretera" y EPS / ARL /
>   pension de "Datos Conductor") para sugerir las respuestas.
> - descargarPreoperacionales: el historico con una columna por pregunta, con
>   el formato de los demas Excel (ver componentes/excelTabla.ts).
>
> exceljs se carga solo al usarlo.

- **`textoCelda(c)`** · _función_
  Texto de una celda (enlaces, textos enriquecidos y fechas como 2026-12-31).

- **`clavePlaca(p)`** · _función_
  Placa sin guion para cruzar las hojas.

- **`filas(hoja)`** · _función_
  Filas de una hoja como objetos por titulo de columna (la fila 1 es el encabezado).

- **`columna(f, ...inicios)`** · _función_
  Celda de la primera columna cuyo titulo empieza por alguno de los textos.

- **`leerMatriz(archivo)`** · _función_
  Lee la matriz de control integral (ver el comentario del archivo).

- **`descargarPreoperacionales(lista, nombreArchivo)`** · _función_
  Descarga el historico de inspecciones: una fila por inspeccion y una columna por pregunta.

### `src/paginas/flota/preoperacional/preguntasPreoperacional.ts`

> Preguntas de la inspeccion preoperacional, en el orden del formulario de
> Google "Inspeccion Preoperacional de Vehiculos" (Resolucion 40595), con sus
> opciones y la respuesta por defecto (todo en "Si" / "Cumple", como estaban
> los enlaces precargados).
>
> Tambien: como se leen los enlaces precargados de la Matriz Control Integral
> (entry.N de Google Forms -> clave) y las respuestas sugeridas.
> No depende de React: se prueba aparte (preguntasPreoperacional.test.ts).

- **`item(clave, titulo, opciones, requerida)`** · _función_
  Item de la inspeccion con su novedad.

- **`normal(s)`** · _función_
  Texto sin tildes, en mayuscula y sin espacios de mas, para comparar.

- **`respuestaNormal(p, clave, valor)`** · _función_
  Una respuesta como la escribe el formulario: "Si" / "SI" -> "Sí", la opcion
  con su forma exacta si coincide sin tildes, y "NO" en una novedad -> vacio.

- **`ciudadDeOrigen(origen)`** · _función_
  Ciudad del formulario para el origen del viaje ("SOACHA CUNDINAMARCA" -> SOACHA, "BOGOTA, D.C." -> BOGOTA).

- **`respuestasIniciales(sugeridas)`** · _función_
  Respuestas para el formulario: las de por defecto (todo en Si / Cumple), y
  encima las sugeridas por el servidor (ultima inspeccion de la placa o la
  matriz importada, y lo del viaje).

- **`respuestasNuevas(sugeridas)`** · _función_
  Respuestas de un preoperacional nuevo: las sugeridas (placa, conductor,
  EPS, ARL, tipo de vehiculo, fechas...), pero toda pregunta de opcion con
  respuesta positiva arranca en ella ("Si", "Cumple", "MAS DE 7 HORAS",
  aprobo "Si") y sin novedades, aunque la inspeccion anterior tuviera alguna:
  asi el conductor solo cambia lo que de verdad tiene novedad (agiliza la
  operacion). Al editar uno guardado se usa respuestasIniciales.

- **`faltantes(r)`** · _función_
  Preguntas obligatorias sin contestar.

- **`respuestasDeEnlace(url)`** · _función_
  Respuestas de un enlace precargado de Google Forms (las entry.N conocidas).

### `src/paginas/flota/vehiculos/ChasisAbajo.tsx`

> Vista desde abajo del camion para mantenimiento: ilustracion realista del
> chasis (como desde un foso) segun su configuracion, con cada llanta (tambien
> las interiores), frenos, suspension, motor, caja, cardanes, diferenciales,
> tanques, quinta rueda y el remolque. Encima van las zonas que se tocan,
> con los mismos estados que el visor de fotos (estado-novedad, iluminada,
> elegida). La geometria sale de geometriaChasis.ts.

- **`remaches(x0, x1, y, paso)`** · _función_
  Remaches a lo largo de un riel.

- **`Llanta({...})`** · _componente React_
  Una llanta vista desde abajo: banda con labrado y costados.

- **`Eje({...})`** · _componente React_
  Un eje con sus llantas, frenos (campana, pulmon y ajustador) y suspension.

- **`Dibujo({...})`** · _componente React_
  El dibujo completo (sin zonas).

- **`Defs({...})`** · _componente React_
  Definiciones de colores y texturas del dibujo.

- **`ChasisAbajo({...})`** · _componente React_
  La vista desde abajo con sus zonas.

### `src/paginas/flota/vehiculos/MantenimientoParte.tsx`

> Mantenimiento en el perfil del vehiculo (30/12/2026). Con una pieza elegida
> en la vista del camion: el ultimo arreglo o cambio de esa pieza (con los km
> desde entonces segun el GPS), su historial y, ahi mismo, el registro de un
> arreglo con solo fecha, descripcion y costo (el vehiculo y la pieza son los
> elegidos, el km sale del GPS y lo paga la empresa; para mas detalle esta
> Inventario > Arreglos). El cambio de aceite se registra eligiendo la pieza
> "Aceite del motor (carter)". Los repuestos del inventario y las llantas se
> ponen con las mismas ventanas de Inventario. Sin pieza: el ultimo cambio de
> aceite del vehiculo.

- **`km(n)`** · _función_
  Km con punto de miles.

- **`cuando(e, odometro)`** · _función_
  "12/12/2026 · 512.340 km · hace 3.250 km".

- **`LineaEvento({...})`** · _componente React_
  Un evento de la pieza en una linea.

- **`Ventanas({...})`** · _componente React_
  Ventanas del inventario: cargan los lotes y llantas disponibles solo al abrirse.

- **`RegistroRapido({...})`** · _componente React_
  Registro rapido en la pieza: fecha, descripcion y costo. En el aceite es un
  cambio de aceite (la descripcion viene puesta); en las demas, un arreglo.

- **`MantenimientoParte({...})`** · _componente React_
  Mantenimiento de una pieza (o, sin pieza, del vehiculo). `propio` = flota
  propia: solo a esos se les registra (el inventario no lleva terceros).
  `alElegirAceite` elige la pieza del aceite (desde el panel sin pieza).

### `src/paginas/flota/vehiculos/PerfilVehiculo.tsx`

> Perfil de un vehiculo: su costado y el camion de su marca, que se gira
> (izquierda, frente, derecha) y deja elegir sus partes en la imagen o en la
> lista (las del remolque y las que no se ven, como los ejes) para ver lo que
> dijo de cada una el ultimo preoperacional. Alrededor: datos, documentos y
> vencimientos, equipo y botiquin, ultimo mantenimiento y los ultimos viajes.
> En la pieza elegida: su ultimo arreglo o cambio y los botones para
> registrar arreglos, repuestos y llantas ahi mismo (MantenimientoParte.tsx).

- **`PerfilVehiculo()`** · _componente React_
  Pagina del perfil.

### `src/paginas/flota/vehiculos/Vehiculos.tsx`

> Vehiculos de los socios y la flota propia (no los terceros), en tarjetas:
> la foto frontal del camion segun su marca (todas del mismo tamano), sus datos principales y, al
> abrirla, el resumen (viajes, documentos, ultimo preoperacional) con el
> enlace a su perfil.

- **`estadoVencimiento(fecha)`** · _función_
  Vencido, por vencer (30 dias) o al dia.

- **`toneladas(kg)`** · _función_
  Kilos a toneladas ("34 t").

- **`Vehiculos()`** · _componente React_
  Pagina de la lista de vehiculos.

- **`TarjetaVehiculo({...})`** · _componente React_
  Tarjeta de un vehiculo: dibujo, datos principales y, abierta, el resumen.

### `src/paginas/flota/vehiculos/VisorCamion.tsx`

> Imagenes del camion:
> - CamionFrente: la foto frontal de la marca para las tarjetas y la cabeza
>   del perfil (la mula de mantenimiento para las marcas sin foto).
> - VisorMantenimiento: el camion de la marca que se gira arrastrando (o con
>   las flechas) entre izquierda, frente y derecha; mientras se arrastra se
>   inclina en 3D. Sus partes se iluminan al pasar el mouse o por grupo, se
>   eligen con clic y se marcan en rojo si tuvieron novedad en el ultimo
>   preoperacional.

- **`CamionFrente({...})`** · _componente React_
  Foto frontal del camion segun su marca.

- **`VisorMantenimiento({...})`** · _componente React_
  El camion de la marca, girable entre izquierda, frente y derecha, con sus partes.

### `src/paginas/flota/vehiculos/esquemaCamion.ts`

> Partes del camion segun su configuracion RNDC: "3S3" es un tracto de 3 ejes
> con un semirremolque de 3 (22 llantas), "2S2" uno de 2 + 2, "3" un
> dobletroque y "2" un sencillo. El eje delantero lleva 2 llantas y los demas
> 4 (dobles). Cada parte tiene un id (el mismo de la pieza en el modelo 3D),
> su grupo y las preguntas del preoperacional que la revisan. No depende de
> React ni de Three.js: se prueba aparte (esquemaCamion.test.ts).

- **`ejesDe(configuracion)`** · _función_
  Ejes del tracto y del remolque segun la configuracion ("3S3" -> 3 y 3; "3"
  -> 3 y 0). Tambien entiende como se escribe a mano: "2 ejes", "3EJES",
  "2E" (rigido) y "2S" o "3S" sin los ejes del remolque (se toma de 3, el mas
  comun en la flota). Sin dato, 3S3.

- **`tipoDe(configuracion)`** · _función_
  Tipo del vehiculo en palabras, como en el preoperacional.

- **`nombreEje(i, traseros)`** · _función_
  Nombre de un eje (0 es el delantero).

- **`esquemaCamion(configuracion)`** · _función_
  Arma la lista de partes del camion para su configuracion.

- **`estadoParte(p, respuestas)`** · _función_
  Ok si todas sus preguntas quedaron en Si / Cumple / No aplica y sin novedad escrita; sin dato si no tiene preguntas o no hay inspeccion.

- **`nombreCorto(p)`** · _función_
  Nombre corto de una parte para la lista ("Llanta 7", "Eje 2", "Tanque der.").

### `src/paginas/flota/vehiculos/geometriaChasis.ts`

> Vista desde abajo del camion (mantenimiento): donde va cada eje, cada
> llanta (tambien las interiores de los ejes dobles) y cada pieza, segun la
> configuracion RNDC ("3S3", "2S2", "3", "2"...). De aqui salen el dibujo
> (ChasisAbajo.tsx) y las zonas que se tocan, con las mismas coordenadas.
>
> Coordenadas en un lienzo de ANCHO x ALTO. Visto desde abajo con el frente a
> la izquierda, el lado del conductor (izquierdo) queda ARRIBA.
> No depende de React: se prueba aparte (geometriaChasis.test.ts).

- **`alrededor(centro, n, paso)`** · _función_
  Reparte n ejes alrededor de un centro, separados `paso`.

- **`disposicion(configuracion)`** · _función_
  Arma la disposicion de una configuracion.

- **`primeraLlanta(n)`** · _función_
  Numero de la primera llanta de un eje (la izquierda de afuera), como en esquemaCamion.

- **`zonasAbajo(d)`** · _función_
  Las zonas de todas las partes que se ven desde abajo.

### `src/paginas/flota/vehiculos/vistasMantenimiento.ts`

> Vistas de mantenimiento del camion segun su marca: izquierda, frente y
> derecha, de los renders sin fondo de la flota (Kenworth, International,
> Shacman y Volvo). Las marcas sin render usan la mula de mantenimiento
> (Peterbilt); como de ella solo hay un costado, el otro es la misma imagen
> en espejo, con sus zonas volteadas (izquierda <-> derecha).
> Cada vista tiene sus zonas: el rectangulo (en % de la imagen) de cada parte
> que se ve ahi, para iluminarla y elegirla. Las llantas se ubican por grupo
> de ejes (delantero, traccion, remolque), numero de eje y lado, porque su
> numero depende de la configuracion del vehiculo.

- **`z(parte, x0, y0, x1, y1)`** · _función_
  Arma una zona desde sus bordes (izquierda, arriba, derecha, abajo) en %.

- **`ll(grupo, n, lado)`** · _función_
  Llanta de afuera de un eje.

- **`imagenesDe(marca)`** · _función_
  Imagenes de la marca, o la mula generica si no hay.

- **`otroLado(parte)`** · _función_
  La misma parte del otro lado (para la imagen en espejo).

- **`zonasEnEspejo(zonas)`** · _función_
  Zonas de la imagen volteada horizontalmente.

- **`espejo(im)`** · _función_
  La imagen del otro costado: la misma en espejo, con las zonas volteadas.

- **`vistasDe(marca)`** · _función_
  Las tres vistas del camion de la marca: izquierda, frente y derecha.

- **`parteDeZona(parte, configuracion)`** · _función_
  Id de la parte de una zona para el vehiculo; null si su configuracion no la tiene (p. ej. un segundo eje de traccion).

### `src/paginas/inicio/DatosInicio.tsx`

> Datos compartidos por las tarjetas del Inicio: se cargan una sola vez
> (historial de viajes, vehiculos, conductores y plantillas) y cada tarjeta
> toma lo suyo con useInicio().

- **`useInicio()`** · _función_
  Los datos del Inicio (dentro de <ProveedorInicio>).

- **`ProveedorInicio({...})`** · _componente React_
  Carga los datos del Inicio y los calcula una vez para todas las tarjetas.
  Todo sale de listas que ya existen; si el volumen crece, conviene mover los
  conteos al backend. El sistema no recibe GPS: el estado y la posicion salen
  de las citas de cargue y descargue.

### `src/paginas/inicio/FichaInicio.tsx`

> La ficha de indicador del Inicio (como la maqueta D con la letra de la F):
> una etiqueta de color arriba, la cifra grande en letra fina con su unidad
> ("605 M", "127 viajes") y el titulo abajo. La usan las cifras de operacion,
> las de dinero y las fichas de cada modulo arrastrado desde la barra lateral.

- **`cifraCorta(v)`** · _función_
  Cifra corta para que quepa grande: 634.669.761 -> "634,7" "M";
  2.644.019.224 -> "2,6" "mil M"; 45.300 -> "45" "mil".

- **`etiquetaVariacion(v)`** · _función_
  Etiqueta de la variacion contra el periodo anterior: "▲ +12%" o "▼ -8%" (signo y flecha, no solo color).

- **`Valor({...})`** · _componente React_
  Numero que cuenta hasta su valor al aparecer; los textos van tal cual.

- **`Ficha({...})`** · _componente React_
  Una ficha: etiqueta (opcional), cifra con unidad y titulo. `pesos` pone el
  "$" pequeno antes de la cifra; `tamano` "grande" es la principal de una
  tarjeta y "mini" las de al lado.

- **`FichaPesos({...})`** · _componente React_
  Ficha de pesos: la cifra corta con su unidad ("$634,7 M").

### `src/paginas/inicio/Inicio.tsx`

> Pagina de Inicio personalizable: una rejilla de tarjetas que cada usuario
> acomoda (arrastrar, cambiar tamano, quitar y agregar) y guarda en su cuenta.

- **`rutaArrastrada(datos, origen)`** · _función_
  La ruta de la app de lo que se arrastra (una pestana de la barra lateral es
  un enlace: llega como URL). null si no es de esta app.

- **`useCelular()`** · _función_
  Si la pantalla es de celular (ahi las tarjetas van en una columna y no se personaliza).

- **`Inicio()`** · _componente React_
  Inicio de SOFI.

  Arranca con el inicio guardado del usuario o, si no tiene, con el de su rol
  (catalogoInicio.ts). "Personalizar inicio" (solo en el computador) deja
  arrastrar las tarjetas, agrandarlas desde la esquina, quitarlas con la X y
  agregar otras del catalogo; "Guardar mi inicio" lo guarda en su cuenta (lo
  ve igual en cualquier computador) y "Volver al inicio de mi rol" borra lo
  guardado. En el celular las tarjetas salen en una columna, en el orden
  guardado (de arriba a abajo y de izquierda a derecha).

  Arrastrar una pestana de la barra lateral (Cuadro pagos, Anticipos,
  Cartera, RNDC, Gastos, Cuentas conductores, Rentabilidad, Reparto) y
  soltarla en el Inicio agrega su tabla y abre la personalizacion para
  acomodarla y guardar.

- **`PaginaInicio()`** · _componente React_
  El contenido del Inicio (dentro del proveedor de datos).

### `src/paginas/inicio/MarcoTarjeta.tsx`

> Piezas comunes de las tarjetas del Inicio: el marco (encabezado con titulo
> y acciones, y un cuerpo que se desplaza si no cabe) y el esqueleto de carga.

- **`Marco({...})`** · _componente React_
  Tarjeta con encabezado (icono, titulo y acciones) y un cuerpo que se desplaza si no cabe.

- **`Esqueleto({...})`** · _componente React_
  Esqueleto gris mientras llegan los datos.

- **`BotonIr({...})`** · _componente React_
  Boton del encabezado que lleva a la pantalla completa.

- **`ErrorTarjeta({...})`** · _componente React_
  Error dentro de una tarjeta, con reintentar (no tumba el resto del Inicio).

### `src/paginas/inicio/ResumenInicio.tsx`

> Resumen del Inicio (GET /api/inicio/resumen) para las tarjetas de "Sofi te
> cuenta" y de dinero: se pide una sola vez con las partes que necesitan las
> tarjetas puestas, y cada tarjeta lo toma con useResumen().

- **`useResumen()`** · _función_
  El resumen del Inicio (dentro de <ProveedorResumen>).

- **`ProveedorResumen({...})`** · _componente React_
  Pide el resumen con las partes de las tarjetas puestas. Si cambian (se
  agrega una tarjeta de dinero), lo vuelve a pedir; mientras llega, las
  tarjetas siguen mostrando lo anterior. Sin partes no pide nada.

### `src/paginas/inicio/TablasInicio.tsx`

> Las fichas de pendientes del Inicio, una por modulo de la barra lateral (se
> agregan arrastrando su pestana al Inicio). En vez de la tabla entera, cada
> una trae fichas de indicador: la cifra principal, dos datos al lado y lo
> primero por atender, que abre su registro. "Abrir" lleva a la pantalla
> completa. Cada una pide sus datos a la API de su modulo (las mismas reglas
> de esa pantalla) solo cuando esta puesta.

- **`corto(pesos)`** · _función_
  "$19,4 M" corto, para las fichas pequenas.

- **`FichaModulo({...})`** · _componente React_
  Tarjeta de un modulo: la ficha principal, las fichas pequenas y lo primero
  por atender (abre su registro). Si no hay nada, "Al dia".

- **`PorFacturar()`** · _componente React_
  Cuadro pagos por facturar: listos para facturar y enviados sin factura (la alerta de facturacion de cada viaje).

- **`AnticiposSinCruzar()`** · _componente React_
  Anticipos sin cruzar con los vales de la bomba (la pestana "Sin cruzar" de Anticipos).

- **`CarteraVencida()`** · _componente React_
  Cartera vencida: las facturas vencidas, de la mas vieja a la mas nueva.

- **`RndcPendientes()`** · _componente React_
  RNDC: los manifiestos de contingencia (falta el oficial) y los viajes entregados sin cumplir.

- **`GastosDelMes()`** · _componente React_
  Gastos del mes: lo que se causa este mes de cada gasto (sin anulados ni ingresos).

- **`mesConductorDeHoy(hoy)`** · _función_
  Mes de las cuentas de los conductores que va hoy (corte el 26: del 27 en adelante ya es el siguiente).

- **`SinCuenta()`** · _componente React_
  Cuentas conductores: viajes del periodo que va sin cuenta de viaje.

### `src/paginas/inicio/Tarjetas.tsx`

> Las tarjetas del Inicio. Cada una toma sus datos de useInicio() y llena el
> espacio que le da la rejilla (o su alto natural en el celular).

- **`TarjetaCifra(props)`** · _componente React_
  Tarjeta de una sola cifra: una ficha (etiqueta, cifra grande y titulo).

- **`Transito()`** · _componente React_
  Vehiculos en transito (entre la cita de cargue y la de descargue).

- **`Finalizados()`** · _componente React_
  Viajes finalizados en 30 dias contra los 30 anteriores.

- **`Proximos()`** · _componente React_
  Viajes programados que aun no cargan.

- **`EstaSemana()`** · _componente React_
  Viajes expedidos esta semana contra la pasada.

- **`AlertaDestacada({...})`** · _componente React_
  Tarjeta con el documento mas urgente (o un mensaje si no hay): quien, que
  documento y en cuantos dias vence. Al hacer clic abre todas las alertas.

- **`DocumentoVehiculo()`** · _componente React_
  El documento de vehiculo o remolque mas urgente.

- **`DocumentoConductor()`** · _componente React_
  La licencia de conductor mas urgente.

- **`PorCumplir()`** · _componente React_
  Viajes entregados que falta cumplir en el RNDC; lleva al historial.

- **`AvatarConductor({...})`** · _componente React_
  Circulo con las iniciales del conductor (su nombre completo al pasar el mouse).

- **`EtiquetaEstado({...})`** · _componente React_
  Etiqueta de color con el estado del viaje.

- **`Manifiesto({...})`** · _componente React_
  Manifiesto con el punto de color de su estado.

- **`Hoy()`** · _componente React_
  Las citas de hoy: cargues o descargues, por hora.

- **`Ultimos()`** · _componente React_
  Los ultimos manifiestos con su estado, ruta y llegada.

- **`ViajesPorSemana()`** · _componente React_
  Grafica de viajes por dia de la semana elegida.

- **`GraficaSemana({...})`** · _componente React_
  Viajes por dia de la semana elegida. Cada dia lleva dos barras: la semana
  anterior en claro (de fondo, para comparar) y la elegida en violeta. Una
  sola metrica, dos periodos: el claro es solo referencia. Las barras crecen
  al aparecer, una tras otra.

- **`Mapa()`** · _componente React_
  La flota en el mapa: la posicion REAL de Satrack (filtros, buscar placa y
  el carro elegido con "Actualizar ahora"). Sin carros con GPS, la posicion
  estimada entre cargue y descargue de antes.

- **`MapaReal({...})`** · _componente React_
  El mapa con la posicion real: filtros, buscar placa, el carro elegido y la nota de la conexion.

- **`MapaEstimado()`** · _componente React_
  La posicion estimada entre cargue y descargue (sin GPS).

### `src/paginas/inicio/TarjetasSofi.tsx`

> Tarjetas del Inicio que salen del resumen (useResumen): "Sofi te cuenta" y
> las de dinero (cifras del mes, dias de cobro, rentabilidad y reparto), con
> fichas de indicador en vez de tablas.

- **`nombreMes(mes)`** · _función_
  Nombre de un mes en minuscula, para frases: "2026-11" -> "noviembre de 2026".

- **`soloMes(mes)`** · _función_
  "2026-11" -> "Noviembre" (para titulos).

- **`diaCobro(fecha)`** · _función_
  "2026-12-01" -> "lun 01/12".

- **`millones(valor)`** · _función_
  $ 634.669.761 -> "$634,7 M" (para cifras grandes en poco espacio).

- **`ConParte({...})`** · _componente React_
  La parte del resumen de una tarjeta: el esqueleto mientras llega, el error
  con reintentar, o la tarjeta con sus datos.

- **`recordatorios(prioridades)`** · _función_
  Los recordatorios uno detras de otro, en orden de prioridad (1. documentos,
  2. papeles, 3. facturacion, 4. incidencias) y, dentro de cada grupo, los
  urgentes primero.

- **`SofiOrbe({...})`** · _componente React_
  Sofi: una bolita violeta con ojos que parpadean. Respira tranquila si todo
  esta al dia, atenta si hay pendientes y en durazno si hay algo urgente.

- **`SofiTeCuenta()`** · _componente React_
  Sofi te cuenta: un recordatorio a la vez, en orden de prioridad, con
  flechas para pasar al siguiente y "Ver" para ir a la pantalla que lo
  resuelve. Si el grupo tiene mas de los que trae, ofrece verlos todos.

- **`CifrasDelMes()`** · _componente React_
  Cifras del mes de los carros que el rol ve, contra el mes anterior hasta el mismo dia.

- **`DiasDeCobro()`** · _componente React_
  Dias de cobro: lo vencido en grande y lo que vence en los proximos 15 dias.

- **`RentabilidadDelMes()`** · _componente React_
  Rentabilidad del mes: la utilidad en grande, la de cada grupo en fichas y los carros que mas y menos dejan.

- **`RepartoDelMes()`** · _componente React_
  Reparto a socios del mes anterior: lo de cada socio y si ya se aprobo.

### `src/paginas/inicio/catalogoInicio.ts`

> Catalogo de las tarjetas del Inicio (que hay, su tamano y quien las puede
> poner) y el inicio por defecto de cada rol. Sin React: se prueba aparte.

- **`tabla(id, titulo, descripcion, ruta)`** · _función_
  Las fichas de pendientes de un modulo (3 x 4, se arrastran desde su
  pestana). Antes eran tablas enteras: los inicios guardados con ese tamano
  se encogen al maximo (inicioUsable).

- **`definicion(id)`** · _función_
  La definicion de una tarjeta (undefined si ya no existe).

- **`tarjetasDelRol(rol)`** · _función_
  Las tarjetas que el rol puede poner en su inicio.

- **`tarjetaDeRuta(ruta, rol)`** · _función_
  La tarjeta que agrega una pestana de la barra lateral arrastrada al Inicio (si el rol la ve).

- **`partesDe(tarjetas)`** · _función_
  Las partes del resumen que piden las tarjetas puestas (sin repetir).

- **`en(id, x, y)`** · _función_
  Lugar de una tarjeta del catalogo con su tamano por defecto.

- **`inicioDelRol(rol)`** · _función_
  Inicio por defecto de un rol (el que se ve sin personalizar):
  - Administrativas: la operacion, los pendientes (documentos, cumplidos y
    Sofi te cuenta), las fichas de por facturar y los dias de cobro.
  - Total: lo mismo con las cifras del mes, la rentabilidad y los dias de cobro.
  - M&C: la operacion, lo suyo (cifras y rentabilidad de sus carros) y Sofi.

- **`inicioUsable(guardado, rol)`** · _función_
  El inicio que se pinta: el guardado del usuario (o el de su rol si no tiene
  uno). Quita las tarjetas que ya no existen o que su rol no puede ver, y
  corrige tamanos por debajo del minimo o que se salen de la rejilla.

- **`ordenLectura(tarjetas)`** · _función_
  Orden de lectura (de arriba a abajo y de izquierda a derecha): el del celular.

### `src/paginas/inicio/reglasInicio.ts`

> Reglas del Inicio: estado de cada viaje segun sus citas, avance en el mapa,
> viajes por semana y formatos de fecha y ruta (hora de Colombia).

- **`estadoViaje(v, ahora)`** · _función_
  Estado para el Inicio: Anulado, Finalizado (cumplido o ya paso la cita de
  descargue), Con incidencia (cualquier error), Programado (aun no carga) o En
  camino (entre la cita de cargue y la de descargue).

- **`claseEstado(e)`** · _función_
  Clase CSS del color de cada estado.

- **`avance(v, ahora)`** · _función_
  Fraccion del viaje recorrida (0 a 1) segun la hora actual entre la cita de
  cargue y la de descargue. Para el mapa y la barra de avance.

- **`claveDia(d)`** · _función_
  "AAAA-MM-DD" del dia en Colombia.

- **`hora(valor)`** · _función_
  "HH:MM" en hora de Colombia; vacio sin valor.

- **`diaMes(valor)`** · _función_
  "DD/MM" en hora de Colombia (no del texto UTC: de noche seria el dia siguiente).

- **`ruta(p)`** · _función_
  "Ciudad origen -> ciudad destino" de una plantilla, con el municipio corto.

- **`corto(ciudad)`** · _función_
  "SOACHA CUNDINAMARCA" -> "Soacha": el municipio sin el departamento.

- **`variacion(actual, previo)`** · _función_
  Variacion porcentual; null si no hay base para comparar.

- **`viajesPorSemana(viajes, ahora)`** · _función_
  Viajes confirmados por semana (lunes a domingo, hora de Colombia), por fecha
  de expedicion. Devuelve la semana actual y las 4 anteriores.

### `src/paginas/operacion/Despacho.tsx`

> Pantalla Despachar: asistente para expedir un viaje (remesas y manifiesto)
> en el RNDC, y para corregir y reintentar un viaje fallido.

- **`consecutivoRemesa(base, orden)`** · _función_
  Consecutivo de cada remesa a partir del numero base del viaje.

  Convencion de la empresa: la primera remesa lleva el numero tal cual (el
  mismo del manifiesto) y las siguientes agregan una letra. Es la misma regla
  que aplica el backend; aqui esta solo para mostrar la vista previa.

- **`tiemposDePlantilla(p)`** · _función_
  Tiempos pactados de una plantilla, para precargarlos en la carga (vacios si no hay plantilla).

- **`tiemposCambiados(r, p)`** · _función_
  Los tiempos que se mandan: solo los que se cambiaron frente a la plantilla
  (los demas van vacios y el servidor usa los de la plantilla).

- **`proximaHoraEnPunto()`** · _función_
  Hoy, a la siguiente hora en punto. Es la cita de cargue mas frecuente.

- **`filaVacia()`** · _función_
  Carga nueva vacia: cargue en la proxima hora en punto y descargue un dia despues.

- **`Despacho({...})`** · _componente React_
  Pantalla Despachar: asistente de tres pasos para expedir un viaje.

  1. Vehiculo y conductor (con el remolque y conductor habituales sugeridos),
     o desde una orden de carga pendiente (llena vehiculo, conductor,
     remolque, carga y cita; al expedir se junta con el viaje y con el
     preoperacional que el conductor ya lleno). ?orden=N la deja elegida.
  2. Cargas: una o varias remesas, cada una desde una plantilla, con citas y peso.
  3. Valores: flete, anticipo y via con su piso SICETAC.
  Al enviar, el backend expide las remesas y el manifiesto en el RNDC y la
  pantalla muestra los documentos. Si se abre con ?viaje=N, carga un viaje
  fallido completo para corregirlo y reintentarlo.

- **`diasDesdeHoy(n)`** · _función_
  "AAAA-MM-DD" de hoy + n dias, en hora de Colombia (para inputs type="date").

### `src/paginas/operacion/FormularioPlantilla.tsx`

> Formulario para crear o editar una plantilla de viaje: terceros, ruta,
> mercancia, tiempos pactados y valores.

- **`partidaDe(codigo)`** · _función_
  "004707" -> "4707": la lista trabaja con los 4 digitos.

- **`FormularioPlantilla({...})`** · _componente React_
  Crea o edita una plantilla.

  Si llega `plantilla`, el formulario abre en modo edicion con sus valores.
  El valor que recibe `useState(...)` solo se usa en el PRIMER render: por eso
  basta con pasarle el dato de la plantilla ahi y no hace falta un useEffect
  para "copiar" la plantilla al estado.

- **`SelectorMunicipio({...})`** · _componente React_
  Municipio con buscador por nombre, mas el codigo DIVIPOLA editable a mano.

  Los dos controles escriben el MISMO estado (`valor`): elegir en la lista
  llena el codigo, y escribir el codigo selecciona el municipio si esta en la
  lista. El campo de codigo existe porque la lista puede no traer el municipio
  que se necesita (por ejemplo, donde arranca un tramo en vacio).

- **`SelectorTercero({...})`** · _componente React_
  Lista desplegable para elegir un tercero (cliente, remitente o destinatario).

### `src/paginas/operacion/OrdenesCarga.tsx`

> Operacion > Ordenes de carga (30/12/2026).
>
> Antes del manifiesto se asigna un vehiculo y un conductor a un lugar de
> cargue con su cita. La carga (plantilla: cliente y destino) es opcional:
> en sitios que cargan para varios clientes se sabe solo al salir, y en el
> despacho todo se puede cambiar. La orden es un
> documento que dice que el vehiculo lo envia la empresa y a donde va a
> cargar: se le manda al conductor por WhatsApp junto con el enlace del
> preoperacional (asi lo hace antes de salir, con el carro quieto) y su
> enlace se le puede pasar al cliente para que verifique el vehiculo.
> "Despachar" abre el despacho con la orden elegida; al expedir, el
> preoperacional queda como el del viaje y el manifiesto sale sin bloqueo.
> Si ese manifiesto falla o se anula, la orden vuelve a pendientes. Una
> pendiente de mas de 3 dias queda "vencida" (ya no se junta sola). La orden
> nueva se arma como la ultima del vehiculo (lugar, carga y remolque).
> "Editar" corrige una pendiente con la misma ventana; si cambia el vehiculo
> o el conductor, la revision y el enlace anteriores se sueltan y se vuelve a
> mandar al conductor nuevo.

- **`cita(c)`** · _función_
  "2026-12-31 14:30" -> "31/12 2:30 p. m.".

- **`preop(o)`** · _función_
  Como va el preoperacional de la orden.

- **`OrdenesCarga()`** · _componente React_
  Pagina del modulo.

- **`NuevaOrden({...})`** · _componente React_
  Crear una orden: vehiculo (con su conductor y remolque habituales), la carga y la cita.

- **`MandarOrden({...})`** · _componente React_
  Mandar la orden al conductor por WhatsApp (con el enlace del preoperacional si aun no lo ha llenado).

### `src/paginas/operacion/Plantillas.tsx`

> Pantalla Plantillas: lista de plantillas de viaje y actualizacion de tarifas por ruta.

- **`Plantillas()`** · _componente React_
  Pantalla Plantillas: lista de plantillas de viaje (nombre, ruta,
  contratante, mercancia y tarifa); crear, editar y eliminar (desactivar), y
  actualizar tarifas por ruta.

- **`ModalTarifas({...})`** · _componente React_
  Actualizacion masiva de tarifas por ruta.

  Va en dos tiempos a proposito: primero se elige la ruta, luego se MUESTRA que
  plantillas se van a tocar, y solo despues aparece el campo del nuevo valor.
  Saltarse la previsualizacion es como se le cambia sin querer la tarifa a un
  cliente con precio negociado.

### `src/paginas/operacion/Rndc.tsx`

> Pantalla RNDC: libro de consecutivos de manifiestos y remesas (con su Excel),
> lista de despachos con las acciones de cada viaje e historial de los errores
> del RNDC al despachar.

- **`Historial()`** · _componente React_
  Pantalla RNDC. Tres vistas: "Consecutivos manifiestos y remesas" (la de
  entrada: una fila por remesa, como el libro de control, con su Excel),
  "Viajes despachados" (uno por fila, con su estado, plazo del cumplido y
  acciones: imprimir, cumplir, corregir y reintentar, anular) y "Errores del
  RNDC" (cada rechazo al despachar, ver ErroresRndc.tsx). Clic en una fila
  abre todo lo que se registro al despachar.

- **`PlazoCumplido({...})`** · _componente React_
  Dias habiles que quedan para cumplir, en la columna de estado.

### `src/paginas/operacion/estadosViaje.ts`

> Estados del viaje para mostrar: nombre para la gente y tono de color.

- **`tonoEstado(estado)`** · _función_
  Color de la pastilla de un estado de viaje: verde cumplido, azul expedido,
  gris anulado, amarillo mientras se envia, rojo los errores.

### `src/permisos.ts`

> Que puede ver cada rol en el navegador (igual que backend/src/roles.ts; el
> backend es el que de verdad lo hace cumplir).
>
> - TOTAL: todo (aprobar el reparto y cambiar fondos, participaciones y socios;
>   Control interno: bitacora de cambios y papelera).
> - ADMINISTRATIVO: todo menos el reparto de los socios y el cambio de roles.
> - MYC: Transportes M&C. Todo menos la rentabilidad de los terceros (la
>   filtra el servidor) y el cambio de roles.
> - Cuentas conductores: TOTAL y MYC (M&C solo los vehiculos de su flota y
>   los visibles para todos); ADMINISTRATIVO solo las cuentas de viaje, sin el
>   producido ni el saldo del conductor.
> - Rentabilidad: TOTAL todo; MYC solo la cuenta de sus vehiculos;
>   ADMINISTRATIVO no entra.

- **`soloGastosConductores(rol)`** · _función_
  En Cuentas conductores solo registra las cuentas de viaje, sin producido ni saldo del conductor.

- **`puede(rol, area)`** · _función_
  El rol (o un rol desconocido, como administrativo) tiene esa area.

- **`puedeRuta(rol, ruta)`** · _función_
  El rol puede abrir esa ruta (las que no estan en la lista se dejan pasar).

<!-- REFERENCIA:FIN -->
