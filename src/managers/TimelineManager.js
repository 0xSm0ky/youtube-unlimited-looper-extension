// Looper for YouTube Timeline Manager
import { CONFIG, CSS_CLASSES } from '../constants/config.js';
import { waitForElement } from '../utils/helpers.js';

/**
 * Manages timeline markers on YouTube's progress bar
 */
export class TimelineManager {
  constructor(stateManager) {
    this.stateManager = stateManager;
    this.markers = null;
    this.progressBar = null;
    this.observer = null;
    this.isVisible = false; // Timeline markers should be hidden by default
    this.retryCount = 0;
    this.maxRetries = 10;
    this.isInitialized = false;
    this.selfHealInterval = null;
    this.isInitializing = false;
    this.isReinitializing = false;
    this.updatePending = false;
    
    this.setupStateListeners();
  }

  /**
   * Setup listeners for state changes
   */
  setupStateListeners() {
    this.stateManager.on('pointAChanged', () => {
      this.ensureInitialized();
      this.updateMarkers();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('pointBChanged', () => {
      this.ensureInitialized();
      this.updateMarkers();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('pointsCleared', () => {
      if (this.markers) this.updateMarkers();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('loopingToggled', () => {
      if (this.markers) this.updateMarkers();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('loopingStarted', () => {
      if (this.markers) this.updateMarkers();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('loopingStopped', () => {
      if (this.markers) this.updateMarkers();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('sectionLoaded', () => {
      this.ensureInitialized();
      if (this.markers) this.updateMarkers();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('sectionActivated', () => {
      this.ensureInitialized();
      if (this.markers) this.updateMarkers();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('videoInitialized', () => {
       
      this.reinitialize();
    });
    this.stateManager.on('uiShown', () => {
       
      this.show();
    });
    this.stateManager.on('uiHidden', () => {
       
      this.hide();
    });
    this.stateManager.on('videoStateLoaded', () => {
      this.ensureInitialized();
      this.ensureTimelineVisible();
    });
    this.stateManager.on('legacyStateRestored', () => {
      this.ensureInitialized();
      this.ensureTimelineVisible();
    });
  }

  /**
   * Ensure timeline is visible if points are set
   */
  ensureTimelineVisible() {
    // If we have points set, ensure timeline is visible
    if (this.shouldMarkersBeVisible()) {
      this.isVisible = true;
      
      if (this.markers && this.markers.container) {
        this.markers.container.style.display = 'block';
        // Make sure click handlers exist
        this.addClickHandlers();
      }
      
      // Force update markers to ensure they're properly displayed
      if (this.markers) this.updateMarkers();
    } else {
      // No points set, timeline can be hidden
      this.isVisible = false;
      
      if (this.markers && this.markers.container) {
        this.markers.container.style.display = 'none';
      }
    }
  }

  /**
   * Ensure timeline is initialized when needed
   */
  ensureInitialized() {
    if (this.isInitialized || this.isInitializing) return;
    if (this.retryCount >= this.maxRetries) return;
    this.initialize();
  }

  /**
   * Check if progress bar is properly enhanced
   * @returns {boolean} True if enhanced
   */
  isProgressBarEnhanced() {
    for (const selector of CONFIG.YOUTUBE.PROGRESS_BAR_SELECTORS) {
      const progressBar = document.querySelector(selector);
      if (progressBar && progressBar.hasAttribute('data-ab-looper-enhanced')) {
        // Update reference if we didn't have it
        if (!this.progressBar) this.progressBar = progressBar;
        return true;
      }
    }
    return false;
  }

  /**
   * Initialize timeline markers
   */
  async initialize() {
    if (this.isInitializing || this.isInitialized) return;
    this.isInitializing = true;
    try {
      
      // Check if progress bar is already enhanced
      if (this.isProgressBarEnhanced() && this.markers) {
        
        this.updateMarkers();
        this.isInitialized = true;
        this.retryCount = 0;
        return;
      }
      
      await this.findAndSetupProgressBar();
      this.setupProgressBarObserver();
      this.isVisible = false; // Keep hidden by default
      this.isInitialized = true;
      this.retryCount = 0; // Reset retry count on successful initialization
      this.updateMarkers();
      this.ensureTimelineVisible();
      this.startSelfHeal();

    } catch (error) {
      console.error('TimelineManager: Error initializing:', error);
      this.isInitialized = false;
      // Don't fail completely, just set up for retry
      this.scheduleRetryInitialization();
    } finally {
      this.isInitializing = false;
    }
  }

  /**
   * Schedule retry initialization
   */
  scheduleRetryInitialization() {
    if (this.retryCount >= this.maxRetries) {
       
      return;
    }
    
    this.retryCount++;
    const retryDelay = Math.min(3000 * this.retryCount, 15000); // Progressive delay, max 15s
     
    
    setTimeout(() => {
      if (!this.isInitializing && !this.isInitialized) {
        this.initialize();
      }
    }, retryDelay);
  }

  /**
   * Find and setup YouTube's progress bar
   */
  async findAndSetupProgressBar() {
     
    
    // First, try to find any existing progress bar immediately
    for (const selector of CONFIG.YOUTUBE.PROGRESS_BAR_SELECTORS) {
      const existingBar = document.querySelector(selector);
      if (existingBar && !existingBar.hasAttribute('data-ab-looper-enhanced')) {
         
        await this.enhanceProgressBar(existingBar);
        return;
      }
    }
    
    // If not found immediately, wait for them with longer timeouts (more robust)
    for (const selector of CONFIG.YOUTUBE.PROGRESS_BAR_SELECTORS) {
      try {
        const progressBar = await waitForElement(selector, 4000);
        if (progressBar && !progressBar.hasAttribute('data-ab-looper-enhanced')) {
           
          await this.enhanceProgressBar(progressBar);
          return;
        }
      } catch (error) {
         
        continue;
      }
    }
    
    // No suitable progress bar found
    
    throw new Error('No suitable progress bar found');
  }

  /**
   * Setup observer to handle dynamic progress bar changes
   */
  setupProgressBarObserver() {
    if (this.observer) {
      this.observer.disconnect();
    }

    this.observer = new MutationObserver((mutations) => {
      let shouldReinitialize = false;
      
      mutations.forEach((mutation) => {
        // Added nodes may include a new progress bar
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            for (const selector of CONFIG.YOUTUBE.PROGRESS_BAR_SELECTORS) {
              if ((node.matches && node.matches(selector)) || (node.querySelector && node.querySelector(selector))) {
                shouldReinitialize = true;
              }
            }
          }
        });
        // Removed nodes may include our enhanced bar or markers
        mutation.removedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (this.progressBar && (node === this.progressBar || (node.contains && node.contains(this.progressBar)))) {
              shouldReinitialize = true;
            }
            if (this.markers && this.markers.container && (node === this.markers.container || (node.contains && node.contains(this.markers.container)))) {
              shouldReinitialize = true;
            }
          }
        });
      });
      
      if (shouldReinitialize && !this.isReinitializing && !this.isInitializing) {
        this.reinitialize();
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  /**
   * Enhance progress bar with markers
   * @param {HTMLElement} progressBar - Progress bar element
   */
  async enhanceProgressBar(progressBar) {
     
    progressBar.setAttribute('data-ab-looper-enhanced', 'true');
    
    // Ensure the progress bar has relative positioning
    const computedStyle = window.getComputedStyle(progressBar);
    if (computedStyle.position === 'static') {
      progressBar.style.position = 'relative';
    }
    
    // Create markers container
    const markersContainer = document.createElement('div');
    markersContainer.className = CSS_CLASSES.TIMELINE_MARKERS;
    markersContainer.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      pointer-events: none;
      z-index: 10000;
      display: none; /* Start hidden by default */
      width: 100%;
      height: 100%;
    `;
    
    // Create loop range indicator
    const loopRange = document.createElement('div');
    loopRange.className = CSS_CLASSES.LOOP_RANGE;
    loopRange.style.cssText = `
      position: absolute;
      top: 0;
      bottom: 0;
      background: rgba(33, 150, 243, 0.2);
      display: none;
      border-left: 2px solid #4caf50;
      border-right: 2px solid #f44336;
      transition: all 0.2s ease;
    `;
    
    // Create A marker with fixed height
    const markerA = document.createElement('div');
    markerA.className = `${CSS_CLASSES.MARKER} ${CSS_CLASSES.MARKER_A}`;
    markerA.style.cssText = `
      position: absolute;
      top: 0;
      bottom: 0;
      width: 4px;
      background: #4caf50;
      border-radius: 2px;
      display: none;
      box-shadow: 0 0 4px rgba(76, 175, 80, 0.8);
      transition: all 0.2s ease;
      z-index: 1001;
      border: 1px solid #388e3c;
      pointer-events: auto;
      cursor: pointer;
    `;
    
    // Create B marker with fixed height
    const markerB = document.createElement('div');
    markerB.className = `${CSS_CLASSES.MARKER} ${CSS_CLASSES.MARKER_B}`;
    markerB.style.cssText = `
      position: absolute;
      top: 0;
      bottom: 0;
      width: 4px;
      background: #f44336;
      border-radius: 2px;
      display: none;
      box-shadow: 0 0 4px rgba(244, 67, 54, 0.8);
      transition: all 0.2s ease;
      z-index: 1001;
      border: 1px solid #d32f2f;
      pointer-events: auto;
      cursor: pointer;
    `;
    
    // Add hover effects
    this.addMarkerHoverEffects(markerA, 'Point A');
    this.addMarkerHoverEffects(markerB, 'Point B');
    
    // Assemble markers
    markersContainer.appendChild(loopRange);
    markersContainer.appendChild(markerA);
    markersContainer.appendChild(markerB);
    
    progressBar.appendChild(markersContainer);
    
    this.markers = {
      container: markersContainer,
      markerA: markerA,
      markerB: markerB,
      loopRange: loopRange,
      progressBar: progressBar,
      listenersAttached: false
    };
    
    this.progressBar = progressBar;
    
    // Add interactions and force immediate update of markers
    this.addClickHandlers();
    setTimeout(() => {
      this.updateMarkers();
    }, 100);
  }

  /**
   * Add hover effects to markers
   * @param {HTMLElement} marker - Marker element
   * @param {string} label - Marker label
   */
  addMarkerHoverEffects(marker, label) {
    let tooltip = null;
    
    marker.addEventListener('mouseenter', () => {
      tooltip = document.createElement('div');
      tooltip.textContent = label;
      tooltip.style.cssText = `
        position: absolute;
        bottom: 100%;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(0, 0, 0, 0.8);
        color: white;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
        white-space: nowrap;
        z-index: 1000;
        pointer-events: none;
        margin-bottom: 4px;
      `;
      marker.appendChild(tooltip);
      
      // Scale up marker
      marker.style.transform = 'scaleX(1.5)';
    });
    
    marker.addEventListener('mouseleave', () => {
      if (tooltip) {
        tooltip.remove();
        tooltip = null;
      }
      marker.style.transform = 'scaleX(1)';
    });
  }

  /**
   * Check if timeline is ready for operations
   */
  isReady() {
    return this.isInitialized && this.markers && this.markers.container && this.markers.container.parentNode;
  }

  /**
   * Force refresh markers (useful when switching videos or after DOM changes)
   */
  forceRefresh() {
     
    
    // Don't attempt to refresh if not ready
    if (!this.isReady()) {
       
      if (!this.isInitialized) {
        this.initialize();
      } else {
        this.reinitialize();
      }
      return;
    }
    
    // Force update markers
    this.updateMarkers();
    
     
  }

  /**
   * Update timeline markers
   */
  updateMarkers() {
    if (!this.isReady()) {
      this.ensureInitialized();
      if (!this.updatePending) {
        this.updatePending = true;
        setTimeout(() => {
          this.updatePending = false;
          if (this.isReady()) this.updateMarkers();
        }, 200);
      }
      return;
    }
    
    // Show the markers container based on visibility flag
    if (this.markers.container) {
      this.markers.container.style.display = this.isVisible ? 'block' : 'none';
    }

    const video = document.querySelector(CONFIG.YOUTUBE.VIDEO_SELECTOR);
    if (!video || !video.duration) {
      return;
    }

    const duration = video.duration;
    const { markerA, markerB, loopRange } = this.markers;

    // Update A marker
    if (this.stateManager.pointA !== null) {
      const aPercent = (this.stateManager.pointA / duration) * 100;
      markerA.style.left = `${aPercent}%`;
      markerA.style.display = this.isVisible ? 'block' : 'none';
      markerA.setAttribute('data-time', this.stateManager.pointA.toFixed(2));
    } else {
      markerA.style.display = 'none';
    }

    // Update B marker
    if (this.stateManager.pointB !== null) {
      const bPercent = (this.stateManager.pointB / duration) * 100;
      markerB.style.left = `${bPercent}%`;
      markerB.style.display = this.isVisible ? 'block' : 'none';
      markerB.setAttribute('data-time', this.stateManager.pointB.toFixed(2));
    } else {
      markerB.style.display = 'none';
    }

    // Update loop range
    if (this.stateManager.pointA !== null && this.stateManager.pointB !== null) {
      const aPercent = (this.stateManager.pointA / duration) * 100;
      const bPercent = (this.stateManager.pointB / duration) * 100;
      const width = bPercent - aPercent;

      loopRange.style.left = `${aPercent}%`;
      loopRange.style.width = `${width}%`;
      loopRange.style.display = this.isVisible ? 'block' : 'none';

      // Change color based on looping state
      if (this.stateManager.isLooping) {
        loopRange.style.background = 'rgba(76, 175, 80, 0.3)';
        loopRange.style.borderLeftColor = '#66bb6a';
        loopRange.style.borderRightColor = '#66bb6a';
      } else {
        loopRange.style.background = 'rgba(33, 150, 243, 0.2)';
        loopRange.style.borderLeftColor = '#4caf50';
        loopRange.style.borderRightColor = '#f44336';
      }
    } else {
      loopRange.style.display = 'none';
    }
    
    // Force a repaint to ensure markers are visible - only if markers container exists
    if (this.markers && this.markers.container) {
      this.markers.container.style.transform = 'translateZ(0)';
      setTimeout(() => {
        if (this.markers && this.markers.container) {
          this.markers.container.style.transform = '';
        }
      }, 10);
    }
  }

  /**
   * Show timeline markers
   */
  show() {
    this.isVisible = true;
    // Ensure initialization on show for robustness
    this.ensureInitialized();
    if (this.isReady()) {
      this.markers.container.style.display = 'block';
      this.updateMarkers();
    }
  }

  /**
   * Hide timeline markers
   */
  hide() {
    this.isVisible = false;
    if (this.isReady()) {
      this.markers.container.style.display = 'none';
    }
  }

  /**
   * Toggle timeline markers visibility
   */
  toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * Reinitialize markers (after navigation or DOM changes)
   */
  async reinitialize() {
    if (this.isReinitializing) return;
    this.isReinitializing = true;
    this.cleanup();
    
    // Wait a bit for DOM to settle
    setTimeout(async () => {
      try {
        await this.initialize();
      } catch (error) {
        console.error('TimelineManager: Error reinitializing:', error);
      } finally {
        this.isReinitializing = false;
      }
    }, 500);
  }

  /**
   * Add click handlers to markers for seeking
   */
  addClickHandlers() {
    if (!this.markers) return;
    if (this.markers.listenersAttached) return;

    const { markerA, markerB } = this.markers;
    
    markerA.style.pointerEvents = 'auto';
    markerA.style.cursor = 'pointer';
    markerA.addEventListener('click', (e) => {
      e.stopPropagation();
      this.seekToPoint('A');
    });

    markerB.style.pointerEvents = 'auto';
    markerB.style.cursor = 'pointer';
    markerB.addEventListener('click', (e) => {
      e.stopPropagation();
      this.seekToPoint('B');
    });
    this.markers.listenersAttached = true;
  }

  /**
   * Seek to a specific point
   * @param {string} point - 'A' or 'B'
   */
  seekToPoint(point) {
    const video = document.querySelector(CONFIG.YOUTUBE.VIDEO_SELECTOR);
    if (!video) return;

    const time = point === 'A' ? this.stateManager.pointA : this.stateManager.pointB;
    if (time !== null) {
      video.currentTime = time;
    }
  }

  /**
   * Update marker positions during video playback
   * @param {number} currentTime - Current video time
   */
  updatePlaybackPosition(currentTime) {
    if (!this.markers || !this.isVisible) return;

    // Could add a playback indicator here if desired
    // This method is called frequently during playback
  }

  /**
   * Get marker positions for external use
   * @returns {Object|null} Marker positions
   */
  getMarkerPositions() {
    if (!this.markers) return null;

    const video = document.querySelector(CONFIG.YOUTUBE.VIDEO_SELECTOR);
    if (!video || !video.duration) return null;

    const duration = video.duration;
    
    return {
      pointA: this.stateManager.pointA ? {
        time: this.stateManager.pointA,
        percent: (this.stateManager.pointA / duration) * 100
      } : null,
      pointB: this.stateManager.pointB ? {
        time: this.stateManager.pointB,
        percent: (this.stateManager.pointB / duration) * 100
      } : null
    };
  }

  /**
   * Check if markers should be visible
   * @returns {boolean} True if markers should be visible
   */
  shouldMarkersBeVisible() {
    return this.stateManager.pointA !== null || this.stateManager.pointB !== null;
  }

  /**
   * Debug method to manually show/hide markers
   */
  

  /**
   * Cleanup markers and observers
   */
  cleanup() {
     
    
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    this.stopSelfHeal();

    if (this.markers && this.markers.container) {
      this.markers.container.remove();
      this.markers = null;
    }

    if (this.progressBar) {
      this.progressBar.removeAttribute('data-ab-looper-enhanced');
      this.progressBar = null;
    }

    this.isVisible = false;
    this.isInitialized = false;
    this.retryCount = 0;
  }

  /**
   * Destroy timeline manager
   */
  destroy() {
    this.cleanup();
    // Remove state listeners if needed
  }

  /**
   * Start periodic self-heal to ensure markers exist when they should
   */
  startSelfHeal() {
    if (this.selfHealInterval) return;
    this.selfHealInterval = setInterval(() => {
      const shouldBeVisible = this.shouldMarkersBeVisible();
      // If we should show markers but not ready or container missing, try to recover
      if (shouldBeVisible && (!this.isReady() || !document.body.contains(this.markers?.container))) {
        this.reinitialize();
      }
      // Keep container visibility in sync
      if (this.markers && this.markers.container) {
        this.markers.container.style.display = this.isVisible && shouldBeVisible ? 'block' : 'none';
      }
    }, 1500);
  }

  /**
   * Stop periodic self-heal
   */
  stopSelfHeal() {
    if (this.selfHealInterval) {
      clearInterval(this.selfHealInterval);
      this.selfHealInterval = null;
    }
  }
}
