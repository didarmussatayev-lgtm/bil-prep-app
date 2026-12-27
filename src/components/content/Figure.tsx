import type { FigureSpec } from "@/lib/content/types";
import ui from "@/components/student/ui.module.css";
import { renderRichInline } from "@/components/content/RichText";
import { FigureImage } from "./FigureImage";
 
/** В SVG-подписях дроби {a/b} и {w a/b} показываем как обычный текст «a/b» (внутри <text> вёрстку дробей не сделать). */
const plainFrac = (s: string) => s.replace(/\{([^{}]+)\}/g, "$1");

/** Плавное рисование в плеере разбора: контур «прочерчивается», пунктир и подписи проявляются.
 *  Анимацию включает solution-player.module.css, в остальных местах сайта атрибуты ничего не меняют. */
const DRAW = { "data-draw": "", pathLength: 1 };
const FADE = { "data-fade": "" };
const drawOr = (dashed: unknown) => (dashed ? FADE : DRAW);

/** Прямоугольник, поделённый на равные вертикальные доли — дольные полосы (kind="fraction_bar"). labels — подписи внутри частей. */
function FractionBar({ parts, shaded, labels }: { parts: number; shaded: number[]; labels?: (string | number)[] }) {
  const width = labels ? 240 : 220;
  const height = 44;
  const seg = width / Math.max(parts, 1);
  const isShaded = new Set(shaded);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      {Array.from({ length: parts }, (_, i) => (
        <rect
          key={i}
          x={i * seg}
          y={0}
          width={seg}
          height={height}
          fill={isShaded.has(i) ? "var(--pen, #2f5bea)" : "#fff"}
          stroke="var(--ink, #1b2a4a)"
        />
      ))}
      {labels?.map((l, i) => (
        <text key={`l${i}`} {...FADE} x={(i + 0.5) * seg} y={height / 2 + 5} fontSize={14} fontWeight={700} textAnchor="middle" fill={isShaded.has(i) ? "#fff" : "var(--ink, #1b2a4a)"}>{l}</text>
      ))}
    </svg>
  );
}
 
/** Прыжки по числовой прямой (kind="number_jump"): start — откуда, steps — слагаемые ±d. Дуга над осью для каждого шага,
 *  положительные — вправо (синие), отрицательные — влево (красные). Так показывают сложение и вычитание целых чисел. */
function NumberJump({ from, to, start, steps }: { from: number; to: number; start: number; steps: number[] }) {
  const n = Math.max(to - from, 1);
  const unit = Math.min(34, 330 / n);
  const pad = 20;
  const width = pad * 2 + n * unit;
  const height = 120;
  const axis = 88;
  const X = (v: number) => pad + (v - from) * unit;
  const fmt = (v: number) => (v < 0 ? `\u2212${Math.abs(v)}` : String(v));
  let pos = start;
  const arcs = steps.map((d, i) => {
    const a = pos;
    const b = pos + d;
    pos = b;
    const x1 = X(a);
    const x2 = X(b);
    const h = 16 + Math.min(Math.abs(d) * 3, 30) + (i % 2) * 6;
    const col = d >= 0 ? "var(--pen, #2f5bea)" : "#d6455b";
    const dir = x2 >= x1 ? 1 : -1;
    return (
      <g key={i}>
        <path {...DRAW} d={`M ${x1} ${axis} Q ${(x1 + x2) / 2} ${axis - h * 2} ${x2} ${axis}`} fill="none" stroke={col} strokeWidth={2} />
        <polygon {...FADE} points={`${x2},${axis} ${x2 - dir * 7},${axis - 7} ${x2 - dir * 2},${axis - 8}`} fill={col} />
        <text x={(x1 + x2) / 2} y={axis - h - 4} fontSize={12} fontWeight={700} textAnchor="middle" fill={col}>{d >= 0 ? `+${d}` : fmt(d)}</text>
      </g>
    );
  });
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      <line x1={pad - 6} y1={axis} x2={width - pad + 6} y2={axis} stroke="var(--ink, #1b2a4a)" />
      {Array.from({ length: n + 1 }, (_, i) => from + i).map((v) => (
        <g key={v}>
          <line x1={X(v)} x2={X(v)} y1={axis - 4} y2={axis + 4} stroke="var(--ink, #1b2a4a)" />
          <text x={X(v)} y={axis + 18} fontSize={11} textAnchor="middle" fill="var(--ink, #1b2a4a)" fontWeight={v === 0 ? 700 : 400}>{fmt(v)}</text>
        </g>
      ))}
      <circle cx={X(start)} cy={axis} r={4} fill="var(--ink, #1b2a4a)" />
      <circle cx={X(pos)} cy={axis} r={5} fill="#16a34a" stroke="#fff" strokeWidth={1.5} />
      {arcs}
    </svg>
  );
}

/** Столбчатая диаграмма (kind="bar_chart"): labels — подписи под столбцами, values — высоты, max — верх шкалы (по умолчанию — «круглое» число выше максимума). */
function BarChart({ labels, values, max, unit }: { labels: string[]; values: number[]; max?: number; unit?: string }) {
  const n = Math.max(values.length, 1);
  const top = max ?? (() => { const m = Math.max(...values, 1); const step = m <= 10 ? 2 : m <= 50 ? 10 : m <= 100 ? 20 : Math.pow(10, Math.floor(Math.log10(m))); return Math.ceil(m / step) * step; })();
  const bw = Math.min(40, 260 / n);
  const gap = bw * 0.6;
  // длинные подписи под столбцами переносим по словам (≈5,6px на символ при шрифте 11)
  const maxChars = Math.max(6, Math.floor((bw + gap) / 5.6));
  const wrap = (text: string): string[] => {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if (last !== undefined && (last + " " + w).length <= maxChars) lines[lines.length - 1] = last + " " + w;
      else lines.push(w);
    }
    return lines.length ? lines : [""];
  };
  const wrapped = values.map((_, i) => wrap(plainFrac(labels[i] ?? "")));
  const maxLines = Math.max(...wrapped.map((l) => l.length), 1);
  const padL = 34, padB = Math.max(40, 26 + 14 * maxLines), padT = unit ? 28 : 14; // сверху место под единицу измерения
  const W = padL + n * (bw + gap) + 8;
  const H = padT + 136 + padB;
  const plotH = H - padT - padB;
  const y = (v: number) => padT + plotH - (v / top) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * top);
  const fmt = (v: number) => String(+v.toFixed(2)).replace(".", ",");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={padL} x2={W - 4} y1={y(t)} y2={y(t)} stroke="#d5dbe8" strokeWidth={1} />
          <text x={padL - 5} y={y(t) + 4} fontSize={10} textAnchor="end" fill="var(--ink, #1b2a4a)">{fmt(t)}</text>
        </g>
      ))}
      {values.map((v, i) => {
        const c = paletteColor(i);
        const x = padL + gap / 2 + i * (bw + gap);
        return (
          <g key={i}>
            <rect x={x} y={y(v)} width={bw} height={y(0) - y(v)} fill={c.fill} stroke={c.stroke} strokeWidth={1.5} />
            <text x={x + bw / 2} y={y(v) - 4} fontSize={11} fontWeight={700} textAnchor="middle" fill="var(--ink, #1b2a4a)">{fmt(v)}</text>
            <text x={x + bw / 2} y={H - padB + 15} fontSize={11} textAnchor="middle" fill="var(--ink, #1b2a4a)">
              {wrapped[i].map((ln, k) => <tspan key={k} x={x + bw / 2} dy={k === 0 ? 0 : 13}>{ln}</tspan>)}
            </text>
          </g>
        );
      })}
      <line x1={padL} x2={padL} y1={padT} y2={y(0)} stroke="var(--ink, #1b2a4a)" />
      <line x1={padL} x2={W - 4} y1={y(0)} y2={y(0)} stroke="var(--ink, #1b2a4a)" />
      {unit && <text x={4} y={11} fontSize={10} fill="var(--ink, #1b2a4a)">{unit}</text>}
    </svg>
  );
}

