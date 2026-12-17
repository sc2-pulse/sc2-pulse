// Public API of the versus feature: the versus view in the legacy modal
// `#versus-modal` (Phase 6; the modal stays legacy until the router takeover,
// plan §7.1).
export { VersusView } from "./components/VersusView";
export {
  createVersusController,
  type VersusController,
  type VersusState,
} from "./controller";
