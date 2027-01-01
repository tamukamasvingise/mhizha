// Turns Android's own app backup fully off (spec section 11), so records never
// leave the phone without the backup password. `android.allowBackup: false`
// in app.config.js stops Auto Backup and adb backup; on Android 12 and later
// phone-to-phone transfer ignores it, so these data extraction rules leave
// every folder out of both cloud backup and device transfer.
const fs = require("node:fs");
const path = require("node:path");
const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");

const DOMAINS = [
  "root",
  "file",
  "database",
  "sharedpref",
  "external",
  "device_root",
  "device_file",
  "device_database",
  "device_sharedpref",
];
const excludeAll = DOMAINS.map(
  (d) => `    <exclude domain="${d}" path="." />`,
).join("\n");

const rulesXml = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${excludeAll}
  </cloud-backup>
  <device-transfer>
${excludeAll}
  </device-transfer>
</data-extraction-rules>
`;

const RULES = "mhizha_no_backup";

function withNoAndroidBackup(config) {
  config = withDangerousMod(config, [
    "android",
    async (c) => {
      const dir = path.join(
        c.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "xml",
      );
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${RULES}.xml`), rulesXml);
      return c;
    },
  ]);
  return withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    app.$["android:allowBackup"] = "false";
    app.$["android:dataExtractionRules"] = `@xml/${RULES}`;
    delete app.$["android:fullBackupContent"];
    return c;
  });
}

module.exports = withNoAndroidBackup;
module.exports.rulesXml = rulesXml;
