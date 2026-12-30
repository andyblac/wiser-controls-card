import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  cpSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
test("production build references shared artwork without embedding PNGs", () => {
  const directory = mkdtempSync(join(tmpdir(), "wiser-shared-images-"));
  try {
    for (const name of ["src", "scripts", "package.json"]) {
      cpSync(join(root, name), join(directory, name), { recursive: true });
    }
    symlinkSync(
      join(root, "node_modules"),
      join(directory, "node_modules"),
      "dir",
    );
    // Building must no longer depend on the old private artwork directory.
    rmSync(join(directory, "src/images"), { recursive: true, force: true });
    execFileSync(process.execPath, ["scripts/build.mjs"], { cwd: directory });
    for (const name of ["wiser-controls-card.js", "wiser-rooms-card.js"]) {
      const bundle = readFileSync(join(directory, "dist", name), "utf8");
      assert.doesNotMatch(bundle, /data:image\/png;base64,/);
      assert.doesNotMatch(bundle, /__WISER_DEVICE_IMAGE_/);
      const images = new Set(
        bundle.match(/\/wiser\/images\/devices\/[a-z0-9-]+\.png/g),
      );
      assert.equal(images.size, 19);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
