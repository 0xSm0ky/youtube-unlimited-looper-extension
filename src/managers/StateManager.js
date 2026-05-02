// Looper for YouTube State Manager
import { CONFIG } from '../constants/config.js';
import { validateSection, generateSectionName, sanitizeSectionName } from '../utils/helpers.js';

/**
 * Manages the state of the Looper for YouTube including points, sections, and looping status
 */
export class StateManager {
  constructor(storageManager) {
    this.storageManager = storageManager;
    this.reset();
    
    // Event listeners
    this.listeners = new Map();
  }

  /**
   * Reset all state to initial values
   */
  reset() {
    this.videoId = null;
    this.pointA = null;
    this.pointB = null;
    this.isLooping = false;
    this.savedSections = [];
    this.currentSectionIndex = -1;
    this.settings = { ...CONFIG.DEFAULT_SETTINGS };
    this.isInitialized = false;
  }

  /**
   * Immediately clear looping state without saving
   */
  clearLoopingState() {
    this.isLooping = false;
    this.pointA = null;
    this.pointB = null;
    this.currentSectionIndex = -1;

    
    // Emit events to update UI immediately
    this.emit('loopingStopped');
    this.emit('pointsCleared');
  }

  /**
   * Initialize state for a new video
   * @param {string} videoId - YouTube video ID
   */
  async initializeVideo(videoId) {
    
    if (this.videoId === videoId && this.isInitialized) {
       
      return;
    }

    // Save current video state before switching to new video
    if (this.videoId && this.videoId !== videoId) {
       
      await this.saveVideoState();
    }

    // Immediately clear all state for new video to prevent UI showing old state
     
    this.clearLoopingState();
    this.savedSections = [];
    this.legacyState = null;
    
    // Reset state for new video
    this.reset();
    this.videoId = videoId;
    
     
    await this.loadSettings();
    await this.loadVideoState();
    this.isInitialized = true;
    
     
    this.emit('videoInitialized', { videoId });
  }

  /**
   * Load settings from storage
   */
  async loadSettings() {
    try {
      this.settings = await this.storageManager.getSettings();
      this.emit('settingsLoaded', this.settings);
    } catch (error) {
      console.error('StateManager: Error loading settings:', error);
    }
  }

  /**
   * Save settings to storage
   * @param {Object} newSettings - Settings to save
   */
  async saveSettings(newSettings) {
    try {
      this.settings = { ...this.settings, ...newSettings };
      await this.storageManager.saveSettings(this.settings);
      this.emit('settingsChanged', this.settings);
    } catch (error) {
      console.error('StateManager: Error saving settings:', error);
    }
  }

  /**
   * Get auto-load setting value
   * @returns {boolean} Whether auto-loading is enabled
   */
  get autoLoadEnabled() {
    return this.settings.autoLoadSavedSections === true;
  }

  /**
   * Load video state from storage
   */
  async loadVideoState() {
    if (!this.videoId) return;

    try {
      const state = await this.storageManager.getVideoState(this.videoId);
      
      if (state) {
        // Load saved sections (backward compatibility with 'loops')
        this.savedSections = state.sections || state.loops || [];
        
        // Only restore A-B points and looping state if auto-loading is enabled
        if (this.autoLoadEnabled) {
          this.pointA = state.a !== undefined ? state.a : null;
          this.pointB = state.b !== undefined ? state.b : null;
          this.isLooping = state.active || false;
           
        } else {
          // Don't restore A-B points or looping state when auto-loading is disabled
          this.pointA = null;
          this.pointB = null;
          this.isLooping = false;
           
        }
        
        // Auto-select first saved section if available and auto-loading is enabled
        if (this.savedSections.length > 0) {
          if (this.autoLoadEnabled) {

            this.loadSection(0, true); // isAutoLoad = true
          } else {
             
            // Don't auto-apply sections, just load them into memory
            this.currentSectionIndex = -1; // No section is currently selected
          }
        } else {
          // No saved sections - clear any lingering A-B points
          this.pointA = null;
          this.pointB = null;
          this.isLooping = false;
          this.currentSectionIndex = -1;
        }
        
        // Store legacy state for potential restoration
        if (state.a !== undefined && state.b !== undefined) {
          this.legacyState = { a: state.a, b: state.b };
        }
        
        this.emit('videoStateLoaded', {
          sectionsCount: this.savedSections.length,
          hasLegacyState: !!this.legacyState,
          pointA: this.pointA,
          pointB: this.pointB,
          isLooping: this.isLooping
        });
      } else {
        // No saved state for this video - reset to clean state
        this.savedSections = [];
        this.pointA = null;
        this.pointB = null;
        this.isLooping = false;
        this.currentSectionIndex = -1;
        this.legacyState = null;
        
        this.emit('videoStateLoaded', {
          sectionsCount: 0,
          hasLegacyState: false,
          pointA: null,
          pointB: null,
          isLooping: false
        });
      }
    } catch (error) {
      console.error('StateManager: Error loading video state:', error);
    }
  }

