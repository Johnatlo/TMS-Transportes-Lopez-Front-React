/**
 * Peticiones a la API del backend: pedir (fetch con el manejo de errores y de
 * sesion vencida), get, post, put y del. Lo usan todos los archivos de api/.
 */

/** Prefijo de la API (las URL son relativas: mismo origen en produccion, proxy de Vite en desarrollo). */
export const BASE = "/api";

/**
 * Error con el cuerpo que devolvio el backend.
 *
 * Importa conservarlo: cuando el RNDC rechaza un despacho, el backend responde
 * 422 con el viaje completo adentro (mensajeError, codigoError, avisos). Si se
 * pierde ese cuerpo, la pantalla no puede explicar que paso.
 */
export class ErrorApi extends Error {
  /**
   * mensaje: texto para mostrar; estado: codigo HTTP (0 = sin conexion);
   * cuerpo: la respuesta completa del backend (por ejemplo el viaje con su error).
   */
  constructor(
    mensaje: string,
    public readonly estado: number,
    public readonly cuerpo: any,
  ) {
    super(mensaje);
    this.name = "ErrorApi";
  }
}

/** Se dispara cuando el backend dice que no hay sesion valida. */
export const EVENTO_SESION_VENCIDA = "tms:sesion-vencida";

/**
 * Hace una peticion a la API (/api + ruta) y devuelve el JSON de respuesta.
 *
 * Como funciona:
 * 1. fetch con Content-Type JSON; la cookie de sesion la manda el navegador.
 * 2. Sin conexion: ErrorApi con estado 0 y un mensaje claro.
 * 3. Respuesta vacia (204): devuelve null.
 * 4. Error HTTP: si es 401 por sesion vencida avisa a toda la aplicacion
 *    (EVENTO_SESION_VENCIDA, vuelve el login) y lanza ErrorApi con el mensaje
 *    del backend y el cuerpo completo.
 */
export async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      headers: { "Content-Type": "application/json" },
      ...opciones,
    });
  } catch (exc) {
    throw new ErrorApi("No se pudo contactar el servidor. Revisa que el backend este corriendo.", 0, null);
  }

  // 204 y respuestas vacias no traen JSON que parsear.
  const texto = await respuesta.text();
  const cuerpo = texto ? JSON.parse(texto) : null;

  if (!respuesta.ok) {
    // Sesion vencida o cerrada en otro lado: se avisa a toda la aplicacion
    // (ProveedorSesion escucha este evento y vuelve a mostrar el login).
    if (respuesta.status === 401 && cuerpo?.sesion === false) {
      window.dispatchEvent(new Event(EVENTO_SESION_VENCIDA));
    }
    const mensaje = cuerpo?.mensajeError ?? cuerpo?.error ?? `Error ${respuesta.status} del servidor`;
    throw new ErrorApi(mensaje, respuesta.status, cuerpo);
  }
  return cuerpo as T;
}

/** GET a la API. */
export const get = <T>(ruta: string) => pedir<T>(ruta);
/** POST a la API con el cuerpo en JSON. */
export const post = <T>(ruta: string, datos: unknown) => pedir<T>(ruta, { method: "POST", body: JSON.stringify(datos) });
/** PUT a la API con el cuerpo en JSON. */
export const put = <T>(ruta: string, datos: unknown) => pedir<T>(ruta, { method: "PUT", body: JSON.stringify(datos) });
/** DELETE a la API. */
export const del = <T>(ruta: string) => pedir<T>(ruta, { method: "DELETE" });
