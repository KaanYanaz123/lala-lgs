import type { LalaMood } from '../types/lala';

interface PixelLalaProps {
  mood?: LalaMood;
  size?: number;
  className?: string;
  showShadow?: boolean;
  showGlow?: boolean;
  peek?: boolean;
}

/**
 * 8-bit piksel sanat LALA maskotu (shape-rendering="crispEdges").
 * mood prop'u ile yüz ifadesi dinamik değişir.
 */
export function PixelLala({
  mood = 'calm',
  size = 84,
  className = '',
  showShadow = true,
  showGlow = true,
  peek = false,
}: PixelLalaProps) {
  return (
    <svg
      width={size}
      height={peek ? Math.round(size * 0.62) : size}
      viewBox={peek ? '0 0 24 15' : '0 0 24 24'}
      shapeRendering="crispEdges"
      className={`pixel-art shrink-0 ${className}`}
      aria-label={`LALA karakteri (${mood})`}
      role="img"
    >
      {/* Lime piksel glow */}
      {showGlow && (
        <g fill="#E2FA96" fillOpacity="0.85">
          <rect x="6" y="1" width="12" height="1" />
          <rect x="3" y="3" width="18" height="2" />
          <rect x="2" y="5" width="20" height="9" />
          <rect x="3" y="14" width="18" height="3" />
          <rect x="6" y="17" width="12" height="1" />
        </g>
      )}

      {/* Siyah piksel dış kontur */}
      <g fill="#1A1C19">
        <rect x="8" y="3" width="8" height="1" />
        <rect x="6" y="4" width="2" height="1" />
        <rect x="16" y="4" width="2" height="1" />
        <rect x="5" y="5" width="1" height="2" />
        <rect x="18" y="5" width="1" height="2" />
        <rect x="4" y="7" width="1" height="7" />
        <rect x="19" y="7" width="1" height="7" />
        <rect x="5" y="14" width="1" height="2" />
        <rect x="18" y="14" width="1" height="2" />
        <rect x="6" y="16" width="2" height="1" />
        <rect x="16" y="16" width="2" height="1" />
        <rect x="8" y="17" width="8" height="1" />
      </g>

      {/* Beyaz piksel kafa dolgusu */}
      <g fill="#FFFFFF">
        <rect x="8" y="4" width="8" height="13" />
        <rect x="6" y="5" width="12" height="11" />
        <rect x="5" y="7" width="14" height="7" />
      </g>

      {/* Hafif iç gölge piksel hattı */}
      <g fill="#F0F0EC">
        <rect x="6" y="15" width="12" height="1" />
        <rect x="8" y="16" width="8" height="1" />
        <rect x="18" y="8" width="1" height="6" />
      </g>

      {/* Küçük üst piksel anten / tepe detayı */}
      <g fill="#1A1C19">
        <rect x="11" y="2" width="2" height="1" />
      </g>

      {/* Gözler ve ifadeler */}
      {mood === 'calm' && (
        <g>
          {/* Yatay piksel gözlük çerçevesi */}
          <rect x="6" y="9" width="5" height="3" fill="#1A1C19" />
          <rect x="13" y="9" width="5" height="3" fill="#1A1C19" />
          <rect x="11" y="10" width="2" height="1" fill="#1A1C19" />
          {/* Göz içi parlama */}
          <rect x="7" y="10" width="3" height="1" fill="#FFFFFF" />
          <rect x="14" y="10" width="3" height="1" fill="#FFFFFF" />
          <rect x="9" y="10" width="1" height="1" fill="#E2FA96" />
          <rect x="16" y="10" width="1" height="1" fill="#E2FA96" />
          {/* Sakin küçük ağız */}
          <rect x="10" y="14" width="4" height="1" fill="#1A1C19" />
        </g>
      )}

      {mood === 'happy' && (
        <g>
          {/* Mutlu gülen piksel gözler */}
          <rect x="7" y="9" width="3" height="1" fill="#1A1C19" />
          <rect x="6" y="10" width="1" height="1" fill="#1A1C19" />
          <rect x="10" y="10" width="1" height="1" fill="#1A1C19" />
          <rect x="14" y="9" width="3" height="1" fill="#1A1C19" />
          <rect x="13" y="10" width="1" height="1" fill="#1A1C19" />
          <rect x="17" y="10" width="1" height="1" fill="#1A1C19" />
          {/* Lime yanak */}
          <rect x="6" y="12" width="2" height="1" fill="#E2FA96" />
          <rect x="16" y="12" width="2" height="1" fill="#E2FA96" />
          {/* Gülümseme */}
          <rect x="10" y="13" width="1" height="1" fill="#1A1C19" />
          <rect x="13" y="13" width="1" height="1" fill="#1A1C19" />
          <rect x="11" y="14" width="2" height="1" fill="#1A1C19" />
        </g>
      )}

      {mood === 'tired' && (
        <g>
          {/* Hafif kaş çatık / yorgun göz */}
          <rect x="6" y="8" width="2" height="1" fill="#1A1C19" />
          <rect x="8" y="9" width="2" height="1" fill="#1A1C19" />
          <rect x="16" y="8" width="2" height="1" fill="#1A1C19" />
          <rect x="14" y="9" width="2" height="1" fill="#1A1C19" />
          <rect x="7" y="10" width="3" height="1" fill="#1A1C19" />
          <rect x="14" y="10" width="3" height="1" fill="#1A1C19" />
          {/* Düz hafif üzgün çizgi */}
          <rect x="10" y="14" width="4" height="1" fill="#1A1C19" />
          <rect x="9" y="15" width="1" height="1" fill="#1A1C19" />
          <rect x="14" y="15" width="1" height="1" fill="#1A1C19" />
        </g>
      )}

      {mood === 'focus' && (
        <g>
          {/* Odaklanmış piksel gözlük + küçük kalem detayı */}
          <rect x="6" y="9" width="5" height="2" fill="#1A1C19" />
          <rect x="13" y="9" width="5" height="2" fill="#1A1C19" />
          <rect x="11" y="9" width="2" height="1" fill="#1A1C19" />
          <rect x="7" y="10" width="2" height="1" fill="#E2FA96" />
          <rect x="14" y="10" width="2" height="1" fill="#E2FA96" />
          {/* Küçük odak ağzı */}
          <rect x="11" y="13" width="2" height="1" fill="#1A1C19" />
          {/* Çizim kalemi */}
          <rect x="17" y="13" width="4" height="1" fill="#1A1C19" />
          <rect x="18" y="12" width="3" height="1" fill="#E2FA96" />
          <rect x="21" y="12" width="1" height="2" fill="#1A1C19" />
        </g>
      )}

      {/* Altta noktalı piksel gölge */}
      {!peek && showShadow && (
        <g fill="#1A1C19" fillOpacity="0.32">
          <rect x="7" y="20" width="1" height="1" />
          <rect x="9" y="20" width="2" height="1" />
          <rect x="12" y="20" width="2" height="1" />
          <rect x="15" y="20" width="2" height="1" />
          <rect x="8" y="21" width="1" height="1" />
          <rect x="11" y="21" width="2" height="1" />
          <rect x="14" y="21" width="1" height="1" />
        </g>
      )}
    </svg>
  );
}

