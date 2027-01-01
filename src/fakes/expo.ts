// Screen tests: a stand-in for the expo package. No native module is there. Not used by the app.
export const reloadAppAsync = async () => {};
export const requireOptionalNativeModule = () => null;
export function requireNativeModule(name: string): never {
  return new Proxy(
    {},
    {
      get: (_, key) => () =>
        Promise.reject(
          new Error(`${name}.${String(key)} is not in screen tests`),
        ),
    },
  ) as never;
}
