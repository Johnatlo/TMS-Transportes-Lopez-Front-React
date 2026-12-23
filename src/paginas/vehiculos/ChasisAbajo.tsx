/**
 * Vista desde abajo del camion para mantenimiento: ilustracion realista del
 * chasis (como desde un foso) segun su configuracion, con cada llanta (tambien
 * las interiores), frenos, suspension, motor, caja, cardanes, diferenciales,
 * tanques, quinta rueda y el remolque. Encima van las zonas que se tocan,
 * con los mismos estados que el visor de fotos (estado-novedad, iluminada,
 * elegida). La geometria sale de geometriaChasis.ts.
 */
import { useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Esquema, GrupoParte, Parte } from "./esquemaCamion";
import { estadoParte } from "./esquemaCamion";
import { ALTO, FILAS_DOBLE, FILAS_SENCILLA, LLANTA, RIELES, disposicion, zonasAbajo } from "./geometriaChasis";
import type { Disposicion, EjeDibujo } from "./geometriaChasis";

/** Lo que la vista necesita de la pagina. */
interface Props {
  configuracion: string | null;
  esquema: Esquema;
  respuestas: Record<string, string> | null;
  grupo: GrupoParte | null;
  elegida: string | null;
  alElegir: (p: Parte | null) => void;
}

/** Remaches a lo largo de un riel. */
function remaches(x0: number, x1: number, y: number, paso = 18): ReactNode[] {
  const r: ReactNode[] = [];
  for (let x = x0 + 8; x < x1 - 4; x += paso) r.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={1.3} fill="#8b939e" />);
  return r;
}

/** Una llanta vista desde abajo: banda con labrado y costados. */
function Llanta({ x, y, u }: { x: number; y: number; u: (s: string) => string }) {
  const { largo: w, ancho: h } = LLANTA;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={u("labrado")} stroke="#09090b" strokeWidth={1.5} />
      <rect x={x} y={y} width={w} height={h} rx={10} fill={u("costado")} />
      <rect x={x + 6} y={y + 2} width={w - 12} height={2.5} rx={1.2} fill="#fff" opacity={0.08} />
    </g>
  );
}

/** Un eje con sus llantas, frenos (campana, pulmon y ajustador) y suspension. */
function Eje({ e, u }: { e: EjeDibujo; u: (s: string) => string }) {
  const x = e.x;
  const lx = x - LLANTA.largo / 2;
  const f = FILAS_DOBLE;
  const [top, bot] = e.doble ? [126, 314] : [118, 322];
  const [fi, fd] = e.doble ? [128, 298] : [120, 306];
  const hojas = (y: number) => (
    <g>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={x - 34 + i * 5} y={y + i * 2.6} width={68 - i * 10} height={3} rx={1.5} fill="#4f5661" stroke="#1b1f24" strokeWidth={0.6} />
      ))}
      <rect x={x - 12} y={y - 2} width={4} height={16} rx={1} fill="#9aa2ad" />
      <rect x={x + 8} y={y - 2} width={4} height={16} rx={1} fill="#9aa2ad" />
    </g>
  );
  const bolsa = (cx: number, cy: number) => <circle cx={cx} cy={cy} r={8} fill={u("caucho")} stroke="#0b0b0d" />;
  const freno = (y: number, arriba: boolean) => (
    <g>
      <rect x={x - 13} y={y} width={26} height={14} rx={4} fill="#5b3a2a" stroke="#26150d" />
      <rect x={x - 9} y={y + 3.5} width={18} height={7} rx={2} fill="#8f5b3f" />
      <circle cx={x + 22} cy={arriba ? y + 22 : y - 8} r={7} fill={u("bola")} stroke="#15181c" />
      <line x1={x + 22} y1={arriba ? y + 15 : y - 1} x2={x + 6} y2={arriba ? y + 12 : y + 2} stroke="#a7afb8" strokeWidth={2} />
    </g>
  );
  return (
    <g>
      {e.doble ? (
        <>
          <Llanta x={lx} y={f.izqAfuera} u={u} />
          <Llanta x={lx} y={f.izqAdentro} u={u} />
          <Llanta x={lx} y={f.derAdentro} u={u} />
          <Llanta x={lx} y={f.derAfuera} u={u} />
        </>
      ) : (
        <>
          <Llanta x={lx} y={FILAS_SENCILLA.izq} u={u} />
          <Llanta x={lx} y={FILAS_SENCILLA.der} u={u} />
        </>
      )}
      {e.tipo === "direccional" ? (
        <>
          <path d={`M${x - 5} ${top} h10 v${bot - top} h-10 z`} fill={u("tubo")} />
          <rect x={x - 2} y={top} width={4} height={bot - top} fill="#2a2e34" />
          <line x1={x + 16} y1={top + 4} x2={x + 16} y2={bot - 4} stroke="#7a828d" strokeWidth={3} strokeLinecap="round" />
        </>
      ) : (
        <rect x={x - 7} y={top} width={14} height={bot - top} rx={6} fill={u("tubo")} />
      )}
      {hojas(165)}
      {hojas(263)}
      {e.tipo === "remolque" && (
        <>
          {bolsa(x - 30, 200)}
          {bolsa(x - 30, 240)}
        </>
      )}
      {e.tipo === "motriz" && (
        <g>
          <ellipse cx={x} cy={220} rx={22} ry={25} fill={u("bola")} stroke="#15181c" strokeWidth={2} />
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return <circle key={i} cx={x + Math.cos(a) * 16} cy={220 + Math.sin(a) * 19} r={1.4} fill="#a7afb8" />;
          })}
          <circle cx={x} cy={220} r={6} fill="#24282e" stroke="#6b737e" />
        </g>
      )}
      {freno(fi, true)}
      {freno(fd, false)}
    </g>
  );
}

