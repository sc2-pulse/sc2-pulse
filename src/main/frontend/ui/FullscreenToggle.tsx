export interface FullscreenToggleProps {
  /** Id of the element shown in fullscreen. */
  targetId: string;
  label?: string;
}

function toggleFullscreen(targetId: string): void {
  if (document.fullscreenElement === null) {
    void document.getElementById(targetId)?.requestFullscreen();
  } else {
    void document.exitFullscreen();
  }
}

// Legacy `<span class="fullscreen-toggle">`; sc2.css replaces its content with
// the enlarge/shrink icon (a span like legacy: a button would size differently).
export function FullscreenToggle({
  targetId,
  label = "Toggle fullscreen",
}: FullscreenToggleProps) {
  return (
    <span
      role="button"
      tabIndex={0}
      className="fullscreen-toggle align-middle"
      aria-label={label}
      aria-controls={targetId}
      onClick={() => {
        toggleFullscreen(targetId);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggleFullscreen(targetId);
      }}
    />
  );
}
