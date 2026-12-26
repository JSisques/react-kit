# @jsisques/react-kit

[![ci](https://github.com/JSisques/react-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/JSisques/react-kit/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/JSisques/react-kit)](LICENSE)

React hooks and providers for the parts every application repeats: HTTP errors, queries, session, forms, lists. It complements [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit): ddd-kit defines the contracts without a framework, and this kit connects them to React.

> **Status:** `0.x`. A minor release can break the API, and the [changelog](CHANGELOG.md) says when. The [roadmap](ROADMAP.md) lists what comes next.

## Which kit does a piece belong to?

| The piece | Goes in |
|---|---|
| Works without a framework: a contract, a base class, a pure function | `ddd-kit` |
| Needs a React hook, context or provider | `react-kit` |
| Connects ddd-kit to the browser or to a library that React applications share (TanStack Query, react-hook-form...) | `react-kit`, in its own subpath |
| Buttons, tables, styles | [`ui-kit`](https://github.com/JSisques/ui-kit) |
| Knows about one product | The application |

## How an application uses it

A component calls a hook, and the hook calls the api through a function of its context ([ADR-0019](docs/decisions/0019-hooks-call-the-api-without-use-cases.md)). There are no use cases: the business rules live in the api. The examples of [`/composition`](#composition), [`/query`](#query) and [`/forms`](#forms) follow one operation from start to end.

Each kind of state has one owner:

| State | Owner |
|---|---|
| Data of the server | TanStack Query, never copied to a store |
| Shared client state: session, preferences, interface | zustand |
| Filters, sorts and page of a list | The URL, or the screen in React Native |
| Forms | react-hook-form |
| The HTTP client and the logger | A React context |

## Modules

Each module is a subpath, so an application installs only the libraries of the modules it imports.

| Subpath | What it does | Release |
|---|---|---|
| `/http` | One `fetch` client for REST and GraphQL that turns failures into `ProblemDetailsError` | `0.1.0` |
| `/composition` | Gives the hooks the HTTP client and the logger through a typed context | `0.1.0` |
| `/query` | Query keys, retry policy, typed errors and pagination for TanStack Query | `0.1.0` |
| `/session` | Keeps the session in a zustand store, refreshes the access token and signs out | `0.1.0` |
| `/errors` | Error boundary that writes to the `ILogger` port | `0.1.0` |
| `/forms` | Shows the field errors of the server in react-hook-form | `0.1.0` |
| `/list-state` | Keeps the filters, sorts and page of a list in the URL as a `Criteria` | `0.1.0` |
| `/axios` | Turns the failures of an axios instance into `ProblemDetailsError` | `0.2.0` |
| `/apollo` | Turns the failures of Apollo Client into `ProblemDetailsError` | `0.2.0` |
| `/i18n` | Translates the errors by their `code` with i18next, with texts in Spanish and English | `0.2.0` |
| `/theme` | Follows the light or dark theme of the system, or the one that the user chooses. Only for the browser | `0.3.0` |
| `/trpc` | A tRPC client whose failures are a `ProblemDetailsError` | `0.3.0` |

### `/http`

```ts
import { createHttpClient } from '@jsisques/react-kit/http';

const api = createHttpClient({
  baseUrl: 'https://api.example.com',
  headers: () => ({ Authorization: `Bearer ${getAccessToken()}` }),
});

const order = await api.get<Order>('/orders/1', { signal });
await api.post<void>('/orders', { body: newOrder, idempotencyKey });

const { orders } = await api.graphql<{ orders: Order[] }>('query Orders($status: String) { orders(status: $status) { id } }', {
  variables: { status: 'open' },
});
```

Every request carries an `x-correlation-id`. The type of the response is trusted, not validated.

| What happens | What the call does |
|---|---|
| The server answers with an error, or GraphQL answers 200 with `errors` | Rejects with the `ProblemDetailsError` of the response |
| The response is not JSON | Rejects with a `ProblemDetailsError` with code `UNKNOWN_ERROR` |
| No response arrives | Rejects with a `ProblemDetailsError` with status 0 and code `NETWORK_ERROR_CODE` |
| The `signal` cancels the request | Rejects with the reason of the signal, an `AbortError` by default |
| The response has no body | Returns `undefined` |

| Option | What it does |
|---|---|
| `baseUrl` | Goes before every path, without a trailing slash |
| `graphqlPath` | Path of the GraphQL endpoint, `/graphql` by default |
| `credentials` | Whether cookies are sent and stored, as in `fetch`. `same-origin` by default |
| `headers` | Returns the headers to add to each request. It can be async |
| `onUnauthorized` | Runs after a 401. If it returns `true`, the request is repeated once with new `headers`. Sign in and refresh with a client that does not set it, or their own 401 would call it |

### `/axios` and `/apollo`

For an application that uses axios or Apollo instead of `/http`. Their failures become the same `ProblemDetailsError`, so `/query`, `/forms`, `/errors` and `/session` work as with `/http`.

Install `axios` 1.12.2 or later.

```ts
import { addProblemDetails } from '@jsisques/react-kit/axios';
import axios from 'axios';

const api = axios.create({ baseURL: 'https://api.example.com' });

api.interceptors.request.use((config) => {
  const { accessToken } = session.store.getState();
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
  return config;
});
addProblemDetails(api, { onUnauthorized: session.refresh }); // after the other request and response interceptors
```

Install `@apollo/client` 4 or later, with `graphql`, and `rxjs` 7.5.5 or later.

```ts
import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client';
import { SetContextLink } from '@apollo/client/link/context';
import { createProblemDetailsLink } from '@jsisques/react-kit/apollo';

const authLink = new SetContextLink(({ headers }) => {
  const { accessToken } = session.store.getState();
  return { headers: accessToken ? { ...headers, authorization: `Bearer ${accessToken}` } : headers };
});

const apollo = new ApolloClient({
  // Before `authLink`, so a repeated operation reads the new token
  link: ApolloLink.from([
    createProblemDetailsLink({ onUnauthorized: session.refresh }),
    authLink,
    new HttpLink({ uri: 'https://api.example.com/graphql' }),
  ]),
  // TanStack Query is the only cache
  cache: new InMemoryCache(),
  defaultOptions: { query: { fetchPolicy: 'no-cache' }, mutate: { fetchPolicy: 'no-cache' } },
});

// The `queryFn` of a query, with its `signal`
const { data } = await apollo.query({ query: ORDERS, context: { fetchOptions: { signal } } });
```

- `onUnauthorized` works as in `/http`: when it returns `true`, the request is repeated once. Without it, the 401 rejects.
- The requests of the session `port` need a client without `onUnauthorized`, as in `/http`.
- A request without a response, a response that is not problem details and a cancelled request reject as in `/http`. The exception is axios, which gives as text a 200 that is not JSON.
- With axios, an interceptor can change plain objects and arrays of `data` and `params` in place. For any other value, such as a `FormData`, a `Map` or an instance of a class, it has to assign a new one: a change in the same object would be applied again on the repeated request.
- With Apollo, call `client.query` and `client.mutate` from TanStack Query, not the hooks of Apollo. Any error of the response rejects, even with partial data; keep the `errorPolicy` that Apollo has by default.
- The adapters do not add `x-correlation-id` or `idempotency-key`.

### `/trpc`

For an application that calls its api with tRPC. It is a client, not a link ([ADR-0021](docs/decisions/0021-trpc-gets-a-client-not-a-link.md)): use `createProblemDetailsClient` instead of `createTRPCClient`. Its queries and mutations reject with the same `ProblemDetailsError` as `/http`.

Install `@trpc/client` and `@trpc/server` 11.22.1 or later. This module needs `@jsisques/ddd-kit` 0.8 or later.

```ts
import { createProblemDetailsClient, httpLinkOptions } from '@jsisques/react-kit/trpc';
import { httpBatchLink } from '@trpc/client';
import type { AppRouter } from './router'; // the type of the router of the backend

export const client = createProblemDetailsClient<AppRouter>({
  links: [
    httpBatchLink(
      httpLinkOptions({
        url: 'https://api.example.com/trpc',
        headers: (): Record<string, string> => {
          const { accessToken } = session.store.getState();
          return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
        },
      }),
    ),
  ],
  onUnauthorized: session.refresh,
});

const order = await client.order.query({ id: '1' }, { signal });
```

The backend formats its errors with ddd-kit. Without this, the `code` of every error is `UNKNOWN_ERROR`, with the right `status`:

```ts
import { ErrorStatusRegistry } from '@jsisques/ddd-kit/transport';
import { trpcErrorFormatter } from '@jsisques/ddd-kit/trpc';
import { initTRPC } from '@trpc/server';

const t = initTRPC.create({ errorFormatter: trpcErrorFormatter(new ErrorStatusRegistry()) });
```

For TanStack Query, use [`@trpc/tanstack-react-query`](https://trpc.io/docs/client/tanstack-react-query/setup). The kit does not wrap it. Its version 11.37 needs `@tanstack/react-query` 5.106 or later.

```tsx
import { createQueryClient, usePaginatedQuery } from '@jsisques/react-kit/query';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';

const queryClient = createQueryClient();
export const trpc = createTRPCOptionsProxy<AppRouter>({ client, queryClient });

function useOrderList(page: number) {
  return usePaginatedQuery(trpc.orders.queryOptions({ page })); // `data` and `error` are typed
}
```

- `httpLinkOptions` goes around the options of `httpLink`, `httpBatchLink` or `httpBatchStreamLink`. Each request sends `x-correlation-id`, which a repeated call keeps and the calls of a batch share. A request without a response, and a response that is not of tRPC, reject as in `/http`. Without it there is no id and those two failures are not converted. The errors of tRPC still are.
- `onUnauthorized` is called once per HTTP response, so once for a batch. When it returns `true`, each call that failed with 401 is repeated once. The other calls of the batch are not.
- The requests of the session `port` need a client without `onUnauthorized`, as in `/http`.
- A cancelled call rejects with the reason of its `signal`. In a batch, tRPC aborts the request only when all its calls are cancelled. Until the response arrives, a cancelled call waits, and if it succeeds, it gets its data.
- An error that `headers` or `onUnauthorized` throw reaches the caller unchanged.
- `createQueryClient` repeats a query as with REST.
- `usePaginatedQuery` keeps the previous page whenever only the input changes. If the input has the tenant, the page of another tenant shows while the new one loads.
- `useQuery(...).error` keeps the type of tRPC, `TRPCClientErrorLike`, but the value is a `ProblemDetailsError`. `error instanceof ProblemDetailsError` narrows it. `setServerErrors`, `translateError` and `translateIssues` accept it as it is.
- A subscription gives its errors to `onError` and `onConnectionStateChange` as `ProblemDetailsError`, and the kit does not repeat it. `httpSubscriptionLink` and `wsLink` do not take `httpLinkOptions`, so they send no correlation id.
- An error inside a value that is still streaming, such as an async iterable in a result of `httpBatchStreamLink`, stays a `TRPCClientError`.
- The kit adds no `idempotency-key`.

### `/composition`

```tsx
import type { ILogger } from '@jsisques/ddd-kit/application';
import { createComposition } from '@jsisques/react-kit/composition';
import type { IHttpClient } from '@jsisques/react-kit/http';

interface Dependencies {
  http: IHttpClient;
  logger: ILogger;
}

export const [DependenciesProvider, useDependencies] = createComposition<Dependencies>('App');

// Where the application starts, outside any component. `api` is the client of `/http`
const dependencies = { http: api, logger };

<DependenciesProvider value={dependencies}>
  <App />
</DependenciesProvider>;

// In a hook
const { http } = useDependencies();
```

Call `createComposition` once for the application, or once per bounded context. The hook throws outside its provider, with the name in the message.

A test or a story replaces one dependency and keeps the others:

```tsx
<DependenciesProvider value={{ ...dependencies, http: fakeHttp }}>
```

### `/query`

Install `@tanstack/react-query` 5.55 or later.

The functions of the api receive the client, so they do not need React:

```ts
import type { Criteria } from '@jsisques/ddd-kit/domain';
import { criteriaToQueryString, type IPageData } from '@jsisques/ddd-kit/presentation';
import type { IHttpClient } from '@jsisques/react-kit/http';

export function listOrders(http: IHttpClient, criteria: Criteria, signal: AbortSignal) {
  return http.get<IPageData<Order>>(`/orders?${criteriaToQueryString(criteria)}`, { signal });
}

export function placeOrder(http: IHttpClient, order: NewOrder) {
  return http.post<void>('/orders', { body: order });
}
```

The hooks call them:

```tsx
import type { Criteria } from '@jsisques/ddd-kit/domain';
import { createQueryClient, createQueryKeys, usePaginatedQuery } from '@jsisques/react-kit/query';
import { useMutation } from '@tanstack/react-query';

const queryClient = createQueryClient(); // for the QueryClientProvider of TanStack Query

const orderKeys = createQueryKeys('orders');

function useOrderList(criteria: Criteria) {
  const { http } = useDependencies(); // the hook of `/composition`
  return usePaginatedQuery({
    queryKey: orderKeys.list(criteria),
    queryFn: ({ signal }) => listOrders(http, criteria, signal),
  });
}

function usePlaceOrder() {
  const { http } = useDependencies();
  return useMutation({
    mutationFn: (order: NewOrder) => placeOrder(http, order),
    meta: { invalidates: [orderKeys.all] },
  });
}
```

| Piece | What it does |
|---|---|
| `createQueryClient` | Takes the options of `QueryClient`, which win over the defaults of the kit. It repeats a query up to three times when no response arrives or on a 5xx, never on a 4xx. After a mutation succeeds, it invalidates the keys in `meta.invalidates` |
| `createQueryKeys` | Gives `all`, `list(params)` and `detail(id)`. A second argument, such as `createQueryKeys('orders', tenantId)`, goes in every key |
| `usePaginatedQuery` | Returns the page with `totalPages`, `hasPrevious` and `hasNext`, and keeps the previous page while the next one loads. It does not keep it when the scope changes |

Importing `/query` types the error of every query and mutation as `ProblemDetailsError`.

### `/session`

Install `zustand` 5 or later, and `@tanstack/react-query`.

```tsx
import { createHttpClient } from '@jsisques/react-kit/http';
import { createSession, type ISessionTokens } from '@jsisques/react-kit/session';
import { useStore } from 'zustand';

// Its own client: without `onUnauthorized`, and with cookies because the API is on another origin
const auth = createHttpClient({ baseUrl: 'https://api.example.com', credentials: 'include' });

const timeLimit = () => AbortSignal.timeout(10_000);

export const session = createSession({
  queryClient,
  port: {
    signIn: (credentials: Credentials) => auth.post<ISessionTokens>('/auth/sign-in', { body: credentials, signal: timeLimit() }),
    refresh: () => auth.post<ISessionTokens>('/auth/refresh', { signal: timeLimit() }),
    signOut: () => auth.post<void>('/auth/sign-out', { signal: timeLimit() }),
  },
});

export const api = createHttpClient({
  baseUrl: 'https://api.example.com',
  headers: (): Record<string, string> => {
    const { accessToken } = session.store.getState();
    return accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  },
  onUnauthorized: session.refresh,
});

// Where the application starts, outside any component
session.refresh().catch(showConnectionError); // call it again to retry

function App() {
  const status = useStore(session.store, (state) => state.status);
  if (status === 'restoring') return <Splash />;
  return status === 'signed-in' ? <Home /> : <SignIn />;
}
```

| Piece | What it does |
|---|---|
| `store` | The zustand store, read only. Its state has the `status` (`restoring`, `signed-in` or `signed-out`) and the `accessToken`, which is `null` unless signed in |
| `refresh` | Restores the session at the start and renews the access token after a 401. Several calls at the same time send one request |
| `signIn` | Opens a session. It rejects with the error of the port. A session that was open in this tab closes before the request |
| `signOut` | Closes the session and then tells the server. If the server fails, it rejects: the session is closed here, but loading the page could restore it |

| What happens | What the session does |
|---|---|
| The server rejects the refresh with a 4xx | Closes in every tab |
| The refresh gets no response or a 5xx | Stays as it was, and `refresh` rejects with that error |
| A tab signs out | Closes in every tab |
| A tab signs in | Ends the previous session in every tab. The others have to load the page again |

Closing the session empties the TanStack Query cache. The access token is only in memory, and the kit never sees the refresh token.

- The session requests of all the tabs wait for each other, so one that hangs stops the rest. That is why the port sets a time limit.
- Signing in empties it too, with the public data that was loaded without a session.
- A mutation that is still running when the next user signs in can write in the cache again, if its `onSuccess` or `onError` calls `setQueryData`.

The backend has to:

- Return `{ accessToken }` on sign in and refresh, and set the refresh token in a cookie with `HttpOnly`, `Secure`, `SameSite=Strict` and a `Path` that covers only the session endpoints, such as `/auth`.
- Accept only `POST` on those endpoints, and reject any `Origin` that is not one of the application. This protects them against CSRF.
- If the API is on another origin of the same site, such as `api.example.com` for `app.example.com`, answer CORS with that exact origin and `Access-Control-Allow-Credentials: true`. An API on another site is not supported.

### `/errors`

```tsx
import { createRootErrorHandlers, ErrorBoundary } from '@jsisques/react-kit/errors';
import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';

// `logger` is an `ILogger` of the application
createRoot(element, createRootErrorHandlers(logger)).render(<App />);

function OrdersPage() {
  const { reset } = useQueryErrorResetBoundary();
  return (
    <ErrorBoundary logger={logger} onReset={reset} fallback={({ error, retry }) => <OrdersError error={error} onRetry={retry} />}>
      <Orders />
    </ErrorBoundary>
  );
}
```

| Piece | What it does |
|---|---|
| `ErrorBoundary` | Shows the `fallback` of the application when a component below it fails to render, and logs the error with level `error`. `retry` calls `onReset` and renders the children again |
| `createRootErrorHandlers` | Logs the errors that no boundary catches with level `error`, and the ones React recovers from with level `warn` |

Each entry has the `error`, its `errorMessage`, the `componentStack` and, for a `ProblemDetailsError`, its `code`.

- React boundaries do not catch the errors of event handlers or of promises.
- A query reaches the boundary only with `throwOnError`. `onReset={reset}` lets it run again on retry.
- `createRootErrorHandlers` replaces the console report of React for uncaught and recoverable errors, so the logger must write them somewhere.
- In the browser, write your own `ILogger` adapter. `ConsoleLogger` is exported from `@jsisques/ddd-kit/infrastructure`, which imports `node:async_hooks`.

### `/forms`

Install `react-hook-form` 7.55 or later.

```tsx
import { setServerErrors } from '@jsisques/react-kit/forms';
import { useForm } from 'react-hook-form';

function OrderForm() {
  const form = useForm<NewOrder>();
  const { errors } = form.formState;
  const { mutate } = usePlaceOrder(); // the hook of `/query`

  const submit = (order: NewOrder) =>
    mutate(order, {
      onError: (error) => {
        if (!setServerErrors(form, error)) showToast(error);
      },
    });

  return (
    <form onSubmit={form.handleSubmit(submit)}>
      <input {...form.register('email')} />
      <p>{errors.email?.message}</p>
      <p>{errors.root?.server?.message}</p>
      <button type="submit">Send</button>
    </form>
  );
}
```

| What happens | What `setServerErrors` does |
|---|---|
| A field error names a rendered field | Sets it on that field, with type `server`, and returns `true` |
| A field error names a field that the form does not render, or no longer renders | Adds it to `errors.root.server` and returns `true` |
| A field error names a list of `useFieldArray` that has `rules` | Sets it on `errors.<list>.root`, as react-hook-form does, and returns `true`. Without `rules`, it goes to `errors.root.server` |
| The error is about the whole request | Adds it to `errors.root.server` and returns `true` |
| A `ProblemDetailsError` without issues, or any other error | Changes nothing and returns `false` |

- Several messages for one target are joined with `\n`. Use `white-space: pre-line` to show one per line.
- The names of the form must match those of the server, such as `items.0.sku`. There is no mapping.
- The form shows the text of the server. To translate it, use [`/i18n`](#i18n).
- `/query` types the error of `useMutation`, but `setServerErrors` accepts any `unknown` error.

### `/i18n`

Install `i18next` 27.0.1 or later. The application also installs `react-i18next` to use it in components.

```ts
import { en, es } from '@jsisques/react-kit/i18n';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    errors: { ...en, ORDER_ALREADY_SHIPPED: 'The order was already shipped.' },
    translation: { save: 'Save' },
  },
  es: {
    errors: {
      ...es,
      FORBIDDEN: 'Pide acceso a tu responsable.', // replaces the text of the kit
      ORDER_ALREADY_SHIPPED: 'El pedido ya ha salido.', // a code of the application
    },
    translation: { save: 'Guardar' },
  },
};

// Types the keys of the kit and of the application
declare module 'i18next' {
  interface CustomTypeOptions {
    resources: (typeof resources)['en'];
  }
}

i18next.use(initReactI18next).init({ lng: 'es', fallbackLng: 'en', resources });
```

```tsx
import { setServerErrors } from '@jsisques/react-kit/forms';
import { translateError, translateIssues } from '@jsisques/react-kit/i18n';
import { useTranslation } from 'react-i18next';

const { t } = useTranslation();

// The error of a query
<p>{translateError(t, error)}</p>;

// The `onError` of a mutation with a form
if (!setServerErrors(form, translateIssues(t, error))) showToast(translateError(t, error));
```

| Piece | What it does |
|---|---|
| `en`, `es` | The texts of the kit, by the `code` of the error. They go in the namespace `errors` |
| `translateError` | Returns the text of the error. With an unknown code, or an error that is not a `ProblemDetailsError`, it is the generic text of `UNKNOWN_ERROR` |
| `translateIssues` | Returns the error with the text of each problem translated. A problem without a text for its `code` keeps the one of the server. Any other error is returned as it is |

- A text is looked up in the application, then in the kit, and then in the fallback language.
- To add a language, add its `errors`. The kit has no texts for it, so the missing ones are shown in the fallback language.
- To load each language when it is needed, spread the texts of the kit in the file of that language.
- The codes of a field come from the server, which needs ddd-kit 0.6 or later, as does the application. Some are those of its validation library, such as `too_small` of Zod: add their texts to `errors`.
- An error that is already in a form keeps its text when the language changes, until the form is sent again.
- The kit has no texts for the interface, such as "Save".

### `/theme`

Only for the browser. Install `zustand` 5 or later.

```tsx
import { createTheme } from '@jsisques/react-kit/theme';
import { useStore } from 'zustand';

// Where the application starts, outside any component
export const theme = createTheme();

function ThemeToggle() {
  const current = useStore(theme.store, (state) => state.theme);
  return <button onClick={theme.toggle}>{current === 'dark' ? 'Light theme' : 'Dark theme'}</button>;
}
```

It puts the class `dark` in `<html>` with the dark theme, and removes it with the light one. [`ui-kit`](https://github.com/JSisques/ui-kit) has the colors.

| Piece | What it does |
|---|---|
| `store` | The zustand store, read only. Its state has the `theme` that the page shows (`light` or `dark`) and the `preference` of the user (`light`, `dark` or `system`) |
| `setPreference` | Changes the preference. With `system`, the first one, the theme follows the system and its changes |
| `toggle` | Chooses the theme that the page does not show |

- The choice is kept in `localStorage` and reaches the other tabs. Where `localStorage` cannot be used, it lasts until the page is closed.
- The key is `theme`. Two applications on the same origin need different ones: `createTheme({ storageKey: 'admin-theme' })`.
- Import the file that calls `createTheme` where the application starts, even if no component reads the theme.

The page is light until the script of the application runs. To avoid that flash, copy this script to the `<head>` of `index.html`, with the same key:

```html
<script>
  (() => {
    let saved = null;
    try {
      saved = localStorage.getItem('theme');
    } catch {}
    const dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  })();
</script>
```

A content security policy that blocks inline scripts needs the hash of this one.

### `/list-state`

```tsx
import { FilterFieldRegistry } from '@jsisques/ddd-kit/domain';
import { type IListUrl, useListState, useTextFilter } from '@jsisques/react-kit/list-state';
import { useLocation, useNavigate } from 'react-router';

// Once per application, with its router. This one is React Router
function useListUrl(): IListUrl {
  const { search } = useLocation();
  const navigate = useNavigate();
  return {
    queryString: search,
    setQueryString: (queryString, { replace }) => navigate({ search: queryString }, { replace }),
  };
}

// Outside the component
const orderListOptions = {
  fields: new FilterFieldRegistry({ customer: ['contains'], status: ['eq'], createdAt: [] }),
  defaultPageSize: 20,
};

function OrdersPage() {
  const list = useListState(useListUrl(), orderListOptions);
  const [customer, setCustomer] = useTextFilter(list, 'customer');
  const { data } = useOrderList(list.criteria); // the hook of `/query`

  return (
    <>
      <input value={customer} onChange={(event) => setCustomer(event.target.value)} />
      <button onClick={() => list.setFilter({ field: 'status', operator: 'eq', value: 'open' })}>Open</button>
      <button onClick={() => list.setSorts([{ field: 'createdAt', direction: 'desc' }])}>Newest first</button>
      <OrderTable orders={data?.items} />
      <button disabled={!data?.hasNext} onClick={() => data && list.setPage(data.page + 1)}>Next</button>
    </>
  );
}
```

| Piece | What it does |
|---|---|
| `criteria`, `issues` | The `Criteria` of the URL, and why each wrong parameter was left out of it |
| `requestedCriteria` | The `Criteria` of the last change, ahead of `criteria` while the router navigates |
| `setFilter`, `removeFilter` | Change the filter with the same field and operator. The rest stay |
| `setFilters`, `setSorts` | Replace all of them in one change. `setFilters([])` clears the filters |
| `setPage`, `setPageSize` | Change the pagination |
| `useMemoryListUrl` | Takes the place of the URL where there is none, as in [React Native](#react-native) |
| `useTextFilter` | Gives the text of an input, and writes the filter 300 ms after the user stops typing. An empty text removes it. Its options are `operator` (`contains`), `delay` and `replace` |

- Every change except `setPage` goes back to page 1, and the other parameters of the URL are kept.
- Every change adds an entry to the history. Pass `{ replace: true }` as the last argument to replace the current one.
- To remove a filter use `removeFilter`: a filter whose value is an empty list or `null` throws, because a query string cannot express it.
- `useTextFilter` is for string fields. A button that clears the filters also calls `setCustomer('')`, to drop a text that is not in the URL yet.
- A URL holds the state of one list.

## React Native

The modules, except `/theme`, work in React Native 0.87 or later, with these differences:

| Module | In React Native |
|---|---|
| `/http` | Needs `crypto.getRandomValues`, which React Native does not have. Install `react-native-get-random-values` and import it first in the entry file. Cookies are sent unless `credentials` is `omit` |
| `/session` | The port keeps the refresh token, as below. There are no tabs |
| `/list-state` | `useMemoryListUrl` takes the place of the router |
| `/forms` | Fields use the `Controller` of react-hook-form instead of `register` |
| `/axios`, `/apollo`, `/trpc` | Not tested there |
| `/errors` | `createRootErrorHandlers` is only for the browser, because React Native creates the root itself |
| `/theme` | Does not work: there is no `<html>`, `matchMedia` or `localStorage` |

The tests use the web APIs of React Native 0.89, but not Hermes, a device or the `fetch` that Expo installs.

### The refresh token

Without `httpOnly` cookies, the backend returns the refresh token in the body, and the port keeps it in the secure storage of the device. This one uses `expo-secure-store`:

```ts
import * as SecureStore from 'expo-secure-store';

interface Tokens extends ISessionTokens {
  refreshToken: string;
}

const KEY = 'refresh-token';
const auth = createHttpClient({ baseUrl: 'https://api.example.com', credentials: 'omit' });
const timeLimit = () => AbortSignal.timeout(10_000);

async function save({ accessToken, refreshToken }: Tokens): Promise<ISessionTokens> {
  await SecureStore.setItemAsync(KEY, refreshToken);
  return { accessToken };
}

export const session = createSession({
  queryClient,
  port: {
    signIn: async (credentials: Credentials) => save(await auth.post<Tokens>('/auth/sign-in', { body: credentials, signal: timeLimit() })),
    refresh: async () => {
      const refreshToken = await SecureStore.getItemAsync(KEY);
      return save(await auth.post<Tokens>('/auth/refresh', { body: { refreshToken }, signal: timeLimit() }));
    },
    signOut: async () => {
      const refreshToken = await SecureStore.getItemAsync(KEY);
      await SecureStore.deleteItemAsync(KEY);
      await auth.post<void>('/auth/sign-out', { body: { refreshToken }, signal: timeLimit() });
    },
  },
});
```

- Without a stored token, `refreshToken` is `null`. The backend has to answer a 4xx, which signs the user out.
- `signOut` deletes the token before the request, so the session does not come back when the server fails.
- Never keep the token in `AsyncStorage`, which is not encrypted.

### The state of a list

```tsx
import { useListState, useMemoryListUrl } from '@jsisques/react-kit/list-state';

function OrdersScreen() {
  const list = useListState(useMemoryListUrl(), orderListOptions);
  // The rest is the same as in the browser, with the components of React Native
}
```

The state is lost when the screen unmounts, and the back button does not undo a filter.

## Requirements

- React 19, on the client: the browser or React Native 0.87 or later
- An ESM project

## Documentation

- [Roadmap](ROADMAP.md): what is planned, and what is out of scope for now
- [Decisions](docs/decisions/README.md): why the kit is built this way
- [Local setup](docs/operations/local-setup.md) and [release and publish](docs/operations/release-and-publish.md)

## License

[MIT](LICENSE)
