const SUFFIX = '.apps.googleusercontent.com';

/** The link scheme for an Android or iOS client ID: com.googleusercontent.apps.<id prefix>. Null when it is not a client ID. */
function nativeSchemeFor(clientId) {
  const id = (clientId ?? '').trim();
  return id.endsWith(SUFFIX) && id.length > SUFFIX.length ? `com.googleusercontent.apps.${id.slice(0, -SUFFIX.length)}` : null;
}

module.exports = { nativeSchemeFor };
