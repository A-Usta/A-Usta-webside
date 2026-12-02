const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const eas = JSON.parse(fs.readFileSync(path.join(root, 'eas.json'), 'utf8'));
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
const TEST_URL = 'https://xnhxneziasqthkhhntkv.supabase.co';
const TEST_API_URL = 'https://austa-v40-m7-test-api.onrender.com';
const TEST_ANON_KEY = `e30.${Buffer.from(JSON.stringify({ ref: 'xnhxneziasqthkhhntkv', role: 'anon', exp: 4102444800 })).toString('base64url')}.signature`;
const serviceApi = fs.readFileSync(path.join(root, 'src/lib/service-orders.ts'), 'utf8');
const appConfig = fs.readFileSync(path.join(root, 'app.config.js'), 'utf8');

function loadConfig(env) {
  return spawnSync(process.execPath, ['-e', "require('./app.config.js')"], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

test('M6 EAS profiles are TEST-only, create Android APKs and provide iOS simulator and device builds', () => {
  assert.deepEqual(Object.keys(eas.build).sort(), [
    'development',
    'preview',
    'test-android',
    'test-ios-device',
    'test-ios-simulator',
  ]);
  for (const profile of Object.values(eas.build)) {
    assert.equal(profile.environment, 'preview');
    assert.equal(profile.env.EXPO_PUBLIC_APP_ENV, 'test');
    assert.equal(profile.distribution, 'internal');
  }
  assert.equal(eas.build.development.android.buildType, 'apk');
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.equal(eas.build['test-android'].android.buildType, 'apk');
  assert.equal(eas.build.development.ios.simulator, true);
  assert.equal(eas.build['test-ios-simulator'].ios.simulator, true);
  assert.notEqual(eas.build['test-ios-device'].ios?.simulator, true);
  assert.equal(app.owner, 'austa-az');
  assert.equal(app.slug, 'a-usta-mobile-fo0dl5bou9jy0p3h7snjv');
  assert.equal(app.extra.eas.projectId, '1b6dc2f0-e7df-4a1f-bc85-05c6a144101c');
  assert.equal(app.android.package, 'az.austa.mobile');
  assert.equal(app.ios.bundleIdentifier, 'az.austa.mobile');
  assert.equal(app.scheme, 'austa');
  assert.equal('production' in eas.build, false);
  assert.equal(JSON.stringify(eas).includes('SUPABASE_SERVICE_ROLE_KEY'), false);
});

test('TEST app config accepts only the separate Supabase project and rejects the known production API', () => {
  const valid = loadConfig({
    EXPO_PUBLIC_APP_ENV: 'test',
    EAS_BUILD_PLATFORM: 'android',
    EXPO_PUBLIC_SUPABASE_URL: TEST_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
    EXPO_PUBLIC_SERVICE_API_URL: TEST_API_URL,
    GOOGLE_MAPS_ANDROID_API_KEY: 'test-only-map-key-sentinel',
  });
  assert.equal(valid.status, 0, valid.stderr);

  const productionSupabase = loadConfig({
    EXPO_PUBLIC_APP_ENV: 'test',
    EAS_BUILD_PLATFORM: 'android',
    EXPO_PUBLIC_SUPABASE_URL: 'https://yafpnqcoyvoclmxdlxxc.supabase.co',
    EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
    EXPO_PUBLIC_SERVICE_API_URL: TEST_API_URL,
    GOOGLE_MAPS_ANDROID_API_KEY: 'test-only-map-key-sentinel',
  });
  assert.notEqual(productionSupabase.status, 0);
  assert.match(productionSupabase.stderr, /verified A-USTA-TEST Supabase URL/);

  const productionApi = loadConfig({
    EXPO_PUBLIC_APP_ENV: 'test',
    EAS_BUILD_PLATFORM: 'android',
    EXPO_PUBLIC_SUPABASE_URL: TEST_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
    EXPO_PUBLIC_SERVICE_API_URL: 'https://a-usta-webside.onrender.com',
    GOOGLE_MAPS_ANDROID_API_KEY: 'test-only-map-key-sentinel',
  });
  assert.notEqual(productionApi.status, 0);
  assert.match(productionApi.stderr, /verified TEST Render API origin/);

  const unknownTestApi = loadConfig({
    EXPO_PUBLIC_APP_ENV: 'test',
    EAS_BUILD_PLATFORM: 'android',
    EXPO_PUBLIC_SUPABASE_URL: TEST_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
    EXPO_PUBLIC_SERVICE_API_URL: 'https://unverified-test-api.example.invalid',
    GOOGLE_MAPS_ANDROID_API_KEY: 'test-only-map-key-sentinel',
  });
  assert.notEqual(unknownTestApi.status, 0);
  assert.match(unknownTestApi.stderr, /verified TEST Render API origin/);
});

test('TEST Android EAS preview forwards the map key only to the native map plugin without printing it', () => {
  const script = [
    "const config=require('./app.config.js')({config:require('./app.json').expo});",
    "const maps=config.plugins.find(plugin=>Array.isArray(plugin)&&plugin[0]==='react-native-maps');",
    "if(!maps||maps[1]?.androidGoogleMapsApiKey!==process.env.GOOGLE_MAPS_ANDROID_API_KEY||config.extra.googleMapsAndroidConfigured!==true)process.exit(2);",
    "process.stdout.write('config-guard-passed');",
  ].join('');
  const configured = spawnSync(process.execPath, ['-e', script], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      EXPO_PUBLIC_APP_ENV: 'test',
      EAS_BUILD_PLATFORM: 'android',
      EXPO_PUBLIC_SUPABASE_URL: TEST_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
      EXPO_PUBLIC_SERVICE_API_URL: TEST_API_URL,
      GOOGLE_MAPS_ANDROID_API_KEY: 'test-only-map-key-sentinel',
    },
  });
  assert.equal(configured.status, 0, configured.stderr);
  assert.equal(configured.stdout, 'config-guard-passed');
  assert.equal(eas.build['test-android'].environment, 'preview');
  assert.equal(eas.build['test-android'].env.EXPO_PUBLIC_APP_ENV, 'test');

  const missing = spawnSync(process.execPath, ['-e', script], {
    cwd: root, encoding: 'utf8', env: {
      ...process.env, EXPO_PUBLIC_APP_ENV: 'test', EAS_BUILD_PLATFORM: 'android',
      EXPO_PUBLIC_SUPABASE_URL: TEST_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
      EXPO_PUBLIC_SERVICE_API_URL: TEST_API_URL,
    },
  });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /requires GOOGLE_MAPS_ANDROID_API_KEY/);

  const ios = loadConfig({ EXPO_PUBLIC_APP_ENV: 'test', EAS_BUILD_PLATFORM: 'ios',
    EXPO_PUBLIC_SUPABASE_URL: TEST_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
    EXPO_PUBLIC_SERVICE_API_URL: TEST_API_URL });
  assert.equal(ios.status, 0, ios.stderr);

  const preflightMissing = spawnSync(process.execPath, ['./scripts/require-android-maps-key.cjs'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, EXPO_PUBLIC_APP_ENV: 'test' },
  });
  assert.notEqual(preflightMissing.status, 0);
  const preflightConfigured = spawnSync(process.execPath, ['./scripts/require-android-maps-key.cjs'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, EXPO_PUBLIC_APP_ENV: 'test', GOOGLE_MAPS_ANDROID_API_KEY: 'sentinel' },
  });
  assert.equal(preflightConfigured.status, 0, preflightConfigured.stderr);
  assert.doesNotMatch(preflightConfigured.stdout, /sentinel/);

  const production = spawnSync(process.execPath, ['-e', script.replace(
    "if(!maps||maps[1]?.androidGoogleMapsApiKey!==process.env.GOOGLE_MAPS_ANDROID_API_KEY||config.extra.googleMapsAndroidConfigured!==true)process.exit(2);",
    "if((maps&&maps[1]?.androidGoogleMapsApiKey)||config.extra.googleMapsAndroidConfigured!==false)process.exit(2);",
  )], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      EXPO_PUBLIC_APP_ENV: 'production',
      GOOGLE_MAPS_ANDROID_API_KEY: 'must-not-enter-production-config',
    },
  });
  assert.equal(production.status, 0, production.stderr);
  assert.equal(production.stdout, 'config-guard-passed');
});

