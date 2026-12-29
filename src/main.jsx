// Initialize debug console log capture before anything else
import './lib/debugConsole.js'

import { render } from 'preact'
import '@aioha/react-ui/dist/build.css'
import './styles/index.css'
import { App } from './app.jsx'
import { createClient, Provider, cacheExchange, subscriptionExchange } from '@urql/preact'
import { pipe, map, mergeMap, fromPromise } from 'wonka'
import { createClient as createWSClient } from 'graphql-ws';
import { print } from 'graphql';
import { HASURA_HTTP, HASURA_WS } from './lib/graphqlEndpoints.js'

// Guard against browsers where adoptedStyleSheets is unsupported or not array-like (e.g., missing Array methods)
if (typeof document !== 'undefined') {
  const sheets = document.adoptedStyleSheets
  if (sheets && typeof sheets.filter !== 'function') {
    // Lightweight polyfill so code using filter/push does not break; operates on a shallow copy
    sheets.filter = (...args) => Array.prototype.filter.apply(Array.from(sheets), args)
    sheets.push = (...args) => Array.prototype.push.apply(sheets, args)
  }
}

// Suppress AbortError console logs from urql/GraphQL operations
if (typeof window !== 'undefined') {
  // Catch unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;

    // Check for abort-related errors in various forms
    const isAbortError =
      (reason && reason.name === 'AbortError') ||
      (reason && reason.code === 20) || // DOMException.ABORT_ERR
      (reason && reason.message && reason.message.includes('aborted'));

    if (isAbortError) {
      console.log('[Suppressed] Abort error caught and suppressed');
      event.preventDefault();
      return false;
    }
  });

  // Also filter console.error to suppress abort errors
  const originalConsoleError = console.error;
  console.error = (...args) => {
    // Check if any argument contains abort-related errors
    const shouldSuppress = args.some(arg => {
      if (arg && typeof arg === 'object') {
        return arg.name === 'AbortError' ||
               arg.code === 20 || // DOMException.ABORT_ERR
               (arg.message && arg.message.includes('aborted'));
      }
      if (typeof arg === 'string') {
        return arg.includes('aborted');
      }
      return false;
    });

    if (!shouldSuppress) {
      originalConsoleError.apply(console, args);
    }
  };
}

import { TransactionProvider } from './transactions/provider';
import DialogHost from './components/ui/DialogHost.jsx';
import { ChainHeadProvider, useChainHead } from './components/terminal/providers/ChainHeadProvider.jsx';
import { applyAccent, getSavedAccent } from './lib/theme.js';
import { NetworkTypeProvider } from './components/terminal/providers/NetworkTypeProvider.jsx';
import { BackgroundEffectsProvider } from './components/backgrounds/BackgroundEffectsProvider.jsx';
import { MaintenanceOverlay } from './components/MaintenanceOverlay.jsx';
import { BLOCKISSUE_MESSAGE, MAINTENANCE_MESSAGE, MAINTENANCE_MODE } from './lib/maintenanceConfig.js';

applyAccent(getSavedAccent())

function StatusOverlay() {
  const { isStale } = useChainHead()
  if (MAINTENANCE_MODE) return <MaintenanceOverlay message={MAINTENANCE_MESSAGE} />
  if (isStale) return <MaintenanceOverlay message={BLOCKISSUE_MESSAGE} />
  return null
}

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const shouldRetryConnection = (eventOrErr) => {
  if (!eventOrErr) return true;
  if (typeof eventOrErr === 'object' && 'code' in eventOrErr) {
    const code = eventOrErr.code;
    if (typeof code === 'number' && code >= 4400 && code < 4500) {
      return false;
    }
  }
  return true;
};

const createWsClientInstance = () => {
  const client = createWSClient({
    url: HASURA_WS,
    connectionParams: {
      headers: {
        'x-hasura-role': 'public',
      },
    },
    lazy: false,
    retryAttempts: Infinity,
    shouldRetry: shouldRetryConnection,
    retryWait: async (attempt) => {
      const cappedAttempt = Math.min(attempt, 5);
      const backoff = 1000 * 2 ** cappedAttempt;
      const jitter = Math.random() * 300;
      await wait(Math.min(backoff + jitter, 10000));
    },
    on: {
      connected: () => console.log('[WebSocket] Connected to Hasura'),
      connecting: () => console.log('[WebSocket] Connecting to Hasura...'),
      closed: (event) => console.log('[WebSocket] Connection closed:', event),
      error: (error) => console.error('[WebSocket] Error:', error),
    },
  });
  return client;
};

const wsClient = typeof window !== 'undefined' ? createWsClientInstance() : null;

// Custom fetch exchange that suppresses abort errors
const customFetchExchange = ({ forward }) => ops$ => {
  return pipe(
    ops$,
    mergeMap(operation => {
      const { url, fetchOptions } = operation.context;
      const body = JSON.stringify({
        query: typeof operation.query === 'string' ? operation.query : print(operation.query),
        variables: operation.variables,
      });

      return pipe(
        fromPromise(
          fetch(url || HASURA_HTTP, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-hasura-role': 'public' },
            body,
            ...fetchOptions,
          })
            .then(response => response.json())
            .then(result => ({
              operation,
              data: result.data,
              error: result.errors ? new Error(result.errors[0].message) : undefined,
            }))
            .catch(error => {
              // Silently handle abort errors
              if (error.name === 'AbortError' || error.code === 20 || (error.message && error.message.includes('aborted'))) {
                return { operation, data: undefined, error: undefined };
              }
              return { operation, data: undefined, error };
            })
        ),
        map(result => result)
      );
    })
  );
};

const client = createClient({
  url: HASURA_HTTP,
  exchanges: [
    cacheExchange,
    subscriptionExchange({
      forwardSubscription(operation) {
        return {
          subscribe: (sink) => {
            if (!wsClient) {
              console.error('[SubscriptionExchange] No WebSocket client available');
              return { unsubscribe: () => {} };
            }
            const dispose = wsClient.subscribe(operation, {
              next: (data) => {
                sink.next(data);
              },
              error: (error) => {
                console.error('[SubscriptionExchange] Error for', operation.key, ':', error);
                sink.error(error);
              },
              complete: () => {
                sink.complete();
              },
            });
            return { unsubscribe: dispose };
          },
        };
      },
    }),
    customFetchExchange,
  ],
  fetchOptions: () => ({
    headers: {
      'Content-Type': 'application/json',
      'x-hasura-role': 'public'
    },
  }),
  preferGetMethod: false, 
});


render(
  <NetworkTypeProvider>
    <ChainHeadProvider>
      <BackgroundEffectsProvider>
        <Provider value={client}>
          <TransactionProvider>
            <App />
          </TransactionProvider>
        </Provider>
        <StatusOverlay />
        <DialogHost />
      </BackgroundEffectsProvider>
    </ChainHeadProvider>
  </NetworkTypeProvider>,
  document.getElementById('app'),
)
