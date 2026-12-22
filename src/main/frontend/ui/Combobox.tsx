import { useId, useState, type KeyboardEvent, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { classNames } from "./classNames";
import { useFloatingPosition } from "./floating";
import { useIsClient } from "./useIsClient";

export interface ComboboxOption {
  value: string;
  label: string;
}

export interface ComboboxProps {
  id: string;
  options: readonly ComboboxOption[];
  value: readonly string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  allowClear?: boolean;
  /** Accessible name when no `<label for={id}>` names the input. */
  label?: string;
}

const DEFAULT_PLACEHOLDER = "Select an option";

// select2's matcher: case- and diacritics-insensitive substring match.
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

// select2 4.0 sizes the inline search field by its content.
function searchWidth(search: string, placeholderShown: boolean): string {
  return placeholderShown ? "100%" : `${String(search.length * 0.75 + 0.75)}em`;
}

// Multi-select replacing select2 (legacy: stats match-up leagues). Renders select2 4.0
// markup so select2.min.css and select2.css keep the look.
export function Combobox({
  id,
  options,
  value,
  onChange,
  placeholder = DEFAULT_PLACEHOLDER,
  allowClear = true,
  label,
}: ComboboxProps) {
  const listId = useId();
  const isClient = useIsClient();
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [search, setSearch] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const { setReference, setFloating, floatingStyle, side } =
    useFloatingPosition({
      open,
      placement: "bottom-start",
      matchReferenceWidth: true,
    });

  const selected = new Set(value);
  const query = normalize(search);
  const results = options.filter((option) =>
    normalize(option.label).includes(query),
  );
  const highlightedIndex = Math.min(
    highlighted,
    Math.max(results.length - 1, 0),
  );
  const highlightedOption = results[highlightedIndex];
  const optionId = (index: number) => `${listId}-${String(index)}`;
  const placeholderShown = value.length === 0;
  const direction = side === "top" ? "above" : "below";

  const close = () => {
    setOpen(false);
    setSearch("");
    setHighlighted(0);
  };
  const toggle = (option: ComboboxOption) => {
    onChange(
      selected.has(option.value)
        ? value.filter((v) => v !== option.value)
        : [...value, option.value],
    );
    close();
  };
  const remove = (event: MouseEvent, optionValue: string) => {
    event.stopPropagation();
    onChange(value.filter((v) => v !== optionValue));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        const step = event.key === "ArrowDown" ? 1 : -1;
        setHighlighted(
          Math.min(Math.max(highlightedIndex + step, 0), results.length - 1),
        );
        return;
      }
      case "Enter":
        event.preventDefault();
        if (open && highlightedOption !== undefined) toggle(highlightedOption);
        else setOpen(true);
        return;
      case "Escape":
        if (open) {
          event.stopPropagation();
          close();
        }
        return;
      case "Backspace": {
        const last = value.at(-1);
        if (search === "" && last !== undefined) onChange(value.slice(0, -1));
        return;
      }
    }
  };

  const labelOf = (optionValue: string) =>
    options.find((option) => option.value === optionValue)?.label ??
    optionValue;

  return (
    <span
      className={classNames(
        "select2 select2-container select2-container--default",
        open && "select2-container--open",
        open &&
          (direction === "above"
            ? "select2-container--above"
            : "select2-container--below"),
        focused && "select2-container--focus",
      )}
      dir="ltr"
      style={{ width: "100%" }}
    >
      <span className="selection">
        <span
          ref={setReference}
          className="select2-selection select2-selection--multiple"
          // Pointer target only; the search input is the keyboard target.
          role="presentation"
          onClick={() => {
            setOpen(!open);
            document.getElementById(id)?.focus();
          }}
        >
          <ul className="select2-selection__rendered">
            {allowClear && !placeholderShown && (
              // No box: the button floats in the list like select2's.
              <li style={{ display: "contents" }}>
                <button
                  type="button"
                  className="select2-selection__clear border-0 bg-transparent"
                  title="Remove all items"
                  aria-label="Remove all items"
                  onClick={(event) => {
                    event.stopPropagation();
                    onChange([]);
                  }}
                >
                  ×
                </button>
              </li>
            )}
            {value.map((optionValue) => (
              <li
                key={optionValue}
                className="select2-selection__choice"
                title={labelOf(optionValue)}
              >
                <button
                  type="button"
                  className="select2-selection__choice__remove border-0 bg-transparent p-0"
                  aria-label={`Remove ${labelOf(optionValue)}`}
                  onClick={(event) => {
                    remove(event, optionValue);
                  }}
                >
                  ×
                </button>
                {labelOf(optionValue)}
              </li>
            ))}
            <li className="select2-search select2-search--inline">
              <input
                id={id}
                className="select2-search__field"
                type="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                role="combobox"
                aria-label={label}
                aria-autocomplete="list"
                aria-expanded={open}
                aria-controls={listId}
                aria-activedescendant={
                  open && highlightedOption !== undefined
                    ? optionId(highlightedIndex)
                    : undefined
                }
                placeholder={placeholderShown ? placeholder : ""}
                style={{ width: searchWidth(search, placeholderShown) }}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setHighlighted(0);
                  setOpen(true);
                }}
                onKeyDown={onKeyDown}
                onFocus={() => {
                  setFocused(true);
                }}
                onBlur={() => {
                  setFocused(false);
                  close();
                }}
              />
            </li>
          </ul>
        </span>
      </span>
      <span className="dropdown-wrapper" aria-hidden="true" />
      {open &&
        isClient &&
        createPortal(
          <span
            className="select2-container select2-container--default select2-container--open"
            ref={setFloating}
            style={floatingStyle}
          >
            <span
              className={classNames(
                "select2-dropdown",
                direction === "above"
                  ? "select2-dropdown--above"
                  : "select2-dropdown--below",
              )}
              dir="ltr"
            >
              <span className="select2-results">
                <ul
                  id={listId}
                  className="select2-results__options"
                  role="listbox"
                  aria-multiselectable="true"
                >
                  {results.length === 0 && (
                    <li
                      className="select2-results__option select2-results__message"
                      role="alert"
                      aria-live="assertive"
                    >
                      No results found
                    </li>
                  )}
                  {results.map((option, index) => (
                    <li
                      key={option.value}
                      id={optionId(index)}
                      className={classNames(
                        "select2-results__option",
                        index === highlightedIndex &&
                          "select2-results__option--highlighted",
                      )}
                      role="option"
                      aria-selected={selected.has(option.value)}
                      // Keeps focus in the input, like select2.
                      onMouseDown={(event) => {
                        event.preventDefault();
                      }}
                      onMouseEnter={() => {
                        setHighlighted(index);
                      }}
                      // select2 selects on mouseup; keys are handled by the input.
                      onMouseUp={() => {
                        toggle(option);
                      }}
                    >
                      {option.label}
                    </li>
                  ))}
                </ul>
              </span>
            </span>
          </span>,
          document.body,
        )}
    </span>
  );
}
