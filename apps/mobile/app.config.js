module.exports = ({ config }) => {
  const { IOS_BUNDLE_ID, ANDROID_PACKAGE, EAS_PROJECT_ID, GOOGLE_SERVICES_JSON, EXPO_PUBLIC_API_URL } = process.env;
  if (process.env.EAS_BUILD_PROFILE === 'production') {
    if (!IOS_BUNDLE_ID || !ANDROID_PACKAGE || !EAS_PROJECT_ID || !/^https:\/\//.test(EXPO_PUBLIC_API_URL || ''))
      throw new Error('Set production app identifiers, EAS_PROJECT_ID and HTTPS EXPO_PUBLIC_API_URL.');
    if (process.env.EAS_BUILD_PLATFORM === 'android' && !GOOGLE_SERVICES_JSON)
      throw new Error('Configure GOOGLE_SERVICES_JSON for Android push.');
  }
  return {
    ...config,
    ios: { ...config.ios, ...(IOS_BUNDLE_ID && { bundleIdentifier: IOS_BUNDLE_ID }) },
    android: { ...config.android, ...(ANDROID_PACKAGE && { package: ANDROID_PACKAGE }),
      ...(GOOGLE_SERVICES_JSON && { googleServicesFile: GOOGLE_SERVICES_JSON }) },
    extra: { ...config.extra, ...(EAS_PROJECT_ID && { eas: { projectId: EAS_PROJECT_ID } }) },
  };
};
