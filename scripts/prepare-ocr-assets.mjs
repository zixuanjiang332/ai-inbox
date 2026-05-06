import { copyFile, mkdir, readdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const vendorDir = join(rootDir, "public", "vendor");

async function copyRequiredFile(from, to) {
  await mkdir(dirname(to), { recursive: true });
  await copyFile(from, to);
}

async function copyTesseractCoreFiles() {
  const sourceDir = join(rootDir, "node_modules", "tesseract.js-core");
  const targetDir = join(vendorDir, "tesseract-core");
  const files = (await readdir(sourceDir)).filter((fileName) =>
    /^tesseract-core.*\.wasm\.js$/.test(fileName),
  );

  if (files.length === 0) {
    throw new Error("No tesseract.js-core wasm loader files were found.");
  }

  await Promise.all(
    files.map((fileName) =>
      copyRequiredFile(join(sourceDir, fileName), join(targetDir, fileName)),
    ),
  );
}

await Promise.all([
  copyRequiredFile(
    join(rootDir, "node_modules", "tesseract.js", "dist", "worker.min.js"),
    join(vendorDir, "tesseract", "worker.min.js"),
  ),
  copyRequiredFile(
    join(
      rootDir,
      "node_modules",
      "@tesseract.js-data",
      "eng",
      "4.0.0_best_int",
      "eng.traineddata.gz",
    ),
    join(vendorDir, "tessdata", "4.0.0_best_int", "eng.traineddata.gz"),
  ),
  copyRequiredFile(
    join(
      rootDir,
      "node_modules",
      "@tesseract.js-data",
      "chi_sim",
      "4.0.0_best_int",
      "chi_sim.traineddata.gz",
    ),
    join(vendorDir, "tessdata", "4.0.0_best_int", "chi_sim.traineddata.gz"),
  ),
  copyTesseractCoreFiles(),
]);
