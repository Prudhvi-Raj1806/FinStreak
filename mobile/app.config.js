/**
 * app.json holds the app's settings. This adds the return links for Gmail sign-in.
 * Google sends the user back to a link made from the client ID, and the app must
 * declare that link when it is built. Set the client IDs before building.
 */
const { nativeSchemeFor } = require('./google-scheme');

module.exports = ({ config }) => {
  const schemes = [config.scheme].flat().filter(Boolean);
  const android = nativeSchemeFor(process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID);
  const ios = nativeSchemeFor(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);
  return { ...config, scheme: [...new Set([...schemes, android, ios].filter(Boolean))] };
};
