// Screen tests: a stand-in for react-native-svg. Drawings are not read in tests. Not used by the app.
import { createElement, type ReactNode } from 'react';

function drawing(name: string) {
  function Drawing({ children }: { children?: ReactNode }) {
    return createElement(name, null, children);
  }
  Drawing.displayName = name;
  return Drawing;
}

const Svg = drawing('Svg');
export default Svg;
export const Path = drawing('Path');
export const Circle = drawing('Circle');
export const Polyline = drawing('Polyline');
export const SvgXml = drawing('SvgXml');
