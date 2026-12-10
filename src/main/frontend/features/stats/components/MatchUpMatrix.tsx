import { useMemo } from "react";
import type { Formats } from "../../../core/domain/format";
import type { Theme } from "../../../core/domain/enums";
import { classNames } from "../../../ui/classNames";
import type { MapFrame } from "../model/matchUp";
import {
  matrixCellStyles,
  type Highlight,
  type Matrix,
  type MatrixParameter,
} from "../model/matrix";

const RENDERED_PARAMETERS: readonly MatrixParameter[] = ["winRate", "games"];

function parameterText(
  parameter: MatrixParameter,
  frame: MapFrame,
  formats: Formats,
): string {
  const value = frame[parameter];
  if (value === null) return "";
  return parameter === "winRate"
    ? `${formats.decimal.format(value)}%`
    : String(value);
}

export interface MatchUpMatrixProps {
  matrix: Matrix;
  highlight: Highlight;
  theme: Theme;
  formats: Formats;
}

// Legacy MatrixUI `render`: match-ups × maps, each cell with its win rate and
// games, the highlighted parameter emphasized.
export function MatchUpMatrix({
  matrix,
  highlight,
  theme,
  formats,
}: MatchUpMatrixProps) {
  const styles = useMemo(
    () => matrixCellStyles(matrix, highlight, theme),
    [matrix, highlight, theme],
  );
  return (
    <div className="table-responsive mx-auto mb-3">
      <table className="matrix sticky mx-auto">
        <thead>
          <tr>
            {["", ...matrix.categories].map((category, index) => (
              <th key={index} scope="col">
                {category}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.cells.map((row, rowIndex) => (
            <tr key={matrix.series[rowIndex]}>
              <th scope="row">{matrix.series[rowIndex]}</th>
              {Array.from(row, (cell, columnIndex) => {
                const style = styles[rowIndex]?.[columnIndex];
                return (
                  <td
                    key={columnIndex}
                    style={
                      style === undefined
                        ? undefined
                        : {
                            backgroundColor: style.backgroundColor,
                            color: style.color,
                          }
                    }
                  >
                    {cell !== undefined &&
                      RENDERED_PARAMETERS.map((parameter) => (
                        <div
                          key={parameter}
                          className={classNames(
                            "parameter",
                            parameter === highlight.parameter && "main",
                          )}
                          data-parameter-name={parameter}
                        >
                          {parameterText(parameter, cell, formats)}
                        </div>
                      ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
