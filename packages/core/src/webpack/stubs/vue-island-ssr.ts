// Stub used when `vue.islands` is not enabled so React-only static builds do
// not pull in Vue server-renderer dependencies.
export async function renderVueIslandsInHtml(
  rawAppHtml: string,
  entries: unknown[]
): Promise<string> {
  void entries;
  return rawAppHtml;
}
