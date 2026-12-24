# @jsisques/react-kit

[![ci](https://github.com/JSisques/react-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/JSisques/react-kit/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/JSisques/react-kit)](LICENSE)

React hooks and providers for the parts every application repeats: HTTP errors, queries, session, forms, lists. It complements [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit): ddd-kit defines the contracts without a framework, and this kit connects them to React.

> **Status:** not on npm yet. Only `/http`, `/composition`, `/query`, `/errors`, `/forms` and `/list-state` are implemented; the [roadmap](ROADMAP.md) lists what comes next.

## Which kit does a piece belong to?

| The piece | Goes in |
|---|---|
| Works without a framework: a contract, a base class, a pure function | `ddd-kit` |
| Needs a React hook, context or provider | `react-kit` |
| Connects ddd-kit to the browser or to a library that React applications share (TanStack Query, react-hook-form...) | `react-kit`, in its own subpath |
| Buttons, tables, styles | The UI package of each project |
| Knows about one product | The application |

## How an application uses it

A component calls a hook, the hook runs a use case, and the use case uses a port. Each kind of state has one owner:

| State | Owner |
|---|---|
| Data of the server | TanStack Query, never copied to a store |
| Shared client state: session, preferences, interface | zustand |
| Filters, sorts and page of a list | The URL |
| Forms | react-hook-form |
| Ports and use cases | A React context |

## Modules

Each module is a subpath, so an application installs only the libraries of the modules it imports.

| Subpath | What it does | Release |
|---|---|---|
| `/http` | One `fetch` client for REST and GraphQL that turns failures into `ProblemDetailsError` | `0.1.0` |
| `/composition` | Gives components their ports and use cases through a typed context | `0.1.0` |
| `/query` | Query keys, retry policy, typed errors and pagination for TanStack Query | `0.1.0` |
| `/session` | Keeps the session in a zustand store, refreshes the access token and signs out | `0.1.0` |
| `/errors` | Error boundary that writes to the `ILogger` port | `0.1.0` |
| `/forms` | Shows the field errors of the server in react-hook-form | `0.1.0` |
| `/list-state` | Keeps the filters, sorts and page of a list in the URL as a `Criteria` | `0.1.0` |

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
| `headers` | Returns the headers to add to each request. It can be async |
| `onUnauthorized` | Runs after a 401. If it returns `true`, the request is repeated once with new `headers`. Sign in and refresh with a client that does not set it, or their own 401 would call it |

### `/composition`

```tsx
import { createComposition } from '@jsisques/react-kit/composition';

interface OrdersDependencies {
  placeOrder: PlaceOrder;
  listOrders: ListOrders;
}

export const [OrdersProvider, useOrders] = createComposition<OrdersDependencies>('Orders');

// Where the application starts, outside any component
const orders = { placeOrder: new PlaceOrder(api), listOrders: new ListOrders(api) };

<OrdersProvider value={orders}>
  <App />
</OrdersProvider>;

// In a component
const { placeOrder } = useOrders();
```

Call `createComposition` once for the application, or once per bounded context. The hook throws outside its provider, with the name in the message.

A test or a story replaces one dependency and keeps the others:

```tsx
<OrdersProvider value={{ ...orders, placeOrder: fakePlaceOrder }}>
```

### `/query`

Install `@tanstack/react-query` 5.55 or later.

```tsx
import { criteriaToQueryString } from '@jsisques/ddd-kit/presentation';
import { createQueryClient, createQueryKeys, usePaginatedQuery } from '@jsisques/react-kit/query';

const queryClient = createQueryClient(); // for the QueryClientProvider of TanStack Query

const orderKeys = createQueryKeys('orders');

function useOrderList(criteria: Criteria) {
  return usePaginatedQuery({
    queryKey: orderKeys.list(criteria),
    queryFn: ({ signal }) => api.get<IPageData<Order>>(`/orders?${criteriaToQueryString(criteria)}`, { signal }),
  });
}

function usePlaceOrder() {
  const { placeOrder } = useOrders();
  return useMutation({
    mutationFn: (order: NewOrder) => placeOrder.execute(order),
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
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

function OrderForm() {
  const form = useForm<NewOrder>();
  const { errors } = form.formState;
  const { mutate } = useMutation({
    mutationFn: (order: NewOrder) => placeOrder.execute(order),
    onError: (error) => {
      if (!setServerErrors(form, error)) showToast(error);
    },
  });

  return (
    <form onSubmit={form.handleSubmit((order) => mutate(order))}>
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
- The kit shows the text of the server. Translating it stays in the application.
- `/query` types the error of `useMutation`, but `setServerErrors` accepts any `unknown` error.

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
| `useTextFilter` | Gives the text of an input, and writes the filter 300 ms after the user stops typing. An empty text removes it. Its options are `operator` (`contains`), `delay` and `replace` |

- Every change except `setPage` goes back to page 1, and the other parameters of the URL are kept.
- Every change adds an entry to the history. Pass `{ replace: true }` as the last argument to replace the current one.
- To remove a filter use `removeFilter`: a filter whose value is an empty list or `null` throws, because a query string cannot express it.
- `useTextFilter` is for string fields. A button that clears the filters also calls `setCustomer('')`, to drop a text that is not in the URL yet.
- A URL holds the state of one list.

## Requirements

- React 19, on the client
- An ESM project

## Documentation

- [Roadmap](ROADMAP.md): what is planned, and what is out of scope for now
- [Decisions](docs/decisions/README.md): why the kit is built this way
- [Local setup](docs/operations/local-setup.md) and [release and publish](docs/operations/release-and-publish.md)

## License

[MIT](LICENSE)
