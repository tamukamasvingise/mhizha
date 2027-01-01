// The splash (spec, The mark): the chevron alone, brand on page, light and
// dark. Without expo-splash-screen the Android template shows its own Expo
// logo; this plugin writes Mhizha's in its place, with no extra library.
// - Android 10 and 11: the starting window's background is the page colour
//   with the logo centred (drawable/mhizha_splash.xml).
// - Android 12 and later: the system splash takes the same colour and logo.
// The logos are 288dp squares at xxxhdpi (scripts/icons.mjs), the size the
// Android 12 splash icon is drawn at; lower densities scale it down, so the
// template's lower-density logos are removed.
const fs = require("node:fs");
const path = require("node:path");
const { withAndroidStyles, withDangerousMod } = require("expo/config-plugins");

const DENSITIES = ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"];
const LOGO = "splashscreen_logo.png";

const colours = (page) => `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <color name="mhizha_splash_page">${page}</color>
</resources>
`;

const layers = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:drawable="@color/mhizha_splash_page"/>
  <item>
    <bitmap android:gravity="center" android:src="@drawable/splashscreen_logo"/>
  </item>
</layer-list>
`;

const v31 = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="Theme.App.SplashScreen" parent="AppTheme">
    <item name="android:windowBackground">@drawable/mhizha_splash</item>
    <item name="android:windowSplashScreenBackground">@color/mhizha_splash_page</item>
    <item name="android:windowSplashScreenAnimatedIcon">@drawable/splashscreen_logo</item>
  </style>
</resources>
`;

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

/** Writes the splash into an Android project's res folder. */
function writeSplash(
  projectRoot,
  res,
  { image, backgroundColor, darkImage, darkBackgroundColor },
) {
  for (const d of DENSITIES) {
    fs.rmSync(path.join(res, `drawable-${d}`, LOGO), { force: true });
    fs.rmSync(path.join(res, `drawable-night-${d}`, LOGO), { force: true });
  }
  write(
    path.join(res, "drawable-xxxhdpi", LOGO),
    fs.readFileSync(path.resolve(projectRoot, image)),
  );
  write(
    path.join(res, "drawable-night-xxxhdpi", LOGO),
    fs.readFileSync(path.resolve(projectRoot, darkImage)),
  );
  write(
    path.join(res, "values", "mhizha_splash.xml"),
    colours(backgroundColor),
  );
  write(
    path.join(res, "values-night", "mhizha_splash.xml"),
    colours(darkBackgroundColor),
  );
  write(path.join(res, "drawable", "mhizha_splash.xml"), layers);
  write(path.join(res, "values-v31", "mhizha_splash.xml"), v31);
}

function withSplash(config, options) {
  config = withDangerousMod(config, [
    "android",
    async (c) => {
      writeSplash(
        c.modRequest.projectRoot,
        path.join(
          c.modRequest.platformProjectRoot,
          "app",
          "src",
          "main",
          "res",
        ),
        options,
      );
      return c;
    },
  ]);
  return withAndroidStyles(config, (c) => {
    const style = c.modResults.resources.style?.find(
      (s) => s.$.name === "Theme.App.SplashScreen",
    );
    if (!style)
      throw new Error(
        "The Android template has no Theme.App.SplashScreen style.",
      );
    style.item = [
      ...(style.item ?? []).filter(
        (i) => i.$.name !== "android:windowBackground",
      ),
      { $: { name: "android:windowBackground" }, _: "@drawable/mhizha_splash" },
    ];
    return c;
  });
}

module.exports = withSplash;
module.exports.writeSplash = writeSplash;
