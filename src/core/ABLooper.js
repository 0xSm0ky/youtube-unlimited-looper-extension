// Looper for YouTube Core Class - Modular Version
import { CONFIG } from '../constants/config.js';
import { isYouTubePage, extractVideoId } from '../utils/helpers.js';
import { StorageManager } from '../managers/StorageManager.js';
import { StateManager } from '../managers/StateManager.js';
import { EventHandler } from '../managers/EventHandler.js';
import { TimelineManager } from '../managers/TimelineManager.js';
import { UIManager } from '../ui/UIManager.js';
import { NotificationSystem } from '../ui/NotificationSystem.js';
import { ModalSystem } from '../ui/ModalSystem.js';

/**
 * Main Looper for YouTube class that coordinates all components
 */
export class ABLooper {
  constructor() {
    this.isInitialized = false;
    this.video = null;
    this.videoId = null;
    
    // Initialize managers
    this.storageManager = new StorageManager();
    this.stateManager = new StateManager(this.storageManager);
    this.notificationSystem = new NotificationSystem();
    this.modalSystem = new ModalSystem(this.stateManager);
    
    // UI and event managers (initialized after video setup)
    this.uiManager = null;
    this.eventHandler = null;
    this.timelineManager = null;
    
    // Settings (will be loaded during initialization)
    this.settings = CONFIG.DEFAULT_SETTINGS;
    
    // Internal flags to prevent duplicate listener wiring
    this._notificationsConnected = false;

    // Keep ABLooper settings in sync with StateManager
    this.stateManager.on('settingsChanged', (newSettings) => {
      this.settings = { ...this.settings, ...newSettings };
    });
    
    this.init();
  }

  /**
   * Initialize the Looper for YouTube
   */
  async init() {
    try {
      // Check if we're on YouTube
      if (!isYouTubePage()) {
        return;
      }

      // Load settings
      await this.loadSettings();

      // Initialize UI components early (they'll be ready when needed)
      this.initializeUIComponents();
      
      // Wait for YouTube to be ready
      await this.waitForYouTube();
      
      // Setup navigation listeners
      this.setupNavigationListeners();
      
      // Setup message listener for modal testing
      this.setupMessageListener();
      
      this.isInitialized = true;
    } catch (error) {
      console.error('ABLooper: Initialization error:', error);
    }
  }

  /**
   * Load settings from storage
   */
  async loadSettings() {
    try {
      const settings = await this.storageManager.getSettings();
      this.settings = { ...CONFIG.DEFAULT_SETTINGS, ...settings };
    } catch (error) {
      console.error('ABLooper: Error loading settings:', error);
      this.settings = CONFIG.DEFAULT_SETTINGS;
    }
  }

  /**
   * Wait for YouTube video element to be available
   */
  async waitForYouTube() {
    return new Promise((resolve) => {
      const checkForVideo = () => {
        const video = document.querySelector(CONFIG.YOUTUBE.VIDEO_SELECTOR);
        if (video && video.src) {
          this.setupForVideo();
          resolve();
        } else {
          setTimeout(checkForVideo, 500);
        }
      };
      checkForVideo();
    });
  }

