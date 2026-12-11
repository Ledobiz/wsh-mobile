import * as WebBrowser from 'expo-web-browser';

/** The live website. Account tasks that belong to the website open there. */
export const SITE = 'https://womenskillshub.com';

export const links = {
  forgotPassword: `${SITE}/forgot-password`,
  contact: `${SITE}/contact-us`,
};

export function openSite(url: string) {
  return WebBrowser.openBrowserAsync(url, { toolbarColor: '#6A1B9A', controlsColor: '#FFFFFF' });
}
