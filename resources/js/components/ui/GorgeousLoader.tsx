type BookSpec = { cx: number; top: number; a: number; b: number; h: number };

/** Geometry for one isometric book: rhombus cover, white pages face, dark spine face. */
function bookGeometry({ cx, top, a, b, h }: BookSpec) {
  const right = { x: cx + a, y: top + b };
  const left = { x: cx - a, y: top + b };
  const front = { x: cx, y: top + 2 * b };

  const topFace = [
    [cx, top],
    [right.x, right.y],
    [front.x, front.y],
    [left.x, left.y],
  ].map(([x, y]) => `${x},${y}`).join(" ");

  // Pages face (left side of the stack)
  const pagesFace = [
    [left.x, left.y],
    [front.x, front.y],
    [front.x, front.y + h],
    [left.x, left.y + h],
  ].map(([x, y]) => `${x},${y}`).join(" ");

  // Spine face (right side of the stack)
  const spineFace = [
    [front.x, front.y],
    [right.x, right.y],
    [right.x, right.y + h],
    [front.x, front.y + h],
  ].map(([x, y]) => `${x},${y}`).join(" ");

  const pageLines = [0.34, 0.62, 0.86].map((t) => ({
    x1: cx,
    y1: top + 2 * b + t * h,
    x2: left.x,
    y2: top + b + t * h,
  }));

  // Ribbon drapes over the bottom edge of the pages face and hangs onto the book below.
  const edgeX = cx - 0.55 * a;
  const edgeY = top + 2 * b + h - 0.55 * b;
  const w = 5.5;
  const ribbonTop = edgeY - 7;
  const ribbonBottom = edgeY + 10;
  const ribbon = `${edgeX - w},${ribbonTop} ${edgeX + w},${ribbonTop} ${edgeX + w},${ribbonBottom} ${edgeX},${ribbonBottom - 3.5} ${edgeX - w},${ribbonBottom}`;

  return { topFace, pagesFace, spineFace, pageLines, ribbon, ribbonX: edgeX, ribbonTop, ribbonBottom };
}

const BOOKS: { spec: BookSpec; cover: string }[] = [
  { spec: { cx: 122, top: 92, a: 72, b: 25, h: 21 }, cover: "glCover1" },
  { spec: { cx: 112, top: 60, a: 64, b: 22, h: 18 }, cover: "glCover2" },
  { spec: { cx: 118, top: 31, a: 56, b: 19, h: 17 }, cover: "glCover3" },
];

const DOTS = [
  { cx: 33, cy: 82, r: 3 },
  { cx: 204, cy: 66, r: 3.4 },
  { cx: 210, cy: 126, r: 2.6 },
  { cx: 42, cy: 126, r: 2.9 },
  { cx: 163, cy: 24, r: 2.4 },
];

export function GorgeousLoader({
  title = "Loading...",
  subtitle = "Please wait, your data is being loaded.",
  compact = false,
}: {
  title?: string;
  subtitle?: string;
  compact?: boolean;
}) {
  return (
    <div className={`gorgeous-loader${compact ? " compact" : ""}`} role="status" aria-live="polite" aria-label="Loading">
      <div className="gl-illustration" aria-hidden="true">
        <svg viewBox="0 0 240 190" role="presentation">
          <defs>
            <radialGradient id="glHaze" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#93b4ff" stopOpacity="0.5" />
              <stop offset="55%" stopColor="#93b4ff" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#93b4ff" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="glShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#162e6e" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#162e6e" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="glCover1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#74a8fa" />
              <stop offset="100%" stopColor="#2f5fd0" />
            </linearGradient>
            <linearGradient id="glCover2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7db0fb" />
              <stop offset="100%" stopColor="#335fd6" />
            </linearGradient>
            <linearGradient id="glCover3" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#8cb7fc" />
              <stop offset="100%" stopColor="#3a68d8" />
            </linearGradient>
            <linearGradient id="glPages" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#dfe7f3" />
            </linearGradient>
            <linearGradient id="glSpine" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1d4ed8" />
              <stop offset="100%" stopColor="#162f73" />
            </linearGradient>
            <linearGradient id="glRibbon" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
            <linearGradient id="glRing" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#60a5fa" stopOpacity="0" />
              <stop offset="30%" stopColor="#93c5fd" />
              <stop offset="70%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* soft haze */}
          <ellipse cx="120" cy="88" rx="112" ry="74" fill="url(#glHaze)" />

          {/* thin tilted orbit ring */}
          <ellipse className="gl-ring" cx="120" cy="90" rx="98" ry="25" fill="none" stroke="url(#glRing)" strokeWidth="1.6" />

          {/* floating accent dots */}
          {DOTS.map((dot, index) => (
            <circle
              key={index}
              className="gl-dot"
              cx={dot.cx}
              cy={dot.cy}
              r={dot.r}
              fill={index % 2 === 0 ? "#3b82f6" : "#60a5fa"}
              style={{ animationDuration: `${3.4 + index * 0.55}s`, animationDelay: `${-index * 0.85}s` }}
            />
          ))}

          {/* ground shadow */}
          <ellipse cx="120" cy="166" rx="84" ry="10" fill="url(#glShadow)" />

          {/* stacked books */}
          <g className="gl-float">
            {BOOKS.map(({ spec, cover }, index) => {
              const g = bookGeometry(spec);
              return (
                <g key={index}>
                  <polygon points={g.spineFace} fill="url(#glSpine)" />
                  <polygon points={g.pagesFace} fill="url(#glPages)" />
                  {g.pageLines.map((line, lineIndex) => (
                    <line
                      key={lineIndex}
                      x1={line.x1}
                      y1={line.y1}
                      x2={line.x2}
                      y2={line.y2}
                      stroke="#c9d6ea"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                  ))}
                  <polygon points={g.topFace} fill={`url(#${cover})`} stroke="rgba(29, 78, 216, 0.4)" strokeWidth="1" strokeLinejoin="round" />
                  <polygon points={g.ribbon} fill="url(#glRibbon)" />
                  <line
                    x1={g.ribbonX - 2.2}
                    y1={g.ribbonTop + 3}
                    x2={g.ribbonX - 2.2}
                    y2={g.ribbonBottom - 5.5}
                    stroke="#8db8ff"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    opacity="0.75"
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="gl-copy">
        <p className="gl-title">{title}</p>
        <p className="gl-subtitle">{subtitle}</p>
      </div>

      <div className="gl-track" aria-hidden="true">
        <span className="gl-shimmer" />
      </div>
    </div>
  );
}
