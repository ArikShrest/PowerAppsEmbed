import { resolveDimension } from './embedSettings';

export type HeightMode = 'fixed' | 'fitViewport' | 'fullViewport' | 'aspectRatio' | 'expanded';

// Text fields persist strings. Accept numeric values from programmatic configurations as well.
export interface IIframeHeightSettings {
  heightMode?: HeightMode;
  minHeight?: string | number;
  maxHeight?: string | number;
  bottomSpacing?: string | number;
  viewportOffset?: string | number;
  aspectRatio?: string;
  customAspectRatio?: string | number;
  expandedHeight?: string | number;
}

export const heightDefaults = {
  minHeight: 500,
  bottomSpacing: 50,
  viewportOffset: 100,
  aspectRatio: '16:9',
  customAspectRatio: 16 / 9,
  expandedHeight: 1500
};

export const aspectRatios: Readonly<Record<string, number>> = {
  '16:9': 16 / 9,
  '16:10': 16 / 10,
  '4:3': 4 / 3,
  '1:1': 1
};

export function parseHeightNumber(value: string | number | undefined, allowZero = false): number | undefined {
  if (typeof value === 'string' && !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value.trim())) return undefined;
  const number = Number(value);
  return Number.isFinite(number) && (allowZero ? number >= 0 : number > 0) ? number : undefined;
}

export interface IIframeGeometry {
  width: number;
  viewportHeight: number;
  top: number;
}

export function resolveIframeHeight(settings: IIframeHeightSettings, height: string, geometry?: IIframeGeometry): string {
  if (settings.heightMode === 'expanded') {
    return `${parseHeightNumber(settings.expandedHeight) ?? heightDefaults.expandedHeight}px`;
  }
  const min = parseHeightNumber(settings.minHeight) ?? heightDefaults.minHeight;
  const max = Math.max(min, parseHeightNumber(settings.maxHeight) ?? Infinity);
  let available: number;
  switch (settings.heightMode) {
    case 'fitViewport':
      available = geometry ? geometry.viewportHeight - Math.max(0, geometry.top) -
        (parseHeightNumber(settings.bottomSpacing, true) ?? heightDefaults.bottomSpacing) : min;
      break;
    case 'fullViewport':
      available = geometry ? geometry.viewportHeight -
        (parseHeightNumber(settings.viewportOffset, true) ?? heightDefaults.viewportOffset) : min;
      break;
    case 'aspectRatio': {
      const ratio = settings.aspectRatio === 'custom'
        ? parseHeightNumber(settings.customAspectRatio) ?? heightDefaults.customAspectRatio
        : aspectRatios[settings.aspectRatio ?? heightDefaults.aspectRatio];
      available = geometry?.width ? geometry.width / (typeof ratio === 'number' ? ratio : heightDefaults.customAspectRatio) : min;
      break;
    }
    default:
      return resolveDimension(height, '70vh');
  }
  return `${Math.min(max, Math.max(min, Number.isFinite(available) ? Math.round(available) : min))}px`;
}
