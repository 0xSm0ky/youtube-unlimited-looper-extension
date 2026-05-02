// Looper for YouTube Event Handler
import { CONFIG, EVENT_TYPES } from '../constants/config.js';
import { debounce, throttle } from '../utils/helpers.js';

/**
 * Handles all events including keyboard shortcuts, YouTube events, and extension messages
 */
export class EventHandler {
  constructor(stateManager, uiManager) {
    this.stateManager = stateManager;
    this.uiManager = uiManager;
    this.timelineManager = null; // Will be set by ABLooper
    this.isActive = false;
    this.fullscreenState = false;
    
    // Flag to track programmatic seeks (to avoid UI flickering during loop)
    this.isProgrammaticSeek = false;
    
    // Flag to track pending navigation to prevent race conditions
    this.navigationPending = false;
    
    // Throttled/debounced handlers
    this.throttledSeekHandler = throttle(this.handleSeeking.bind(this), 100);
    this.debouncedNavigationHandler = debounce(this.handleNavigation.bind(this), 500);
    
    // Bind methods
    this.handleKeydown = this.handleKeydown.bind(this);
    this.handleMessage = this.handleMessage.bind(this);
    this.handlePageEvent = this.handlePageEvent.bind(this);
    this.handleFullscreenChange = this.handleFullscreenChange.bind(this);
    this.handleWebkitFullscreenChange = this.handleWebkitFullscreenChange.bind(this);
    
    this.setupEventListeners();
  }

  /**
   * Set timeline manager reference
   * @param {TimelineManager} timelineManager - Timeline manager instance
   */
  setTimelineManager(timelineManager) {
    this.timelineManager = timelineManager;
  }

  /**
   * Setup all event listeners
   */
  setupEventListeners() {
    // Keyboard shortcuts
    document.addEventListener('keydown', this.handleKeydown);
    
    // Fullscreen changes
    document.addEventListener('fullscreenchange', this.handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this.handleWebkitFullscreenChange);
    
    // YouTube navigation
    this.setupNavigationListeners();
    
    // Extension messages
    this.setupMessageListeners();
    
    // UI events
    this.setupUIEventHandlers();
  }

