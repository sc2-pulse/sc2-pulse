// Public API of the reveal feature: the reveal view in the legacy modal
// `#modal-reveal-player` (Phase 6; the modal stays legacy until the router
// takeover, plan §7.1).
export { RevealView } from "./components/RevealView";
export {
  createRevealController,
  type RevealController,
  type RevealState,
} from "./controller";