  /**
   * Setup navigation listeners for YouTube SPA
   */
  setupNavigationListeners() {
    let lastUrl = location.href;
    
    const observer = new MutationObserver(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        this.handleNavigation();
      }
    });
    
    observer.observe(document, { subtree: true, childList: true });
    
    // YouTube-specific events
    window.addEventListener('yt-navigate-start', () => this.handleNavigation());
    window.addEventListener('yt-navigate-finish', () => this.setupForVideo());
  }

  /**
   * Setup message listener for modal testing
   */
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      // No debug messages handled here in production cleanup
    });
  }

  /**
   * Handle navigation changes
   */
  async handleNavigation() {
     
    
    // Immediately clear any active looping state
    if (this.stateManager && this.stateManager.isLooping) {
      this.stateManager.stopLooping();
    }
    
    await this.cleanup();
    setTimeout(() => this.setupForVideo(), 1000);
  }

  /**
   * Setup for current video
   */
  async setupForVideo() {
    try {
      const video = document.querySelector(CONFIG.YOUTUBE.VIDEO_SELECTOR);
      if (!video) {
        setTimeout(() => this.setupForVideo(), 500);
        return;
      }

      const videoId = extractVideoId();
      if (!videoId) {
        return;
      }

      // Skip if same video
      if (this.video === video && this.videoId === videoId) {
        return;
      }

      this.video = video;
      this.videoId = videoId;

      // Initialize state for this video
      await this.stateManager.initializeVideo(videoId);
      
      // Load saved song sections into state manager (this will override if needed)
      await this.loadSavedSongSections();

      // Initialize UI components if not already done
      if (!this.uiManager || !this.eventHandler) {
        this.initializeUIComponents();
      }

      // Update UI for current video (after state is loaded)
      if (this.uiManager) {
        this.uiManager.updateUI();
      }

      // Injected page script no longer required

      // Setup video event listeners
      this.setupVideoListeners();

      // Force refresh timeline to ensure markers are properly positioned for new video
      if (this.timelineManager) {
        setTimeout(() => {
          // Ensure timeline is hidden by default for new videos
          if (this.timelineManager && this.timelineManager.isReady()) {
            this.timelineManager.hide();
            this.forceRefreshTimeline();
          }
        }, 1000); // Small delay to ensure video is fully loaded
      }
    } catch (error) {
      console.error('ABLooper: Error setting up video:', error);
    }
  }

  /**
   * Initialize UI components
   */
  initializeUIComponents() {
    try {
      // Initialize UI Manager
      if (!this.uiManager) {
        this.uiManager = new UIManager(this.stateManager);
        this.uiManager.createUI();
      }

      // Initialize Event Handler
      if (!this.eventHandler) {
        this.eventHandler = new EventHandler(this.stateManager, this.uiManager);
        this.eventHandler.activate();
      }

      // Initialize Timeline Manager
      if (!this.timelineManager) {
        this.timelineManager = new TimelineManager(this.stateManager);
      }

      // Connect components
      this.connectComponents();
       
    } catch (error) {
      console.error('ABLooper: Error initializing UI components:', error);
    }
  }

  /**
   * Connect components with event handlers
   */
  connectComponents() {
    // Setup UI event handlers
    if (this.uiManager) {
      this.uiManager.setEventHandler((event, data) => {
        this.handleUIEvent(event, data);
      });
    }

    // Connect timeline manager to event handler
    if (this.eventHandler && this.timelineManager) {
      this.eventHandler.setTimelineManager(this.timelineManager);
    }

    // Setup notifications only once to avoid duplicate toasts
    if (!this._notificationsConnected) {
      // Setup state change notifications
      this.setupStateNotifications();
      
      // Setup event handler notifications (without double emission)
      this.setupEventHandlerNotifications();
      this._notificationsConnected = true;
    }
  }

  /**
   * Force refresh timeline markers
   */
  forceRefreshTimeline() {
    if (this.timelineManager && this.timelineManager.isReady()) {
       
      this.timelineManager.forceRefresh();
    } else {
       
    }
  }

  /**
   * Handle UI events
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  handleUIEvent(event, data) {
    switch (event) {
      case 'saveSection':
        this.showSectionNameModal();
        break;
        
      case 'saveSectionToSong':
        this.showSectionNameModal();
        break;
        
      case 'createNewSection':
        this.createNewSection();
        break;
        
      case 'browseSections':
        this.showSectionsBrowser();
        break;
        
      case 'uiShown':
        if (this.timelineManager) {
          this.timelineManager.initialize().then(() => {
            this.timelineManager.show();
            this.forceRefreshTimeline();
          }).catch(console.error);
        }
        break;
        
      case 'uiHidden':
        // Auto-stop looping when the UI is hidden to avoid trapping playback in a loop
        if (this.stateManager && this.stateManager.isLooping) {
          this.stateManager.stopLooping();
        }
        if (this.timelineManager) {
          this.timelineManager.hide();
        }
        break;
        
      case 'TOGGLE_LOOP':
      case 'SET_POINT_A':
      case 'SET_POINT_B':
      case 'CLEAR_POINTS':
      case 'JUMP_TO_A':
        // Handle commands directly to avoid double-triggering
        if (this.eventHandler) {
          this.eventHandler.handleCommand(event);
        }
        break;
        
      default:
        // Forward to event handler
        if (this.eventHandler) {
          this.eventHandler.handleUIEvent(event, data);
        }
    }
  }

  /**
   * Setup event handler notifications to avoid duplicates
   */
  setupEventHandlerNotifications() {
    // Listen to state manager events directly instead of overriding eventHandler
    this.stateManager.on('pointAChanged', (pointA) => {
      if (pointA !== null) {
        this.notifyIfEnabled('pointASet', 'success', `Point A set at ${this.formatTime(pointA)}`);
      }
    });
    
    this.stateManager.on('pointBChanged', (pointB) => {
      if (pointB !== null) {
        this.notifyIfEnabled('pointBSet', 'success', `Point B set at ${this.formatTime(pointB)}`);
      }
    });
    
    this.stateManager.on('pointsCleared', () => {
      this.notifyIfEnabled('pointsCleared', 'info', 'A-B points cleared');
    });
    
    this.stateManager.on('loopingToggled', (isLooping) => {
      if (isLooping) {
        this.notifyIfEnabled('loopingEnabled', 'success', 'Looping enabled');
      } else {
        this.notifyIfEnabled('loopingDisabled', 'info', 'Looping disabled');
      }
    });
  }

  /**
   * Setup state change notifications
   */
  setupStateNotifications() {
    this.stateManager.on('sectionSaved', (section) => {
      this.notifyIfEnabled('sectionSaved', 'success', `Section "${section.name}" saved!`);
    });

    this.stateManager.on('sectionLoaded', ({ section, isAutoLoad = false }) => {
      // Only show notification for manual loads, not auto-loads
      if (!isAutoLoad) {
        this.notifyIfEnabled('sectionLoaded', 'info', `Loaded: ${section.name}`);
      }
    });

    this.stateManager.on('sectionActivated', ({ section, shouldSeek, autoLoop, isAutoLoad = false }) => {
      // Seek to Point A if requested
      if (shouldSeek) {
        this.jumpToPointA();
      }
      
      // Show notification about the activated section (only if not auto-load or if auto-load notifications are enabled)
      if (!isAutoLoad || this.settings.showAutoLoadNotifications) {
        const loopStatus = autoLoop ? ' (Loop: ON)' : '';
        this.notifyIfEnabled('sectionActivated', 'success', `▶ ${section.name}${loopStatus}`);
      }
      
      // Update UI to reflect the new state
      if (this.uiManager) {
        this.uiManager.updateUI();
      }
    });

    this.stateManager.on('sectionDeleted', ({ deletedSection }) => {
      this.notifyIfEnabled('sectionDeleted', 'info', `Section "${deletedSection.name}" deleted`);
    });

    this.stateManager.on('maxSectionsReached', (maxSections) => {
      this.notifyIfEnabled('maxSectionsReached', 'warning', `Maximum ${maxSections} sections reached`);
    });
  }

  /**
   * Show section name modal
   */
  showSectionNameModal() {
    if (!this.stateManager.canLoop()) {
      this.notifyIfEnabled('needBothPoints', 'warning', 'Set both A and B points first');
      return;
    }

    const defaultName = this.stateManager.generateDefaultSectionName();
    
    this.modalSystem.showSectionNameModal(
      defaultName,
      (name) => {
        this.saveSectionToSongWithName(name);
      }
    );
  }

  /**
   * Show sections browser modal
   */
  showSectionsBrowser() {
    this.modalSystem.showSectionsBrowser(
      this.stateManager.savedSections,
      this.stateManager.currentSectionIndex,
      (index) => {
        this.stateManager.activateSection(index);
      },
      (index) => {
        this.stateManager.deleteSection(index);
      }
    );
  }

  /**
   * Jump to point A
   */
  jumpToPointA() {
    if (this.video && this.stateManager.pointA !== null) {
      // Set flag to indicate this is a programmatic seek (prevents UI flickering)
      if (this.eventHandler) {
        this.eventHandler.isProgrammaticSeek = true;
      }
      this.video.currentTime = this.stateManager.pointA;
    }
  }

  /**
   * Setup video event listeners
   */
  setupVideoListeners() {
    if (!this.video) return;

    // Remove existing listeners
    this.removeVideoListeners();

    // Add new listeners
    this.video.addEventListener('loadstart', this.handleVideoChange);
    this.video.addEventListener('canplay', this.handleVideoReady);
    this.video.addEventListener('timeupdate', this.handleTimeUpdate);
    this.video.addEventListener('ended', this.handleVideoEnded);
  }

  /**
   * Remove video event listeners
   */
  removeVideoListeners() {
    if (this.video) {
      this.video.removeEventListener('loadstart', this.handleVideoChange);
      this.video.removeEventListener('canplay', this.handleVideoReady);
      this.video.removeEventListener('timeupdate', this.handleTimeUpdate);
      this.video.removeEventListener('ended', this.handleVideoEnded);
    }
  }

  /**
   * Handle video change
   */
  handleVideoChange = async () => {
    // Save current state before video changes
    await this.stateManager.saveVideoState();
    this.stateManager.stopLooping();
  };

  /**
   * Handle video ready
   */
  handleVideoReady = () => {
    if (this.uiManager) {
      this.uiManager.updateUI();
    }
  };

  /**
   * Handle time update
   */
  handleTimeUpdate = () => {
    this.checkLoop();
    if (this.timelineManager) {
      this.timelineManager.updatePlaybackPosition(this.video.currentTime);
    }
  };

  /**
   * Handle video ended
   */
  handleVideoEnded = () => {
    this.stateManager.stopLooping();
  };

  /**
   * Check if looping should occur
   */
  checkLoop() {
    if (!this.stateManager.isLooping || !this.stateManager.canLoop()) {
      return;
    }

    const currentTime = this.video.currentTime;
    
    // Check if we've passed point B
    if (currentTime >= this.stateManager.pointB) {
      this.jumpToPointA();
    }
  }

  

  /**
   * Show UI
   */
  showUI() {
    if (!this.uiManager) {
       
      this.initializeUIComponents();
    }
    
    if (this.uiManager) {
      this.uiManager.show();
    } else {
      console.error('ABLooper: Failed to show UI - UI Manager still not available');
    }
  }

  /**
   * Hide UI
   */
  hideUI() {
    if (this.uiManager) {
      this.uiManager.hide();
    }
  }

  /**
   * Handle extension messages
   * @param {Object} message - Message object
   * @param {Function} sendResponse - Response callback
   */
  handleMessage(message, sendResponse) {
    // Initialize UI components if not already done
    if (!this.eventHandler && (message.type === 'SHOW_UI' || message.type === 'AB_LOOPER_COMMAND')) {
       
      this.initializeUIComponents();
    }
    
    if (this.eventHandler) {
      // Handle direct toast requests from popup (e.g., song deleted)
      if (message.type === CONFIG.MESSAGES.SHOW_NOTIFICATION && message.payload) {
        const { typeKey, level = 'info', message: text } = message.payload;
        this.notifyIfEnabled(typeKey, level, text || '');
        sendResponse({ success: true });
        return;
      }
      this.eventHandler.handleMessage(message, sendResponse);
    } else {
      console.error('ABLooper: Event handler not available for message:', message);
      sendResponse({ error: 'Event handler not initialized' });
    }
  }

  /**
   * Get current status for popup
   * @returns {Object} Status object
   */
  getStatus() {
    const videoTitle = this.getVideoTitle();
    
    return {
      ...this.stateManager.getStateSummary(),
      videoTitle,
      duration: this.video ? this.video.duration : null,
      currentTime: this.video ? this.video.currentTime : null
    };
  }

  /**
   * Get video title
   * @returns {string} Video title
   */
  getVideoTitle() {
    for (const selector of CONFIG.YOUTUBE.TITLE_SELECTORS) {
      const element = document.querySelector(selector);
      if (element) {
        return element.textContent.trim();
      }
    }
    return 'Unknown Video';
  }

  /**
   * Load saved song sections into the state manager
   */
  async loadSavedSongSections() {
    try {
      if (!this.videoId) return;

       

      // Get the saved song for this video
      const savedSong = await this.storageManager.getSavedSong(this.videoId);
      
       
      
      if (savedSong && savedSong.sections && savedSong.sections.length > 0) {
         
        
        // Convert song sections to state manager format
        const sections = savedSong.sections.map(section => ({
          id: section.id,
          name: section.name,
          a: section.pointA,
          b: section.pointB,
          created: section.createdAt || Date.now()
        }));
        
         
        
        // Clear existing sections first to avoid conflicts
        this.stateManager.savedSections = [];
        this.stateManager.currentSectionIndex = -1;
        
        // Update state manager with sections
        this.stateManager.savedSections = sections;
        
        // Auto-select first section only if auto-loading is enabled
        if (this.settings.autoLoadSavedSections) {

          this.stateManager.loadSection(0, true); // isAutoLoad = true
          
          // Save the updated state
          await this.stateManager.saveVideoState();
        } else {
           
          // Don't auto-apply sections, just load them into memory
        }
        
         
      } else {
        // No saved song or no sections - ensure state manager is clean
         
        
        // Clear everything
        this.stateManager.savedSections = [];
        this.stateManager.currentSectionIndex = -1;
        this.stateManager.pointA = null;
        this.stateManager.pointB = null;
        this.stateManager.isLooping = false;
        
        // Also clear all stored data to prevent phantom sections
        await this.storageManager.clearAllVideoData(this.videoId);
        
         
      }
      
      // Update UI to reflect the loaded state
      if (this.uiManager) {
        this.uiManager.updateUI();
      }
    } catch (error) {
      console.error('ABLooper: Error loading saved song sections:', error);
    }
  }

  /**
   * Save current section to song with custom name
   * @param {string} sectionName - Custom name for the section
   */
  async saveSectionToSongWithName(sectionName) {
    if (!this.stateManager.canLoop()) {
      this.notifyIfEnabled('needBothPoints', 'warning', 'Set both A and B points first');
      return;
    }

    try {
      // Get current video information
      const videoTitle = this.getVideoTitle();
      const currentUrl = window.location.href;

      // Check if song already exists
      const existingSong = await this.storageManager.getSavedSong(this.videoId);
      
      if (existingSong) {
        // Use the proper StateManager method to save the section
        const success = this.stateManager.saveCurrentSection(sectionName);
        if (!success) {
          this.notifyIfEnabled('saveError', 'error', 'Failed to save section');
          return;
        }
        
        // Add section to existing song in storage
        const sectionData = {
          id: this.stateManager.getCurrentSection().id,
          pointA: this.stateManager.pointA,
          pointB: this.stateManager.pointB,
          name: sectionName,
          createdAt: Date.now()
        };
        await this.storageManager.addSectionToSong(this.videoId, sectionData);
        
         
        this.notifyIfEnabled('saveSuccess', 'success', `Section "${sectionName}" saved to "${existingSong.title}"`);
      } else {
        // No limit checks needed - unlimited songs allowed

        // Use the proper StateManager method to save the section
        const success = this.stateManager.saveCurrentSection(sectionName);
        if (!success) {
          this.notifyIfEnabled('saveError', 'error', 'Failed to save section');
          return;
        }

        // Create new song with the section
        const sectionData = {
          id: this.stateManager.getCurrentSection().id,
          pointA: this.stateManager.pointA,
          pointB: this.stateManager.pointB,
          name: sectionName,
          createdAt: Date.now()
        };
        
        const songData = {
          videoId: this.videoId,
          title: videoTitle,
          duration: this.video ? this.video.duration : null,
          url: currentUrl,
          sections: [sectionData]
        };

        await this.storageManager.saveSong(songData);
        
         
        this.notifyIfEnabled('saveSuccess', 'success', `Song "${videoTitle}" saved with section "${sectionName}"!`);
      }

    } catch (error) {
      console.error('ABLooper: Error saving section to song:', error);
      // No limit checks needed - all errors are just generic save failures
      this.notifyIfEnabled('saveError', 'error', 'Failed to save section');
    }
  }

  /**
   * Save current section to song (manual save)
   */
  async saveSectionToSong() {
    if (!this.stateManager.canLoop()) {
      this.notifyIfEnabled('needBothPoints', 'warning', 'Set both A and B points first');
      return;
    }

    try {
      // Generate unique ID for the section
      const sectionId = Date.now().toString() + Math.random().toString(36).substr(2, 9);
      
      // Create section data from current A-B points
      const sectionData = {
        id: sectionId,
        pointA: this.stateManager.pointA,
        pointB: this.stateManager.pointB,
        name: `Section ${this.formatTime(this.stateManager.pointA)} - ${this.formatTime(this.stateManager.pointB)}`,
        createdAt: Date.now()
      };

      // Also add to state manager sections for UI consistency
      const stateSection = {
        id: sectionId,
        name: sectionData.name,
        a: sectionData.pointA,
        b: sectionData.pointB,
        created: sectionData.createdAt
      };

      // Get current video information
      const videoTitle = this.getVideoTitle();
      const currentUrl = window.location.href;

      // Check if song already exists
      const existingSong = await this.storageManager.getSavedSong(this.videoId);
      
      if (existingSong) {
        // Add section to existing song
        await this.storageManager.addSectionToSong(this.videoId, sectionData);
        
        // Add to state manager sections and select it
        this.stateManager.savedSections.push(stateSection);
        this.stateManager.currentSectionIndex = this.stateManager.savedSections.length - 1;
        await this.stateManager.saveVideoState();
        
         
        this.notifyIfEnabled('saveSuccess', 'success', `Section saved to "${existingSong.title}"`);
      } else {
        // No limit checks needed - unlimited songs allowed

        // Create new song with the section
        const songData = {
          videoId: this.videoId,
          title: videoTitle,
          duration: this.video ? this.video.duration : null,
          url: currentUrl,
          sections: [sectionData]
        };

        await this.storageManager.saveSong(songData);
        
        // Add to state manager sections and select it
        this.stateManager.savedSections = [stateSection];
        this.stateManager.currentSectionIndex = 0;
        await this.stateManager.saveVideoState();
        
         
        this.notifyIfEnabled('saveSuccess', 'success', `Song "${videoTitle}" saved with section!`);
      }

    } catch (error) {
      console.error('ABLooper: Error saving section to song:', error);
      // No limit checks needed - all errors are just generic save failures  
      this.notifyIfEnabled('saveError', 'error', 'Failed to save section');
    }
  }

  /**
   * Create new section - clears current A-B points so user can set new ones
   */
  createNewSection() {
    // Clear current A-B points to allow user to create a new section
    this.stateManager.clearPoints();
    // this.notificationSystem.info('Set new A and B points, then click "Save to Song" to save the section');
  }

  /**
   * Auto-save the current song when both A and B points are set (DEPRECATED - keeping for backward compatibility)
   */
  async autoSaveSong() {
    try {
      // Only auto-save if we have both A and B points
      if (!this.stateManager.canLoop()) {
        return;
      }

      // Get current video information
      const videoTitle = this.getVideoTitle();
      const currentUrl = window.location.href;

      // Generate unique ID for the section
      const sectionId = Date.now().toString() + Math.random().toString(36).substr(2, 9);
      
      // Create section data from current A-B points
      const sectionData = {
        id: sectionId,
        pointA: this.stateManager.pointA,
        pointB: this.stateManager.pointB,
        name: `Section ${this.formatTime(this.stateManager.pointA)} - ${this.formatTime(this.stateManager.pointB)}`,
        createdAt: Date.now()
      };

      // Also add to state manager sections for UI consistency
      const stateSection = {
        id: sectionId,
        name: sectionData.name,
        a: sectionData.pointA,
        b: sectionData.pointB,
        created: sectionData.createdAt
      };

      // Check if song already exists
      const existingSong = await this.storageManager.getSavedSong(this.videoId);
      
      if (existingSong) {
        // Add section to existing song
        await this.storageManager.addSectionToSong(this.videoId, sectionData);
        
        // Add to state manager sections and select it
        this.stateManager.savedSections.push(stateSection);
        this.stateManager.currentSectionIndex = this.stateManager.savedSections.length - 1;
        await this.stateManager.saveVideoState();
        
         
        this.notifyIfEnabled('saveSuccess', 'success', `Section saved to "${existingSong.title}"`);
      } else {
        // No limit checks needed - unlimited songs allowed

        // Create new song with the section
        const songData = {
          videoId: this.videoId,
          title: videoTitle,
          duration: this.video ? this.video.duration : null,
          url: currentUrl,
          sections: [sectionData]
        };

        await this.storageManager.saveSong(songData);
        
        // Add to state manager sections and select it
        this.stateManager.savedSections = [stateSection];
        this.stateManager.currentSectionIndex = 0;
        await this.stateManager.saveVideoState();
        
         
        this.notifyIfEnabled('saveSuccess', 'success', `Song "${videoTitle}" saved with section!`);
      }

    } catch (error) {
      console.error('ABLooper: Error auto-saving song:', error);
      // No limit checks needed - all errors are just generic save failures
      this.notifyIfEnabled('saveError', 'error', 'Failed to save song');
    }
  }

  /**
   * Format time helper
   * @param {number} seconds - Time in seconds
   * @returns {string} Formatted time
   */
  formatTime(seconds) {
    if (!seconds && seconds !== 0) return '--:--';
    
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    
    return `${minutes}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0').slice(0, 2)}`;
  }

  /**
   * Conditionally show a notification based on settings
   * @param {keyof CONFIG.NOTIFICATION_TYPES} typeKey
   * @param {'info'|'success'|'warning'|'error'} level
   * @param {string} message
   */
  notifyIfEnabled(typeKey, level, message) {
    try {
      const enabled = this.settings?.notificationsEnabled === true;
      // Only these types are user-facing/selectable
      const supported = [
        'pointASet','pointBSet','pointsCleared','loopingEnabled','loopingDisabled',
        'sectionSaved','sectionLoaded','sectionActivated','sectionDeleted'
      ];
      if (!supported.includes(typeKey)) return; // suppress non-exposed types
      const selected = Array.isArray(this.settings?.enabledNotificationTypes)
        ? this.settings.enabledNotificationTypes
        : [];
      if (!enabled) return;
      // If user hasn't chosen specific types, treat as all supported
      if (selected.length > 0 && !selected.includes(typeKey)) return;
      const fn = this.notificationSystem?.[level] || this.notificationSystem?.show?.bind(this.notificationSystem);
      if (fn) {
        if (fn === this.notificationSystem.show) {
          this.notificationSystem.show(message, level);
        } else {
          fn.call(this.notificationSystem, message);
        }
      }
    } catch {}
  }

  /**
   * Cleanup components
   */
  async cleanup() {
    // Save current state before cleanup
    if (this.stateManager) {
      await this.stateManager.saveVideoState();
    }
    
    this.removeVideoListeners();
    
    if (this.timelineManager) {
      this.timelineManager.cleanup();
    }
    
    if (this.uiManager) {
      this.uiManager.hide();
    }
    
    this.video = null;
    this.videoId = null;
  }

  /**
   * Destroy all components
   */
  async destroy() {
    await this.cleanup();
    
    if (this.eventHandler) {
      this.eventHandler.destroy();
    }
    
    if (this.uiManager) {
      this.uiManager.destroy();
    }
    
    if (this.timelineManager) {
      this.timelineManager.destroy();
    }
    
    if (this.stateManager) {
      this.stateManager.destroy();
    }
    
    if (this.notificationSystem) {
      this.notificationSystem.destroy();
    }
    
    if (this.modalSystem) {
      this.modalSystem.destroy();
    }
  }

  
}

// Note: Message handling is now done in content-new.js to prevent duplicate listeners
