import * as React from 'react';
import styles from './PowerAppsWp.module.scss';
import type { IPowerAppsWpProps } from './IPowerAppsWpProps';
import { resolveAppUrl, resolveDimension } from './embedSettings';
import { resolveIframeHeight } from './iframeHeight';
import { useResponsiveIframeHeight } from './useResponsiveIframeHeight';
import welcomeImage from '../assets/welcome-light.png';

function EmbeddedApp({ url, settings }: { url: string; settings: IPowerAppsWpProps }): React.ReactElement {
  const iframe = React.useRef<HTMLIFrameElement>(null);
  const geometry = useResponsiveIframeHeight(iframe, settings.heightMode, settings.layoutRevision);
  const height = resolveIframeHeight(settings, settings.height, geometry);
  return (
    <div className={styles.appContainer}>
      <iframe ref={iframe} title="Power Apps application" src={url}
        style={{ width: resolveDimension(settings.width, '100%'), height }} />
    </div>
  );
}

export default class PowerAppsWp extends React.Component<IPowerAppsWpProps> {
  public render(): React.ReactElement<IPowerAppsWpProps> {
    let appUrl = '';
    let error = '';
    try {
      appUrl = resolveAppUrl(this.props.appUrl, this.props.paramNames, window.location.href);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The app URL is invalid.';
    }
    return (
      <div className={styles.powerAppsWp}>
        {appUrl ? <EmbeddedApp key={appUrl} url={appUrl} settings={this.props} /> : (
          <div className={styles.placeholder}>
            <img alt="" src={welcomeImage} className={styles.placeholderImage} />
            <h2>Custom PowerApps Embed</h2>
            {error ? <p role="alert">{error}</p> : <p>Include a custom business app on your page.</p>}
            {this.props.isEditMode && <button type="button" onClick={this.props.openPropertyPane}>
              {error ? 'Configure app' : 'Add an app'}
            </button>}
          </div>
        )}
      </div>
    );
  }
}
