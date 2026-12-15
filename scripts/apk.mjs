// Build the Android APK: web build -> Capacitor sync -> Gradle build.
// Needs JDK 21 (JAVA_HOME or java on PATH) and the Android SDK (ANDROID_HOME, or sdk.dir in android/local.properties).
// With a release key it makes a signed release APK. Without one it makes a debug APK, which installs fine for testing.
// Release key: set MNEME_KEYSTORE to a keystore.properties file (storeFile, storePassword, keyAlias, keyPassword).
// F:/ paths below are the maintainer's defaults; they are skipped on machines that don't have them.
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const TOOLS = "F:/android-toolchain";
const env = { ...process.env };
if (!env.JAVA_HOME && existsSync(`${TOOLS}/jdk21`)) env.JAVA_HOME = `${TOOLS}/jdk21`;
if (!env.ANDROID_HOME && existsSync(`${TOOLS}/sdk`)) env.ANDROID_HOME = `${TOOLS}/sdk`;
if (!env.GRADLE_USER_HOME && existsSync(`${TOOLS}/gradle-home`)) env.GRADLE_USER_HOME = `${TOOLS}/gradle-home`;
if (!existsSync("android/local.properties") && env.ANDROID_HOME) writeFileSync("android/local.properties", `sdk.dir=${env.ANDROID_HOME.replace(/\\/g, "/")}\n`);

const fail = (msg) => {
  console.error(`\n${msg}`);
  process.exit(1);
};
try {
  execSync(env.JAVA_HOME ? `"${join(env.JAVA_HOME, "bin", "java")}" -version` : "java -version", { stdio: "ignore", env });
} catch {
  fail("Java not found. Install JDK 21 and set JAVA_HOME.");
}
if (!existsSync("android/local.properties") && !env.ANDROID_HOME && !env.ANDROID_SDK_ROOT) {
  fail("Android SDK not found. Install Android Studio (or the command-line tools) and set ANDROID_HOME.");
}

const keystore = resolve(env.MNEME_KEYSTORE || "F:/Mneme-keys/keystore.properties").replace(/\\/g, "/");
const signed = existsSync(keystore);
if (env.MNEME_KEYSTORE && !signed) fail(`MNEME_KEYSTORE points to a file that doesn't exist: ${keystore}`);
const type = signed ? "release" : "debug";
const task = signed ? `assembleRelease "-PmnemeKeystore=${keystore}"` : "assembleDebug";

const run = (cmd, cwd = ".") => execSync(cmd, { stdio: "inherit", cwd, env });
run("npm run build");
run("npx cap sync android");
run(`${process.platform === "win32" ? ".\\gradlew.bat" : "sh ./gradlew"} ${task}`, "android");

const out = `android/app/build/outputs/apk/${type}/app-${type}.apk`;
mkdirSync("dist-apk", { recursive: true });
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const target = join("dist-apk", `Mneme-${version}${signed ? "" : "-debug"}.apk`);
copyFileSync(out, target);
console.log(`\nAPK ready: ${target}${signed ? "" : "\nNo release key found, so this is a debug build: fine for testing, not for publishing."}`);