  /**
   * Save current video state to storage
   */
  async saveVideoState() {
    if (!this.videoId) return;

    try {
      const state = {
        sections: this.savedSections,
        loops: this.savedSections, // Backward compatibility
        // Keep legacy format for backward compatibility
        a: this.pointA,
        b: this.pointB,
        active: this.isLooping
      };

      await this.storageManager.saveVideoState(this.videoId, state);
      this.emit('videoStateSaved', state);
    } catch (error) {
      console.error('StateManager: Error saving video state:', error);
    }
  }

  /**
   * Set point A
   * @param {number} time - Time in seconds
   */
  setPointA(time) {
     
    this.pointA = Math.max(0, time);
    this.currentSectionIndex = -1; // Mark as unsaved section
    this.saveVideoState();
     
    this.emit('pointAChanged', this.pointA);
  }

  /**
   * Set point B
   * @param {number} time - Time in seconds
   * @param {number} maxTime - Maximum allowed time (video duration)
   */
  setPointB(time, maxTime = Infinity) {
    this.pointB = Math.max(0, Math.min(time, maxTime));
    
    // Ensure B is after A
    if (this.pointA !== null && this.pointB <= this.pointA) {
      this.pointB = this.pointA + CONFIG.VIDEO.MIN_SECTION_DURATION;
    }
    
    this.currentSectionIndex = -1; // Mark as unsaved section
    this.saveVideoState();
    this.emit('pointBChanged', this.pointB);
  }

  /**
   * Clear both points
   */
  clearPoints() {
    this.pointA = null;
    this.pointB = null;
    this.isLooping = false;
    this.currentSectionIndex = -1;
    this.saveVideoState();
    this.emit('pointsCleared');
    // Emit the necessary events to update UI immediately
    this.emit('pointAChanged', null);
    this.emit('pointBChanged', null);
    this.emit('loopingToggled', false);
  }

  /**
   * Toggle looping state
   * @returns {boolean} New looping state
   */
  toggleLooping() {
    if (!this.canLoop()) {
      return false;
    }

    this.isLooping = !this.isLooping;
    this.saveVideoState();
    this.emit('loopingToggled', this.isLooping);
    return this.isLooping;
  }

  /**
   * Start looping
   */
  startLooping() {
    if (this.canLoop()) {
      this.isLooping = true;
      this.saveVideoState();
      this.emit('loopingStarted');
    }
  }

  /**
   * Stop looping
   */
  stopLooping() {
    this.isLooping = false;
    this.saveVideoState();
    this.emit('loopingStopped');
  }

  /**
   * Check if looping is possible
   * @returns {boolean} True if can loop
   */
  canLoop() {
    return this.pointA !== null && 
           this.pointB !== null && 
           this.pointB > this.pointA;
  }

  /**
   * Nudge point A
   * @param {number} direction - Direction (-1 or 1)
   */
  nudgeA(direction) {
    if (this.pointA === null) {
       
      return;
    }

    const step = this.settings.nudgeStep / 1000; // Convert to seconds
    const oldA = this.pointA;
    this.pointA = Math.max(0, this.pointA + (direction * step));
    
    if (this.pointB !== null && this.pointA >= this.pointB) {
      this.pointA = this.pointB - CONFIG.VIDEO.MIN_SECTION_DURATION;
    }
    

    
    this.saveVideoState();
    this.emit('pointAChanged', this.pointA);
    this.emit('pointANudged', { direction, newTime: this.pointA });
  }

