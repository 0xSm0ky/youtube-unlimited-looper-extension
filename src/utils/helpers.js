// Looper for YouTube Utility Functions

/**
 * Format time in seconds to MM:SS.MS format
 * @param {number} seconds - Time in seconds
 * @returns {string} Formatted time string
 */
export function formatTime(seconds) {
  if (!seconds && seconds !== 0) return '--:--';
  
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  
  return `${minutes}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0').slice(0, 2)}`;
}

/**
 * Extract video ID from YouTube URL
 * @param {string} url - YouTube URL
 * @returns {string|null} Video ID or null if not found
 */
export function extractVideoId(url = window.location.href) {
  const urlParams = new URLSearchParams(window.location.search);
  const videoId = urlParams.get('v');
  
  if (videoId) return videoId;
  
  // Handle YouTube Music and other formats
  const match = window.location.pathname.match(/\/watch\/(.+)/) || 
                url.match(/\/v\/([^&\n?#]+)/);
  return match ? match[1] : null;
}

/**
 * Check if current page is YouTube
 * @param {string} url - URL to check (defaults to current URL)
 * @returns {boolean} True if YouTube page
 */
export function isYouTubePage(url = window.location.href) {
  return url && (url.includes('youtube.com') || url.includes('music.youtube.com'));
}

/**
 * Clamp value between min and max
 * @param {number} value - Value to clamp
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Clamped value
 */
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Debounce function calls
 * @param {Function} func - Function to debounce
 * @param {number} wait - Wait time in milliseconds
 * @returns {Function} Debounced function
 */
export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * Throttle function calls
 * @param {Function} func - Function to throttle
 * @param {number} limit - Time limit in milliseconds
 * @returns {Function} Throttled function
 */
export function throttle(func, limit) {
  let inThrottle;
  return function(...args) {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}



/**
 * Wait for element to appear in DOM
 * @param {string} selector - CSS selector
 * @param {number} timeout - Timeout in milliseconds
 * @returns {Promise<Element>} Promise that resolves with element
 */
export function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const element = document.querySelector(selector);
    if (element) {
      resolve(element);
      return;
    }

    const observer = new MutationObserver(() => {
      const element = document.querySelector(selector);
      if (element) {
        observer.disconnect();
        resolve(element);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Element ${selector} not found within ${timeout}ms`));
    }, timeout);
  });
}

/**
 * Generate default section name based on duration and count
 * @param {number} duration - Section duration in seconds
 * @param {number} count - Current section count
 * @returns {string} Generated name
 */
export function generateSectionName(duration, count) {
  const sectionNumber = count + 1;
  
  if (duration < 10) return `Quick Section ${sectionNumber}`;
  if (duration < 30) return `Practice Section ${sectionNumber}`;
  if (duration < 60) return `Study Section ${sectionNumber}`;
  return `Long Section ${sectionNumber}`;
}

/**
 * Validate section data
 * @param {Object} section - Section object
 * @returns {boolean} True if valid
 */
export function validateSection(section) {
  return section && 
         typeof section.a === 'number' && 
         typeof section.b === 'number' && 
         section.b > section.a && 
         typeof section.name === 'string' && 
         section.name.trim().length > 0;
}

/**
 * Sanitize section name
 * @param {string} name - Section name
 * @returns {string} Sanitized name
 */
export function sanitizeSectionName(name) {
  return name.trim().slice(0, 50).replace(/[<>:"'/\\|?*]/g, '');
}

/**
 * Check if user prefers reduced motion
 * @returns {boolean} True if reduced motion preferred
 */
export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Get viewport dimensions
 * @returns {Object} Viewport dimensions
 */
export function getViewportDimensions() {
  return {
    width: window.innerWidth,
    height: window.innerHeight
  };
}

/**
 * Keep element within viewport bounds
 * @param {Object} position - Position object {x, y}
 * @param {Object} size - Size object {width, height}
 * @returns {Object} Clamped position
 */
export function clampToViewport(position, size) {
  const viewport = getViewportDimensions();
  
  return {
    x: clamp(position.x, 0, viewport.width - size.width),
    y: clamp(position.y, 0, viewport.height - size.height)
  };
}
