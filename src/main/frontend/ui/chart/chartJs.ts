// Chart.js with the parts and plugins the charts use, one lazy chunk
// (loadChartJs). Register a part here before using it, e.g. another chart
// type: Chart.js throws for unregistered ones. No app imports: the chunk
// stays cached across deployments that change only the app.

import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import "chartjs-adapter-luxon";
import annotationPlugin from "chartjs-plugin-annotation";
import zoomPlugin from "chartjs-plugin-zoom";
import { TimestackScale } from "chartjs-scale-timestack";

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  TimestackScale,
  Legend,
  Tooltip,
  zoomPlugin,
  annotationPlugin,
);
// Legacy positioners, selected by the "chart-tooltip-position" setting.
Tooltip.positioners.dataXCursorY = (elements, position) => {
  const element = elements[0]?.element;
  return element === undefined ? position : { x: element.x, y: position.y };
};
Tooltip.positioners.cursorXCursorY = (_, position) => position;

export { Chart };
