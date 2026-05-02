// Looper for YouTube Storage Manager
import { CONFIG } from "../constants/config.js";

/**
 * Manages all storage operations for the Looper for YouTube extension
 */
export class StorageManager {
  constructor() {
    this.cache = new Map();
  }

  /**
   * Get settings from storage
   * @returns {Promise<Object>} Settings object
   */
  async getSettings() {
    try {
      const cacheKey = "settings";
      if (this.cache.has(cacheKey)) {
        return this.cache.get(cacheKey);
      }

      const result = await chrome.storage.sync.get([
        CONFIG.STORAGE.SETTINGS_KEY,
      ]);
      const settings = {
        ...CONFIG.DEFAULT_SETTINGS,
        ...result[CONFIG.STORAGE.SETTINGS_KEY],
      };

      this.cache.set(cacheKey, settings);
      return settings;
    } catch (error) {
      console.error("StorageManager: Error getting settings:", error);
      return CONFIG.DEFAULT_SETTINGS;
    }
  }

  /**
   * Save settings to storage
   * @param {Object} settings - Settings to save
   * @returns {Promise<boolean>} Success status
   */
  async saveSettings(settings) {
    try {
      await chrome.storage.sync.set({
        [CONFIG.STORAGE.SETTINGS_KEY]: settings,
      });
      this.cache.set("settings", settings);
      return true;
    } catch (error) {
      console.error("StorageManager: Error saving settings:", error);
      return false;
    }
  }

