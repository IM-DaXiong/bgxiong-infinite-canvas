/** Read a value whose presence is required by the current operation. */
export function requiredValue<T>(value: T): NonNullable<T> {
  if (value === null || value === undefined) {
    throw new Error("REQUIRED_VALUE_MISSING");
  }
  return value;
}
