import * as React from 'react';
import * as ReactDom from 'react-dom';
import { DisplayMode, Version } from '@microsoft/sp-core-library';
import {
  IPropertyPaneConfiguration, IPropertyPaneGroup, PropertyPaneDropdown, PropertyPaneLabel
} from '@microsoft/sp-property-pane';
import { BaseClientSideWebPart } from '@microsoft/sp-webpart-base';
import { IReadonlyTheme } from '@microsoft/sp-component-base';

import * as strings from 'PowerAppsWpWebPartStrings';
import PowerAppsWp from './components/PowerAppsWp';
import { IPowerAppsWpProps } from './components/IPowerAppsWpProps';
import { detectParameterNames, validateAppUrl, validateDimension } from './components/embedSettings';
import { aspectRatios, heightDefaults, IIframeHeightSettings, parseHeightNumber } from './components/iframeHeight';
import { PropertyPaneHelpTextField } from './components/PropertyPaneHelpTextField';
import { PropertyPaneUserGuide } from './components/PropertyPaneUserGuide';


export interface IPowerAppsWpWebPartProps extends IIframeHeightSettings {
  description: string;
  appUrl: string;
  width: string;
  height: string;
  paramNames: string;
}

export default class PowerAppsWpWebPart extends BaseClientSideWebPart<IPowerAppsWpWebPartProps> {
  private _isDarkTheme: boolean = false;
  private _environmentMessage: string = '';
  private _layoutRevision = 0;

  public render(): void {
    const element: React.ReactElement<IPowerAppsWpProps> = React.createElement(
      PowerAppsWp,
      {
        ...this.properties,
        isDarkTheme: this._isDarkTheme,
        environmentMessage: this._environmentMessage,
        hasTeamsContext: !!this.context.sdks.microsoftTeams,
        userDisplayName: this.context.pageContext.user.displayName,
        layoutRevision: this._layoutRevision,
        isEditMode: this.displayMode === DisplayMode.Edit,
        openPropertyPane: () => this.context.propertyPane.open()
      }
    );

    ReactDom.render(element, this.domElement);
  }

  protected onInit(): Promise<void> {
    return this._getEnvironmentMessage().then(message => {
      this._environmentMessage = message;
    }).catch(() => {
      this._environmentMessage = strings.UnknownEnvironment;
    });
  }

  private _getEnvironmentMessage(): Promise<string> {
    if (!!this.context.sdks.microsoftTeams) {
      return this.context.sdks.microsoftTeams.teamsJs.app.getContext()
        .then(context => {
          let environmentMessage: string = '';
          switch (context.app.host.name) {
            case 'Office':
              environmentMessage = this.context.isServedFromLocalhost ? strings.AppLocalEnvironmentOffice : strings.AppOfficeEnvironment;
              break;
            case 'Outlook':
              environmentMessage = this.context.isServedFromLocalhost ? strings.AppLocalEnvironmentOutlook : strings.AppOutlookEnvironment;
              break;
            case 'Teams':
            case 'TeamsModern':
              environmentMessage = this.context.isServedFromLocalhost ? strings.AppLocalEnvironmentTeams : strings.AppTeamsTabEnvironment;
              break;
            default:
              environmentMessage = strings.UnknownEnvironment;
          }
          return environmentMessage;
        });
    }

    return Promise.resolve(this.context.isServedFromLocalhost ? strings.AppLocalEnvironmentSharePoint : strings.AppSharePointEnvironment);
  }

  protected onThemeChanged(currentTheme: IReadonlyTheme | undefined): void {
    if (!currentTheme) return;

    this._isDarkTheme = !!currentTheme.isInverted;
    const { semanticColors } = currentTheme;

    if (semanticColors) {
      this.domElement.style.setProperty('--bodyText', semanticColors.bodyText || null);
      this.domElement.style.setProperty('--link', semanticColors.link || null);
      this.domElement.style.setProperty('--linkHovered', semanticColors.linkHovered || null);
    }
  }

  protected onDispose(): void {
    ReactDom.unmountComponentAtNode(this.domElement);
  }

  protected get dataVersion(): Version {
    return Version.parse('1.0');
  }

  protected onPropertyPaneFieldChanged(propertyPath: string, oldValue: unknown, newValue: unknown): void {
    super.onPropertyPaneFieldChanged(propertyPath, oldValue, newValue);
    if (propertyPath === 'appUrl' || propertyPath === 'heightMode' || propertyPath === 'aspectRatio') {
      this.context.propertyPane.refresh();
    }
  }

  protected onPropertyPaneConfigurationStart(): void {
    this._refreshLayout();
  }

  protected onPropertyPaneConfigurationComplete(): void {
    this._refreshLayout();
  }

  protected onAfterResize(): void {
    this._refreshLayout();
  }

  private _refreshLayout(): void {
    this._layoutRevision++;
    this.render();
  }

