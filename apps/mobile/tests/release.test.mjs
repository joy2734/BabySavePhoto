import test from 'node:test';
import assert from 'node:assert/strict';
import configure from '../app.config.js';

test('production requires HTTPS, app identifiers and Android push configuration', () => {
  const original = process.env;
  try {
    process.env = { EAS_BUILD_PROFILE: 'production', EAS_BUILD_PLATFORM: 'android' };
    const build = () => configure({ config: { android: {}, ios: {} } });
    assert.throws(build, /identifiers/);
    Object.assign(process.env, { IOS_BUNDLE_ID: 'test.example.ios', ANDROID_PACKAGE: 'test.example.app', EAS_PROJECT_ID: 'test', EXPO_PUBLIC_API_URL: 'http://localhost' });
    assert.throws(build, /HTTPS/);
    process.env.EXPO_PUBLIC_API_URL = 'https://api.example.org';
    assert.throws(build, /GOOGLE_SERVICES_JSON/);
    process.env.GOOGLE_SERVICES_JSON = 'test.json';
    assert.equal(build().android.package, 'test.example.app');
  } finally { process.env = original; }
});
