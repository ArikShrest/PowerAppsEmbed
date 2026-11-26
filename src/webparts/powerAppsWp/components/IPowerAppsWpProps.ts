
import { IIframeHeightSettings } from './iframeHeight';

export interface IPowerAppsWpProps extends IIframeHeightSettings {
  description: string;
  isDarkTheme: boolean;
  environmentMessage: string;
  hasTeamsContext: boolean;
  userDisplayName: string;
  appUrl: string;
  width: string;
  height: string;
  layoutRevision?: number;
  paramNames: string;
  openPropertyPane: () => void;
  isEditMode: boolean;

}
