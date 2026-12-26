import { createContext, type ReactNode, useContext } from 'react';

export interface ICompositionProviderProps<TDependencies extends object> {
  /** The dependencies, already built. Keep the same object between renders, or every component that uses them renders again. */
  readonly value: TDependencies;
  readonly children?: ReactNode;
}

/** The provider of the dependencies and the hook that reads them. */
export type Composition<TDependencies extends object> = readonly [
  Provider: (props: ICompositionProviderProps<TDependencies>) => ReactNode,
  useDependencies: () => TDependencies,
];

/**
 * Creates a provider and a hook for a set of dependencies, such as the HTTP client and the logger. Call it once
 * for the application, or once per bounded context. The `name` identifies the set in React DevTools and in the
 * error of the hook, which throws outside its provider.
 */
export function createComposition<TDependencies extends object>(name: string): Composition<TDependencies> {
  const Context = createContext<TDependencies | null>(null);
  Context.displayName = name;

  function Provider({ value, children }: ICompositionProviderProps<TDependencies>): ReactNode {
    return <Context value={value}>{children}</Context>;
  }

  function useDependencies(): TDependencies {
    const dependencies = useContext(Context);
    if (dependencies === null) {
      throw new Error(`The dependencies of "${name}" are missing. Render its provider above the component that uses them.`);
    }
    return dependencies;
  }

  return [Provider, useDependencies];
}