test('service-orders client allows the verified TEST host only in TEST runtime', () => {
  assert.match(serviceApi, /TEST_SERVICE_API_HOST = 'austa-v40-m7-test-api\.onrender\.com'/);
  assert.match(appConfig, /TEST_SERVICE_API_URL = 'https:\/\/austa-v40-m7-test-api\.onrender\.com'/);

  const output = ts.transpileModule(serviceApi, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(output, { module, exports: module.exports, process: { env: {} }, URL });
  const resolveServiceApiBase = module.exports.resolveServiceApiBase;

  assert.equal(resolveServiceApiBase(TEST_API_URL, 'test'), TEST_API_URL);
  assert.equal(resolveServiceApiBase('https://a-usta-webside.onrender.com', 'production'), 'https://a-usta-webside.onrender.com');
  assert.throws(() => resolveServiceApiBase('https://a-usta-webside.onrender.com', 'test'), /təsdiqlənmiş A-USTA Render hostunda/);
  assert.throws(() => resolveServiceApiBase('https://a-usta-webside-test.onrender.com', 'test'), /təsdiqlənmiş A-USTA Render hostunda/);
  assert.throws(() => resolveServiceApiBase(TEST_API_URL, 'development'), /təsdiqlənmiş A-USTA Render hostunda/);
});

test('Firebase Android SDK config is bound to TEST only and matches the registered app', () => {
  const firebasePath = path.join(root, 'firebase/test/google-services.json');
  const firebase = JSON.parse(fs.readFileSync(firebasePath, 'utf8'));
  assert.equal(firebase.project_info.project_id, 'a-usta-test-push');
  assert.equal(firebase.project_info.project_number, '302848839836');
  assert.equal(firebase.client.length, 1);
  assert.equal(firebase.client[0].client_info.android_client_info.package_name, 'az.austa.mobile');
  assert.ok(firebase.client[0].client_info.mobilesdk_app_id.startsWith('1:302848839836:android:'));
  assert.equal(app.android.package, 'az.austa.mobile');

  const script = [
    "const config=require('./app.config.js')({config:require('./app.json').expo});",
    "process.stdout.write(JSON.stringify(config.android));",
  ].join('');
  const testConfig = spawnSync(process.execPath, ['-e', script], {
    cwd: root, encoding: 'utf8', env: {
      ...process.env, EXPO_PUBLIC_APP_ENV: 'test', EAS_BUILD_PLATFORM: 'ios',
      EXPO_PUBLIC_SUPABASE_URL: TEST_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
      EXPO_PUBLIC_SERVICE_API_URL: TEST_API_URL,
    },
  });
  assert.equal(testConfig.status, 0, testConfig.stderr);
  assert.equal(JSON.parse(testConfig.stdout).googleServicesFile, './firebase/test/google-services.json');

  const productionConfig = spawnSync(process.execPath, ['-e', script], {
    cwd: root, encoding: 'utf8', env: {
      ...process.env, EXPO_PUBLIC_APP_ENV: 'production',
      GOOGLE_MAPS_ANDROID_API_KEY: 'must-not-enter-production-config',
    },
  });
  assert.equal(productionConfig.status, 0, productionConfig.stderr);
  assert.equal('googleServicesFile' in JSON.parse(productionConfig.stdout), false);

  assert.equal(app.scheme, 'austa');
  const notifications = app.plugins.find(item => Array.isArray(item) && item[0] === 'expo-notifications');
  assert.ok(notifications);
  assert.ok(notifications[1].sounds.includes('./assets/austa_order.wav'));
  assert.equal(notifications[1].color, '#FF0000');

  const mobilePush = fs.readFileSync(path.join(root, 'src/lib/push-notifications.ts'), 'utf8');
  const backendPush = fs.readFileSync(path.join(root, '../backend/a-usta56/src/notifications/push-worker.ts'), 'utf8');
  const configuredSounds = notifications[1].sounds.map(sound => path.basename(sound));
  assert.ok(configuredSounds.length > 0);
  for (const sound of configuredSounds) {
    assert.match(sound, /^[a-z][a-z0-9_]*\.wav$/, 'Android raw resource names must use lowercase letters, digits, and underscores');
    assert.equal(fs.existsSync(path.join(root, 'assets', sound)), true);
  }
  assert.match(mobilePush, /const ORDER_SOUND = 'austa_order\.wav'/);
  assert.match(mobilePush, /setNotificationChannelAsync\('new_orders'/);
  assert.match(backendPush, /channelId: 'new_orders', sound: 'austa_order\.wav'/);
  assert.match(backendPush, /sound: channelFor\(job\.event_type\)\.sound/);
});



test('TEST Android Expo prebuild copies the valid order sound and Firebase configuration', { timeout: 180000 }, (t) => {
  const nativeProject = path.join(root, 'android');
  if (fs.existsSync(nativeProject)) {
    t.skip('Native Android project already exists; avoid overwriting a developer checkout.');
    return;
  }

  const expoCli = path.join(root, 'node_modules', 'expo', 'bin', 'cli');
  assert.equal(fs.existsSync(expoCli), true, 'Expo CLI must be installed by the mobile CI job');
  const packageJsonPath = path.join(root, 'package.json');
  const originalPackageJson = fs.readFileSync(packageJsonPath);
  let result;
  try {
    result = spawnSync(process.execPath, [expoCli, 'prebuild', '--platform', 'android', '--no-install'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
      env: {
        ...process.env,
        EXPO_PUBLIC_APP_ENV: 'test',
        EXPO_PUBLIC_SUPABASE_URL: TEST_URL,
        EXPO_PUBLIC_SUPABASE_ANON_KEY: TEST_ANON_KEY,
        EXPO_PUBLIC_SERVICE_API_URL: TEST_API_URL,
        GOOGLE_MAPS_ANDROID_API_KEY: 'ci-native-prebuild-map-key',
        EAS_BUILD_PLATFORM: 'android',
      },
    });
  } finally {
    fs.writeFileSync(packageJsonPath, originalPackageJson);
  }
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const generatedSound = path.join(nativeProject, 'app', 'src', 'main', 'res', 'raw', 'austa_order.wav');
  assert.equal(fs.existsSync(generatedSound), true, 'Expo must generate Android raw/austa_order.wav');
  assert.deepEqual(fs.readFileSync(generatedSound), fs.readFileSync(path.join(root, 'assets', 'austa_order.wav')));
  assert.equal(fs.existsSync(path.join(nativeProject, 'app', 'google-services.json')), true);
  const gradle = fs.readFileSync(path.join(nativeProject, 'app', 'build.gradle'), 'utf8');
  assert.match(gradle, /com\.google\.gms\.google-services/);
  const manifest = fs.readFileSync(path.join(nativeProject, 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android\.intent\.action\.VIEW/);
});
