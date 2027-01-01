// Screen tests' setup. React Native Testing Library is CommonJS and loads
// react-native with Node's own `require`, which vitest's aliases do not reach,
// so Node is told to hand it the same stand-in the screens get.
import Module from "node:module";
import { afterEach, expect } from "vitest";
import * as reactNative from "./reactNative";

type Load = (request: string, parent: unknown, isMain: boolean) => unknown;
const node = Module as unknown as { _load: Load };
const load = node._load;
node._load = function (request, parent, isMain) {
  return request === "react-native"
    ? reactNative
    : load.call(this, request, parent, isMain);
};

// Testing Library adds its matchers to the global `expect` and cleans up after
// each test through the global `afterEach`, as under Jest.
Object.assign(globalThis, { expect, afterEach });
