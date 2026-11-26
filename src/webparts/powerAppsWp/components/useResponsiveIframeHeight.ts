import * as React from 'react';
import { HeightMode, IIframeGeometry } from './iframeHeight';

export function useResponsiveIframeHeight(
  iframe: React.RefObject<HTMLIFrameElement>,
  mode: HeightMode | undefined,
  layoutRevision: number | undefined
): IIframeGeometry | undefined {
  const [geometry, setGeometry] = React.useState<IIframeGeometry>();

  React.useLayoutEffect(() => {
    const element = iframe.current;
    if (!element || (mode !== 'fitViewport' && mode !== 'fullViewport' && mode !== 'aspectRatio')) return;
    const viewport = window.visualViewport;
    let frame: number | undefined;
    const measure = (): void => {
      frame = undefined;
      const rect = element.getBoundingClientRect();
      const next = {
        width: mode === 'aspectRatio' ? rect.width : 0,
        top: mode === 'fitViewport' ? rect.top - (viewport?.offsetTop ?? 0) : 0,
        viewportHeight: mode === 'aspectRatio' ? 0 : viewport?.height ?? window.innerHeight
      };
      setGeometry(current => current && current.width === next.width && current.top === next.top &&
        current.viewportHeight === next.viewportHeight ? current : next);
    };
    const schedule = (): void => {
      if (frame === undefined) frame = window.requestAnimationFrame(measure);
    };

    let observedWidth: number | undefined;
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(entries => {
      // Iframe height writes also resize its wrapper. Ignore that notification in aspect mode.
      if (mode !== 'aspectRatio' || entries.some(entry => entry.contentRect.width !== observedWidth)) {
        if (mode === 'aspectRatio') observedWidth = entries[0].contentRect.width;
        schedule();
      }
    });
    if (mode === 'aspectRatio') observer?.observe(element);
    if (mode === 'fitViewport') {
      // Observe containing boxes without relying on SharePoint's private markup.
      for (let parent = element.parentElement?.parentElement; parent; parent = parent.parentElement) {
        observer?.observe(parent);
      }
    }
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    document.addEventListener('fullscreenchange', schedule);
    viewport?.addEventListener('resize', schedule);
    measure();

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      document.removeEventListener('fullscreenchange', schedule);
      viewport?.removeEventListener('resize', schedule);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [iframe, mode, layoutRevision]);

  return geometry;
}
