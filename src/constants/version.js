// Centralized version source of truth
// Reads the version from the extension manifest via Chrome APIs

/**
 * Get the current extension version from the manifest
 * @returns {string} semantic version string
 */
export function getExtensionVersion() {
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
      const manifest = chrome.runtime.getManifest();
      return (manifest && manifest.version) ? manifest.version : '0.0.0';
    }
  } catch (error) {
    // No-op: fall through to default
  }
  return '0.0.0';
}

// Snapshot the version so consumers can import a stable value
export const VERSION = getExtensionVersion();


