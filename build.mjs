import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: "dist/index.cjs",
  banner: {
    js: "#!/usr/bin/env node",
  },
});

console.log("Bundle succeeded: dist/index.cjs");
