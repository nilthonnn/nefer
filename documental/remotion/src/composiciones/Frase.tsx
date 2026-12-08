// Escena de respaldo cuando no hay video de stock: la idea clave de la
// narración aparece palabra por palabra (tipografía cinética), con las
// palabras de peso en ámbar y un fondo que respira. Sustituye a la tarjeta
// fija de Pillow: 15 minutos de tarjetas quietas hunden la retención.
//
// Reglas de la skill remotion-best-practices: todo se anima con
// useCurrentFrame() + interpolate() (nada de CSS transition/animation), el
// tiempo se calcula con el fps de useVideoConfig(), y useCurrentFrame vive en
// el componente más pequeño que lo necesita.
import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { tema } from "../tema";

export type PropsFrase = {
  duracionSegundos: number;
  frase: string;
  destacar: string[]; // palabras (en minúsculas, sin puntuación) que van en ámbar
  antetitulo: string;
};

const limpiar = (p: string): string => p.toLowerCase().replace(/[^\p{L}\p{N}%]/gu, "");

// Fondo: dos manchas de luz que se desplazan despacio y una retícula tenue.
// Movimiento periódico y lento: da vida sin distraer de la voz.
const Fondo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const x1 = 30 + 8 * Math.sin(t * 0.35);
  const y1 = 35 + 6 * Math.cos(t * 0.27);
  const x2 = 75 + 7 * Math.cos(t * 0.22);
  const y2 = 70 + 5 * Math.sin(t * 0.31);
  const desplazamiento = (t * 12) % 80;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at ${x1}% ${y1}%, ${tema.fondoSuave} 0%, transparent 55%),
          radial-gradient(circle at ${x2}% ${y2}%, rgba(245,179,1,0.10) 0%, transparent 45%), ${tema.fondo}`,
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
          backgroundPosition: `${desplazamiento}px ${desplazamiento}px`,
        }}
      />
    </AbsoluteFill>
  );
};

const Palabra: React.FC<{ texto: string; inicio: number; destacada: boolean }> = ({ texto, inicio, destacada }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const entrada = interpolate(frame, [inicio, inicio + 0.35 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  // La palabra destacada se subraya con una barra que crece tras aparecer.
  const barra = interpolate(frame, [inicio + 0.25 * fps, inicio + 0.7 * fps], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <span
      style={{
        display: "inline-block",
        marginRight: "0.28em",
        opacity: entrada,
        translate: `0 ${(1 - entrada) * 40}px`,
        color: destacada ? tema.acento : tema.texto,
        position: "relative",
      }}
    >
      {texto}
      {destacada ? (
        <span
          style={{
            position: "absolute",
            left: 0,
            bottom: -6,
            height: 8,
            width: `${barra}%`,
            background: tema.acento,
            opacity: 0.85,
          }}
        />
      ) : null}
    </span>
  );
};

export const Frase: React.FC<PropsFrase> = ({ frase, destacar, antetitulo }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const palabras = frase.split(/\s+/).filter(Boolean);
  const claves = new Set(destacar.map(limpiar));
  // Las palabras entran durante el primer 55 % de la escena (máx. 0,22 s
  // entre una y otra): el resto del tiempo la frase queda quieta para leerla.
  const paso = Math.min(0.22 * fps, (durationInFrames * 0.55) / Math.max(1, palabras.length));
  const acercar = interpolate(frame, [0, durationInFrames], [1, 1.06]);
  const salida = interpolate(frame, [durationInFrames - 0.4 * fps, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ fontFamily: tema.fuente }}>
      <Fondo />
      {/* Solo los dos tercios superiores: abajo van los subtítulos quemados. */}
      <AbsoluteFill style={{ padding: "150px 160px 0", opacity: salida, scale: String(acercar), transformOrigin: "left top" }}>
        {antetitulo ? (
          <div style={{ color: tema.textoTenue, fontSize: 34, letterSpacing: 6, textTransform: "uppercase", marginBottom: 36 }}>
            {antetitulo}
          </div>
        ) : null}
        <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.18, maxWidth: 1600 }}>
          {palabras.map((p, i) => (
            <Palabra key={i} texto={p} inicio={Math.round(i * paso)} destacada={claves.has(limpiar(p))} />
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
