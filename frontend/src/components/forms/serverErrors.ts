import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "../../lib/api";

/**
 * Puts a failed save's field errors beside their fields (G5) and returns the message for
 * the form as a whole. `rename` maps API field names to form field names (value_cents → value).
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
  rename: Record<string, string> = {},
): string {
  if (!(error instanceof ApiError)) return "The save didn't work. Try again.";
  let shown = 0;
  for (const [apiField, message] of Object.entries(error.fieldErrors)) {
    const field = rename[apiField] ?? apiField;
    if (fields.includes(field)) {
      setError(field as Path<T>, { type: "server", message }, { shouldFocus: shown === 0 });
      shown++;
    }
  }
  if (shown > 0) return "Not saved. Check the fields marked below.";
  return `Not saved. ${error.message}.`.replace(/([.?!])\.$/, "$1");
}