  /**
   * Nudge point B
   * @param {number} direction - Direction (-1 or 1)
   * @param {number} maxTime - Maximum allowed time (video duration)
   */
  nudgeB(direction, maxTime = Infinity) {
    if (this.pointB === null) {
       
      return;
    }

    const step = this.settings.nudgeStep / 1000; // Convert to seconds
    const oldB = this.pointB;
    this.pointB = Math.min(maxTime, this.pointB + (direction * step));
    
    if (this.pointA !== null && this.pointB <= this.pointA) {
      this.pointB = this.pointA + CONFIG.VIDEO.MIN_SECTION_DURATION;
    }
    

    
    this.saveVideoState();
    this.emit('pointBChanged', this.pointB);
    this.emit('pointBNudged', { direction, newTime: this.pointB });
  }

  /**
   * Save current A-B points as a named section
   * @param {string} name - Section name
   * @returns {boolean} Success status
   */
  saveCurrentSection(name) {
    if (!this.canLoop() || !name?.trim()) {
      return false;
    }

    const sanitizedName = sanitizeSectionName(name);
    if (!sanitizedName) {
      return false;
    }

    const newSection = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      name: sanitizedName,
      a: this.pointA,
      b: this.pointB,
      created: Date.now()
    };

    // No limit check needed - unlimited sections allowed

