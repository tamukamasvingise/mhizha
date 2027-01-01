// Python's name on this machine, for tests that run the CI scripts. On Windows
// `python3` is only a shortcut to the Microsoft Store.
export const PYTHON = process.platform === "win32" ? "python" : "python3";
