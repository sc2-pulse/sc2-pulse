// HTML tooltip placement ported from legacy ChartUtil (`setTooltipPosition`,
// `calculateTooltipPosition`).

export type TooltipPositionMode = "dataXCursorY" | "cursorXCursorY" | "average";
export type TooltipXAlign = "left" | "center" | "right" | "auto";
export type TooltipYAlign = "top" | "center" | "bottom" | "auto";

export interface TooltipPlacementInput {
  readonly mode: TooltipPositionMode;
  readonly xAlign: TooltipXAlign;
  readonly yAlign: TooltipYAlign;
  /** Caret position relative to the canvas. */
  readonly caretX: number;
  readonly caretY: number;
  /** Tooltip size. */
  readonly width: number;
  readonly height: number;
  /** Canvas size and offset inside the tooltip's positioned container. */
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly canvasLeft: number;
  readonly canvasTop: number;
  /** Space between the caret and the tooltip: 1rem in px. */
  readonly space: number;
}

/**
 * Tooltip [left, top] in the container. Modes that follow the data place the
 * tooltip on the side away from the canvas center; the cursor mode uses the
 * align settings ("auto": away from the center too).
 *
 * Deviation: legacy evaluated `stored || isMobile ? "average" : …`, so any
 * stored mode used the data placement and the align settings never applied.
 */
export function tooltipPlacement(
  input: TooltipPlacementInput,
): [number, number] {
  const isLeft = input.caretX < input.canvasWidth / 2;
  const isTop = input.caretY < input.canvasHeight / 2;
  const left = input.canvasLeft + input.caretX - input.width / 2;
  const top = input.canvasTop + input.caretY - input.height;
  if (input.mode !== "cursorXCursorY")
    return alignTooltip(
      isLeft ? "right" : "left",
      isTop ? "bottom" : "top",
      input,
      left,
      top,
    );
  const xAlign =
    input.xAlign === "auto" ? (isLeft ? "right" : "left") : input.xAlign;
  const yAlign =
    input.yAlign === "auto" ? (isTop ? "top" : "bottom") : input.yAlign;
  return alignTooltip(xAlign, yAlign, input, left, top);
}

function alignTooltip(
  xAlign: Exclude<TooltipXAlign, "auto">,
  yAlign: Exclude<TooltipYAlign, "auto">,
  input: TooltipPlacementInput,
  initialLeft: number,
  initialTop: number,
): [number, number] {
  const { width, height, space, canvasWidth, canvasHeight, caretY } = input;
  let left = initialLeft;
  let top = initialTop;
  if (yAlign === "bottom") top += height + space;
  else if (yAlign === "center") top += height / 2;
  else top -= space;

  if (xAlign === "right") left += width / 2 + space * 1.5;
  else if (xAlign === "left") left -= width / 2 + space;

  if (left < 0) left = 0;
  if (left > canvasWidth - width) left = canvasWidth - width;
  if (yAlign !== "bottom" && caretY - height - space < 0) top = input.canvasTop;
  if (yAlign !== "top" && caretY + height + space > canvasHeight)
    top = input.canvasTop + canvasHeight - height;
  return [left, top];
}
