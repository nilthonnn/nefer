// Fondo compartido por todas las escenas: dos manchas de luz que se desplazan
// despacio y una retícula tenue. Da una identidad visual común al canal y
// mantiene vivo el cuadro sin distraer de la voz (movimiento lento y periódico).
// Se anima con useCurrentFrame(), nunca con CSS (regla de remotion-best-practices).
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { tema } from "./tema";

export const FondoVivo: React.FC = () => {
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
        // Detrás del contenido de la escena aunque vaya antes en el JSX: el
        // contenido está en flujo normal y un hermano posicionado lo taparía.
        zIndex: -1,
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

