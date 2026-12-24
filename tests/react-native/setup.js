import { createRequire } from 'node:module';
import { webcrypto } from 'node:crypto';

// Replaces the web APIs of Node.js with the ones of React Native, and leaves out those that it does not have.
// Only the native side is fake: a test answers its requests with a global `handleNativeRequest`.

const WEB_APIS = [
  'AbortController',
  'AbortSignal',
  'Blob',
  'BroadcastChannel',
  'File',
  'FormData',
  'Headers',
  'Request',
  'Response',
  'URL',
  'URLSearchParams',
  'WebSocket',
  'crypto',
  'fetch',
  'navigator',
];
for (const name of WEB_APIS) delete globalThis[name];

globalThis.window = globalThis;
globalThis.__DEV__ = true;
globalThis.IS_REACT_NATIVE_TEST_ENVIRONMENT = true;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const require = createRequire(import.meta.url);
// Node.js tries the extensions in this order, and Metro prefers the file of the platform.
const { '.js': loadJs } = require.extensions;
delete require.extensions['.js'];
Object.assign(require.extensions, { '.ios.js': loadJs, '.js': loadJs });
require('@babel/register')({
  babelrc: false,
  configFile: false,
  cache: false,
  extensions: ['.ios.js', '.js'],
  only: [/node_modules\/(@react-native|react-native)\//],
  presets: ['@react-native/babel-preset'],
});

const blobs = new Map();
let lastRequestId = 0;

const nativeModules = {
  Networking: {
    sendRequest(request, onCreated) {
      lastRequestId += 1;
      const id = lastRequestId;
      onCreated(id);
      const { default: emitter } = require('react-native/Libraries/EventEmitter/RCTDeviceEventEmitter');
      Promise.resolve(globalThis.handleNativeRequest({ ...request, id })).then(
        ({ status = 200, headers = {}, body = '' }) => {
          const blobId = `blob-${id}`;
          blobs.set(blobId, body);
          emitter.emit('didReceiveNetworkResponse', [id, status, headers, request.url]);
          emitter.emit('didReceiveNetworkData', [
            id,
            request.responseType === 'blob' ? { blobId, offset: 0, size: body.length } : body,
          ]);
          emitter.emit('didCompleteNetworkResponse', [id, '', false]);
        },
        (error) => emitter.emit('didCompleteNetworkResponse', [id, error.message, false]),
      );
    },
    abortRequest: (id) => globalThis.handleNativeAbort?.(id),
    clearCookies: () => undefined,
    addListener: () => undefined,
    removeListeners: () => undefined,
  },
  BlobModule: {
    getConstants: () => ({ BLOB_URI_SCHEME: 'blob', BLOB_URI_HOST: null }),
    addNetworkingHandler: () => undefined,
    createFromParts: () => undefined,
    release: () => undefined,
  },
  FileReaderModule: {
    readAsText: async ({ blobId }) => blobs.get(blobId),
  },
};
globalThis.nativeModuleProxy = nativeModules;

require('react-native/Libraries/Core/setUpNavigator');
require('react-native/Libraries/Core/setUpXHR');

// React Native has no `crypto`. The README asks the application for this function.
globalThis.crypto = { getRandomValues: (array) => webcrypto.getRandomValues(array) };