/** Üst orta kenardan sarkan piksel lime yarım güneş */
export function PixelHalfSun() {
  return (
    <svg
      width="176"
      height="58"
      viewBox="0 0 44 15"
      shapeRendering="crispEdges"
      className="pixel-art mx-auto block select-none"
      aria-hidden="true"
    >
      {/* Piksel ışınlar */}
      <g fill="#E2FA96">
        <rect x="1" y="1" width="2" height="2" />
        <rect x="4" y="4" width="2" height="2" />
        <rect x="41" y="1" width="2" height="2" />
        <rect x="38" y="4" width="2" height="2" />
        <rect x="8" y="10" width="2" height="2" />
        <rect x="34" y="10" width="2" height="2" />
        <rect x="21" y="12" width="2" height="2" />
        <rect x="14" y="11" width="2" height="2" />
        <rect x="28" y="11" width="2" height="2" />
      </g>
      {/* Siyah ince alt kontur */}
      <g fill="#1A1C19">
        <rect x="9" y="0" width="26" height="1" />
        <rect x="9" y="1" width="1" height="2" />
        <rect x="34" y="1" width="1" height="2" />
        <rect x="10" y="3" width="1" height="2" />
        <rect x="33" y="3" width="1" height="2" />
        <rect x="11" y="5" width="2" height="1" />
        <rect x="31" y="5" width="2" height="1" />
        <rect x="13" y="6" width="2" height="1" />
        <rect x="29" y="6" width="2" height="1" />
        <rect x="15" y="7" width="3" height="1" />
        <rect x="26" y="7" width="3" height="1" />
        <rect x="18" y="8" width="8" height="1" />
      </g>
      {/* Lime yarım güneş dolgusu */}
      <g fill="#E2FA96">
        <rect x="10" y="0" width="24" height="3" />
        <rect x="11" y="3" width="22" height="2" />
        <rect x="13" y="5" width="18" height="1" />
        <rect x="15" y="6" width="14" height="1" />
        <rect x="18" y="7" width="8" height="1" />
      </g>
      {/* Açık parlama pikselleri */}
      <g fill="#F4FFD1">
        <rect x="13" y="1" width="6" height="1" />
        <rect x="15" y="2" width="3" height="1" />
        <rect x="27" y="1" width="2" height="2" />
      </g>
    </svg>
  );
}

interface PixelArtCanvasProps {
  grid: string[][];
  revealCount?: number; // 0..256
  size?: number;
  className?: string;
}

/** 16x16 prosedürel piksel sanat çizimini SVG olarak render eder */
export function PixelArtCanvas({
  grid,
  revealCount = 256,
  size = 160,
  className = '',
}: PixelArtCanvasProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`pixel-art block ${className}`}
      role="img"
      aria-label="Odak modu piksel çizimi"
    >
      <rect width="16" height="16" fill="#FFFFFF" />
      {grid.map((row, y) =>
        row.map((color, x) => {
          const idx = y * 16 + x;
          if (idx >= revealCount) {
            return (
              <rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width={1}
                height={1}
                fill={(x + y) % 2 === 0 ? '#F4F5F0' : '#FFFFFF'}
              />
            );
          }
          if (color === '#FFFFFF') return null;
          return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} />;
        }),
      )}
    </svg>
  );
}