/** El dibujo completo (sin zonas). */
function Dibujo({ d, u }: { d: Disposicion; u: (s: string) => string }) {
  const motrices = d.ejes.filter((e) => e.tipo === "motriz");
  const primer = motrices[0]?.x ?? 300;
  const ultimoTracto = d.ejes.filter((e) => e.tipo !== "remolque").at(-1)?.x ?? 400;
  const cuerpo = d.remolque ?? d.carroceria;
  const ultimoEje = d.ejes[d.ejes.length - 1].x;
  const finTracto = d.articulado ? d.tracto.x1 : ultimoTracto + 60;
  return (
    <g>
      {/* sombra en el piso */}
      <rect x={14} y={62} width={(d.articulado ? d.tracto.x1 : d.ancho - 6) - 6} height={318} rx={18} fill="#000" opacity={0.09} />
      {d.remolque && <rect x={d.remolque.x0 - 4} y={62} width={d.remolque.x1 - d.remolque.x0 + 8} height={318} rx={8} fill="#000" opacity={0.09} />}

      {/* carroceria o remolque: piso, travesanos y largueros */}
      {cuerpo && (
        <g>
          <rect x={cuerpo.x0} y={110} width={cuerpo.x1 - cuerpo.x0} height={220} rx={4} fill="#4a515b" opacity={0.32} />
          {Array.from({ length: Math.floor((cuerpo.x1 - cuerpo.x0 - 20) / 34) + 1 }, (_, i) => (
            <rect key={i} x={cuerpo.x0 + 14 + i * 34} y={114} width={6} height={212} fill="#363c45" opacity={0.85} />
          ))}
          {[110, 322].map((y) => (
            <rect key={y} x={cuerpo.x0} y={y} width={cuerpo.x1 - cuerpo.x0} height={8} fill={u("riel")} />
          ))}
          {d.remolque &&
            [192, 236].map((y) => (
              <g key={y}>
                <rect x={cuerpo.x0} y={y} width={cuerpo.x1 - cuerpo.x0} height={12} rx={2} fill={u("riel")} filter={u("sombra")} />
                {remaches(cuerpo.x0, cuerpo.x1, y + 6, 22)}
              </g>
            ))}
          {/* lineas de aire (azul servicio, rojo emergencia) */}
          {d.remolque && (
            <>
              <path d={`M${cuerpo.x0 + 4} 186 H${cuerpo.x1 - 70}`} stroke="#2f6fd6" strokeWidth={1.6} fill="none" opacity={0.85} />
              <path d={`M${cuerpo.x0 + 4} 254 H${cuerpo.x1 - 70}`} stroke="#c0392b" strokeWidth={1.6} fill="none" opacity={0.85} />
            </>
          )}
          {/* parachoques trasero y guardapolvos */}
          <rect x={cuerpo.x1 - 8} y={150} width={8} height={140} rx={2} fill={u("tubo")} />
          {[64, 344].map((y) => (
            <rect key={y} x={ultimoEje + 40} y={y} width={5} height={30} rx={1} fill="#17181b" />
          ))}
          <rect x={cuerpo.x1 - 10} y={116} width={10} height={24} rx={2} fill="#c0392b" stroke="#6e1f17" />
          <rect x={cuerpo.x1 - 10} y={300} width={10} height={24} rx={2} fill="#c0392b" stroke="#6e1f17" />
          {/* repuesto y caja de herramientas (en el remolque) */}
          {d.remolque && (
            <>
              <circle cx={cuerpo.x0 + 230} cy={220} r={30} fill={u("labradoR")} stroke="#09090b" strokeWidth={1.5} />
              <circle cx={cuerpo.x0 + 230} cy={220} r={14} fill={u("alu")} stroke="#59616d" />
              <rect x={cuerpo.x0 + 290} y={278} width={60} height={34} rx={3} fill="#2b3037" stroke="#59616d" />
            </>
          )}
        </g>
      )}

      {/* cabina (piso), estribos y bomper */}
      <rect x={30} y={116} width={164} height={208} rx={14} fill="#3b414a" opacity={0.5} />
      <rect x={150} y={106} width={38} height={10} rx={2} fill="#59616d" />
      <rect x={150} y={324} width={38} height={10} rx={2} fill="#59616d" />
      <rect x={16} y={110} width={16} height={220} rx={5} fill={u("tubo")} />
      <rect x={18} y={112} width={12} height={22} rx={3} fill="#f3f0d7" stroke="#8d8a6c" />
      <rect x={18} y={306} width={12} height={22} rx={3} fill="#f3f0d7" stroke="#8d8a6c" />

      {/* rieles del chasis con remaches y travesanos */}
      {RIELES.map((y) => (
        <g key={y}>
          <rect x={d.tracto.x0} y={y} width={finTracto - d.tracto.x0} height={14} rx={3} fill={u("riel")} filter={u("sombra")} />
          {remaches(d.tracto.x0, finTracto, y + 4)}
          {remaches(d.tracto.x0, finTracto, y + 10)}
        </g>
      ))}
      {[58, 170, 290, finTracto - 20].map((x) => (
        <rect key={x} x={x} y={194} width={8} height={54} fill="#2b3037" />
      ))}

      {/* quinta rueda (va sobre los ejes de traccion) */}
      {d.quinta !== null && (
        <g opacity={0.85}>
          <rect x={d.quinta - 36} y={172} width={72} height={96} rx={10} fill="#22262c" stroke="#59616d" strokeWidth={2} />
          <path d={`M${d.quinta - 24} 186 h48 v26 h-18 v16 h18 v26 h-48 z`} fill="none" stroke="#6b737e" strokeWidth={2.5} />
        </g>
      )}

      {d.ejes.map((e) => (
        <Eje key={e.n} e={e} u={u} />
      ))}

      {/* radiador, direccion */}
      <rect x={36} y={146} width={18} height={148} rx={3} fill={u("aletas")} stroke="#1b1f24" />
      <rect x={58} y={134} width={24} height={26} rx={4} fill={u("bola")} stroke="#15181c" />
      <line x1={70} y1={146} x2={96} y2={124} stroke="#8b939e" strokeWidth={3} strokeLinecap="round" />

      {/* motor: carter con nervios, tapon, filtro de aceite, motor de arranque, alternador */}
      <rect x={64} y={186} width={96} height={68} rx={10} fill={u("bola")} stroke="#15181c" strokeWidth={2} />
      <rect x={78} y={198} width={68} height={44} rx={6} fill="#262a30" stroke="#596170" />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={86 + i * 13} y1={202} x2={86 + i * 13} y2={238} stroke="#3a4048" strokeWidth={3} />
      ))}
      <circle cx={140} cy={236} r={4} fill="#c9a227" stroke="#5b4a10" />
      <rect x={66} y={162} width={18} height={22} rx={8} fill="#2f6fd6" stroke="#173a73" />
      <rect x={106} y={256} width={22} height={14} rx={6} fill={u("bola")} />
      <rect x={132} y={256} width={26} height={20} rx={7} fill={u("bola")} stroke="#15181c" />
      <circle cx={145} cy={266} r={4} fill="#8b939e" />
      {/* filtro de aire y escape */}
      <rect x={118} y={126} width={44} height={32} rx={15} fill={u("alu")} stroke="#59616d" />
      <path d="M150 254 C160 270 172 276 176 290" stroke="#5c5f66" strokeWidth={6} fill="none" strokeLinecap="round" />
      <rect x={168} y={282} width={22} height={40} rx={10} fill={u("alu")} stroke="#6b737e" />

      {/* embrague, caja, cardanes */}
      <rect x={162} y={196} width={20} height={48} rx={6} fill="#3e444d" stroke="#15181c" />
      <path
        d="M184 204 Q184 200 190 200 L240 204 Q246 205 246 211 L246 229 Q246 235 240 236 L190 240 Q184 240 184 236 Z"
        fill={u("bola")}
        stroke="#15181c"
        strokeWidth={2}
      />
      {[196, 210, 224].map((x) => (
        <line key={x} x1={x} y1={204} x2={x} y2={236} stroke="#3a4048" strokeWidth={2} />
      ))}
      <rect x={248} y={213} width={primer - 22 - 248} height={14} rx={7} fill={u("tuboh")} />
      <rect x={250} y={209} width={8} height={22} rx={3} fill="#6b737e" />
      <rect x={primer - 32} y={209} width={8} height={22} rx={3} fill="#6b737e" />
      {motrices.length > 1 && (
        <rect x={motrices[0].x + 22} y={213} width={motrices[motrices.length - 1].x - motrices[0].x - 44} height={14} rx={7} fill={u("tuboh")} />
      )}

      {/* baterias, tanques de aire, tanque de combustible */}
      <rect x={196} y={126} width={54} height={36} rx={4} fill="#22262c" stroke="#59616d" />
      <rect x={202} y={132} width={20} height={24} rx={2} fill="#30353c" />
      <rect x={224} y={132} width={20} height={24} rx={2} fill="#30353c" />
      <rect x={256} y={130} width={40} height={13} rx={6.5} fill={u("tuboh")} />
      <rect x={256} y={147} width={40} height={13} rx={6.5} fill={u("tuboh")} />
      <circle cx={294} cy={143} r={2} fill="#c9a227" />
      <rect x={196} y={276} width={84} height={36} rx={18} fill={u("alu")} stroke="#7b838d" filter={u("sombra")} />
      <rect x={210} y={276} width={5} height={36} fill="#7b838d" />
      <rect x={262} y={276} width={5} height={36} fill="#7b838d" />
      <circle cx={238} cy={312} r={4} fill="#4b525c" />

      {/* remolque: king pin y patas */}
      {d.kingPin !== null && (
        <g>
          <rect x={d.kingPin - 26} y={194} width={52} height={52} rx={4} fill="#3d434c" />
          <circle cx={d.kingPin} cy={220} r={12} fill={u("bola")} stroke="#a7afb8" strokeWidth={2} />
          <circle cx={d.kingPin} cy={220} r={4} fill="#a7afb8" />
        </g>
      )}
      {d.patas !== null && (
        <g>
          <rect x={d.patas - 3} y={160} width={6} height={120} fill="#4b525c" />
          <line x1={d.patas - 10} y1={160} x2={d.patas + 10} y2={280} stroke="#4b525c" strokeWidth={3} />
          {[136, 278].map((y) => (
            <rect key={y} x={(d.patas ?? 0) - 12} y={y} width={24} height={26} rx={3} fill={u("bola")} stroke="#15181c" />
          ))}
          <rect x={d.patas - 2} y={302} width={4} height={18} fill="#a7afb8" />
        </g>
      )}
    </g>
  );
}

