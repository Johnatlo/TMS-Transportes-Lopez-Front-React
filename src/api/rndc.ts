/** API: Sincronizacion con el RNDC. Se reexporta desde api/cliente.ts. */

/** Lo que cambio en una sincronizacion (numeros de manifiesto o remesa). */
export interface ResumenSincronizacion {
  desde: string;
  hasta: string;
  manifiestosNuevos: string[];
  remesasNuevas: string[];
  adoptados: string[];
  cumplidos: string[];
  remesasCumplidas: string[];
  anulados: string[];
  remesasAnuladas: string[];
  cumplidosIniciales: number;
  anulacionesCumplidoInicial: number;
  remesasAnuladasSinViaje: string[];
  /** Remesas que pasaron de un manifiesto anulado al re-expedido con letra (00006579 -> 00006579A). */
  remesasReubicadas?: string[];
  conflictos: string[];
}

export interface EstadoSincronizacion {
  /** false si el backend esta en simulacion (no consulta al RNDC). */
  activa: boolean;
  corriendo: boolean;
  ultimaEjecucion: string | null;
  ultimoBarridoCompleto: string | null;
  resumen: ResumenSincronizacion | null;
  error: string | null;
  cadaMinutos: number;
}
