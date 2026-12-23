import { type IProblemIssue, ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { Controller, useFieldArray, useForm, type UseFormReturn } from 'react-hook-form';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setServerErrors } from './index.js';

interface IOrder {
  email: string;
  address: { city: string };
  items: { sku: string }[];
  coupon: string;
  note: string;
}

const problem = (...issues: IProblemIssue[]) =>
  new ProblemDetailsError({ type: 'about:blank', title: 'Invalid', status: 422, detail: 'Invalid', code: 'ANY', issues });

const issue = (field: string, detail: string): IProblemIssue => ({ pointer: `#/${field}`, detail });

let form: UseFormReturn<IOrder>;

function OrderForm({ withCoupon = true, onValid = () => {} }: { withCoupon?: boolean; onValid?: () => void }) {
  form = useForm<IOrder>({ defaultValues: { email: '', address: { city: '' }, items: [{ sku: '' }], coupon: '', note: '' } });
  const { register, control, handleSubmit } = form;
  const { errors } = form.formState;
  return (
    <form onSubmit={handleSubmit(onValid)}>
      <input {...register('email')} />
      <p data-testid="email">{errors.email?.message}</p>
      <input {...register('address.city')} />
      <p data-testid="city">{errors.address?.city?.message}</p>
      <input {...register('items.0.sku')} />
      <p data-testid="sku">{errors.items?.[0]?.sku?.message}</p>
      {withCoupon && <input {...register('coupon')} />}
      <p data-testid="coupon">{errors.coupon?.message}</p>
      <Controller control={control} name="note" render={({ field }) => <textarea {...field} />} />
      <p data-testid="note">{errors.note?.message}</p>
      <p data-testid="root">{errors.root?.server?.message}</p>
      <button type="submit">Send</button>
    </form>
  );
}

const text = (id: string) => screen.getByTestId(id).textContent;

function set(error: unknown) {
  let result: boolean | undefined;
  act(() => {
    result = setServerErrors(form, error);
  });
  return result;
}

afterEach(cleanup);

