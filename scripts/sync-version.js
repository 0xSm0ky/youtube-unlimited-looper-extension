#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

function readJSON(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJSON(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function main() {
  const repoRoot = path.resolve(__dirname, '..');
  const pkgPath = path.resolve(repoRoot, 'package.json');
  const manifestPath = path.resolve(repoRoot, 'manifest.json');

  const pkg = readJSON(pkgPath);
  const manifest = readJSON(manifestPath);

  const pkgVersion = pkg.version;
  const manifestVersion = manifest.version;

  if (!pkgVersion) {
    console.error('sync-version: package.json has no version field');
    process.exit(1);
  }

  if (manifestVersion !== pkgVersion) {
    manifest.version = pkgVersion;
    writeJSON(manifestPath, manifest);
    console.log(`sync-version: Updated manifest.json version ${manifestVersion} -> ${pkgVersion}`);
  } else {
    console.log('sync-version: manifest.json is already in sync');
  }
}

main();


