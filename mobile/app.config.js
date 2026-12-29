/**
 * app.json holds the app's settings. This adds the link Google's sign-in uses to
 * return to the app on iPhone, which is made from the iOS client ID and must be
 * declared when the app is built. Android needs no return link.
 */
const { nativeSchemeFor } = require('./google-scheme');

module.exports = ({ config }) => {
  const schemes = [config.scheme].flat().filter(Boolean);
  const ios = nativeSchemeFor(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);
  return ios ? { ...config, ios: { ...config.ios, scheme: [ios] }, scheme: schemes } : config;
};
