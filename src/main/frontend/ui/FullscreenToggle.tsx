export interface FullscreenToggleProps {
  /** Id of the element shown in fullscreen. */
  targetId: string;
  label?: string;
}

// Legacy `.fullscreen-toggle`; sc2.css swaps the enlarge/shrink icon under :fullscreen.
export function FullscreenToggle({
  targetId,
  label = "Toggle fullscreen",
}: FullscreenToggleProps) {
  return (
    <button
      type="button"
      className="fullscreen-toggle align-middle border-0 bg-transparent p-0"
      aria-label={label}
      aria-controls={targetId}
      onClick={() => {
        if (document.fullscreenElement === null) {
          void document.getElementById(targetId)?.requestFullscreen();
        } else {
          void document.exitFullscreen();
        }
      }}
    />
  );
}
