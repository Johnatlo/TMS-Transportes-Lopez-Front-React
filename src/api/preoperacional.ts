/** API: Preoperacional. Se reexporta desde api/cliente.ts. */

import { get, post, put, del } from "./http";

/** Una inspeccion preoperacional guardada (ver src/preoperacional.ts del backend). */
export interface Preoperacional {
  id: number;
  viajeId: number | null;
  manifiesto: string | null;
  /** Remisiones del viaje en el Cuadro pagos. */
  remisiones?: string | null;
  fecha: string;
  placa: string;
  conductor: string;
  aprobo: boolean;
  /** Clave de la pregunta -> respuesta (ver paginas/flota/preoperacional/preguntasPreoperacional.ts). */
  respuestas: Record<string, string>;
  creadoPor: string | null;
  creadoEn: string;
  /** Quien lo lleno: la oficina o el conductor desde el enlace de WhatsApp. */
  origen?: "OFICINA" | "CONDUCTOR";
  /** Cuando la oficina reviso lo que reporto el conductor. */
  revisadoEn?: string | null;
  revisadoPor?: string | null;
  /** Copia de la revision del dia de otro viaje del mismo vehiculo y conductor (no es otra inspeccion). */
  copiaDeId?: number | null;
}

/** Preoperacional del conductor de un viaje (GET /despacho/:id/preoperacional-conductor). */
export interface EstadoPreopConductor {
  /** El manifiesto de este viaje no se entrega sin preoperacional. */
  aplica: boolean;
  /** Aun no hay preoperacional: el manifiesto no se entrega. */
  bloqueado: boolean;
  lleno: { id: number; origen: "OFICINA" | "CONDUCTOR"; aprobo: boolean; en: string; problemas: string[] } | null;
  enlace: { creadoEn: string; venceEn: string; vencido: boolean; celular: string | null } | null;
  conductor: { nombre: string; celular: string } | null;
}

/** Viaje con manifiesto de los ultimos 30 dias que aun no tiene inspeccion. */
export interface PreoperacionalPendiente {
  viajeId: number;
  manifiesto: string | null;
  /** Remisiones del viaje en el Cuadro pagos. */
  remisiones?: string | null;
  fecha: string;
  placa: string | null;
  conductor: string | null;
}

/** Inspeccion preoperacional de vehiculos. */
export const apiPreoperacional = {
  /** Todas las inspecciones, las mas recientes primero. */
  listar: () => get<Preoperacional[]>("/preoperacional"),
  /** Viajes con manifiesto sin inspeccion. */
  pendientes: () => get<PreoperacionalPendiente[]>("/preoperacional/pendientes"),
  /** Respuestas sugeridas para un viaje (o una placa y conductor). */
  sugerido: (d: { viajeId?: number | null; placa?: string; conductor?: string }) => {
    const q = new URLSearchParams();
    if (d.viajeId) q.set("viajeId", String(d.viajeId));
    if (d.placa) q.set("placa", d.placa);
    if (d.conductor) q.set("conductor", d.conductor);
    return get<Record<string, string>>(`/preoperacional/sugerido?${q.toString()}`);
  },
  /** Guarda una inspeccion (si el viaje ya tenia una, la reemplaza). */
  guardar: (viajeId: number | null, respuestas: Record<string, string>) => post<Preoperacional>("/preoperacional", { viajeId, respuestas }),
  /** Corrige una inspeccion. */
  actualizar: (id: number, viajeId: number | null, respuestas: Record<string, string>) => put<Preoperacional>(`/preoperacional/${id}`, { viajeId, respuestas }),
  /** La oficina reviso lo que reporto el conductor (quita el aviso). */
  revisado: (id: number) => post<Preoperacional>(`/preoperacional/${id}/revisado`, {}),
  /** Borra una inspeccion. */
  borrar: (id: number) => del<{ ok: boolean }>(`/preoperacional/${id}`),
  /** Reemplaza la base de respuestas importada de la Matriz Control Integral. */
  importarBase: (d: {
    vehiculos: Array<{ placa: string; conductor: string; respuestas: Record<string, string> }>;
    conductores: Array<{ cedula: string; nombre: string; eps: string; arl: string; pension: string }>;
  }) => put<{ vehiculos: number; conductores: number }>("/preoperacional/base", d),
};
