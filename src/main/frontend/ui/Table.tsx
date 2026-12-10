import type { ReactNode } from "react";
import { classNames } from "./classNames";

export interface TableProps {
  id?: string;
  /** Extra table classes, e.g. "inline-table clan-history". */
  className?: string;
  caption?: ReactNode;
  headers: readonly ReactNode[];
  /** Wrapped in `.table-responsive` (legacy default). */
  responsive?: boolean;
  /** Table body rows. */
  children?: ReactNode;
}

// Legacy `fragments/table` and TableUtil.createTable markup.
export function Table({
  id,
  className,
  caption,
  headers,
  responsive = true,
  children,
}: TableProps) {
  const table = (
    <table
      id={id}
      className={classNames("table table-sm table-hover", className)}
    >
      {caption !== undefined && (
        <caption>
          <h3>{caption}</h3>
        </caption>
      )}
      <thead>
        <tr>
          {headers.map((header, index) => (
            <th key={index} scope="col">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
  return responsive ? <div className="table-responsive">{table}</div> : table;
}
