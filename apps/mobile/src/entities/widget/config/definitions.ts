import { createWidget } from 'expo-widgets';
import { widgetLayout } from '../ui/layout';
import { WIDGET_PLACEHOLDER } from '../model/widgetProps';

/** Also bundled at build time (`initialLayout`), so a widget has its layout and placeholder before the app first runs. */
export const widgets = { dday: createWidget('DDayWidget', widgetLayout, WIDGET_PLACEHOLDER.dday), list: createWidget('ListWidget', widgetLayout, WIDGET_PLACEHOLDER.list) };
