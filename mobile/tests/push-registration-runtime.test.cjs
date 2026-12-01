const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const sourcePath = path.resolve(__dirname, '../src/lib/push-notifications.ts');

function loadPushModule({ permissionGranted = true, rpc } = {}) {
  const deviceId = '11111111-2222-4333-8444-555555555555';
  const secrets = { native: 'native-secret-token', expo: 'ExponentPushToken[secret-device-token]' };
  const diagnostics = [];
  const secureStore = new Map();
  const channels = [];
  let rpcCalls = 0;
  const reactNative = {
    Platform: { OS: 'android' },
    AppState: { addEventListener: () => ({ remove() {} }) },
  };
  const notifications = {
    AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
    AndroidNotificationVisibility: { PRIVATE: 0 },
    IosAuthorizationStatus: { PROVISIONAL: 3 },
    setNotificationHandler() {},
    setNotificationChannelAsync: async (id) => { channels.push(id); },
    getPermissionsAsync: async () => ({ granted: permissionGranted }),
    requestPermissionsAsync: async () => ({ granted: permissionGranted }),
    getDevicePushTokenAsync: async () => ({ type: 'fcm', data: secrets.native }),
    getExpoPushTokenAsync: async () => ({ data: secrets.expo }),
    addPushTokenListener: () => ({ remove() {} }),
  };
  const mocks = {
    'react-native': reactNative,
    'expo-notifications': notifications,
    'expo-constants': { expoConfig: { extra: { eas: { projectId: '1b6dc2f0-e7df-4a1f-bc85-05c6a144101c' } } } },
    'expo-secure-store': {
      getItemAsync: async (key) => secureStore.get(key) || null,
      setItemAsync: async (key, value) => secureStore.set(key, value),
    },
    'expo-crypto': { randomUUID: () => deviceId },
  };
  const compiled = ts.transpileModule(fs.readFileSync(sourcePath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const loaded = new Module(sourcePath, module);
  loaded.filename = sourcePath;
  loaded.paths = Module._nodeModulePaths(path.dirname(sourcePath));
  const originalRequire = loaded.require.bind(loaded);
  loaded.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : originalRequire(id);
  loaded._compile(compiled, sourcePath);

  return {
    push: loaded.exports,
    diagnostics,
    channels,
    secureStore,
    secrets,
    getRpcCalls: () => rpcCalls,
    client: {
      rpc: async (...args) => {
        rpcCalls += 1;
        return rpc ? rpc(...args, rpcCalls) : { data: 'registered-row', error: null };
      },
    },
    captureDiagnostics() {
      const original = console.info;
      console.info = (line) => diagnostics.push(String(line));
      return () => { console.info = original; };
    },
  };
}

test('push registration obtains FCM and Expo tokens, uses secure persistent device ID and redacts diagnostics', async () => {
  const previousEnv = process.env.EXPO_PUBLIC_APP_ENV;
  process.env.EXPO_PUBLIC_APP_ENV = 'test';
  const testContext = loadPushModule();
  const restoreLog = testContext.captureDiagnostics();
  try {
    const result = await testContext.push.registerPushDevice(testContext.client);
    assert.equal(result.enabled, true);
    assert.equal(testContext.getRpcCalls(), 1);
    assert.equal(testContext.channels.length, 4);
    assert.equal(testContext.secureStore.get('austa-push-device-id-v1'), '11111111-2222-4333-8444-555555555555');
    assert.deepEqual(testContext.diagnostics.map(line => JSON.parse(line).stage), [
      'PUSH_PERMISSION_GRANTED', 'FCM_TOKEN_SUCCESS', 'EXPO_TOKEN_SUCCESS', 'PUSH_DEVICE_REGISTER_SUCCESS',
    ]);
    const output = testContext.diagnostics.join('\n');
    assert.equal(output.includes(testContext.secrets.native), false);
    assert.equal(output.includes(testContext.secrets.expo), false);
    assert.equal(output.includes(result.deviceId), false);
  } finally {
    restoreLog();
    if (previousEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
    else process.env.EXPO_PUBLIC_APP_ENV = previousEnv;
  }
});

test('denied permission and transient registry errors remain safe and bounded', async () => {
  const denied = loadPushModule({ permissionGranted: false });
  const deniedResult = await denied.push.registerPushDevice(denied.client);
  assert.equal(deniedResult.reason, 'permission_denied');
  assert.equal(denied.getRpcCalls(), 0);

  let previousEnv = process.env.EXPO_PUBLIC_APP_ENV;
  process.env.EXPO_PUBLIC_APP_ENV = 'test';
  let observedAttempts = 0;
  const retry = loadPushModule({ rpc: async (_name, _args, attempt) => {
    observedAttempts = attempt;
    return attempt === 1 ? { data: null, error: { message: 'Network request failed' } } : { data: 'registered-row', error: null };
  } });
  const restoreLog = retry.captureDiagnostics();
  try {
    const result = await retry.push.registerPushDevice(retry.client);
    assert.equal(result.enabled, true);
    assert.equal(observedAttempts, 2);
    assert.equal(retry.getRpcCalls(), 2);
    const output = retry.diagnostics.join('\n');
    assert.match(output, /PUSH_DEVICE_REGISTER_SUCCESS/);
    assert.equal(output.includes('Network request failed'), false);
  } finally {
    restoreLog();
    if (previousEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
    else process.env.EXPO_PUBLIC_APP_ENV = previousEnv;
  }
});
