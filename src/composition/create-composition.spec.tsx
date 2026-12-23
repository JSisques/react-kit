import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { createComposition } from './index.js';

interface IOrdersDependencies {
  readonly countOrders: () => number;
  readonly describeOrders: () => string;
}

const [OrdersProvider, useOrders] = createComposition<IOrdersDependencies>('Orders');

const orders: IOrdersDependencies = { countOrders: () => 2, describeOrders: () => 'orders' };

function Summary() {
  const { countOrders, describeOrders } = useOrders();
  return <p>{`${countOrders()} ${describeOrders()}`}</p>;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('createComposition', () => {
  it('should give a component the dependencies of its provider', () => {
    render(
      <OrdersProvider value={orders}>
        <Summary />
      </OrdersProvider>,
    );

    expect(screen.getByRole('paragraph').textContent).toBe('2 orders');
  });

  it('should type the hook and the provider with the dependencies', () => {
    expectTypeOf(useOrders).returns.toEqualTypeOf<IOrdersDependencies>();
    expectTypeOf(OrdersProvider).parameter(0).toHaveProperty('value').toEqualTypeOf<IOrdersDependencies>();
  });

  it('should let a test replace one dependency and keep the others', () => {
    render(
      <OrdersProvider value={{ ...orders, countOrders: () => 7 }}>
        <Summary />
      </OrdersProvider>,
    );

    expect(screen.getByRole('paragraph').textContent).toBe('7 orders');
  });

  it('should fail with the name of the composition outside its provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useOrders())).toThrow(
      'The dependencies of "Orders" are missing. Render its provider above the component that uses them.',
    );
  });

  it('should keep two compositions apart', () => {
    const [BillingProvider, useBilling] = createComposition<{ readonly currency: string }>('Billing');

    const { result } = renderHook(() => ({ orders: useOrders(), billing: useBilling() }), {
      wrapper: ({ children }) => (
        <OrdersProvider value={orders}>
          <BillingProvider value={{ currency: 'EUR' }}>{children}</BillingProvider>
        </OrdersProvider>
      ),
    });

    expect(result.current.orders).toBe(orders);
    expect(result.current.billing).toEqual({ currency: 'EUR' });
  });
});