/** Definiciones de colores y texturas del dibujo. */
function Defs({ u }: { u: (s: string) => string }) {
  const id = (s: string) => u(s).slice(5, -1);
  return (
    <defs>
      <linearGradient id={id("riel")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5d6571" />
        <stop offset=".5" stopColor="#30353d" />
        <stop offset="1" stopColor="#1d2127" />
      </linearGradient>
      <linearGradient id={id("tubo")} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#2a2e35" />
        <stop offset=".45" stopColor="#77808b" />
        <stop offset="1" stopColor="#23272d" />
      </linearGradient>
      <linearGradient id={id("tuboh")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a2e35" />
        <stop offset=".45" stopColor="#7d8690" />
        <stop offset="1" stopColor="#23272d" />
      </linearGradient>
      <linearGradient id={id("caucho")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a2a30" />
        <stop offset=".5" stopColor="#111114" />
        <stop offset="1" stopColor="#2a2a30" />
      </linearGradient>
      <linearGradient id={id("costado")} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity=".55" />
        <stop offset=".12" stopColor="#000" stopOpacity="0" />
        <stop offset=".88" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity=".55" />
      </linearGradient>
      <linearGradient id={id("alu")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#eef1f4" />
        <stop offset=".35" stopColor="#bcc3cb" />
        <stop offset=".7" stopColor="#8d959f" />
        <stop offset="1" stopColor="#d3d8de" />
      </linearGradient>
      <radialGradient id={id("bola")} cx=".4" cy=".35" r=".7">
        <stop offset="0" stopColor="#808994" />
        <stop offset=".7" stopColor="#3a4048" />
        <stop offset="1" stopColor="#22262c" />
      </radialGradient>
      <linearGradient id={id("piso")} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e2e5e9" />
        <stop offset="1" stopColor="#c8cdd3" />
      </linearGradient>
      <pattern id={id("labrado")} width="8" height="26" patternUnits="userSpaceOnUse">
        <rect width="8" height="26" fill={u("caucho")} />
        <path d="M1 2 L5 7 L1 12 M5 14 L1 19 L5 24" stroke="#3b3b44" strokeWidth="2" fill="none" />
      </pattern>
      <pattern id={id("labradoR")} width="6" height="6" patternUnits="userSpaceOnUse">
        <rect width="6" height="6" fill="#18181c" />
        <path d="M0 3 L3 0 L6 3" stroke="#34343c" strokeWidth="1.5" fill="none" />
      </pattern>
      <pattern id={id("aletas")} width="3" height="6" patternUnits="userSpaceOnUse">
        <rect width="3" height="6" fill="#30353c" />
        <rect width="1" height="6" fill="#5c646e" />
      </pattern>
      <filter id={id("sombra")} x="-10%" y="-10%" width="120%" height="140%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity=".35" />
      </filter>
    </defs>
  );
}

/** La vista desde abajo con sus zonas. */
export function ChasisAbajo({ configuracion, esquema, respuestas, grupo, elegida, alElegir }: Props) {
  const d = useMemo(() => disposicion(configuracion), [configuracion]);
  const zonas = useMemo(() => zonasAbajo(d), [d]);
  const [encima, setEncima] = useState<Parte | null>(null);
  const base = useId().replace(/:/g, "");
  const u = (s: string) => `url(#${base}-${s})`;
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;

  return (
    <div className="visor-mula">
      <div className="chasis-abajo-escenario">
        <div className="chasis-abajo-lamina" style={{ aspectRatio: `${d.ancho} / ${ALTO}` }}>
          <svg viewBox={`0 0 ${d.ancho} ${ALTO}`} role="img" aria-label="Chasis del camion visto desde abajo">
            <Defs u={u} />
            <rect width={d.ancho} height={ALTO} fill={u("piso")} />
            <Dibujo d={d} u={u} />
            <text x={d.ancho / 2} y={24} textAnchor="middle" fontSize={12} fill="#5b6270" fontFamily="inherit">
              Visto desde abajo · ← frente
            </text>
            <text x={40} y={48} fontSize={11} fill="#5b6270" fontFamily="inherit">
              Lado izquierdo (conductor)
            </text>
            <text x={40} y={404} fontSize={11} fill="#5b6270" fontFamily="inherit">
              Lado derecho
            </text>
          </svg>
          {zonas.map((z) => {
            const p = esquema.partes.find((x) => x.id === z.parte);
            if (!p) return null;
            const estado = estadoParte(p, respuestas);
            const clase = `zona-parte estado-${estado}${grupo === p.grupo ? " iluminada" : ""}${elegida === p.id ? " elegida" : ""}${encima?.id === p.id ? " encima" : ""}`;
            return (
              <button
                key={z.parte}
                type="button"
                className={clase}
                style={{
                  left: pct(z.x, d.ancho),
                  top: pct(z.y, ALTO),
                  width: pct(z.w, d.ancho),
                  height: pct(z.h, ALTO),
                  borderRadius: z.redonda ? "50%" : 6,
                }}
                title={p.nombre}
                aria-label={p.nombre}
                onMouseEnter={() => setEncima(p)}
                onMouseLeave={() => setEncima(null)}
                onFocus={() => setEncima(p)}
                onBlur={() => setEncima(null)}
                onClick={() => alElegir(p)}
              />
            );
          })}
        </div>
      </div>
      <div className="visor-mula-pie">
        <span className="visor-mula-ayuda">{encima ? encima.nombre : "Pasa el mouse por una pieza y haz clic para ver su informacion"}</span>
      </div>
    </div>
  );
}