  private _getHeightGroup(): IPropertyPaneGroup {
    const mode = this.properties.heightMode ?? 'fixed';
    const fields: IPropertyPaneGroup['groupFields'] = [
      PropertyPaneDropdown('heightMode', {
        label: 'Height mode',
        selectedKey: mode,
        options: [
          { key: 'fixed', text: 'Fixed Height' },
          { key: 'fitViewport', text: 'Fit Browser Viewport' },
          { key: 'fullViewport', text: 'Full Browser Height' },
          { key: 'aspectRatio', text: 'Responsive Aspect Ratio' },
          { key: 'expanded', text: 'Expanded Content Height' }
        ]
      })
    ];
    const numericField = (key: 'height' | 'minHeight' | 'maxHeight' | 'bottomSpacing' |
      'viewportOffset' | 'customAspectRatio' | 'expandedHeight', label: string, helpText: string,
      fallback?: number, allowZero = false, validateRange?: (value: number) => string): ReturnType<typeof PropertyPaneHelpTextField> =>
      PropertyPaneHelpTextField(key, {
        label,
        helpText,
        getValue: () => String(this.properties[key] ?? fallback ?? ''),
        validate: value => {
          if (!value.trim()) return '';
          const number = parseHeightNumber(value, allowZero);
          if (number === undefined) return allowZero ? 'Enter zero or a positive number.' : 'Enter a positive number.';
          return validateRange?.(number) ?? '';
        }
      });

    switch (mode) {
      case 'fitViewport':
        fields.push(numericField('bottomSpacing', 'Bottom spacing (px)',
          'Reserve space below the app after fitting it into the visible browser viewport.', heightDefaults.bottomSpacing, true));
        break;
      case 'fullViewport':
        fields.push(numericField('viewportOffset', 'Viewport offset (px)',
          'Subtract this amount from the full browser viewport height. The page can scroll to show the rest of the app.', heightDefaults.viewportOffset, true));
        break;
      case 'aspectRatio':
        fields.push(PropertyPaneDropdown('aspectRatio', {
          label: 'Aspect ratio',
          selectedKey: this.properties.aspectRatio ?? heightDefaults.aspectRatio,
          options: [...Object.keys(aspectRatios).map(key => ({ key, text: key })), { key: 'custom', text: 'Custom' }]
        }));
        if (this.properties.aspectRatio === 'custom') {
          fields.push(numericField('customAspectRatio', 'Custom width-to-height ratio',
            'Enter width divided by height. For example, enter 1.5 for a 3:2 ratio. Leave blank to use 16:9.'));
        }
        break;
      case 'expanded':
        fields.push(numericField('expandedHeight', 'Expanded application height (px)',
          'Give long forms and dashboards more room. Power Apps still manages its internal scrolling.', heightDefaults.expandedHeight));
        break;
      default:
        fields.push(PropertyPaneHelpTextField('height', {
          label: 'Application height (px)',
          getValue: () => this.properties.height,
          helpText: 'Enter a positive pixel value. Saved CSS dimensions still work. Leave blank to use 70% of the viewport height.',
          validate: value => !value.trim() || parseHeightNumber(value.replace(/px$/, '')) !== undefined ||
            (value === this.properties.height && !validateDimension(value)) ? '' : 'Enter a positive height in pixels.'
        }));
    }
    if (mode === 'fitViewport' || mode === 'fullViewport' || mode === 'aspectRatio') {
      fields.push(
        numericField('minHeight', 'Minimum height (px)', 'Keep at least this much space for the app.', heightDefaults.minHeight,
          false, value => value > (parseHeightNumber(this.properties.maxHeight) ?? Infinity) ?
            'Minimum height must be at or below the maximum.' : ''),
        numericField('maxHeight', 'Maximum height (px)', 'Leave blank to let the app grow without a configured maximum.',
          undefined, false, value => value < (parseHeightNumber(this.properties.minHeight) ?? heightDefaults.minHeight) ?
            'Maximum height must be at or above the minimum.' : '')
      );
    }
    return { groupName: 'Responsive Height Settings', groupFields: fields };
  }

  protected getPropertyPaneConfiguration(): IPropertyPaneConfiguration {
    let detectedNames: string[] = [];
    try {
      detectedNames = detectParameterNames(this.properties.appUrl);
    } catch {
      // The URL field displays the validation error.
    }
    return {
      pages: [
        {
          header: {
            description: 'Display a Power Apps canvas app on this page and pass page URL values to open a specific screen or record.'
          },
          groups: [
            {
              groupName: 'App settings',
              groupFields: [
                PropertyPaneHelpTextField('appUrl', {
                  getValue: () => this.properties.appUrl,
                  label: "App URL",
                  multiline: true,
                  rows: 8,
                  helpText: 'Paste the Web link copied from Power Apps. To pass a value from the SharePoint page URL, add a placeholder such as &RecordId=[RecordId]. Example: If the SharePoint page link ends with ?RecordId=396, the app receives RecordId=396. Keep existing values such as tenantId. Use ? to start the query string and & between additional parameters. Parameter names are case-sensitive. Parameters are optional; without placeholders, the app opens normally.',
                  validate: validateAppUrl
                }),
                PropertyPaneHelpTextField('width', {
                  getValue: () => this.properties.width,
                  label: "Width",
                  helpText: 'Set the app width: 800 means 800 pixels; 80% uses 80% of the SharePoint column. A narrower app is centered automatically and will shrink to fit smaller screens. Leave blank to fill the column.',
                  validate: validateDimension
                }),
                PropertyPaneLabel('__detectedParameters', {
                  text: detectedNames.length
                    ? `Automatically detected page parameters: ${detectedNames.join(', ')}. These values are read from the SharePoint page URL and passed to Power Apps. Add or remove placeholders in App URL to update this list. No separate parameter field is needed. Names are case-sensitive.`
                    : 'No parameters detected. The app opens normally without parameters. To pass a page URL value to Power Apps, add a placeholder to App URL, such as &RecordId=[RecordId].'
                })
              ]
            },
            this._getHeightGroup(),
            { groupName: 'Help', groupFields: [PropertyPaneUserGuide()] }

          ]
        }
      ]
    };
  }
}
