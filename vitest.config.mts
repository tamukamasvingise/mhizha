import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fake = (name: string) =>
  fileURLToPath(new URL(`./src/fakes/${name}`, import.meta.url));

export default defineConfig({
  test: {
    // The fast-check runs take several seconds each when every test file runs at once on a slow machine.
    testTimeout: 30_000,
    projects: [
      { extends: true, test: { name: "unit", include: ["src/**/*.test.ts"] } },
      {
        // Screen tests: React Native Testing Library over the stand-ins in src/fakes,
        // because React Native's own code only runs through Metro's Babel.
        extends: true,
        resolve: {
          alias: [
            { find: /^react-native$/, replacement: fake("reactNative.tsx") },
            { find: /^react-native-svg$/, replacement: fake("svg.tsx") },
            {
              find: /^react-native-safe-area-context$/,
              replacement: fake("safeArea.tsx"),
            },
            {
              find: /^@react-native-community\/datetimepicker$/,
              replacement: fake("datePicker.tsx"),
            },
            { find: /^expo$/, replacement: fake("expo.ts") },
            { find: /^expo-constants$/, replacement: fake("expoConstants.ts") },
            { find: /^expo-crypto$/, replacement: fake("expoCrypto.ts") },
            {
              find: /^expo-(file-system|print|sharing)$/,
              replacement: fileURLToPath(
                new URL("./src/fakes/expoFiles.ts", import.meta.url),
              ),
            },
          ],
        },
        test: {
          name: "screens",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["src/fakes/setup.ts"],
        },
      },
    ],
  },
});
