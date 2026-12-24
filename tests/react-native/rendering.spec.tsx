import { type Criteria, FilterFieldRegistry } from '@jsisques/ddd-kit/domain';
import { toProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, expect, it, vi } from 'vitest';
import { createComposition } from '../../src/composition/index.js';
import { ErrorBoundary } from '../../src/errors/index.js';
import { setServerErrors } from '../../src/forms/index.js';
import { type IListState, useListState, useMemoryListUrl, useTextFilter } from '../../src/list-state/index.js';
import { createQueryClient, createQueryKeys, usePaginatedQuery } from '../../src/query/index.js';

let screen: ReactTestRenderer | undefined;

async function render(element: ReactElement) {
  await act(async () => {
    screen = create(element);
  });
  return { toJSON: () => screen?.toJSON() };
}

/** Updates reach the screen when `act` ends, so each attempt has its own. */
function waitForScreen(assertion: () => void) {
  return vi.waitFor(async () => {
    await act(async () => undefined);
    assertion();
  });
}

afterEach(async () => {
  await act(async () => screen?.unmount());
  screen = undefined;
  vi.restoreAllMocks();
});

it('/composition should give the dependencies to a component', async () => {
  const [Provider, useDependencies] = createComposition<{ name: string }>('Any');
  const Child = () => useDependencies().name;

  const { toJSON } = await render(
    <Provider value={{ name: 'orders' }}>
      <Child />
    </Provider>,
  );

  expect(toJSON()).toBe('orders');
});

it('/errors should show the fallback and log the error', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const logger = { log: vi.fn() };
  const Broken = (): ReactNode => {
    throw new Error('boom');
  };

  const { toJSON } = await render(
    <ErrorBoundary logger={logger} fallback={() => 'failed'}>
      <Broken />
    </ErrorBoundary>,
  );

  expect(toJSON()).toBe('failed');
  expect(logger.log).toHaveBeenCalledTimes(1);
});

it('/query should load a page', async () => {
  const queryClient = createQueryClient();
  const List = () => {
    const { data } = usePaginatedQuery({
      queryKey: createQueryKeys('orders').list({ page: 1 }),
      queryFn: async () => ({ items: ['a'], total: 3, page: 1, pageSize: 1 }),
    });
    return data ? `${data.items.join()} of ${data.totalPages}` : 'loading';
  };

  const { toJSON } = await render(
    <QueryClientProvider client={queryClient}>
      <List />
    </QueryClientProvider>,
  );

  await waitForScreen(() => expect(toJSON()).toBe('a of 3'));
  queryClient.clear();
});

it('/forms should set the error of the server on a field of a Controller', async () => {
  const error = toProblemDetailsError(
    {
      code: 'INVALID',
      title: 'Invalid',
      status: 422,
      detail: '',
      errors: [
        { detail: 'Taken', pointer: '#/email' },
        { detail: 'Unknown', pointer: '#/other' },
      ],
    },
    422,
  );
  let submit!: () => void;
  const Form = () => {
    const form = useForm({ defaultValues: { email: '' } });
    submit = () => setServerErrors(form, error);
    const { errors } = form.formState;
    return (
      <>
        <Controller control={form.control} name="email" render={() => <>{errors.email?.message}</>} />
        {errors.root?.server?.message}
      </>
    );
  };
  const { toJSON } = await render(<Form />);

  await act(async () => submit());

  expect(toJSON()).toEqual(['Taken', 'Unknown']);
});

it('/list-state should keep the state of a list in memory', async () => {
  const options = { fields: new FilterFieldRegistry({ customer: ['contains'], status: ['in'], createdAt: [] }), defaultPageSize: 20 };
  let list!: IListState;
  let text!: readonly [string, (text: string) => void];
  const criteria = (): Pick<Criteria, 'filters' | 'sorts' | 'pagination'> => list.criteria;
  const List = () => {
    list = useListState(useMemoryListUrl(), options);
    text = useTextFilter(list, 'customer', { delay: 0 });
    return null;
  };
  await render(<List />);

  await act(async () => {
    list.setFilter({ field: 'status', operator: 'in', value: ['open', 'on hold'] });
    list.setSorts([{ field: 'createdAt', direction: 'desc' }]);
    list.setPage(2);
  });
  expect(criteria()).toMatchObject({
    filters: [{ field: 'status', operator: 'in', value: ['open', 'on hold'] }],
    sorts: [{ field: 'createdAt', direction: 'desc' }],
    pagination: { page: 2, pageSize: 20 },
  });

  await act(async () => text[1]('Núñez & 50% + [a]='));
  await waitForScreen(() => expect(criteria().filters).toHaveLength(2));
  expect(criteria()).toMatchObject({
    filters: [{ field: 'status' }, { field: 'customer', operator: 'contains', value: 'Núñez & 50% + [a]=' }],
    pagination: { page: 1, pageSize: 20 },
  });
  expect(list.issues).toEqual([]);
});
