// Port of legacy static/script/SortParameter.js.

import { SORTING_ORDER } from "./enums";
import type { SortingOrder } from "./enums";

/** Sort field with an optional order prefix: "-rating", "+rating", "rating". */
export class SortParameter {
  static readonly DESC_PREFIX = "-";
  static readonly ASC_PREFIX = "+";

  readonly #field: string;
  readonly #order: SortingOrder;

  constructor(field: string, order: SortingOrder) {
    this.#field = field;
    this.#order = order;
  }

  static fromPrefixedString(str: string): SortParameter {
    const prefix = str.charAt(0);
    if (prefix === SortParameter.DESC_PREFIX)
      return new SortParameter(str.substring(1), SORTING_ORDER.DESC);
    if (prefix === SortParameter.ASC_PREFIX)
      return new SortParameter(str.substring(1), SORTING_ORDER.ASC);
    return new SortParameter(str, SORTING_ORDER.ASC);
  }

  toPrefixedString(): string {
    return (
      (this.#order === SORTING_ORDER.ASC ? "" : SortParameter.DESC_PREFIX) +
      this.#field
    );
  }

  get field(): string {
    return this.#field;
  }

  get order(): SortingOrder {
    return this.#order;
  }
}
