// ESLint with Expo's rules (flat config). `pnpm lint` runs it; CI runs it on every change.
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      "android/*",
      "ios/*",
      "dist/*",
      "web-build/*",
      "_site/*",
      ".expo/*",
      ".claude/**",
    ],
  },
  {
    // TypeScript already checks imports, and these rules re-read every imported
    // package, which took over a minute (typescript-eslint's advice).
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "import/named": "off",
      "import/namespace": "off",
      "import/default": "off",
      "import/no-named-as-default-member": "off",
    },
  },
  {
    // These three come from the React Compiler, which Mhizha does not use. They
    // reject keeping the latest value in a ref during render and setting state
    // at the start of an effect, which the forms rely on and which are sound
    // without the compiler. Turn them on with the compiler.
    rules: {
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);
