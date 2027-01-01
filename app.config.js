// Expo config. Config plugins are listed by hand: `expo install` cannot edit a
// dynamic config (spec section 2, known build facts).
// MHIZHA_BUILD is the build number (CI passes the run number), so the version
// code rises with every build.
// MHIZHA_RELEASE=1 is set only by the release workflow (ticket 23): the build
// under the permanent package, signed with the release key. Every other build
// is a `.test` build that installs beside it.
const build = Number(process.env.MHIZHA_BUILD || 1);
const release = process.env.MHIZHA_RELEASE === "1";
// One version for the app, package.json and the `v*` tag.
const { version } = require("./package.json");
// Colours come from the tokens, the one place they live (DESIGN-SYSTEM.md).
const { themes } = require("./src/ui/tokens.ts");
const { light, dark } = themes;

module.exports = {
  expo: {
    name: release ? "Mhizha" : "Mhizha test",
    slug: "mhizha",
    version,
    orientation: "portrait",
    // Test builds answer mhizha-test://self-test/... links from the emulator job.
    scheme: release ? "mhizha" : "mhizha-test",
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    backgroundColor: light.page,
    android: {
      package: release
        ? "io.github.tamukamasvingise.mhizha"
        : "io.github.tamukamasvingise.mhizha.test",
      versionCode: build,
      allowBackup: false,
      adaptiveIcon: {
        // The chevron (spec, The mark): white on a flat brand plate; drawn by scripts/icons.mjs.
        backgroundColor: light.brand,
        foregroundImage: "./assets/android-icon-foreground.png",
        monochromeImage: "./assets/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
      blockedPermissions: [
        "android.permission.READ_SMS",
        "android.permission.RECEIVE_SMS",
        "android.permission.SEND_SMS",
        "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE",
        "android.permission.BIND_ACCESSIBILITY_SERVICE",
        // Mhizha never changes the phone's contacts. READ_CONTACTS stays: it is asked for after a
        // contact is picked (modules/phone-contact), only to fill that contact's email and address.
        "android.permission.WRITE_CONTACTS",
      ],
    },
    extra: { build, selfTest: !release, release },
    plugins: [
      "expo-sqlite",
      "expo-sharing",
      // Reminders (ticket 20): the small icon Android shows for a notification, white on clear.
      [
        "expo-notifications",
        { icon: "./assets/android-icon-monochrome.png", color: light.brand },
      ],
      // After expo-notifications: takes out the Firebase push parts it brings; reminders are local.
      "./plugins/no-push.js",
      // The splash: the chevron in brand on page, light and dark.
      [
        "./plugins/splash.js",
        {
          image: "./assets/splash-icon.png",
          backgroundColor: light.page,
          darkImage: "./assets/splash-icon-dark.png",
          darkBackgroundColor: dark.page,
        },
      ],
      "./plugins/no-android-backup.js",
      ["expo-build-properties", { android: { minSdkVersion: 29 } }],
    ],
  },
};