describe('setServerErrors', () => {
  it('should show the error in its field', () => {
    render(<OrderForm />);

    expect(set(problem(issue('email', 'Taken')))).toBe(true);

    expect(text('email')).toBe('Taken');
    expect(form.getFieldState('email').error?.type).toBe('server');
    expect(form.formState.errors.root).toBeUndefined();
  });

  it('should match nested fields and list items by name', () => {
    render(<OrderForm />);

    set(problem(issue('address/city', 'Unknown city'), issue('items/0/sku', 'Sold out')));

    expect(text('city')).toBe('Unknown city');
    expect(text('sku')).toBe('Sold out');
    expect(text('root')).toBe('');
  });

  it('should show the error of a list with rules where react-hook-form does, and keep those of its items', async () => {
    const onValid = vi.fn();
    const { result } = renderHook(() => {
      const list = useForm<IOrder>({ defaultValues: { items: [{ sku: 'a' }, { sku: 'b' }] } });
      const { remove } = useFieldArray({ control: list.control, name: 'items', rules: { minLength: 1 } });
      list.register('items.0.sku');
      list.register('items.1.sku');
      return { list, remove, errors: list.formState.errors };
    });

    act(() => void setServerErrors(result.current.list, problem(issue('items', 'Too few'), issue('items/1/sku', 'Sold out'))));

    expect(result.current.errors.items?.root?.message).toBe('Too few');
    expect(result.current.errors.items?.[1]?.sku?.message).toBe('Sold out');

    // The error of an item follows it when another one is removed.
    act(() => result.current.remove(0));
    expect(result.current.errors.items?.[0]?.sku?.message).toBe('Sold out');

    await act(() => result.current.list.handleSubmit(onValid)());
    expect(onValid).toHaveBeenCalledTimes(1);
  });

  it('should keep the errors of the items in place when the list had only an error of its own', async () => {
    const { result } = renderHook(() => {
      const list = useForm<IOrder>({ defaultValues: { items: [{ sku: 'a' }, { sku: '' }] } });
      const { remove } = useFieldArray({ control: list.control, name: 'items', rules: { minLength: 1 } });
      list.register('items.0.sku');
      list.register('items.1.sku', { required: 'Required' });
      return { list, remove, errors: list.formState.errors };
    });
    act(() => void setServerErrors(result.current.list, problem(issue('items', 'Too few'))));
    expect(result.current.errors.items?.root?.message).toBe('Too few');

    await act(async () => void (await result.current.list.trigger('items.1.sku')));
    act(() => result.current.remove(0));

    expect(result.current.errors.items?.[0]?.sku?.message).toBe('Required');
  });

  it('should show the error of a field of a Controller', () => {
    render(<OrderForm />);

    set(problem(issue('note', 'Too long')));

    expect(text('note')).toBe('Too long');
    expect(text('root')).toBe('');
  });

  it('should show the error of an unknown field with the form errors', () => {
    render(<OrderForm />);

    expect(set(problem({ detail: 'Order closed' }, issue('total', 'Too high')))).toBe(true);

    expect(text('root')).toBe('Order closed\nToo high');
    expect(form.formState.errors).not.toHaveProperty('total');
  });

  it('should show the error of a field that is no longer rendered as a form error', () => {
    const { rerender } = render(<OrderForm />);
    rerender(<OrderForm withCoupon={false} />);

    set(problem(issue('coupon', 'Expired')));

    expect(text('root')).toBe('Expired');
    expect(text('coupon')).toBe('');
  });

  it('should show the error of a Controller that is no longer rendered as a form error', () => {
    function NoteForm({ withNote = true }: { withNote?: boolean }) {
      form = useForm<IOrder>({ defaultValues: { note: '' } });
      return (
        <>
          {withNote && <Controller control={form.control} name="note" render={({ field }) => <textarea {...field} />} />}
          <p data-testid="root">{form.formState.errors.root?.server?.message}</p>
        </>
      );
    }
    const { rerender } = render(<NoteForm />);
    rerender(<NoteForm withNote={false} />);

    set(problem(issue('note', 'Too long')));

    expect(text('root')).toBe('Too long');
  });

  it('should show the error of a list with rules that is no longer rendered as a form error', () => {
    function Items() {
      useFieldArray({ control: form.control, name: 'items', rules: { minLength: 1 } });
      return null;
    }
    function ItemsForm({ withItems = true }: { withItems?: boolean }) {
      form = useForm<IOrder>({ defaultValues: { items: [{ sku: 'a' }] } });
      return (
        <>
          {withItems && <Items />}
          <p data-testid="root">{form.formState.errors.root?.server?.message}</p>
        </>
      );
    }
    const { rerender } = render(<ItemsForm />);
    rerender(<ItemsForm withItems={false} />);

    set(problem(issue('items', 'Too few')));

    expect(text('root')).toBe('Too few');
  });

  it('should join the messages of the same target', () => {
    render(<OrderForm />);

    set(problem(issue('email', 'Too short'), issue('email', 'No @'), { detail: 'Closed' }, { detail: 'Full' }));

    expect(text('email')).toBe('Too short\nNo @');
    expect(text('root')).toBe('Closed\nFull');
  });

  it.each([problem(), new Error('boom')])('should leave $name without issues to the caller', (error) => {
    render(<OrderForm />);

    expect(set(error)).toBe(false);

    expect(form.formState.errors).toEqual({});
  });

  it('should not block the next submit', async () => {
    const onValid = vi.fn();
    render(<OrderForm onValid={onValid} />);
    set(problem(issue('email', 'Taken'), { detail: 'Closed' }));

    await act(async () => screen.getByRole('button').click());

    expect(onValid).toHaveBeenCalledTimes(1);
    expect(text('email')).toBe('');
    expect(text('root')).toBe('');
  });

  it('should accept a form with a resolver and transformed values', () => {
    interface IInput {
      quantity: string;
    }
    interface IOutput {
      quantity: number;
    }
    type Resolver = NonNullable<NonNullable<Parameters<typeof useForm<IInput, unknown, IOutput>>[0]>['resolver']>;
    const resolver: Resolver = async ({ quantity }) => ({ values: { quantity: Number(quantity) }, errors: {} });
    const { result } = renderHook(() => useForm<IInput, unknown, IOutput>({ resolver }));

    expect(setServerErrors(result.current, new Error('boom'))).toBe(false);
  });
});
