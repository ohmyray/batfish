// Dynamic Vitest mocks replace module exports at runtime; cast imported
// bindings through this helper so tests can assert on mock-only APIs without
// weakening production types.
export function asMock<T>(value: T): any {
  return value;
}
