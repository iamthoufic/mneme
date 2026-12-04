// Build the signed Android APK: web build -> Capacitor sync -> Gradle release build.
// Uses F:/android-toolchain (JDK 21 + Android SDK) when JAVA_HOME / ANDROID_HOME aren't set.
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const TOOLS = "F:/android-toolchain";
const env = { ...process.env };
if (!env.JAVA_HOME && existsSync(`${TOOLS}/jdk21`)) env.JAVA_HOME = `${TOOLS}/jdk21`;
if (!env.ANDROID_HOME && existsSync(`${TOOLS}/sdk`)) env.ANDROID_HOME = `${TOOLS}/sdk`;
if (!env.GRADLE_USER_HOME && existsSync(`${TOOLS}/gradle-home`)) env.GRADLE_USER_HOME = `${TOOLS}/gradle-home`;
if (!existsSync("android/local.properties") && env.ANDROID_HOME) writeFileSync("android/local.properties", `sdk.dir=${env.ANDROID_HOME.replace(/\\/g, "/")}\n`);

const run = (cmd, cwd = ".") => execSync(cmd, { stdio: "inherit", cwd, env });
run("npm run build");
run("npx cap sync android");
run(process.platform === "win32" ? ".\\gradlew.bat assembleRelease" : "./gradlew assembleRelease", "android");

const out = "android/app/build/outputs/apk/release/app-release.apk";
mkdirSync("dist-apk", { recursive: true });
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const target = join("dist-apk", `Mneme-${version}.apk`);
copyFileSync(out, target);
console.log(`\nAPK ready: ${target}`);
