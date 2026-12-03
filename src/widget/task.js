import { WIDGETS } from './LighthouseWidget';

// Runs in the background when Android adds, updates or resizes one of our widgets.
// The lighthouse widgets are static (built-in helplines), so every event just draws them.
// Taps are handled natively (OPEN_URI), so WIDGET_CLICK needs nothing here.
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }) {
  const Widget = WIDGETS[widgetInfo.widgetName];
  if (!Widget) return;
  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      renderWidget(<Widget />);
      break;
    default:
      break;
  }
}
