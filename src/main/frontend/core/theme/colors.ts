// CSS color helpers ported from legacy Util.js.

/** "rgba(r,g,b,1)" -> "rgba(r,g,b,alpha)"; other colors are returned as is. */
export function changeFullRgbaAlpha(color: string, alpha: number): string {
  return color.startsWith("rgba")
    ? color.replace("1)", String(alpha) + ")")
    : color;
}

/** Divides the r, g, b channels of an rgb()/rgba() color; alpha is kept. */
export function divideColor(color: string, divisor: number): string {
  const channels = color
    .substring(color.indexOf("(") + 1, color.length - 1)
    .split(",");
  const divided = channels.map((channel, i) =>
    i < 3 ? String(Math.round(Number(channel.trim()) / divisor)) : channel,
  );
  return (channels.length === 4 ? "rgba(" : "rgb(") + divided.join() + ")";
}

/** `random` returns [0, 1) like Math.random; injected for determinism. */
export function randomRgbColorString(random: () => number): string {
  const channel = () => Math.floor(random() * 255);
  return `rgb(${String(channel())},${String(channel())},${String(channel())})`;
}
