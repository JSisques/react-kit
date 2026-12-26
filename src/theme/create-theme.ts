import { createStore, type StoreApi } from 'zustand/vanilla';

export type Theme = 'light' | 'dark';

/** What the user chose. `system` follows the theme of the system. */
export type ThemePreference = Theme | 'system';

export interface IThemeState {
  /** The theme that the page shows. */
  readonly theme: Theme;
  /** `system` until the user chooses. */
  readonly preference: ThemePreference;
}

export interface IThemeOptions {
  /** The key of `localStorage`, `theme` by default. Two applications on the same origin need different ones. */
  readonly storageKey?: string;
}

export interface ITheme {
  /** Read it with `useStore` of zustand in a component, and with `getState` outside. */
  readonly store: Pick<StoreApi<IThemeState>, 'getState' | 'getInitialState' | 'subscribe'>;
  /** Changes the theme in every tab, and keeps the choice after loading the page again. */
  readonly setPreference: (preference: ThemePreference) => void;
  /** Chooses the theme that the page does not show, so it stops following the system. */
  readonly toggle: () => void;
}

/**
 * Creates the theme of the application and puts the class `dark` in `<html>` while it is dark. Call it once, outside
 * any component. It is only for the browser.
 */
export function createTheme({ storageKey = 'theme' }: IThemeOptions = {}): ITheme {
  const system = matchMedia('(prefers-color-scheme: dark)');

  const toState = (preference: ThemePreference): IThemeState => {
    const systemTheme = system.matches ? 'dark' : 'light';
    return { preference, theme: preference === 'system' ? systemTheme : preference };
  };

  const store = createStore<IThemeState>(() => toState(readPreference(storageKey)));
  const applyClass = ({ theme }: IThemeState) => document.documentElement.classList.toggle('dark', theme === 'dark');

  applyClass(store.getState());
  store.subscribe(applyClass);

  system.addEventListener('change', () => store.setState(toState(store.getState().preference)));
  // The browser sends it only to the other tabs. The key is `null` when the whole storage was emptied.
  window.addEventListener('storage', ({ key }) => {
    if (key === storageKey || key === null) store.setState(toState(readPreference(storageKey)));
  });

  const setPreference = (preference: ThemePreference) => {
    store.setState(toState(preference));
    try {
      localStorage.setItem(storageKey, preference);
    } catch {
      // Blocked or full: the choice lasts until the page is closed.
    }
  };

  return {
    store,
    setPreference,
    toggle: () => setPreference(store.getState().theme === 'dark' ? 'light' : 'dark'),
  };
}

function readPreference(storageKey: string): ThemePreference {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}
