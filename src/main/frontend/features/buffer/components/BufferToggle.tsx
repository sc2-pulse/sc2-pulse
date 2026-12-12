export interface BufferToggleProps {
  buffered: boolean;
  onToggle: () => void;
}

/**
 * Legacy `BufferUtil.createToggleElement`: "+" adds the item to the compare
 * buffer, "-" removes it.
 */
export function BufferToggle({ buffered, onToggle }: BufferToggleProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={buffered ? "Remove from buffer" : "Add to buffer"}
      aria-pressed={buffered}
      className={
        buffered
          ? "table-image table-image-square background-cover team-buffer-toggle d-inline-block remove"
          : "table-image table-image-square background-cover team-buffer-toggle d-inline-block add"
      }
      onClick={onToggle}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onToggle();
      }}
    />
  );
}
