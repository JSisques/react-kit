import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';

function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}

it('should compile JSX and update a component in a DOM', () => {
  render(<Counter />);

  fireEvent.click(screen.getByRole('button'));

  expect(screen.getByRole('button').textContent).toBe('1');
});