/** Круговая диаграмма (kind="pie_chart"): сектора пропорциональны values, подписи — labels и доля в процентах. */
function PieChart({ labels, values }: { labels: string[]; values: number[] }) {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const R = 70, cx = 80, cy = 80;
  let a0 = -90;
  const slices = values.map((v, i) => {
    const ang = (v / total) * 360;
    const a1 = a0 + ang;
    const rad = (a: number) => (a * Math.PI) / 180;
    const x0 = cx + R * Math.cos(rad(a0)), y0 = cy + R * Math.sin(rad(a0));
    const x1 = cx + R * Math.cos(rad(a1)), y1 = cy + R * Math.sin(rad(a1));
    const mid = rad((a0 + a1) / 2);
    const d = values.length === 1 ? undefined : `M ${cx} ${cy} L ${x0} ${y0} A ${R} ${R} 0 ${ang > 180 ? 1 : 0} 1 ${x1} ${y1} Z`;
    const c = paletteColor(i);
    const pct = Math.round((v / total) * 1000) / 10;
    const out = (
      <g key={i}>
        {d ? <path d={d} fill={c.fill} stroke={c.stroke} strokeWidth={1.5} /> : <circle cx={cx} cy={cy} r={R} fill={c.fill} stroke={c.stroke} strokeWidth={1.5} />}
        {ang >= 18 && <text x={cx + R * 0.62 * Math.cos(mid)} y={cy + R * 0.62 * Math.sin(mid) + 4} fontSize={11} fontWeight={700} textAnchor="middle" fill="var(--ink, #1b2a4a)">{String(pct).replace(".", ",")}%</text>}
      </g>
    );
    a0 = a1;
    return out;
  });
  const legendX = cx + R + 22;
  return (
    <svg viewBox={`0 0 ${legendX + 120} 160`} width={legendX + 120} height={160}>
      {slices}
      {values.map((v, i) => {
        const c = paletteColor(i);
        return (
          <g key={i}>
            <rect x={legendX} y={14 + i * 22} width={14} height={14} fill={c.fill} stroke={c.stroke} />
            <text x={legendX + 20} y={25 + i * 22} fontSize={12} fill="var(--ink, #1b2a4a)">{plainFrac(labels[i] ?? "")}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** «Стена дробей»: полосы одинаковой длины друг под другом, у каждой своё число долей.
 *  Сразу видно, что {1/2} = {2/4} = {3/6}, и какая из дробей больше (kind="fraction_wall"). */
function FractionWall({ rows }: { rows: { parts: number; shaded?: number; label?: string }[] }) {
  const labelW = 46;
  const width = 300;
  const barW = width - labelW;
  const rowH = 30;
  const gap = 6;
  const height = rows.length * (rowH + gap) - gap;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      {rows.map((r, ri) => {
        const parts = Math.max(Number(r.parts) || 1, 1);
        const seg = barW / parts;
        const k = r.shaded ?? 0;
        const y = ri * (rowH + gap);
        return (
          <g key={ri}>
            <text x={labelW - 8} y={y + rowH / 2 + 4} fontSize={12} textAnchor="end" fill="var(--ink, #1b2a4a)">
              {r.label ?? (k ? `${k}/${parts}` : `1/${parts}`)}
            </text>
            {Array.from({ length: parts }, (_, i) => (
              <rect key={i} x={labelW + i * seg} y={y} width={seg} height={rowH} fill={i < k ? "var(--pen, #2f5bea)" : "#fff"} stroke="var(--ink, #1b2a4a)" />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/** Круг, поделённый на равные секторы (kind="circle"). */
function FractionCircle({ parts, shaded }: { parts: number; shaded: number[] }) {
  const size = 96;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 2;
  const isShaded = new Set(shaded);
  const sectors = Array.from({ length: parts }, (_, i) => {
    const a0 = ((-90 + (i * 360) / parts) * Math.PI) / 180;
    const a1 = ((-90 + ((i + 1) * 360) / parts) * Math.PI) / 180;
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const largeArc = 360 / parts > 180 ? 1 : 0;
    const d = parts === 1 ? undefined : `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${largeArc} 1 ${x1} ${y1} Z`;
    return (
      <path
        key={i}
        d={d ?? `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} Z`}
        fill={isShaded.has(i) ? "var(--pen, #2f5bea)" : "#fff"}
        stroke="var(--ink, #1b2a4a)"
      />
    );
  });
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      {sectors}
    </svg>
  );
}
 
/** Прямоугольная сетка с закрашенными клетками — [строка, столбец], нумерация с 0 (kind="grid"). */
function FractionGrid({ rows, cols, shaded }: { rows: number; cols: number; shaded: [number, number][] }) {
  const cell = 26;
  const width = cols * cell;
  const height = rows * cell;
  const isShaded = new Set(shaded.map(([r, c]) => `${r}:${c}`));
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push(
        <rect
          key={`${r}-${c}`}
          x={c * cell}
          y={r * cell}
          width={cell}
          height={cell}
          fill={isShaded.has(`${r}:${c}`) ? "var(--pen, #2f5bea)" : "#fff"}
          stroke="var(--ink, #1b2a4a)"
        />,
      );
    }
  }
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      {cells}
    </svg>
  );
}
 
/** Числовой луч с делениями и отмеченными точками (kind="number_line"). at может быть числом или [числитель,знаменатель].
 *  labelTicks — подписать числом каждое деление ("whole" — только целые числа); arrows — стрелки на концах; mark.hollow — пустая точка; mark.color — индекс палитры. */
function NumberLine({
  from,
  to,
  divisions,
  marks,
  segments = [],
  labelTicks,
  arrows,
}: {
  from: number;
  to: number;
  divisions: number;
  marks: { at: number | [number, number]; label?: string; hollow?: boolean; color?: number; drop?: boolean }[];
  segments?: { from: number; to: number; label: string; ok?: boolean }[];
  labelTicks?: boolean | "whole";
  arrows?: boolean;
}) {
  const width = (labelTicks === true && divisions > 8) || (labelTicks === "whole" && divisions > 12) ? 360 : 260;
  const pad = segments.length ? 32 : 18; // с отрезками вариантов: слева столбик букв, справа место для ✓/✗
  const span = to - from || 1;
  const x = (v: number) => pad + ((v - from) / span) * (width - pad * 2);
  const valueOf = (at: number | [number, number]) => (Array.isArray(at) ? at[0] / at[1] : at);
  // подписи близких точек раскладываем по уровням, чтобы не наезжали друг на друга
  const labelLevel = new Map<number, number>();
  {
    const lastEnd: number[] = [];
    marks
      .map((m, i) => ({ i, m, cx: x(valueOf(m.at)) }))
      .filter((o) => o.m.label)
      .sort((a, b) => a.cx - b.cx)
      .forEach(({ i, m, cx }) => {
        const half = (plainFrac(m.label ?? "").length * 7.5 + 6) / 2;
        let l = 0;
        while (lastEnd[l] !== undefined && lastEnd[l] > cx - half) l++;
        lastEnd[l] = cx + half;
        labelLevel.set(i, l);
      });
  }
  const levels = Math.max(0, ...labelLevel.values());
  const lineH = 56 + levels * 15;
  const segTop = lineH + 14; // отрезки вариантов — под прямой и подписями точек
  const height = lineH + (segments.length ? 10 + segments.length * 26 : 0);
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(3)).replace(".", ","));

  const ticks = Array.from({ length: divisions + 1 }, (_, i) => from + (span * i) / divisions);
  const isWhole = (v: number) => Math.abs(v - Math.round(v)) < 1e-9;
  const mid = lineH / 2;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      {segments.length > 0 && marks.filter((m) => m.drop).map((m, i) => {
        const cx = x(valueOf(m.at));
        const y1 = mid + (m.label ? 26 + (labelLevel.get(marks.indexOf(m)) ?? 0) * 15 : 8);
        return <line key={`d${i}`} {...FADE} x1={cx} x2={cx} y1={y1} y2={height} stroke={m.color !== undefined ? paletteColor(m.color).stroke : "var(--pen, #2f5bea)"} strokeWidth={1.5} strokeDasharray="4 4" />;
      })}
      {segments.map((g, i) => {
        const y = segTop + i * 26;
        const c = g.ok === undefined ? "var(--ink, #1b2a4a)" : g.ok ? "#15803D" : "#e03131";
        return (
          <g key={`s${i}`}>
            <line {...DRAW} x1={x(g.from)} x2={x(g.to)} y1={y} y2={y} stroke={c} strokeWidth={4} strokeLinecap="round" />
            <text x={8} y={y + 5} fontSize={14} fontWeight={700} textAnchor="middle" fill={c}>{g.label}</text>
            {g.ok !== undefined && <text {...FADE} x={x(g.to) + 8} y={y + 6} fontSize={17} fontWeight={800} fill={c}>{g.ok ? "✓" : "✗"}</text>}
          </g>
        );
      })}
      <line {...DRAW} x1={pad} y1={mid} x2={width - pad + (arrows ? 8 : 0)} y2={mid} stroke="var(--ink, #1b2a4a)" />
      {arrows && <polygon points={`${width - pad + 10},${mid} ${width - pad + 3},${mid - 3.5} ${width - pad + 3},${mid + 3.5}`} fill="var(--ink, #1b2a4a)" />}
      {ticks.map((v, i) => (
        <g key={i}>
          <line x1={x(v)} x2={x(v)} y1={mid - (labelTicks === "whole" && isWhole(v) ? 8 : 5)} y2={mid + (labelTicks === "whole" && isWhole(v) ? 8 : 5)} stroke="var(--ink, #1b2a4a)" />
          {(labelTicks === true || (labelTicks === "whole" && isWhole(v))) && (
            <text x={x(v)} y={mid - (labelTicks === "whole" ? 11 : 10)} fontSize={11} textAnchor="middle" fill="var(--ink, #1b2a4a)">{fmt(v)}</text>
          )}
        </g>
      ))}
      {!labelTicks && (
        <>
          <text x={pad} y={mid - 10} fontSize={11} textAnchor="middle" fill="var(--ink, #1b2a4a)">{fmt(from)}</text>
          <text x={width - pad} y={mid - 10} fontSize={11} textAnchor="middle" fill="var(--ink, #1b2a4a)">{fmt(to)}</text>
        </>
      )}
      {marks.map((m, i) => {
        const v = valueOf(m.at);
        const c = m.color !== undefined ? paletteColor(m.color).stroke : "var(--pen, #2f5bea)";
        return (
          <g key={i} {...FADE}>
            <circle cx={x(v)} cy={mid} r={4.5} fill={m.hollow ? "#fff" : c} stroke={c} strokeWidth={m.hollow ? 2 : 0} />
            {m.label && (
              <text x={x(v)} y={mid + 20 + (labelLevel.get(i) ?? 0) * 15} fontSize={12} fontWeight={700} textAnchor="middle" fill="var(--ink, #1b2a4a)">
                {plainFrac(m.label)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Таблица (kind="table") — обычная HTML-таблица, не SVG (текстовый контент, векторизовать нечего). */
function FigureTableEl({ rows }: { rows: string[][] }) {
  return (
    <table className={ui.figureTable}>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j}>{renderRichInline(String(cell), `td${i}-${j}`)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
 
/** N чисел по кругу через равные промежутки, по часовой стрелке с 12 часов (kind="circle_numbers"). */
function CircleNumbers({ values }: { values: (number | string)[] }) {
  const n = Math.max(values.length, 1);
  const size = 140;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 18;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--ink, #1b2a4a)" strokeWidth={1} />
      {values.map((v, i) => {
        const angle = ((-90 + (i * 360) / n) * Math.PI) / 180;
        const x = cx + r * Math.cos(angle);
        const y = cy + r * Math.sin(angle);
        return (
          <g key={i}>
            <rect x={x - 16} y={y - 12} width={32} height={24} fill="#fff" stroke="var(--ink, #1b2a4a)" />
            <text x={x} y={y + 5} textAnchor="middle" fontSize={13} fill="var(--ink, #1b2a4a)">
              {v}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
 
/** Цепочка фигур со стрелками между ними, каждая со своим числом (kind="chain"). */
function Chain({ cells, shape = "square" }: { cells: (number | string)[]; shape?: "circle" | "square" | "hexagon" }) {
  const cellSize = 40;
  const gap = 28;
  const width = cells.length * cellSize + (cells.length - 1) * gap + 20;
  const height = 60;
  const cy = height / 2;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      {cells.map((v, i) => {
        const cx = 10 + cellSize / 2 + i * (cellSize + gap);
        const shapeEl =
          shape === "circle" ? (
            <circle cx={cx} cy={cy} r={cellSize / 2} fill="#fff" stroke="var(--ink, #1b2a4a)" />
          ) : shape === "hexagon" ? (
            <polygon
              points={Array.from({ length: 6 }, (_, k) => {
                const a = (Math.PI / 3) * k - Math.PI / 6;
                return `${cx + (cellSize / 2) * Math.cos(a)},${cy + (cellSize / 2) * Math.sin(a)}`;
              }).join(" ")}
              fill="#fff"
              stroke="var(--ink, #1b2a4a)"
            />
          ) : (
            <rect x={cx - cellSize / 2} y={cy - cellSize / 2} width={cellSize} height={cellSize} fill="#fff" stroke="var(--ink, #1b2a4a)" />
          );
        const arrow =
          i < cells.length - 1 ? (
            <line
              x1={cx + cellSize / 2 + 2}
              y1={cy}
              x2={cx + cellSize / 2 + gap - 4}
              y2={cy}
              stroke="var(--pen, #2f5bea)"
              strokeWidth={2}
              markerEnd="url(#chain-arrow)"
            />
          ) : null;
        return (
          <g key={i}>
            {shapeEl}
            <text x={cx} y={cy + 5} textAnchor="middle" fontSize={13} fill="var(--ink, #1b2a4a)">
              {v}
            </text>
            {arrow}
          </g>
        );
      })}
      <defs>
        <marker id="chain-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="var(--pen, #2f5bea)" />
        </marker>
      </defs>
    </svg>
  );
}
 
/** Палитра мягких, "учебниковых" цветов заливки для геометрических фигур (fill+stroke подобраны парами). */
const SHAPE_PALETTE = [
  { fill: "#FDE68A", stroke: "#B45309" }, // жёлтый
  { fill: "#BFDBFE", stroke: "#1D4ED8" }, // голубой
  { fill: "#FBCFE8", stroke: "#BE185D" }, // розовый
  { fill: "#BBF7D0", stroke: "#15803D" }, // зелёный
  { fill: "#FED7AA", stroke: "#C2410C" }, // оранжевый
  { fill: "#DDD6FE", stroke: "#6D28D9" }, // фиолетовый
];
function paletteColor(i = 0) {
  return SHAPE_PALETTE[((i % SHAPE_PALETTE.length) + SHAPE_PALETTE.length) % SHAPE_PALETTE.length];
}
 
/** Буквы вершин: для прямоугольника/квадрата "ABCD" — A слева-внизу, B справа-внизу, C справа-вверху, D слева-вверху. */
function CornerNames({ names, pts, stroke }: { names?: string; pts: [number, number][]; stroke: string }) {
  if (!names) return null;
  const off: [number, number][] = [[-12, 16], [12, 16], [12, -6], [-12, -6]];
  return (
    <>
      {pts.map((p, i) => names[i] ? (
        <text key={i} x={p[0] + (off[i] ?? [0, 0])[0]} y={p[1] + (off[i] ?? [0, 0])[1]} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>{names[i]}</text>
      ) : null)}
    </>
  );
}
 
/** Поле слева под подпись стороны: длинная («2 1/4 м») не должна срезаться краем рисунка. */
const sidePad = (v?: number | string) => Math.max(58, String(lbl(v) ?? "").length * 9.2 + 16);

/** Прямоугольник с подписанными шириной (сверху) и высотой (слева) (kind="rectangle"). */
function RectShape({ width, height, color = 1, names }: { width?: number | string; height?: number | string; color?: number; names?: string }) {
  const w = 170, h = 104, padL = sidePad(height), padR = 34, padT = 34, padB = 34;
  const { fill, stroke } = paletteColor(color);
  return (
    <svg viewBox={`0 0 ${w + padL + padR} ${h + padT + padB}`} width={w + padL + padR} height={h + padT + padB}>
      <rect x={padL} y={padT} width={w} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={2.5} />
      {lbl(width) && <text x={padL + w / 2} y={padT - 11} textAnchor="middle" fontSize={16} fontWeight={700} fill={stroke}>{lbl(width)}</text>}
      {lbl(height) && <text x={padL - 10} y={padT + h / 2 + 5} textAnchor="end" fontSize={16} fontWeight={700} fill={stroke}>{lbl(height)}</text>}
      <CornerNames names={names} stroke={stroke} pts={[[padL, padT + h], [padL + w, padT + h], [padL + w, padT], [padL, padT]]} />
    </svg>
  );
}
 
/** Квадрат с подписанной стороной (сверху и слева) (kind="square"). */
function SquareShape({ side, color = 0, names }: { side?: number | string; color?: number; names?: string }) {
  const s = 128, padL = sidePad(side), padR = 34, padT = 34, padB = 34;
  const { fill, stroke } = paletteColor(color);
  return (
    <svg viewBox={`0 0 ${s + padL + padR} ${s + padT + padB}`} width={s + padL + padR} height={s + padT + padB}>
      <rect x={padL} y={padT} width={s} height={s} rx={4} fill={fill} stroke={stroke} strokeWidth={2.5} />
      {lbl(side) && <text x={padL + s / 2} y={padT - 11} textAnchor="middle" fontSize={16} fontWeight={700} fill={stroke}>{lbl(side)}</text>}
      {lbl(side) && <text x={padL - 10} y={padT + s / 2 + 5} textAnchor="end" fontSize={16} fontWeight={700} fill={stroke}>{lbl(side)}</text>}
      <CornerNames names={names} stroke={stroke} pts={[[padL, padT + s], [padL + s, padT + s], [padL + s, padT], [padL, padT]]} />
    </svg>
  );
}
 
/** Треугольник с тремя подписанными сторонами (kind="triangle").
 *  Если right задан (любой из "A"|"B"|"C" — просто флаг "это прямоугольный треугольник"),
 *  рисуется прямоугольный треугольник: a и b — катеты (вертикальный и горизонтальный), c — гипотенуза.
 *  Если right не задан — рисуется обычный (равнобедренный на вид) треугольник: a — основание (низ), b — левая сторона, c — правая сторона. */
/** ЗАМЕНА функции TriangleShape в Figure.tsx (вместо старой целиком, до комментария про CircleMeasure).
 *  Что исправлено:
 *  1) у прямоугольного треугольника слева теперь есть поле для подписи — «12 см» больше не обрезается до «см»;
 *  2) значок прямого угла стоит в вершине, где сходятся оба катета (внизу слева), а не вверху;
 *  3) если все три стороны подписаны одинаково (равносторонний) — рисуется настоящий равносторонний треугольник;
 *     если равны две боковые стороны — равнобедренный с вершиной по центру.
 *  Подписи и буквы вершин работают как раньше. */
function TriangleShape({ a, b, c, right, color = 2, names }: { a?: number | string; b?: number | string; c?: number | string; right?: "A" | "B" | "C"; color?: number; names?: string }) {
  const h = 136, pad = 34, padL = 74;
  const { fill, stroke } = paletteColor(color);
  if (right) {
    const w = 190;
    const pTop = [padL, pad], pBL = [padL, pad + h], pBR = [padL + w, pad + h];
    const points = `${pTop[0]},${pTop[1]} ${pBL[0]},${pBL[1]} ${pBR[0]},${pBR[1]}`;
    const VW = padL + w + pad + 20, VH = h + pad * 2;
    return (
      <svg viewBox={`0 0 ${VW} ${VH}`} width={VW} height={VH}>
        <polygon points={points} fill={fill} stroke={stroke} strokeWidth={2.5} strokeLinejoin="round" />
        {/* прямой угол — внизу слева, где сходятся катеты */}
        <polyline points={`${pBL[0]},${pBL[1] - 14} ${pBL[0] + 14},${pBL[1] - 14} ${pBL[0] + 14},${pBL[1]}`} fill="none" stroke={stroke} strokeWidth={2} />
        {names && <text x={pTop[0] + 2} y={pTop[1] - 8} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>{names[0]}</text>}
        {names && <text x={pBL[0] - 12} y={pBL[1] + 18} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>{names[1]}</text>}
        {names && <text x={pBR[0] + 10} y={pBR[1] + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>{names[2]}</text>}
        {lbl(a) && <text x={pTop[0] - 12} y={(pTop[1] + pBL[1]) / 2 + 5} textAnchor="end" fontSize={16} fontWeight={700} fill={stroke}>{lbl(a)}</text>}
        {lbl(b) && <text x={(pBL[0] + pBR[0]) / 2} y={pBL[1] + 24} textAnchor="middle" fontSize={16} fontWeight={700} fill={stroke}>{lbl(b)}</text>}
        {lbl(c) && <text x={(pTop[0] + pBR[0]) / 2 + 16} y={(pTop[1] + pBR[1]) / 2 - 2} textAnchor="start" fontSize={16} fontWeight={700} fill={stroke}>{lbl(c)}</text>}
      </svg>
    );
  }
  const la = lbl(a), lb = lbl(b), lc = lbl(c);
  const equilateral = la !== null && la === lb && lb === lc;
  const isosceles = !equilateral && lb !== null && lb === lc;
  const w = equilateral ? 170 : 190;
  const th = equilateral ? Math.round(w * 0.866) : h;
  const apexK = equilateral || isosceles ? 0.5 : 0.35;
  const Ax = padL + w * apexK, Ay = pad;
  const Bx = padL, By = pad + th;
  const Cx = padL + w, Cy = pad + th;
  const VW = padL + w + pad + 36, VH = th + pad * 2;
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} width={VW} height={VH}>
      <polygon points={`${Ax},${Ay} ${Bx},${By} ${Cx},${Cy}`} fill={fill} stroke={stroke} strokeWidth={2.5} strokeLinejoin="round" />
      {la && <text x={(Bx + Cx) / 2} y={By + 24} textAnchor="middle" fontSize={16} fontWeight={700} fill={stroke}>{la}</text>}
      {lb && <text x={(Ax + Bx) / 2 - 14} y={(Ay + By) / 2 + 5} textAnchor="end" fontSize={16} fontWeight={700} fill={stroke}>{lb}</text>}
      {lc && <text x={(Ax + Cx) / 2 + 14} y={(Ay + Cy) / 2 + 5} textAnchor="start" fontSize={16} fontWeight={700} fill={stroke}>{lc}</text>}
      {names && <text x={Ax} y={Ay - 8} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>{names[0]}</text>}
      {names && <text x={Bx - 12} y={By + 4} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>{names[1]}</text>}
      {names && <text x={Cx + 12} y={Cy + 4} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>{names[2]}</text>}
    </svg>
  );
}
 
/** Круг с подписанным радиусом и/или диаметром (kind="circle_measure").
 *  square="in"  — дополнительно рисует квадрат, вписанный В круг (вершины на окружности).
 *  square="out" — дополнительно рисует квадрат, ОПИСАННЫЙ вокруг круга (круг вписан в квадрат). */
function CircleMeasure({
  radius, diameter, square, color = 1,
}: { radius?: number | string; diameter?: number | string; square?: "in" | "out"; color?: number }) {
  const r = 78, pad = square === "out" ? 20 : 30;
  const size = r * 2;
  const cx = pad + r, cy = pad + r;
  const { fill, stroke } = paletteColor(color);
  const sqColor = paletteColor(color + 1);
  return (
    <svg viewBox={`0 0 ${size + pad * 2} ${size + pad * 2}`} width={size + pad * 2} height={size + pad * 2}>
      {square === "out" && (
        <rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill="none" stroke={sqColor.stroke} strokeWidth={2.5} />
      )}
      <circle cx={cx} cy={cy} r={r} fill={fill} fillOpacity={0.65} stroke={stroke} strokeWidth={2.5} />
      {square === "in" && (
        <polygon
          points={[[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]].map((p) => p.join(",")).join(" ")}
          fill="none" stroke={sqColor.stroke} strokeWidth={2.5}
        />
      )}
      {lbl(radius) !== null && (
        <>
          <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke={stroke} strokeWidth={2.5} />
          <circle cx={cx} cy={cy} r={3.5} fill={stroke} />
          <text x={cx + r / 2} y={cy - 10} textAnchor="middle" fontSize={15} fontWeight={700} fill={stroke}>{lbl(radius)}</text>
        </>
      )}
      {lbl(diameter) !== null && (
        <>
          <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={stroke} strokeWidth={2.5} />
          <text x={cx} y={cy - 10} textAnchor="middle" fontSize={15} fontWeight={700} fill={stroke}>{lbl(diameter)}</text>
        </>
      )}
    </svg>
  );
}
 
/** Произвольная прямоугольная ("ступенчатая") фигура, заданная последовательностью ходов
 *  (R/L/U/D + длина в условных клетках + подпись). Контур замыкается автоматически (kind="path_shape").
 *  Подписи ставятся с внешней стороны контура. */
function PathShape({
  moves, color = 3,
}: { moves: { dir: "R" | "L" | "U" | "D"; len: number; label?: string }[]; color?: number }) {
  const scale = 24;
  let x = 0, y = 0;
  const points: [number, number][] = [[0, 0]];
  const segs: { mx: number; my: number; text: string; vertical: boolean }[] = [];
  for (const m of moves) {
    const dx = m.dir === "R" ? m.len : m.dir === "L" ? -m.len : 0;
    const dy = m.dir === "D" ? m.len : m.dir === "U" ? -m.len : 0;
    const nx = x + dx, ny = y + dy;
    const t = lbl(m.label);
    if (t) segs.push({ mx: (x + nx) / 2, my: (y + ny) / 2, text: t, vertical: dx === 0 });
    x = nx; y = ny;
    points.push([x, y]);
  }
  const inside = (px: number, py: number) => {
    let c = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i], [xj, yj] = points[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const padUnits = 1.6, padX = 3.2;
  const gw = maxX - minX + padX * 2, gh = maxY - minY + padUnits * 2;
  const toSvg = (p: [number, number]): [number, number] => [(p[0] - minX + padX) * scale, (p[1] - minY + padUnits) * scale];
  const { fill, stroke } = paletteColor(color);
  const W = gw * scale, H = gh * scale;
  const dispW = Math.min(W, 360);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={dispW} height={(dispW * H) / W}>
      <polygon points={points.map((p) => toSvg(p).join(",")).join(" ")} fill={fill} fillOpacity={0.6} stroke={stroke} strokeWidth={2.5} strokeLinejoin="round" />
      {segs.map((l, i) => {
        const e = 0.25;
        let tx = l.mx, ty = l.my, anchor: "middle" | "start" | "end" = "middle";
        if (l.vertical) {
          const rightOut = !inside(l.mx + e, l.my);
          anchor = rightOut ? "start" : "end";
          tx = l.mx + (rightOut ? 0.45 : -0.45); ty = l.my + 0.2;
        } else {
          const upOut = !inside(l.mx, l.my - e);
          ty = l.my + (upOut ? -0.45 : 0.95);
        }
        const [sx, sy] = toSvg([tx, ty]);
        return <text key={i} x={sx} y={sy} textAnchor={anchor} fontSize={13} fontWeight={700} fill={stroke}>{l.text}</text>;
      })}
    </svg>
  );
}
 
/** Подпись допустима, только если она задана и не «?» (знаков вопроса на рисунках не рисуем). */
function lbl(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (s === "" || s === "?") return null;
  return s;
}
 
/** Прямоугольный параллелепипед в псевдо-3D (kind="box3d"): три видимые грани + штриховые невидимые рёбра.
 *  units=[x,y,z] — сетка единичных кубиков на всех трёх видимых гранях (x — по ширине, y — по глубине, z — по высоте). */
function Box3D({
  width, height, depth, units, color = 1,
}: { width?: number | string; height?: number | string; depth?: number | string; units?: [number, number, number]; color?: number }) {
  const num = (v: unknown): number | null => {
    const m = String(v ?? "").replace(",", ".").match(/\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  };
  // пропорции: из units (ширина, глубина, высота в кубиках), иначе из чисел в подписях, иначе по умолчанию
  let rw = 1.4, rh = 1, rd = 0.9;
  if (units) { rw = units[0]; rd = units[1]; rh = units[2]; }
  else { const nw = num(width), nh = num(height), nd = num(depth); if (nw && nh && nd) { rw = nw; rh = nh; rd = nd; } }
  const k = 140 / Math.max(rw, rh * 1.15, rd * 1.3);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const W = clamp(rw * k, 40, 150), H = clamp(rh * k, 34, 120), D = clamp(rd * k, 30, 100);
  const pad = 26, lab = 44;
  const skx = D * 0.55, sky = D * 0.4;
  const { fill, stroke } = paletteColor(color);
  const FBL: [number, number] = [pad, pad + sky + H];
  const FBR: [number, number] = [pad + W, pad + sky + H];
  const FTR: [number, number] = [pad + W, pad + sky];
  const FTL: [number, number] = [pad, pad + sky];
  const sh = (p: [number, number]): [number, number] => [p[0] + skx, p[1] - sky];
  const BBL = sh(FBL), BBR = sh(FBR), BTR = sh(FTR), BTL = sh(FTL);
  const pts = (a: [number, number][]) => a.map((p) => p.join(",")).join(" ");
  const totalW = W + skx + pad * 2 + lab, totalH = H + sky + pad * 2 + 8;
  const [ux, uy, uz] = units ?? [0, 0, 0];
  const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const g: React.ReactNode[] = [];
  const gl = (k: string, a: [number, number], b: [number, number]) => (
    <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={stroke} strokeWidth={1.2} opacity={0.6} />
  );
  if (units) {
    for (let i = 1; i < ux; i++) { const t = i / ux; g.push(gl(`fv${i}`, lerp(FBL, FBR, t), lerp(FTL, FTR, t))); g.push(gl(`tv${i}`, lerp(FTL, FTR, t), lerp(BTL, BTR, t))); }
    for (let i = 1; i < uz; i++) { const t = i / uz; g.push(gl(`fh${i}`, lerp(FBL, FTL, t), lerp(FBR, FTR, t))); g.push(gl(`rh${i}`, lerp(FBR, FTR, t), lerp(BBR, BTR, t))); }
    for (let i = 1; i < uy; i++) { const t = i / uy; g.push(gl(`th${i}`, lerp(FTL, BTL, t), lerp(FTR, BTR, t))); g.push(gl(`rv${i}`, lerp(FBR, BBR, t), lerp(FTR, BTR, t))); }
  }
  const wl = lbl(width), hl = lbl(height), dl = lbl(depth);
  const tx = { fontSize: 14, fontWeight: 700, fill: stroke } as const;
  return (
    <svg viewBox={`0 0 ${totalW} ${totalH}`} width={totalW} height={totalH}>
      <polygon points={pts([FTL, FTR, BTR, BTL])} fill={fill} opacity={0.8} stroke={stroke} strokeWidth={2} strokeLinejoin="round" />
      <polygon points={pts([FBR, FTR, BTR, BBR])} fill={fill} opacity={0.55} stroke={stroke} strokeWidth={2} strokeLinejoin="round" />
      <polygon points={pts([FBL, FBR, FTR, FTL])} fill={fill} stroke={stroke} strokeWidth={2.5} strokeLinejoin="round" />
      {g}
      {/* невидимые рёбра */}
      <g stroke={stroke} strokeWidth={1.5} strokeDasharray="4 4" fill="none" opacity={0.7}>
        <line x1={FBL[0]} y1={FBL[1]} x2={BBL[0]} y2={BBL[1]} />
        <line x1={BBL[0]} y1={BBL[1]} x2={BBR[0]} y2={BBR[1]} />
        <line x1={BBL[0]} y1={BBL[1]} x2={BTL[0]} y2={BTL[1]} />
      </g>
      {wl && <text x={(FBL[0] + FBR[0]) / 2} y={FBL[1] + 20} textAnchor="middle" {...tx}>{wl}</text>}
      {dl && <text x={(FBR[0] + BBR[0]) / 2 + 12} y={(FBR[1] + BBR[1]) / 2 + 16} textAnchor="start" {...tx}>{dl}</text>}
      {hl && <text x={BBR[0] + 10} y={(BBR[1] + BTR[1]) / 2 + 5} textAnchor="start" {...tx}>{hl}</text>}
    </svg>
  );
}
 
/** Постройка из единичных кубиков (kind="cubes").
 *  heights[r][c] — число кубиков в стопке; r=0 — дальний ряд, последний ряд — ближний к зрителю, c — слева направо.
 *  shade — [r,c,k] кубики (k — этаж с 0), которые нужно выделить другим цветом.
 *  view: "iso" (3D, по умолчанию) | "top" | "front" | "side" | "views" (три вида рядом: сверху, спереди, справа). */
function Cubes({
  heights, shade, view = "iso", color = 1,
}: { heights: number[][]; shade?: [number, number, number][]; view?: "iso" | "top" | "front" | "side" | "views"; color?: number }) {
  const rows = Math.max(heights.length, 1);
  const cols = Math.max(...heights.map((r) => r.length), 1);
  const H = (r: number, c: number) => Math.max(0, Math.floor(Number(heights[r]?.[c]) || 0));
  const maxH = Math.max(1, ...heights.flatMap((r, ri) => r.map((_, ci) => H(ri, ci))));
  const { fill, stroke } = paletteColor(color);
  const hl = paletteColor(color + 3);
  const shadeSet = new Set((shade ?? []).map(([r, c, k]) => `${r}:${c}:${k}`));

  if (view !== "iso") {
    const cell = 24, gap = 22, lab = 18;
    type Grid = { title: string; w: number; h: number; on: (x: number, y: number) => boolean; text?: (x: number, y: number) => string };
    const top: Grid = { title: "Вид сверху", w: cols, h: rows, on: (x, y) => H(y, x) > 0, text: (x, y) => String(H(y, x) || "") };
    const frontMax = (c: number) => Math.max(0, ...Array.from({ length: rows }, (_, r) => H(r, c)));
    const sideMax = (r: number) => Math.max(0, ...Array.from({ length: cols }, (_, c) => H(r, c)));
    const front: Grid = { title: "Вид спереди", w: cols, h: maxH, on: (x, y) => maxH - 1 - y < frontMax(x) };
    const side: Grid = { title: "Вид справа", w: rows, h: maxH, on: (x, y) => maxH - 1 - y < sideMax(rows - 1 - x) };
    const grids = view === "top" ? [top] : view === "front" ? [front] : view === "side" ? [side] : [top, front, side];
    const totalW = grids.reduce((s, g) => s + g.w * cell, 0) + gap * (grids.length - 1) + 12;
    const totalH = Math.max(...grids.map((g) => g.h)) * cell + lab + 12;
    let ox = 6;
    return (
      <svg viewBox={`0 0 ${totalW} ${totalH}`} width={totalW} height={totalH}>
        {grids.map((g, gi) => {
          const x0 = ox; ox += g.w * cell + gap;
          return (
            <g key={gi}>
              <text x={x0 + (g.w * cell) / 2} y={12} textAnchor="middle" fontSize={11} fill="var(--ink, #1b2a4a)">{g.title}</text>
              {Array.from({ length: g.h }, (_, y) => Array.from({ length: g.w }, (_, x) => (
                <g key={`${x}-${y}`}>
                  <rect x={x0 + x * cell} y={lab + 4 + y * cell} width={cell} height={cell} fill={g.on(x, y) ? fill : "#fff"} stroke={stroke} strokeWidth={1.4} />
                  {g.on(x, y) && g.text && <text x={x0 + x * cell + cell / 2} y={lab + 4 + y * cell + cell / 2 + 5} textAnchor="middle" fontSize={13} fontWeight={700} fill={stroke}>{g.text(x, y)}</text>}
                </g>
              )))}
            </g>
          );
        })}
      </svg>
    );
  }

  const s = 26, a = s * 0.866, b = s * 0.5, h = s;
  const items: { r: number; c: number; k: number }[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let k = 0; k < H(r, c); k++) items.push({ r, c, k });
  items.sort((p, q) => p.r + p.c - (q.r + q.c) || p.k - q.k || p.r - q.r);
  const px = (r: number, c: number) => (c - r) * a;
  const py = (r: number, c: number, k: number) => (c + r) * b - k * h;
  const minX = Math.min(...items.map((i) => px(i.r, i.c) - a), 0), maxX = Math.max(...items.map((i) => px(i.r, i.c) + a), 1);
  const minY = Math.min(...items.map((i) => py(i.r, i.c, i.k) - h), 0), maxY = Math.max(...items.map((i) => py(i.r, i.c, i.k) + 2 * b), 1);
  const pad = 10;
  const W = maxX - minX + pad * 2, Ht = maxY - minY + pad * 2;
  const pts = (arr: [number, number][]) => arr.map((p) => p.join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${Ht}`} width={Math.min(W, 380)} height={(Math.min(W, 380) * Ht) / W}>
      <g transform={`translate(${pad - minX},${pad - minY})`}>
        {items.map((it, i) => {
          const col = shadeSet.has(`${it.r}:${it.c}:${it.k}`) ? hl : { fill, stroke };
          const x = px(it.r, it.c), y = py(it.r, it.c, it.k);
          const T: [number, number] = [x, y - h];
          return (
            <g key={i} stroke={col.stroke} strokeWidth={1.3} strokeLinejoin="round">
              <polygon points={pts([T, [T[0] + a, T[1] + b], [T[0], T[1] + 2 * b], [T[0] - a, T[1] + b]])} fill={col.fill} />
              <polygon points={pts([[T[0] - a, T[1] + b], [T[0], T[1] + 2 * b], [x, y + 2 * b], [x - a, y + b]])} fill={col.fill} />
              <polygon points={pts([[T[0] - a, T[1] + b], [T[0], T[1] + 2 * b], [x, y + 2 * b], [x - a, y + b]])} fill="#000" fillOpacity={0.1} stroke="none" />
              <polygon points={pts([[T[0], T[1] + 2 * b], [T[0] + a, T[1] + b], [x + a, y + b], [x, y + 2 * b]])} fill={col.fill} />
              <polygon points={pts([[T[0], T[1] + 2 * b], [T[0] + a, T[1] + b], [x + a, y + b], [x, y + 2 * b]])} fill="#000" fillOpacity={0.22} stroke="none" />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** Универсальный «холст» (kind="scene"): рисунок из примитивов в клетках (x вправо, y вниз), чтобы повторять
 *  картинки учебника. scale — пикселей на клетку (по умолчанию 26). Цвет — индекс палитры 0-5 или hex. */
type SceneItem =
  | { t: "rect"; x: number; y: number; w: number; h: number; fill?: number | string | null; dash?: boolean; label?: string }
  | { t: "poly"; pts: [number, number][]; fill?: number | string | null; dash?: boolean; open?: boolean }
  | { t: "line"; x1: number; y1: number; x2: number; y2: number; dash?: boolean; color?: number | string }
  | { t: "circle"; cx: number; cy: number; r: number; fill?: number | string | null; dash?: boolean }
  | { t: "sector"; cx: number; cy: number; r: number; a0: number; a1: number; fill?: number | string | null }
  | { t: "arc"; cx: number; cy: number; r: number; a0: number; a1: number; color?: number | string; w?: number }
  | { t: "path"; d: string; fill?: number | string | null; dash?: boolean; color?: number | string; w?: number }
  | { t: "right"; x: number; y: number; dx?: 1 | -1; dy?: 1 | -1 }
  | { t: "text"; x: number; y: number; s: string; anchor?: "start" | "middle" | "end"; color?: number | string; size?: number };
 
function sceneColor(c: number | string | null | undefined, def: number): { fill: string; stroke: string } {
  if (typeof c === "string") return { fill: c, stroke: c };
  return paletteColor(typeof c === "number" ? c : def);
}
 
/** Границы холста по содержимому: пустые поля на телефоне сжимали рисунок до нечитаемого, а длинные подписи срезались.
 *  Ширину текста оцениваем с запасом. Рисунки с path не трогаем: их контур — строка. */
function sceneCrop(items: SceneItem[], scale: number, padX: number, padY: number, W: number, H: number): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number, dx = 0, dy = dx) => {
    const px = padX + x * scale, py = padY + y * scale;
    x0 = Math.min(x0, px - dx); x1 = Math.max(x1, px + dx); y0 = Math.min(y0, py - dy); y1 = Math.max(y1, py + dy);
  };
  for (const it of items) {
    if (it.t === "rect") { add(it.x, it.y); add(it.x + it.w, it.y + it.h); if (it.label) add(it.x + it.w / 2, it.y + it.h / 2, String(it.label).length * 5.5, 12); }
    else if (it.t === "poly") it.pts.forEach((p) => add(p[0], p[1]));
    else if (it.t === "line") { add(it.x1, it.y1); add(it.x2, it.y2); }
    else if (it.t === "circle" || it.t === "sector" || it.t === "arc") add(it.cx, it.cy, it.r * scale);
    else if (it.t === "right") add(it.x, it.y, 16);
    else if (it.t === "text") add(it.x, it.y, String(it.s).length * (it.size ?? 14) * (it.anchor === "start" || it.anchor === "end" ? 0.8 : 0.4), (it.size ?? 14) * 1.2);
    else return [0, 0, W, H];
  }
  if (!Number.isFinite(x0)) return [0, 0, W, H];
  const m = 8;
  return [x0 - m, y0 - m, x1 - x0 + m * 2, y1 - y0 + m * 2];
}

function Scene({ width, height, items, scale = 26, color = 1 }: { width: number; height: number; items: SceneItem[]; scale?: number; color?: number }) {
  const padX = 56, padY = 34;
  const S = (v: number) => v * scale;
  const W = S(width) + padX * 2, H = S(height) + padY * 2;
  const base = paletteColor(color);
  const P = (x: number, y: number) => `${padX + S(x)},${padY + S(y)}`;
  const polar = (cx: number, cy: number, r: number, a: number): [number, number] => {
    const rad = ((a - 90) * Math.PI) / 180; // 0° — вверх, по часовой
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const [cropX, cropY, cropW, cropH] = sceneCrop(items, scale, padX, padY, W, H);
  return (
    <svg viewBox={`${cropX} ${cropY} ${cropW} ${cropH}`} width={cropW} height={cropH}>
      {items.map((it, i) => {
        const dash = (it as { dash?: boolean }).dash ? "5 4" : undefined;
        if (it.t === "rect") {
          const c = it.fill === null ? null : sceneColor(it.fill, color);
          return (
            <g key={i}>
              <rect {...drawOr(dash)} x={padX + S(it.x)} y={padY + S(it.y)} width={S(it.w)} height={S(it.h)} fill={c ? c.fill : "none"} fillOpacity={c ? 0.75 : 1} stroke={base.stroke} strokeWidth={2.2} strokeDasharray={dash} strokeLinejoin="round" />
              {it.label && <text {...FADE} x={padX + S(it.x + it.w / 2)} y={padY + S(it.y + it.h / 2) + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill={base.stroke}>{it.label}</text>}
            </g>
          );
        }
        if (it.t === "poly") {
          const c = it.fill === null ? null : sceneColor(it.fill, color);
          const pts = it.pts.map((p) => P(p[0], p[1])).join(" ");
          return it.open
            ? <polyline key={i} {...drawOr(dash)} points={pts} fill="none" stroke={base.stroke} strokeWidth={2.2} strokeDasharray={dash} strokeLinejoin="round" />
            : <polygon key={i} {...drawOr(dash)} points={pts} fill={c ? c.fill : "none"} fillOpacity={c ? 0.75 : 1} stroke={base.stroke} strokeWidth={2.2} strokeDasharray={dash} strokeLinejoin="round" />;
        }
        if (it.t === "line") {
          const c = it.color !== undefined ? sceneColor(it.color, color).stroke : base.stroke;
          return <line key={i} {...drawOr(dash)} x1={padX + S(it.x1)} y1={padY + S(it.y1)} x2={padX + S(it.x2)} y2={padY + S(it.y2)} stroke={c} strokeWidth={2} strokeDasharray={dash} />;
        }
        if (it.t === "circle") {
          const c = it.fill === null ? null : sceneColor(it.fill, color);
          return <circle key={i} {...drawOr(dash)} cx={padX + S(it.cx)} cy={padY + S(it.cy)} r={S(it.r)} fill={c ? c.fill : "none"} fillOpacity={c ? 0.7 : 1} stroke={base.stroke} strokeWidth={2.2} strokeDasharray={dash} />;
        }
        if (it.t === "sector" || it.t === "arc") {
          const [x0, y0] = polar(it.cx, it.cy, it.r, it.a0);
          const [x1, y1] = polar(it.cx, it.cy, it.r, it.a1);
          const large = ((it.a1 - it.a0 + 360) % 360) > 180 ? 1 : 0;
          const d = it.t === "sector"
            ? `M ${P(it.cx, it.cy)} L ${P(x0, y0)} A ${S(it.r)} ${S(it.r)} 0 ${large} 1 ${P(x1, y1)} Z`
            : `M ${P(x0, y0)} A ${S(it.r)} ${S(it.r)} 0 ${large} 1 ${P(x1, y1)}`;
          const c = it.t === "sector" ? (it.fill === null ? null : sceneColor(it.fill, color)) : null;
          const sc = it.t === "arc" && it.color !== undefined ? sceneColor(it.color, color).stroke : base.stroke;
          const sw = it.t === "arc" && it.w ? it.w : 2.2;
          return <path key={i} {...DRAW} d={d} fill={c ? c.fill : "none"} fillOpacity={c ? 0.75 : 1} stroke={sc} strokeWidth={sw} strokeLinecap="round" />;
        }
        if (it.t === "path") {
          // d — абсолютные команды M/L/A/Z в клетках: переводим в пиксели
          const tk = it.d.match(/[MLAZ]|-?\d*\.?\d+/g) ?? [];
          const out: string[] = [];
          for (let k = 0; k < tk.length; ) {
            const cmd = tk[k];
            if (cmd === "Z") { out.push("Z"); k++; }
            else if (cmd === "M" || cmd === "L") { out.push(`${cmd} ${P(+tk[k + 1], +tk[k + 2])}`); k += 3; }
            else if (cmd === "A") { out.push(`A ${S(+tk[k + 1])} ${S(+tk[k + 2])} ${tk[k + 3]} ${tk[k + 4]} ${tk[k + 5]} ${P(+tk[k + 6], +tk[k + 7])}`); k += 8; }
            else k++;
          }
          const c = it.fill === undefined || it.fill === null ? null : sceneColor(it.fill, color);
          const sc = it.color !== undefined ? sceneColor(it.color, color).stroke : base.stroke;
          return <path key={i} {...drawOr(dash)} d={out.join(" ")} fill={c ? c.fill : "none"} fillOpacity={c ? 0.75 : 1} stroke={sc} strokeWidth={it.w ?? 2.2} strokeDasharray={dash} strokeLinejoin="round" strokeLinecap="round" />;
        }
        if (it.t === "right") {
          const dx = it.dx ?? 1, dy = it.dy ?? 1, m = 0.35;
          return <polyline key={i} {...DRAW} points={`${P(it.x + dx * m, it.y)} ${P(it.x + dx * m, it.y + dy * m)} ${P(it.x, it.y + dy * m)}`} fill="none" stroke={base.stroke} strokeWidth={1.6} />;
        }
        const c = it.color !== undefined ? sceneColor(it.color, color).stroke : base.stroke;
        return <text key={i} {...FADE} x={padX + S(it.x)} y={padY + S(it.y)} textAnchor={it.anchor ?? "middle"} fontSize={it.size ?? 14} fontWeight={700} fill={c}>{plainFrac(it.s)}</text>;
      })}
    </svg>
  );
}
 
/** Пять чисел вокруг центра (kind="cross") — "Связь между числами и фигурами" в логике. Любая
 *  позиция может быть "?" — неизвестное, которое должен найти ученик (эталон на клиент не уходит). */
function NumberCross({
  top, left, center, right, bottom,
}: { top: number | string; left: number | string; center: number | string; right: number | string; bottom: number | string }) {
  const size = 120;
  const cell = 34;
  const cx = size / 2;
  const cy = size / 2;
  const box = (x: number, y: number, val: number | string, bold?: boolean) => (
    <g key={`${x}-${y}`}>
      <rect x={x - cell / 2} y={y - cell / 2} width={cell} height={cell} fill="#fff" stroke="var(--ink, #1b2a4a)" strokeWidth={bold ? 2 : 1} />
      <text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={bold ? 700 : 400} fill="var(--ink, #1b2a4a)">
        {val}
      </text>
    </g>
  );
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      {box(cx, cy - cell, top)}
      {box(cx - cell, cy, left)}
      {box(cx, cy, center, true)}
      {box(cx + cell, cy, right)}
      {box(cx, cy + cell, bottom)}
    </svg>
  );
}
 
/**
 * Диспетчер по spec.kind → параметрический SVG/таблица (шаг 6). kind="placeholder" сюда
 * долетать не должно для задач (их прячет hasPendingFigure), но может попасться внутри
 * блока объяснения темы — на этот случай оставлена текстовая заглушка.
 */
export function Figure({ spec }: { spec: FigureSpec }) {
  const caption = typeof spec.caption === "string" ? spec.caption : undefined;
 
  let content: React.ReactNode;
  switch (spec.kind) {
    case "fraction_bar":
      content = <FractionBar parts={Number(spec.parts) || 1} shaded={(spec.shaded as number[]) ?? []} labels={Array.isArray(spec.labels) ? (spec.labels as (string | number)[]) : undefined} />;
      break;
    case "circle":
      content = <FractionCircle parts={Number(spec.parts) || 1} shaded={(spec.shaded as number[]) ?? []} />;
      break;
    case "grid":
      content = (
        <FractionGrid
          rows={Number(spec.rows) || 1}
          cols={Number(spec.cols) || 1}
          shaded={(spec.shaded as [number, number][]) ?? []}
        />
      );
      break;
    case "number_line":
      content = (
        <NumberLine
          from={Number(spec.from) || 0}
          to={Number(spec.to ?? 1)}
          divisions={Number(spec.divisions) || 1}
          marks={(spec.marks as { at: number | [number, number]; label?: string; hollow?: boolean; color?: number; drop?: boolean }[]) ?? []}
          segments={(spec.segments as { from: number; to: number; label: string; ok?: boolean }[]) ?? []}
          labelTicks={spec.labelTicks === "whole" ? "whole" : spec.labelTicks === true}
          arrows={spec.arrows === true}
        />
      );
      break;
    case "bar_chart":
      content = <BarChart labels={(spec.labels as string[]) ?? []} values={(spec.values as number[]) ?? []} max={typeof spec.max === "number" ? spec.max : undefined} unit={typeof spec.unit === "string" ? spec.unit : undefined} />;
      break;
    case "pie_chart":
      content = <PieChart labels={(spec.labels as string[]) ?? []} values={(spec.values as number[]) ?? []} />;
      break;
    case "number_jump":
      content = <NumberJump from={Number(spec.from) || 0} to={Number(spec.to) || 10} start={Number(spec.start) || 0} steps={(spec.steps as number[]) ?? []} />;
      break;
    case "fraction_wall":
      content = <FractionWall rows={(spec.rows as { parts: number; shaded?: number; label?: string }[]) ?? []} />;
      break;
    case "table":
      content = <FigureTableEl rows={(spec.rows as string[][]) ?? []} />;
      break;
    case "circle_numbers":
      content = <CircleNumbers values={(spec.values as (number | string)[]) ?? []} />;
      break;
    case "chain":
      content = <Chain cells={(spec.cells as (number | string)[]) ?? []} shape={spec.shape as "circle" | "square" | "hexagon" | undefined} />;
      break;
    case "rectangle":
      content = <RectShape width={spec.width as number | string} height={spec.height as number | string} color={spec.color as number | undefined} names={spec.names as string | undefined} />;
      break;
    case "square":
      content = <SquareShape side={spec.side as number | string} color={spec.color as number | undefined} names={spec.names as string | undefined} />;
      break;
    case "triangle":
      content = <TriangleShape a={spec.a as number | string} b={spec.b as number | string} c={spec.c as number | string} right={spec.right as "A" | "B" | "C" | undefined} color={spec.color as number | undefined} names={spec.names as string | undefined} />;
      break;
    case "circle_measure":
      content = (
        <CircleMeasure
          radius={spec.radius as number | string | undefined}
          diameter={spec.diameter as number | string | undefined}
          square={spec.square as "in" | "out" | undefined}
          color={spec.color as number | undefined}
        />
      );
      break;
    case "path_shape":
      content = <PathShape moves={spec.moves as { dir: "R" | "L" | "U" | "D"; len: number; label?: string }[]} color={spec.color as number | undefined} />;
      break;
    case "scene":
      content = (
        <Scene
          width={spec.width as number}
          height={spec.height as number}
          items={spec.items as SceneItem[]}
          scale={spec.scale as number | undefined}
          color={spec.color as number | undefined}
        />
      );
      break;
    case "box3d":
      content = (
        <Box3D
          width={spec.width as number | string | undefined}
          height={spec.height as number | string | undefined}
          depth={spec.depth as number | string | undefined}
          units={spec.units as [number, number, number] | undefined}
          color={spec.color as number | undefined}
        />
      );
      break;
    case "cubes":
      content = (
        <Cubes
          heights={(spec.heights as number[][]) ?? []}
          shade={spec.shade as [number, number, number][] | undefined}
          view={spec.view as "iso" | "top" | "front" | "side" | "views" | undefined}
          color={spec.color as number | undefined}
        />
      );
      break;
    case "cross":
      content = (
        <NumberCross
          top={spec.top as number | string}
          left={spec.left as number | string}
          center={spec.center as number | string}
          right={spec.right as number | string}
          bottom={spec.bottom as number | string}
        />
      );
      break;
    case "placeholder": {
      const description = typeof spec.description === "string" ? spec.description : undefined;
      return <div className={ui.figure}>Рисунок в разработке{description ? `: ${description}` : ""}</div>;
    }
    case "image":
      content = <FigureImage src={spec.src as string} alt={spec.alt as string | undefined} width={spec.width as number | undefined} />;
      break;
    default:
      content = `Рисунок: ${spec.kind}`;
  }
 
  return (
    <div className={ui.figureBox}>
      {content}
      {caption && <div className={ui.muted}>{renderRichInline(caption, "cap")}</div>}
    </div>
  );
}
