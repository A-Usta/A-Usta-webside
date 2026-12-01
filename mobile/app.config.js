const fs = require('node:fs');
const path = require('node:path');

const TEST_SUPABASE_URL = 'https://xnhxneziasqthkhhntkv.supabase.co';
const TEST_SERVICE_API_URL = 'https://austa-v40-m7-test-api.onrender.com';

if (process.env.EXPO_PUBLIC_APP_ENV === 'test') {
  if (process.env.EXPO_PUBLIC_SUPABASE_URL !== TEST_SUPABASE_URL) {
    throw new Error('TEST build only accepts the verified A-USTA-TEST Supabase URL.');
  }
  try {
    const claims = JSON.parse(Buffer.from(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY.split('.')[1], 'base64url').toString('utf8'));
    if (claims.ref !== 'xnhxneziasqthkhhntkv' || claims.role !== 'anon' || Number(claims.exp) * 1000 <= Date.now()) throw new Error();
  } catch {
    throw new Error('TEST build requires a valid, unexpired public anon key from the TEST project; service-role keys are rejected.');
  }
  const serviceApiUrl = process.env.EXPO_PUBLIC_SERVICE_API_URL;
  if (!serviceApiUrl) {
    throw new Error('TEST build requires EXPO_PUBLIC_SERVICE_API_URL for a separate TEST backend.');
  }
  const parsedServiceApiUrl = new URL(serviceApiUrl);
  if (
    parsedServiceApiUrl.protocol !== 'https:' ||
    parsedServiceApiUrl.origin !== TEST_SERVICE_API_URL ||
    parsedServiceApiUrl.username ||
    parsedServiceApiUrl.password ||
    parsedServiceApiUrl.search ||
    parsedServiceApiUrl.hash ||
    parsedServiceApiUrl.pathname !== '/'
  ) {
    throw new Error('TEST build must use the verified TEST Render API origin over HTTPS.');
  }
}

module.exports = ({ config }) => {
  const android = { ...(config.android || {}) };
  // The uploaded Firebase client config belongs only to the isolated TEST project.
  delete android.googleServicesFile;
  if (process.env.EXPO_PUBLIC_APP_ENV === 'test') {
    const firebaseConfigPath = path.join(__dirname, 'firebase', 'test', 'google-services.json');
    if (!fs.existsSync(firebaseConfigPath)) {
      throw new Error('TEST Android build requires the Firebase TEST google-services.json file.');
    }
    android.googleServicesFile = './firebase/test/google-services.json';
  }
  const isAndroidBuild = process.env.EAS_BUILD_PLATFORM === 'android';
  const mapsKey = process.env.EXPO_PUBLIC_APP_ENV === 'test' && isAndroidBuild
    ? process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim()
    : undefined;
  if (process.env.EXPO_PUBLIC_APP_ENV === 'test' && isAndroidBuild && !mapsKey) {
    throw new Error('TEST Android build requires GOOGLE_MAPS_ANDROID_API_KEY; the TEST map cannot be built without its Android Maps SDK key.');
  }
  const extra = { ...(config.extra || {}), googleMapsAndroidConfigured: Boolean(mapsKey) };
  return {
    ...config,
    android,
    extra,
    plugins: [
      ...(config.plugins || []),
      'expo-image',
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'Yaxın xidmət məntəqələrini göstərmək və xidmət sifarişinizə yer əlavə etmək üçün lokasiya icazəsi tələb olunur.',
        },
      ],
      ...(mapsKey
        ? [['react-native-maps', { androidGoogleMapsApiKey: mapsKey }]]
        : ['react-native-maps']),
      './plugins/with-workmanager-r8',
    ],
  };
};
