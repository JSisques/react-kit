import { ProblemDetailsError } from '@jsisques/ddd-kit/presentation';
import { type Control, type FieldPath, type FieldValues, get, set, type UseFormSetError } from 'react-hook-form';

/** The parts of a `useForm` result that are needed. */
export interface IServerErrorForm<TFieldValues extends FieldValues> {
  readonly control: Pick<Control, '_fields' | '_formState' | '_names'>;
  readonly setError: UseFormSetError<TFieldValues>;
}

/**
 * Shows the errors of a `ProblemDetailsError` in the form. An error goes to the rendered field with the same
 * name, and the rest go to `errors.root.server`. Returns `false`, and changes nothing, for any other error.
 */
export function setServerErrors<TFieldValues extends FieldValues>(form: IServerErrorForm<TFieldValues>, error: unknown): boolean {
  if (!(error instanceof ProblemDetailsError) || error.issues.length === 0) return false;

  const { _fields: fields, _formState: formState, _names: names } = form.control;
  const setError = (name: string, messages: readonly string[]) =>
    form.setError(name as FieldPath<TFieldValues>, { type: 'server', message: messages.join('\n') });

  const formErrors = [...error.formErrors];
  for (const [name, messages] of Object.entries(error.fieldErrors)) {
    // react-hook-form has no public way to ask this. A field that was unmounted stays here with `mount: false`.
    if (!get(fields, `${name}._f.mount`)) {
      formErrors.push(...messages);
    } else if (names.array.has(name)) {
      // react-hook-form keeps the errors of a list in an array with a `root`, and moves them with the items.
      // `setError` would create a plain object, which it does not move.
      if (!get(formState.errors, name)) set(formState.errors, name, []);
      setError(`${name}.root`, messages);
    } else {
      setError(name, messages);
    }
  }
  if (formErrors.length > 0) setError('root.server', formErrors);
  return true;
}