    this.savedSections.push(newSection);
    this.currentSectionIndex = this.savedSections.length - 1;
    this.saveVideoState();
    

    
    this.emit('sectionSaved', newSection);
    return true;
  }

  /**
   * Save changes to the currently selected section (updates A/B)
   * @returns {boolean} Success status
   */
  saveCurrentSectionChanges() {
    const index = this.currentSectionIndex;
    if (index < 0 || index >= this.savedSections.length) return false;
    if (!this.canLoop()) return false;

    const section = this.savedSections[index];
    // Only update if changed
    if (section.a === this.pointA && section.b === this.pointB) return false;

    section.a = this.pointA;
    section.b = this.pointB;
    section.lastUpdated = Date.now();
    this.savedSections[index] = section;
    this.saveVideoState();
    this.emit('sectionSaved', section);
    return true;
  }

  /**
   * Load a saved section
   * @param {number} index - Section index
   * @param {boolean} isAutoLoad - Whether this is an auto-load operation
   * @returns {boolean} Success status
   */
  loadSection(index, isAutoLoad = false) {
    if (index < 0 || index >= this.savedSections.length) {
      return false;
    }

    const section = this.savedSections[index];
    if (!validateSection(section)) {
      return false;
    }

    this.pointA = section.a;
    this.pointB = section.b;
    this.currentSectionIndex = index;
    
    this.emit('sectionLoaded', { section, index, isAutoLoad });
    return true;
  }

  /**
   * Activate a saved section (load + seek + enable loop)
   * @param {number} index - Section index
   * @param {boolean} autoSeek - Whether to automatically seek to Point A (default: true)
   * @param {boolean} autoLoop - Whether to automatically enable looping (default: true)
   * @param {boolean} isAutoLoad - Whether this is an auto-load operation (default: false)
   * @returns {boolean} Success status
   */
  activateSection(index, autoSeek = true, autoLoop = true, isAutoLoad = false) {
    if (!this.loadSection(index, isAutoLoad)) {
      return false;
    }

    const section = this.savedSections[index];
    
    // Enable looping if requested
    if (autoLoop) {
      this.isLooping = true;
    }
    
    // Emit section activation event with additional parameters
    this.emit('sectionActivated', { 
      section, 
      index, 
      autoSeek, 
      autoLoop,
      isAutoLoad,
      shouldSeek: autoSeek && this.pointA !== null
    });
    
    return true;
  }

  /**
   * Delete a saved section
   * @param {number} index - Section index
   * @returns {boolean} Success status
   */
  deleteSection(index) {
    if (index < 0 || index >= this.savedSections.length) {
      return false;
    }

    const deletedSection = this.savedSections.splice(index, 1)[0];
    
    // Handle current section deletion and loop management
    const wasCurrentSection = (this.currentSectionIndex === index);
    const wasLooping = this.isLooping;
    
    // Adjust current index
    if (this.savedSections.length === 0) {
      // No sections left - clear everything and stop looping
      this.currentSectionIndex = -1;
      this.pointA = null;
      this.pointB = null;
      this.isLooping = false;
      
      if (wasLooping) {
        this.emit('loopingStopped');
         
      }
    } else {
      // Other sections exist
      if (wasCurrentSection) {
        // The currently playing section was deleted
        if (wasLooping) {
          this.isLooping = false;
          this.emit('loopingStopped');
           
        }
        
        // Select the next available section (or previous if it was the last)
        const newIndex = Math.min(index, this.savedSections.length - 1);
        this.loadSection(newIndex);
         
      } else if (this.currentSectionIndex > index) {
        // A section before the current one was deleted - adjust index
        this.currentSectionIndex--;
      }
      // If a section after the current one was deleted, no adjustment needed
    }
    
    this.saveVideoState();
    
    // Sync with song storage - delete song if no sections remain
    this.syncSectionDeletionWithSongStorage(deletedSection);
    
    this.emit('sectionDeleted', { deletedSection, index });
    return true;
  }

  /**
   * Sync section deletion with song storage
   * @param {Object} deletedSection - The deleted section
   */
  async syncSectionDeletionWithSongStorage(deletedSection) {
    try {
      if (!this.videoId) return;
      
       
      
      // If no sections remain, clear everything
      if (this.savedSections.length === 0) {
         
        await this.storageManager.clearAllVideoData(this.videoId);
        
        // Clear all state
        this.pointA = null;
        this.pointB = null;
        this.isLooping = false;
        this.currentSectionIndex = -1;
        
         
      } else if (deletedSection.id) {
        // Remove the specific section from the song
         
        await this.storageManager.removeSectionFromSong(this.videoId, deletedSection.id);
      }
    } catch (error) {
      console.error('StateManager: Error syncing section deletion with song storage:', error);
    }
  }

  /**
   * Navigate to previous section
   * @returns {boolean} Success status
   */
  previousSection() {
    if (this.savedSections.length === 0) {
      return false;
    }

    const newIndex = this.currentSectionIndex <= 0 
      ? this.savedSections.length - 1 
      : this.currentSectionIndex - 1;
      
    return this.activateSection(newIndex);
  }

  /**
   * Navigate to next section
   * @returns {boolean} Success status
   */
  nextSection() {
    if (this.savedSections.length === 0) {
      return false;
    }

    const newIndex = this.currentSectionIndex >= this.savedSections.length - 1 
      ? 0 
      : this.currentSectionIndex + 1;
      
    return this.activateSection(newIndex);
  }

  /**
   * Generate default section name
   * @returns {string} Generated name
   */
  generateDefaultSectionName() {
    if (!this.canLoop()) {
      return 'New Section';
    }

    const duration = this.pointB - this.pointA;
    return generateSectionName(duration, this.savedSections.length);
  }

  /**
   * Get current section info
   * @returns {Object|null} Current section or null
   */
  getCurrentSection() {
    if (this.currentSectionIndex >= 0 && this.currentSectionIndex < this.savedSections.length) {
      return this.savedSections[this.currentSectionIndex];
    }
    return null;
  }

  /**
   * Restore legacy state (for backward compatibility)
   */
  restoreLegacyState() {
    if (this.legacyState && !this.pointA && !this.pointB) {
      this.pointA = this.legacyState.a;
      this.pointB = this.legacyState.b;
      this.legacyState = null;
      this.emit('legacyStateRestored', { a: this.pointA, b: this.pointB });
    }
  }

  /**
   * Get current state summary
   * @returns {Object} State summary
   */
  getStateSummary() {
    return {
      videoId: this.videoId,
      pointA: this.pointA,
      pointB: this.pointB,
      isLooping: this.isLooping,
      canLoop: this.canLoop(),
      savedSections: this.savedSections.length,
      currentSectionIndex: this.currentSectionIndex,
      currentSection: this.getCurrentSection(),
      hasUnsavedSection: this.canLoop() && this.currentSectionIndex === -1,
      settings: { ...this.settings }
    };
  }

  /**
   * Add event listener
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  /**
   * Remove event listener
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   */
  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  /**
   * Emit event
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`StateManager: Error in event listener for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Cleanup
   */
  destroy() {
    this.listeners.clear();
    this.reset();
  }
}