  /**
   * Setup navigation listeners for YouTube SPA
   */
  setupNavigationListeners() {
    let lastUrl = location.href;
    
    const observer = new MutationObserver(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        this.debouncedNavigationHandler();
      }
    });
    
    observer.observe(document, { subtree: true, childList: true });
    
    // YouTube-specific events
    window.addEventListener('yt-navigate-start', () => this.handleNavigation());
    window.addEventListener('yt-navigate-finish', () => this.handleNavigationFinish());
  }

  /**
   * Setup message listeners
   */
  setupMessageListeners() {
    // Messages from injected script
    window.addEventListener('message', (event) => {
      if (event.source !== window) return;
      
      if (event.data.type === EVENT_TYPES.AB_LOOPER_PAGE_EVENT) {
        this.handlePageEvent(event.data.eventType, event.data.data);
      }
      
      if (event.data.type === EVENT_TYPES.AB_LOOPER_SHOW_UI) {
        this.showUI();
      }
    });
    
    // Messages from background/popup are handled by content script
    // and forwarded to ABLooper.handleMessage() to avoid duplicate listeners
  }

  /**
   * Setup UI event handlers
   */
  setupUIEventHandlers() {
    if (this.uiManager) {
      this.uiManager.setEventHandler((event, data) => {
        this.handleUIEvent(event, data);
      });
    }
  }

  /**
   * Handle keyboard shortcuts
   * @param {KeyboardEvent} e - Keyboard event
   */
  handleKeydown(e) {
    // Only handle if Alt is pressed and no input is focused
    if (!e.altKey || this.isInputFocused()) {
      return;
    }

    let handled = false;

    if (e.shiftKey) {
      // Nudge controls
      handled = this.handleNudgeShortcuts(e);
    } else {
      // Main controls
      handled = this.handleMainShortcuts(e);
    }

    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  /**
   * Handle main keyboard shortcuts
   * @param {KeyboardEvent} e - Keyboard event
   * @returns {boolean} Whether event was handled
   */
  handleMainShortcuts(e) {
    const currentTime = this.getCurrentVideoTime();
    
    switch (e.code) {
      case CONFIG.SHORTCUTS.SET_POINT_A:
      case CONFIG.SHORTCUTS.SET_POINT_B:
      case CONFIG.SHORTCUTS.TOGGLE_LOOP:
        // Skip direct handling for these - Chrome extension commands handle Alt+A, Alt+B, Alt+L
        // to avoid double-triggering when both systems catch the same keypress
         
        return false;
        
      case CONFIG.SHORTCUTS.CLEAR_POINTS:
        // This uses Alt+Backspace, which is different from manifest's Alt+C, so handle directly
        this.stateManager.clearPoints();
        this.emit('pointsCleared');
        return true;
        
      default:
        return false;
    }
  }

  /**
   * Handle nudge keyboard shortcuts
   * @param {KeyboardEvent} e - Keyboard event
   * @returns {boolean} Whether event was handled
   */
  handleNudgeShortcuts(e) {
    const video = this.getVideoElement();
    const maxTime = video ? video.duration : Infinity;
    
    switch (e.code) {
      case CONFIG.SHORTCUTS.NUDGE_A_BACK:
        this.stateManager.nudgeA(-1);
        this.emit('pointANudged', -1);
        return true;
        
      case CONFIG.SHORTCUTS.NUDGE_A_FORWARD:
        this.stateManager.nudgeA(1);
        this.emit('pointANudged', 1);
        return true;
        
      case CONFIG.SHORTCUTS.NUDGE_B_BACK:
        this.stateManager.nudgeB(-1, maxTime);
        this.emit('pointBNudged', -1);
        return true;
        
      case CONFIG.SHORTCUTS.NUDGE_B_FORWARD:
        this.stateManager.nudgeB(1, maxTime);
        this.emit('pointBNudged', 1);
        return true;
        
      default:
        return false;
    }
  }

  /**
   * Handle UI events
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  handleUIEvent(event, data) {
    const currentTime = this.getCurrentVideoTime();
    const video = this.getVideoElement();
    const maxTime = video ? video.duration : Infinity;
    
    switch (event) {
      case 'setPointA':
      case 'setPointB':
      case 'toggleLoop':
      case 'clearPoints':
      case 'jumpToA':
        // These cases are now handled by the CONFIG.COMMANDS cases in handleCommand
        // to avoid double-triggering
        break;
        
      case 'saveSection':
        this.showSectionNameModal();
        break;
        
      case 'previousSection':
        this.stateManager.previousSection();
        break;
        
      case 'playSection':
        this.playCurrentSection();
        break;
        
      case 'nextSection':
        this.stateManager.nextSection();
        break;
        
      case 'deleteSection':
        this.deleteCurrentSection();
        break;
        
      case 'browseSections':
        this.showSectionsBrowser();
        break;
      case 'saveSectionChanges':
        this.saveSectionChanges();
        break;
        
      case 'nudgeA':
        this.stateManager.nudgeA(data);
        this.emit('pointANudged', data);
        break;
        
      case 'nudgeB':
        this.stateManager.nudgeB(data, maxTime);
        this.emit('pointBNudged', data);
        break;
        
      case 'uiShown':
        this.emit('uiShown');
        break;
        
      case 'uiHidden':
        this.emit('uiHidden');
        break;
    }
  }

  /**
   * Handle extension messages
   * @param {Object} message - Message object
   * @param {Function} sendResponse - Response callback
   */
  handleMessage(message, sendResponse) {
     
    
    switch (message.type) {
      case CONFIG.MESSAGES.AB_LOOPER_COMMAND:
        this.handleCommand(message.command, message.data);
        sendResponse({ success: true });
        break;
        
      case CONFIG.MESSAGES.AB_LOOPER_GET_STATUS:
        sendResponse(this.getStatus());
        break;
        
      case CONFIG.MESSAGES.GET_CURRENT_TIME:
        const video = this.getVideoElement();
        sendResponse({
          currentTime: video ? video.currentTime : null,
          duration: video ? video.duration : null
        });
        break;
        
      case CONFIG.MESSAGES.UPDATE_SETTINGS:
        this.stateManager.saveSettings(message.data);
        sendResponse({ success: true });
        break;
        
      case CONFIG.MESSAGES.SHOW_UI:
         
        this.showUI();
        sendResponse({ success: true });
        break;
        
      case CONFIG.MESSAGES.HIDE_UI:
        this.hideUI();
        sendResponse({ success: true });
        break;
        
      default:
        console.warn('EventHandler: Unknown message type:', message.type);
        sendResponse({ error: 'Unknown message type' });
    }
  }

  /**
   * Handle commands from popup or background
   * @param {string} command - Command name
   * @param {*} data - Command data
   */
  handleCommand(command, data) {
    const currentTime = this.getCurrentVideoTime();
    const video = this.getVideoElement();
    const maxTime = video ? video.duration : Infinity;
    
    switch (command) {
      case CONFIG.COMMANDS.SET_POINT_A:
        if (currentTime !== null) {
          this.stateManager.setPointA(currentTime);
        }
        break;
        
      case CONFIG.COMMANDS.SET_POINT_B:
        if (currentTime !== null) {
          this.stateManager.setPointB(currentTime, maxTime);
        }
        break;
        
      case CONFIG.COMMANDS.SET_POINT_A_AT_TIME:
        if (data && typeof data.time === 'number') {
          this.stateManager.setPointA(data.time);
        }
        break;
        
      case CONFIG.COMMANDS.SET_POINT_B_AT_TIME:
        if (data && typeof data.time === 'number') {
          this.stateManager.setPointB(data.time, maxTime);
        }
        break;
        
      case CONFIG.COMMANDS.TOGGLE_LOOP:
        this.stateManager.toggleLooping();
        break;
        
      case CONFIG.COMMANDS.CLEAR_POINTS:
        this.stateManager.clearPoints();
        break;
        
      case CONFIG.COMMANDS.JUMP_TO_A:
        this.jumpToPointA();
        break;
        
      case CONFIG.COMMANDS.NUDGE_A:
        if (data && typeof data.direction === 'number') {
          this.stateManager.nudgeA(data.direction);
        }
        break;
        
      case CONFIG.COMMANDS.NUDGE_B:
        if (data && typeof data.direction === 'number') {
          this.stateManager.nudgeB(data.direction, maxTime);
        }
        break;
    }
  }

  /**
   * Handle page events from injected script
   */
  handlePageEvent(eventType, data) {
    switch (eventType) {
      case EVENT_TYPES.YT_NAVIGATION_CHANGE:
        this.debouncedNavigationHandler();
        break;
        
      case EVENT_TYPES.YT_VIDEO_CHANGED:
        // Only handle video changes if we don't have a pending navigation
        if (data.videoId !== this.stateManager.videoId && !this.navigationPending) {
           
          this.initializeVideo(data.videoId);
        }
        break;
        
      case EVENT_TYPES.YT_AD_STATE_CHANGED:
        if (data.hasAds) {
          this.pauseLooping();
        } else {
          this.resumeLooping();
        }
        break;
        
      case EVENT_TYPES.YT_FULLSCREEN_CHANGED:
        this.handleFullscreenState(data.isFullscreen);
        break;
        
      case EVENT_TYPES.PLAYER_STATE_RESPONSE:
      case EVENT_TYPES.VIDEO_DATA_RESPONSE:
        // Handle player responses if needed
        break;
        
      
    }
  }

  /**
   * Handle navigation changes
   */
  handleNavigation() {
     
    this.navigationPending = true;
    this.cleanup();
    // Wait for new video to load
    setTimeout(() => this.initializeNewVideo(), 1000);
  }

  /**
   * Handle navigation finish
   */
  handleNavigationFinish() {
    this.initializeNewVideo();
  }

  /**
   * Initialize new video
   */
  async initializeNewVideo() {
    const video = this.getVideoElement();
    if (!video) {
      setTimeout(() => this.initializeNewVideo(), 500);
      return;
    }

    const videoId = this.extractVideoId();
    if (videoId) {
      await this.initializeVideo(videoId);
      this.navigationPending = false;
    }
  }

  /**
   * Initialize video with state manager
   * @param {string} videoId - YouTube video ID
   */
  async initializeVideo(videoId) {
     
    
    // Immediately stop any active looping and clear state
    if (this.stateManager.isLooping) {
      this.stateManager.stopLooping();
    }
    
    // Initialize state for new video
    await this.stateManager.initializeVideo(videoId);
    
    // Setup video event listeners
    this.setupVideoEventListeners();
    
    // Force refresh timeline if available
    if (this.timelineManager) {
       
      // Add a small delay to ensure timeline is properly initialized
      setTimeout(() => {
        if (this.timelineManager && this.timelineManager.isReady()) {
          this.timelineManager.forceRefresh();
        } else {
           
        }
      }, 100);
    }
    
    // Force UI update to ensure clean interface
    if (this.uiManager) {
      this.uiManager.forceClearState();
    }
    
    this.emit('videoInitialized', videoId);
  }

  /**
   * Setup video-specific event listeners
   */
  setupVideoEventListeners() {
    const video = this.getVideoElement();
    if (!video) return;

    // Remove existing listeners
    this.removeVideoEventListeners();

    // Add new listeners
    video.addEventListener('loadstart', this.handleVideoChange);
    video.addEventListener('canplay', this.handleVideoReady);
    video.addEventListener('timeupdate', this.handleTimeUpdate);
    video.addEventListener('seeking', this.throttledSeekHandler);
    video.addEventListener('ended', this.handleVideoEnded);

    this.videoElement = video;
  }

  /**
   * Remove video event listeners
   */
  removeVideoEventListeners() {
    if (this.videoElement) {
      this.videoElement.removeEventListener('loadstart', this.handleVideoChange);
      this.videoElement.removeEventListener('canplay', this.handleVideoReady);
      this.videoElement.removeEventListener('timeupdate', this.handleTimeUpdate);
      this.videoElement.removeEventListener('seeking', this.throttledSeekHandler);
      this.videoElement.removeEventListener('ended', this.handleVideoEnded);
      this.videoElement = null;
    }
  }

  /**
   * Handle video change
   */
  handleVideoChange = () => {
    this.stateManager.stopLooping();
    this.emit('videoChanged');
  };

  /**
   * Handle video ready
   */
  handleVideoReady = () => {
    this.emit('videoReady');
  };

  /**
   * Handle time update
   */
  handleTimeUpdate = () => {
    this.checkLoop();
  };

  /**
   * Handle seeking
   */
  handleSeeking() {
    // Skip handling if this is a programmatic seek (e.g., jumping to point A during loop)
    if (this.isProgrammaticSeek) {
      this.isProgrammaticSeek = false; // Reset flag
      return;
    }
    
    // Brief pause during seeking to avoid conflicts
    if (this.stateManager.isLooping) {
      this.stateManager.stopLooping();
      setTimeout(() => {
        if (this.stateManager.canLoop()) {
          this.stateManager.startLooping();
        }
      }, 100);
    }
  }

  /**
   * Handle video ended
   */
  handleVideoEnded = () => {
    this.stateManager.stopLooping();
    this.emit('videoEnded');
  };

  /**
   * Check if looping should occur
   */
  checkLoop() {
    if (!this.stateManager.isLooping || 
        !this.stateManager.canLoop()) {
      return;
    }

    const video = this.getVideoElement();
    if (!video) return;

    const currentTime = video.currentTime;
    
    // Check if we've passed point B
    if (currentTime >= this.stateManager.pointB) {
      this.jumpToPointA();
    }
  }

  /**
   * Jump to point A
   */
  jumpToPointA() {
    const video = this.getVideoElement();
    if (!video || this.stateManager.pointA === null) return;

    try {
      // Set flag to indicate this is a programmatic seek (prevents UI flickering)
      this.isProgrammaticSeek = true;
      video.currentTime = this.stateManager.pointA;
      this.emit('jumpedToA', this.stateManager.pointA);
    } catch (error) {
      console.error('EventHandler: Error jumping to point A:', error);
    }
  }

  /**
   * Handle fullscreen changes
   */
  handleFullscreenChange() {
    this.fullscreenState = !!document.fullscreenElement;
    this.handleFullscreenState(this.fullscreenState);
  }

  /**
   * Handle webkit fullscreen changes
   */
  handleWebkitFullscreenChange() {
    this.fullscreenState = !!document.webkitFullscreenElement;
    this.handleFullscreenState(this.fullscreenState);
  }

  /**
   * Handle fullscreen state change
   * @param {boolean} isFullscreen - Whether in fullscreen
   */
  handleFullscreenState(isFullscreen) {
    if (this.uiManager) {
      this.uiManager.handleFullscreenChange(isFullscreen);
    }
    this.emit('fullscreenChanged', isFullscreen);
  }

  /**
   * Show UI
   */
  showUI() {
     
    if (this.uiManager) {
      this.uiManager.show();
    } else {
      console.error('EventHandler: uiManager not available');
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
   * Show section name modal
   */
  showSectionNameModal() {
    const defaultName = this.stateManager.generateDefaultSectionName();
    // This would need to be implemented with a modal system
    const name = prompt('Enter section name:', defaultName);
    if (name) {
      this.stateManager.saveCurrentSection(name);
    }
  }

  /**
   * Play/activate current section
   */
  playCurrentSection() {
    const currentSection = this.stateManager.getCurrentSection();
    
    if (!currentSection) {
      // If there are saved sections but no current section is selected, 
      // always try to select and play the first section when user clicks play
      if (this.stateManager.savedSections.length > 0) {
         
        // Load the first section
        if (this.stateManager.loadSection(0, false)) { // isAutoLoad = false (user action)
          // Activate the section (load points and start looping)
          this.stateManager.activateSection(0, true, true, false); // autoSeek=true, autoLoop=true, isAutoLoad=false
          return;
        }
      } else {
         
      }
      return;
    }

    // Activate the current section (load points and start looping)
    const index = this.stateManager.currentSectionIndex;
     
    this.stateManager.activateSection(index, true, true); // autoSeek=true, autoLoop=true
  }

  /**
   * Save changes to the active section (updates its A/B points)
   */
  saveSectionChanges() {
    // Only proceed if we have an active section and valid points
    if (this.stateManager.currentSectionIndex < 0 || !this.stateManager.canLoop()) return;
    const success = this.stateManager.saveCurrentSectionChanges();
    if (!success) return;
    // Keep looping, refresh UI/timeline
    this.emit('sectionActivated', { section: this.stateManager.getCurrentSection(), index: this.stateManager.currentSectionIndex, autoSeek: false, autoLoop: this.stateManager.isLooping, isAutoLoad: false, shouldSeek: false });
  }

  /**
   * Delete current section with confirmation
   */
  deleteCurrentSection() {
    const currentSection = this.stateManager.getCurrentSection();
    if (!currentSection) return;

    if (confirm(`Delete section "${currentSection.name}"?`)) {
      const index = this.stateManager.currentSectionIndex;
      this.stateManager.deleteSection(index);
    }
  }

  /**
   * Show sections browser
   */
  showSectionsBrowser() {
    // This would need to be implemented with a modal system
     
  }

  /**
   * Pause looping (for ads)
   */
  pauseLooping() {
    if (this.stateManager.isLooping) {
      this.wasLoopingBeforeAd = true;
      this.stateManager.stopLooping();
      this.emit('loopingPaused', 'ad');
    }
  }

  /**
   * Resume looping (after ads)
   */
  resumeLooping() {
    if (this.wasLoopingBeforeAd && this.stateManager.canLoop()) {
      this.stateManager.startLooping();
      this.wasLoopingBeforeAd = false;
      this.emit('loopingResumed', 'ad');
    }
  }

  /**
   * Get current video element
   * @returns {HTMLVideoElement|null} Video element
   */
  getVideoElement() {
    return document.querySelector(CONFIG.YOUTUBE.VIDEO_SELECTOR);
  }

  /**
   * Get current video time
   * @returns {number|null} Current time in seconds
   */
  getCurrentVideoTime() {
    const video = this.getVideoElement();
    return video ? video.currentTime : null;
  }

  /**
   * Extract video ID from URL
   * @returns {string|null} Video ID
   */
  extractVideoId() {
    const urlParams = new URLSearchParams(window.location.search);
    const videoId = urlParams.get('v');
    
    if (videoId) return videoId;
    
    // Handle YouTube Music and other formats
    const match = window.location.pathname.match(/\/watch\/(.+)/) || 
                  window.location.href.match(/\/v\/([^&\n?#]+)/);
    return match ? match[1] : null;
  }

  /**
   * Check if an input element is focused
   * @returns {boolean} True if input is focused
   */
  isInputFocused() {
    const activeElement = document.activeElement;
    return activeElement && (
      activeElement.tagName === 'INPUT' || 
      activeElement.tagName === 'TEXTAREA' ||
      activeElement.contentEditable === 'true'
    );
  }

  /**
   * Get current status for popup
   * @returns {Object} Status object
   */
  getStatus() {
    const video = this.getVideoElement();
    const videoTitle = this.getVideoTitle();
    
    return {
      ...this.stateManager.getStateSummary(),
      videoTitle,
      duration: video ? video.duration : null,
      currentTime: video ? video.currentTime : null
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
   * Cleanup
   */
  cleanup() {
    this.removeVideoEventListeners();
    this.isActive = false;
    
    // Clear any active looping state when cleaning up
    if (this.stateManager && this.stateManager.isLooping) {
      this.stateManager.clearLoopingState();
    }
  }

  /**
   * Emit events
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  emit(event, data) {
    // Just log, don't emit notifications (handled by ABLooper now)
     
  }

  /**
   * Activate event handling
   */
  activate() {
    this.isActive = true;
  }

  /**
   * Deactivate event handling
   */
  deactivate() {
    this.isActive = false;
    this.cleanup();
  }

  /**
   * Destroy and cleanup
   */
  destroy() {
    document.removeEventListener('keydown', this.handleKeydown);
    document.removeEventListener('fullscreenchange', this.handleFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this.handleWebkitFullscreenChange);
    
    this.removeVideoEventListeners();
    this.cleanup();
  }
}
