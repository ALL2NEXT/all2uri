type RGBColor = readonly [number, number, number];
type ColorStop = readonly [number, RGBColor];

// 延迟热力图沿用 NekoSpeed 的颜色锚点，位置按 2000ms 归一化。
const LATENCY_COLOR_STOPS: readonly ColorStop[] = [
  [0, [0x7b, 0xd8, 0x8f]],
  [0.3, [0xc2, 0xcf, 0x5c]],
  [0.6, [0xf0, 0xa0, 0x4b]],
  [1, [0xe0, 0x60, 0x60]],
];

// 平均速度和峰值速度共用绿、青、蓝渐变。
const SPEED_COLOR_STOPS: readonly ColorStop[] = [
  [0, [0x7b, 0xd8, 0x8f]],
  [0.5, [0x46, 0xc7, 0xc7]],
  [1, [0x5b, 0x8d, 0xef]],
];

// 为失败、零速和无结果保留不同底色，避免把未测误显示成失败。
export const TABLE_CELL_COLORS = {
  failure: [0xe0, 0x60, 0x60] as const,
  zeroSpeed: [0x9e, 0x9e, 0x9e] as const,
  neutral: [0xa0, 0xa0, 0xa0] as const,
};

// 在相邻颜色锚点间线性插值，超出范围时使用首尾锚点颜色。
function interpolateTableColor(
  stops: readonly ColorStop[],
  progress: number,
): RGBColor {
  const value = Math.max(0, Math.min(1, progress));
  if (value <= stops[0][0]) return stops[0][1];

  for (let index = 1; index < stops.length; index += 1) {
    const [end, endColor] = stops[index];
    if (value <= end) {
      const [start, startColor] = stops[index - 1];
      const ratio = (value - start) / (end - start);
      return [
        Math.trunc(startColor[0] + (endColor[0] - startColor[0]) * ratio),
        Math.trunc(startColor[1] + (endColor[1] - startColor[1]) * ratio),
        Math.trunc(startColor[2] + (endColor[2] - startColor[2]) * ratio),
      ];
    }
  }

  return stops[stops.length - 1][1];
}

// 按单元格底色亮度切换深色或白色文字，保证色块上的文字可读。
export function setTableCellColor(cell: HTMLTableCellElement, color: RGBColor) {
  const [red, green, blue] = color;
  const luminance = 0.299 * red + 0.587 * green + 0.114 * blue;
  cell.style.backgroundColor = `rgb(${red}, ${green}, ${blue})`;
  cell.style.color = luminance > 130 ? "#1a1a1a" : "#ffffff";
}

export function latencyCellColor(milliseconds: number): RGBColor {
  // 对齐 NekoSpeed：0~2000ms 映射为绿、黄绿、橙、红渐变。
  return interpolateTableColor(LATENCY_COLOR_STOPS, milliseconds / 2_000);
}

export function lossCellColor(percent: number): RGBColor {
  return interpolateTableColor(LATENCY_COLOR_STOPS, percent / 100);
}

export function speedCellColor(megabitsPerSecond: number): RGBColor {
  // NekoSpeed 使用字节/秒；本项目以 Mbps 记录，先换算后沿用 1 GiB/s 对数标尺。
  const bytesPerSecond = (Math.max(0, megabitsPerSecond) * 1_000_000) / 8;
  const progress = Math.log1p(bytesPerSecond) / Math.log1p(1 << 30);
  return interpolateTableColor(SPEED_COLOR_STOPS, progress);
}
