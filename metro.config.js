const fs = require("node:fs");
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);
const withCss = withNativeWind(config, { input: "./src/global.css" });

// NativeWind's css-interop eagerly reads react-native's deprecated ImageBackground
// export, which logs a warning even though this app never renders it.
const CSS_INTEROP_COMPONENTS = path.resolve(
  __dirname,
  "node_modules/react-native-css-interop/dist/runtime/components.js",
);
const PATCHED_COMPONENTS = path.resolve(
  __dirname,
  "node_modules/react-native-css-interop/dist/runtime/components.focus-lofi.js",
);

function writePatchedCssInteropComponents() {
  const source = fs.readFileSync(CSS_INTEROP_COMPONENTS, "utf8");
  const patched = source.replace(
    /\(0, api_1\.remapProps\)\(react_native_1\.ImageBackground, \{[\s\S]*?\}\);\n/,
    "",
  );
  fs.mkdirSync(path.dirname(PATCHED_COMPONENTS), { recursive: true });
  fs.writeFileSync(PATCHED_COMPONENTS, patched);
}

writePatchedCssInteropComponents();

const previousResolveRequest = withCss.resolver.resolveRequest;
withCss.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolved = previousResolveRequest
    ? previousResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
  if (resolved?.filePath && path.resolve(resolved.filePath) === CSS_INTEROP_COMPONENTS) {
    return { ...resolved, filePath: PATCHED_COMPONENTS };
  }
  return resolved;
};

module.exports = withCss;