  /**
   * Get video state from storage
   * @param {string} videoId - YouTube video ID
   * @returns {Promise<Object|null>} Video state or null
   */
  async getVideoState(videoId) {
    if (!videoId) return null;

    try {
      const cacheKey = `video_${videoId}`;
      if (this.cache.has(cacheKey)) {
        return this.cache.get(cacheKey);
      }

      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}${videoId}`;
      const result = await chrome.storage.local.get([key]);
      const state = result[key] || null;

      if (state) {
        this.cache.set(cacheKey, state);
      }

      return state;
    } catch (error) {
      console.error("StorageManager: Error getting video state:", error);
      return null;
    }
  }

  /**
   * Save video state to storage
   * @param {string} videoId - YouTube video ID
   * @param {Object} state - Video state to save
   * @returns {Promise<boolean>} Success status
   */
  async saveVideoState(videoId, state) {
    if (!videoId) return false;

    try {
      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}${videoId}`;
      const stateWithTimestamp = {
        ...state,
        timestamp: Date.now(),
      };

      await chrome.storage.local.set({ [key]: stateWithTimestamp });

      const cacheKey = `video_${videoId}`;
      this.cache.set(cacheKey, stateWithTimestamp);

      return true;
    } catch (error) {
      // Fallback: delegate to background service worker (content script may be unloading)
      try {
        const stateWithTimestamp = {
          ...state,
          timestamp: Date.now(),
        };
        const response = await chrome.runtime.sendMessage({
          type: CONFIG.MESSAGES.SAVE_VIDEO_STATE,
          videoId,
          state: stateWithTimestamp,
        });
        if (response && response.success) {
          const cacheKey = `video_${videoId}`;
          this.cache.set(cacheKey, stateWithTimestamp);
          return true;
        }
      } catch (fallbackError) {
        // Swallow and report original + fallback failure
        console.error(
          "StorageManager: Error saving video state (fallback failed):",
          fallbackError
        );
      }
      console.error("StorageManager: Error saving video state:", error);
      return false;
    }
  }

  /**
   * Clear all stored data
   * @returns {Promise<boolean>} Success status
   */
  async clearAllData() {
    try {
      await chrome.storage.local.clear();
      this.cache.clear();
      return true;
    } catch (error) {
      console.error("StorageManager: Error clearing all data:", error);
      return false;
    }
  }

  /**
   * Get all video states (for backup/export)
   * @returns {Promise<Object>} All video states
   */
  async getAllVideoStates() {
    try {
      const result = await chrome.storage.local.get();
      const videoStates = {};

      for (const [key, value] of Object.entries(result)) {
        if (key.startsWith(CONFIG.STORAGE.VIDEO_STATE_PREFIX)) {
          const videoId = key.replace(CONFIG.STORAGE.VIDEO_STATE_PREFIX, "");
          videoStates[videoId] = value;
        }
      }

      return videoStates;
    } catch (error) {
      console.error("StorageManager: Error getting all video states:", error);
      return {};
    }
  }

  /**
   * Remove video state
   * @param {string} videoId - YouTube video ID
   * @returns {Promise<boolean>} Success status
   */
  async removeVideoState(videoId) {
    if (!videoId) return false;

    try {
      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}${videoId}`;
      await chrome.storage.local.remove([key]);

      const cacheKey = `video_${videoId}`;
      this.cache.delete(cacheKey);

      return true;
    } catch (error) {
      console.error("StorageManager: Error removing video state:", error);
      return false;
    }
  }

  /**
   * Clear cache
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * Get cache size
   * @returns {number} Number of cached items
   */
  getCacheSize() {
    return this.cache.size;
  }

  /**
   * Save a song with its sections
   * @param {Object} songData - Song data to save
   * @returns {Promise<boolean>} Success status
   */
  async saveSong(songData) {
    try {
      const { videoId, title, duration, url, sections = [] } = songData;

      if (!videoId || !title) {
        throw new Error("Video ID and title are required");
      }

      // No limit check - allow unlimited songs
      const savedSongs = await this.getSavedSongs();
      const existingSongIndex = savedSongs.findIndex(
        (song) => song.videoId === videoId
      );

      const song = {
        videoId,
        title,
        duration,
        url,
        sections,
        savedAt: Date.now(),
        lastUpdated: Date.now(),
      };

      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}song_${videoId}`;
      await chrome.storage.local.set({ [key]: song });

      const cacheKey = `song_${videoId}`;
      this.cache.set(cacheKey, song);

      return true;
    } catch (error) {
      console.error("StorageManager: Error saving song:", error);
      throw error;
    }
  }

  /**
   * Get all saved songs
   * @returns {Promise<Array>} Array of saved songs
   */
  async getSavedSongs() {
    try {
      const result = await chrome.storage.local.get();
      const songs = [];

      for (const [key, value] of Object.entries(result)) {
        if (key.startsWith(`${CONFIG.STORAGE.VIDEO_STATE_PREFIX}song_`)) {
          songs.push(value);
        }
      }

      // Sort by last updated (most recent first)
      songs.sort((a, b) => (b.lastUpdated || 0) - (a.lastUpdated || 0));

      return songs;
    } catch (error) {
      console.error("StorageManager: Error getting saved songs:", error);
      return [];
    }
  }

  /**
   * Get a specific saved song
   * @param {string} videoId - YouTube video ID
   * @returns {Promise<Object|null>} Song data or null
   */
  async getSavedSong(videoId) {
    if (!videoId) return null;

    try {
      const cacheKey = `song_${videoId}`;
      if (this.cache.has(cacheKey)) {
        return this.cache.get(cacheKey);
      }

      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}song_${videoId}`;
      const result = await chrome.storage.local.get([key]);
      const song = result[key] || null;

      if (song) {
        this.cache.set(cacheKey, song);
      }

      return song;
    } catch (error) {
      console.error("StorageManager: Error getting saved song:", error);
      return null;
    }
  }

  /**
   * Add a section to a saved song
   * @param {string} videoId - YouTube video ID
   * @param {Object} section - Section data {name, pointA, pointB, description}
   * @returns {Promise<boolean>} Success status
   */
  async addSectionToSong(videoId, section) {
    try {
      const song = await this.getSavedSong(videoId);
      if (!song) {
        throw new Error("Song not found");
      }

      const newSection = {
        id: Date.now().toString(),
        name: section.name || `Section ${song.sections.length + 1}`,
        pointA: section.pointA,
        pointB: section.pointB,
        description: section.description || "",
        createdAt: Date.now(),
      };

      song.sections.push(newSection);
      song.lastUpdated = Date.now();

      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}song_${videoId}`;
      await chrome.storage.local.set({ [key]: song });

      const cacheKey = `song_${videoId}`;
      this.cache.set(cacheKey, song);

      return true;
    } catch (error) {
      console.error("StorageManager: Error adding section to song:", error);
      throw error;
    }
  }

  /**
   * Remove a section from a saved song
   * @param {string} videoId - YouTube video ID
   * @param {string} sectionId - Section ID to remove
   * @returns {Promise<boolean>} Success status
   */
  async removeSectionFromSong(videoId, sectionId) {
    try {
      const song = await this.getSavedSong(videoId);
      if (!song) {
        throw new Error("Song not found");
      }

      song.sections = song.sections.filter(
        (section) => section.id !== sectionId
      );
      song.lastUpdated = Date.now();

      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}song_${videoId}`;
      await chrome.storage.local.set({ [key]: song });

      const cacheKey = `song_${videoId}`;
      this.cache.set(cacheKey, song);

      return true;
    } catch (error) {
      console.error("StorageManager: Error removing section from song:", error);
      throw error;
    }
  }

  /**
   * Delete a saved song completely
   * @param {string} videoId - YouTube video ID
   * @returns {Promise<boolean>} Success status
   */
  async deleteSavedSong(videoId) {
    try {
      const key = `${CONFIG.STORAGE.VIDEO_STATE_PREFIX}song_${videoId}`;
      await chrome.storage.local.remove([key]);

      const cacheKey = `song_${videoId}`;
      this.cache.delete(cacheKey);

      return true;
    } catch (error) {
      console.error("StorageManager: Error deleting saved song:", error);
      return false;
    }
  }

  /**
   * Check if maximum songs limit is reached
   * @returns {Promise<boolean>} True if limit reached (always false now - unlimited)
   */
  async isMaxSongsReached() {
    try {
      // No limit - always return false to allow unlimited songs
      return false;
    } catch (error) {
      console.error("StorageManager: Error checking max songs limit:", error);
      return false;
    }
  }

  /**
   * Completely clear all data for a video (song and video state)
   * @param {string} videoId - YouTube video ID
   * @returns {Promise<boolean>} Success status
   */
  async clearAllVideoData(videoId) {
    try {
      if (!videoId) return false;

      // Delete the saved song
      await this.deleteSavedSong(videoId);

      // Delete the video state
      await this.removeVideoState(videoId);

      return true;
    } catch (error) {
      console.error("StorageManager: Error clearing all video data:", error);
      return false;
    }
  }
}
