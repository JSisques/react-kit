import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useStore } from 'zustand';
import { createTheme } from './index.js';

/** The system, whose theme the test changes. */
let system: ReturnType<typeof fakeSystem>;

function fakeSystem(dark: boolean) {
  const media = Object.assign(new EventTarget(), { matches: dark });
  vi.stubGlobal('matchMedia', (query: string) => {
    expect(query).toBe('(prefers-color-scheme: dark)');
    return media;
  });
  return {
    change: (matches: boolean) => {
      media.matches = matches;
      media.dispatchEvent(new Event('change'));
    },
  };
}

const hasDarkClass = () => document.documentElement.classList.contains('dark');

/** What the browser does in this tab when another one changes the storage. `null` is a removed key. */
function changeInAnotherTab(key: string, newValue: string | null) {
  if (newValue === null) localStorage.removeItem(key);
  else localStorage.setItem(key, newValue);
  window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea: localStorage }));
}

beforeEach(() => {
  system = fakeSystem(false);
  // Each test is a new page, so the listeners of the one before must not stay.
  const listeners = new EventTarget();
  vi.spyOn(window, 'addEventListener').mockImplementation(listeners.addEventListener.bind(listeners));
  vi.spyOn(window, 'dispatchEvent').mockImplementation(listeners.dispatchEvent.bind(listeners));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.className = '';
});

it.each([
  { dark: true, theme: 'dark' },
  { dark: false, theme: 'light' },
])('should start with the theme of the system when it is $theme', ({ dark, theme }) => {
  system = fakeSystem(dark);

  const { store } = createTheme();

  expect(store.getState()).toEqual({ preference: 'system', theme });
  expect(hasDarkClass()).toBe(dark);
  expect(localStorage.length).toBe(0);
});

it('should follow the changes of the system until the user chooses', () => {
  const { store, setPreference } = createTheme();

  system.change(true);
  expect(store.getState()).toEqual({ preference: 'system', theme: 'dark' });
  expect(hasDarkClass()).toBe(true);

  system.change(false);
  expect(store.getState()).toEqual({ preference: 'system', theme: 'light' });
  expect(hasDarkClass()).toBe(false);

  setPreference('light');
  system.change(true);
  expect(store.getState()).toEqual({ preference: 'light', theme: 'light' });
  expect(hasDarkClass()).toBe(false);
});

it('should follow the system again when the user chooses it', () => {
  system = fakeSystem(true);
  const { store, setPreference } = createTheme();
  setPreference('light');

  setPreference('system');

  expect(store.getState()).toEqual({ preference: 'system', theme: 'dark' });
  expect(hasDarkClass()).toBe(true);
  system.change(false);
  expect(store.getState().theme).toBe('light');
  expect(createTheme().store.getState().preference).toBe('system');
});

it('should toggle from the theme that is shown', () => {
  system = fakeSystem(true);
  const { store, toggle } = createTheme();

  toggle();
  expect(store.getState()).toEqual({ preference: 'light', theme: 'light' });

  toggle();
  expect(store.getState()).toEqual({ preference: 'dark', theme: 'dark' });
});

it('should keep the choice over the system after loading the page again', () => {
  createTheme().setPreference('dark');
  document.documentElement.className = '';

  const { store } = createTheme();

  expect(store.getState()).toEqual({ preference: 'dark', theme: 'dark' });
  expect(hasDarkClass()).toBe(true);
});

it('should keep the other classes of <html>', () => {
  document.documentElement.className = 'app';
  const { toggle } = createTheme();

  toggle();
  toggle();

  expect(document.documentElement.className).toBe('app');
});

it('should remove the class that is there when the theme is light', () => {
  document.documentElement.className = 'dark';

  createTheme();

  expect(hasDarkClass()).toBe(false);
});

it('should save the choice as plain text, in the key of the application', () => {
  createTheme().setPreference('dark');
  expect(localStorage.getItem('theme')).toBe('dark');

  const admin = createTheme({ storageKey: 'admin-theme' });
  expect(admin.store.getState().preference).toBe('system');
  admin.setPreference('light');
  expect(localStorage.getItem('admin-theme')).toBe('light');
  expect(localStorage.getItem('theme')).toBe('dark');
});

it('should take the choice of another tab', () => {
  const { store } = createTheme();

  changeInAnotherTab('theme', 'dark');
  expect(store.getState()).toEqual({ preference: 'dark', theme: 'dark' });
  expect(hasDarkClass()).toBe(true);

  changeInAnotherTab('theme', 'system');
  expect(store.getState()).toEqual({ preference: 'system', theme: 'light' });
  expect(hasDarkClass()).toBe(false);
});

it('should follow the system when another tab empties the storage', () => {
  const { store, setPreference } = createTheme();
  setPreference('dark');

  localStorage.clear();
  window.dispatchEvent(new StorageEvent('storage', { key: null }));

  expect(store.getState()).toEqual({ preference: 'system', theme: 'light' });
});

it('should ignore the other keys of the storage', () => {
  vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Denied', 'SecurityError');
  });
  const { store, setPreference } = createTheme();
  setPreference('dark');

  window.dispatchEvent(new StorageEvent('storage', { key: 'cart', newValue: 'light' }));

  expect(store.getState().preference).toBe('dark');
});

it.each(['', 'blue', '"dark"', '{"state":{"theme":"dark"},"version":0}'])('should ignore the saved value %j', (saved) => {
  localStorage.setItem('theme', saved);

  const { store } = createTheme();

  expect(store.getState()).toEqual({ preference: 'system', theme: 'light' });
  expect(hasDarkClass()).toBe(false);
});

it('should keep the choice in memory when localStorage cannot be used', () => {
  vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Denied', 'SecurityError');
  });
  const { store, toggle } = createTheme();

  toggle();
  system.change(true);
  system.change(false);

  expect(store.getState()).toEqual({ preference: 'dark', theme: 'dark' });
  expect(hasDarkClass()).toBe(true);
});

it('should render again the components that read the theme', () => {
  const theme = createTheme();
  function ThemeToggle() {
    const current = useStore(theme.store, (state) => state.theme);
    return <button onClick={theme.toggle}>{current}</button>;
  }
  render(<ThemeToggle />);

  act(() => screen.getByRole('button').click());

  expect(screen.getByRole('button').textContent).toBe('dark');
});
