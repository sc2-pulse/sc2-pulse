// App entry. Loaded after the legacy scripts as a module, so it runs before
// legacy startup (jQuery ready); React islands are mounted here (plan §7.1).
import { startApp } from "./app/startApp";

startApp();
