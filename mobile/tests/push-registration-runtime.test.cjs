const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const sourcePath = path.resolve(__dirname, '../src/lib/push-notifications.ts');

function loadPushModule({ permissionGranted = true, nativeToken, nativeError, expoError, emitTokenOnNativeFetch = false, rpc } = {}) {
  const deviceId = '11111111-2222-4333-8444-555555555555';
  const secrets = { native: 'native-secret-token', expo: 'ExponentPushToken[secret-device-token]' };
  const diagnostics = [];
  const secureStore = new Map();
  const channels = [];
  const expoOptions = [];
  let rpcCalls = 0;
  let lastRpcArgs;
  let nativeCalls = 0;
  let permissionCalls = 0;
  let sessionCalls = 0;
  let authListener;
  let tokenListener;
  const reactNative = {
    Platform: { OS: 'android' },
    AppState: { addEventListener: (_event, listener) => { reactNative.appStateListener = listener; return { remove() {} }; } },
  };
  const notifications = {
    AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
    AndroidNotificationVisibility: { PRIVATE: 0 },
    IosAuthorizationStatus: { PROVISIONAL: 3 },
    setNotificationHandler() {},
    setNotificationChannelAsync: async (id) => { channels.push(id); },
    getPermissionsAsync: async () => { permissionCalls += 1; return { granted: permissionGranted }; },
    requestPermissionsAsync: async () => ({ granted: permissionGranted }),
    getDevicePushTokenAsync: async () => {
      nativeCalls += 1;
      if (nativeError) throw nativeError;
      const value = nativeToken || { type: 'android', data: secrets.native };
      if (emitTokenOnNativeFetch && tokenListener) tokenListener(value);
      return value;
    },
    getExpoPushTokenAsync: async (options) => { expoOptions.push(options); if (expoError) throw expoError; return { data: secrets.expo }; },
    addPushTokenListener: (listener) => { tokenListener = listener; return { remove() { tokenListener = undefined; } }; },
  };
  const mocks = {
    'react-native': reactNative,
    'expo-notifications': notifications,
    'expo-constants': { easConfig: { projectId: '1b6dc2f0-e7df-4a1f-bc85-05c6a144101c' } },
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

  const client = {
    auth: {
      getSession: async () => { sessionCalls += 1; return { data: { session: { user: { id: 'user-test-1' } } }, error: null }; },
      onAuthStateChange: (listener) => { authListener = listener; return { data: { subscription: { unsubscribe() { authListener = undefined; } } } }; },
    },
    rpc: async (...args) => {
      rpcCalls += 1;
      lastRpcArgs = args;
      return rpc ? rpc(...args, rpcCalls) : { data: 'registered-row', error: null };
    },
  };

  return {
    push: loaded.exports,
    diagnostics,
    channels,
    expoOptions,
    secureStore,
    secrets,
    reactNative,
    notifyToken: (value) => tokenListener?.(value),
    emitAuth: (event, session = { user: { id: 'user-test-1' } }) => authListener?.(event, session),
    getRpcCalls: () => rpcCalls,
    getLastRpcArgs: () => lastRpcArgs,
    getNativeCalls: () => nativeCalls,
    getPermissionCalls: () => permissionCalls,
    getSessionCalls: () => sessionCalls,
    client,
    captureDiagnostics() {
      const original = console.info;
      console.info = (line) => diagnostics.push(String(line));
      return () => { console.info = original; };
    },
  };
}

test('Android native token contract uses type android and passes the same token to Expo and RPC', async () => {
  const previousEnv = process.env.EXPO_PUBLIC_APP_ENV;
  process.env.EXPO_PUBLIC_APP_ENV = 'test';
  const context = loadPushModule();
  const restoreLog = context.captureDiagnostics();
  try {
    const result = await context.push.registerPushDevice(context.client);
    assert.equal(result.enabled, true);
    assert.equal(context.getNativeCalls(), 1);
    assert.equal(context.getRpcCalls(), 1);
    assert.equal(context.channels.length, 4);
    assert.equal(context.secureStore.get('austa-push-device-id-v1'), '11111111-2222-4333-8444-555555555555');
    assert.equal(context.expoOptions[0].devicePushToken.type, 'android');
    assert.equal(context.expoOptions[0].devicePushToken.data, context.secrets.native);
    assert.deepEqual(context.getLastRpcArgs(), ['austa_register_push_device', {
      p_token: context.secrets.expo,
      p_platform: 'android',
      p_device_id: '11111111-2222-4333-8444-555555555555',
    }]);
    assert.deepEqual(context.diagnostics.map(line => JSON.parse(line).stage), [
      'PUSH_PERMISSION_GRANTED', 'FCM_TOKEN_SUCCESS', 'EXPO_TOKEN_SUCCESS', 'PUSH_DEVICE_REGISTER_SUCCESS',
    ]);
    const output = context.diagnostics.join('\n');
    assert.equal(output.includes(context.secrets.native), false);
    assert.equal(output.includes(context.secrets.expo), false);
  } finally {
    restoreLog();
    if (previousEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
    else process.env.EXPO_PUBLIC_APP_ENV = previousEnv;
  }
});

test('native token type mismatch, empty data, and native API exceptions have distinct safe failures', async () => {
  const mismatch = loadPushModule({ nativeToken: { type: 'fcm', data: 'native-secret-token' } });
  assert.equal((await mismatch.push.registerPushDevice(mismatch.client)).reason, 'device_push_token_type_mismatch');
  assert.equal(mismatch.expoOptions.length, 0);
  assert.equal(mismatch.getRpcCalls(), 0);

  const empty = loadPushModule({ nativeToken: { type: 'android', data: '   ' } });
  assert.equal((await empty.push.registerPushDevice(empty.client)).reason, 'device_push_token_empty');
  assert.equal(empty.getRpcCalls(), 0);

  const previousEnv = process.env.EXPO_PUBLIC_APP_ENV;
  process.env.EXPO_PUBLIC_APP_ENV = 'test';
  const nativeFailure = loadPushModule({ nativeError: Object.assign(new Error('sensitive native detail'), { code: 'E_REGISTRATION_FAILED' }) });
  const restoreLog = nativeFailure.captureDiagnostics();
  try {
    assert.equal((await nativeFailure.push.registerPushDevice(nativeFailure.client)).reason, 'device_push_token_api_error');
    const output = nativeFailure.diagnostics.join('\n');
    assert.match(output, /E_REGISTRATION_FAILED/);
    assert.doesNotMatch(output, /sensitive native detail|native-secret-token/);
  } finally {
    restoreLog();
    if (previousEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
    else process.env.EXPO_PUBLIC_APP_ENV = previousEnv;
  }

  const expoPreviousEnv = process.env.EXPO_PUBLIC_APP_ENV;
  process.env.EXPO_PUBLIC_APP_ENV = 'test';
  const expoFailure = loadPushModule({ expoError: Object.assign(new Error('sensitive Expo response'), { code: 'ERR_NOTIFICATIONS_NO_EXPERIENCE_ID' }) });
  const expoRestoreLog = expoFailure.captureDiagnostics();
  try {
    assert.equal((await expoFailure.push.registerPushDevice(expoFailure.client)).reason, 'expo_token_failed');
    const output = expoFailure.diagnostics.join('\n');
    assert.match(output, /ERR_NOTIFICATIONS_NO_EXPERIENCE_ID/);
    assert.doesNotMatch(output, /sensitive Expo response/);
  } finally {
    expoRestoreLog();
    if (expoPreviousEnv === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
    else process.env.EXPO_PUBLIC_APP_ENV = expoPreviousEnv;
  }
});

test('token listener reentrancy and auth event storms are debounced without fetching native token again', async () => {
  const context = loadPushModule({ emitTokenOnNativeFetch: true });
  const stop = context.push.startPushRegistrationLifecycle(context.client);
  context.emitAuth('SIGNED_IN');
  for (let index = 0; index < 40; index += 1) {
    context.emitAuth('TOKEN_REFRESHED');
    context.emitAuth('USER_UPDATED');
    context.emitAuth('SIGNED_IN');
  }
  await new Promise(resolve => setTimeout(resolve, 600));
  assert.equal(context.getNativeCalls(), 1);
  assert.equal(context.getRpcCalls(), 1);
  assert.equal(context.getPermissionCalls(), 1);
  stop();
});

test('successful registration is cached, token rotation registers the replacement, and logout clears cache', async () => {
  const context = loadPushModule();
  const stop = context.push.startPushRegistrationLifecycle(context.client);
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.equal(context.getRpcCalls(), 1);
  assert.equal(context.getNativeCalls(), 1);

  await context.push.registerPushDevice(context.client);
  assert.equal(context.getRpcCalls(), 1, 'same token should not repeat RPC');
  assert.equal(context.getNativeCalls(), 1, 'successful cache avoids another native token request');

  context.notifyToken({ type: 'android', data: 'rotated-native-token' });
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.equal(context.getRpcCalls(), 2);
  assert.equal(context.getNativeCalls(), 1, 'listener token is passed through; native API is not re-entered');
  assert.equal(context.expoOptions.at(-1).devicePushToken.data, 'rotated-native-token');

  context.emitAuth('SIGNED_OUT', null);
  context.emitAuth('SIGNED_IN');
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.equal(context.getRpcCalls(), 3, 'login after logout performs a fresh owner registration');
  stop();
});

test('cooldown suppresses event retries and registration attempt count is capped', async () => {
  const context = loadPushModule({ permissionGranted: false });
  const originalNow = Date.now;
  let clock = 1_000_000;
  Date.now = () => clock;
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = await context.push.registerPushDevice(context.client);
      assert.equal(result.reason, 'permission_denied');
      const permissionCalls = context.getPermissionCalls();
      const stormResult = await context.push.registerPushDevice(context.client);
      assert.equal(stormResult.reason, attempt === 4 ? 'retry_limit_reached' : 'permission_denied');
      assert.equal(context.getPermissionCalls(), permissionCalls, 'same-stage retry is cooled down');
      clock += 60_000;
    }
    assert.equal((await context.push.registerPushDevice(context.client)).reason, 'retry_limit_reached');
    assert.equal(context.getPermissionCalls(), 5);
    assert.equal(context.getRpcCalls(), 0);
  } finally {
    Date.now = originalNow;
  }
});

test('transient Supabase errors retry at most three times and never log raw messages', async () => {
  let observedAttempts = 0;
  const context = loadPushModule({ rpc: async (_name, _args, attempt) => {
    observedAttempts = attempt;
    return attempt < 3 ? { data: null, error: { message: 'Network request failed' } } : { data: 'registered-row', error: null };
  } });
  const restoreLog = context.captureDiagnostics();
  try {
    const result = await context.push.registerPushDevice(context.client);
    assert.equal(result.enabled, true);
    assert.equal(observedAttempts, 3);
    assert.equal(context.getRpcCalls(), 3);
    assert.equal(context.diagnostics.join('\n').includes('Network request failed'), false);
  } finally {
    restoreLog();
  }
});
