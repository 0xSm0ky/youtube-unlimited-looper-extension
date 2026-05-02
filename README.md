# 🔄 Looper for YouTube — Loop & Save Sections

> **Loop any segment of YouTube videos with precision and save your favorite sections. Perfect for musicians, dancers, and language learners.**

## 🎯 What is Looper for YouTube?

Looper for YouTube is a powerful Chrome extension that lets you seamlessly loop specific segments of YouTube videos and save your favorite sections for later. Whether you're a musician learning a difficult passage, a dancer perfecting choreography, or a language learner focusing on pronunciation, Looper for YouTube makes repetitive practice effortless and organized.

## ✨ Key Features

### 🎵 **Precision Looping**
- Set precise A and B points with millisecond accuracy
- Smooth, seamless looping without interruption
- Visual markers on YouTube's progress bar

### ⌨️ **Lightning-Fast Controls**
- **Alt + A**: Set loop start point
- **Alt + B**: Set loop end point  
- **Alt + L**: Toggle looping on/off
- **Alt + C**: Clear all points

### 💾 **Smart Section Management**
- Save unlimited sections per video
- Name and organize your practice segments
- Quick access to saved sections
- Persistent storage across browser sessions

### 🎨 **Intuitive Interface**
- Clean, modern design that integrates with YouTube
- Draggable control panel
- Real-time feedback and notifications
- Fullscreen support

## 🚀 Quick Start

### Installation
1. Download from the Chrome Web Store *(coming soon)*
2. Or install manually:
   - Download this repository
   - Open Chrome Extensions (chrome://extensions/)
   - Enable "Developer mode"
   - Click "Load unpacked" and select the extension folder

### Development Setup
```bash
# Clone the repository
git clone (github)
cd looper

# Install dependencies
npm install

# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Run end-to-end tests
npm run test:e2e

# Build for production
npm run build

# Development mode with hot reload
npm run dev
```

### Testing
The project includes comprehensive testing setup:

- **Unit Tests**: Jest-based testing with jsdom environment
- **E2E Tests**: Puppeteer-based end-to-end testing
- **Coverage**: 70% minimum coverage threshold enforced
- **Mocking**: Chrome extension APIs are mocked for testing

```bash
# Run all tests
npm test

# Run tests with coverage report
npm test -- --coverage

# Run tests in watch mode (development)
npm run test:watch

# Run end-to-end tests
npm run test:e2e
```

### Project Architecture
The extension follows a modular architecture:

- **Core**: Main ABLooper class that coordinates all components
- **Managers**: Separate modules for state, storage, events, and timeline
- **UI Components**: Reusable UI elements (modals, notifications, etc.)
- **Utilities**: Helper functions and constants
- **Background**: Service worker for extension lifecycle management

### Basic Usage
1. **Open any YouTube video**
2. **Click the Looper for YouTube icon** in your browser toolbar
3. **Click "Start Looping"** to show the control panel
4. **Set your points**:
   - Navigate to your desired start time and press `Alt + A`
   - Navigate to your desired end time and press `Alt + B`
5. **Start looping** by pressing `Alt + L`

That's it! The video will now loop between your A and B points automatically.

## 🏗️ Project Structure

```
looper/
├── icons/                 # Extension icons (16x16 to 128x128)
├── src/                   # Source code
│   ├── background/        # Background scripts
│   ├── constants/         # Configuration constants
│   ├── core/             # Core ABLooper class
│   ├── managers/         # State, storage, and event managers
│   ├── popup/            # Popup interface components
│   ├── ui/               # UI components (modals, notifications)
│   └── utils/            # Utility functions and helpers
├── tests/                 # Test files
│   ├── e2e/              # End-to-end tests
│   └── unit/             # Unit tests
├── manifest.json          # Chrome extension manifest
├── package.json           # Node.js dependencies and scripts
├── styles.css             # Extension styles
├── popup.html             # Popup interface HTML
├── (removed) injected.js  # Deprecated (page script injection was removed)
├── jest.config.js         # Jest testing configuration
├── README.md              # This file
├── PRIVACY.md             # Privacy policy
└── LICENSE                # MIT license
```

## 🎼 Perfect For

### 🗣️ **Language Learners**
- Focus on pronunciation and accent
- Repeat dialogue and conversations
- Study grammar in context
- Improve listening comprehension

### 🎸 **Musicians**
- Learn difficult passages note by note
- Practice timing and rhythm
- Analyze complex musical arrangements
- Master solos and intricate parts

### 💃 **Dancers**
- Break down choreography into manageable sections
- Perfect challenging moves
- Study dance techniques frame by frame
- Practice timing with music

### 📚 **Students & Educators**
- Review specific parts of educational videos
- Create focused study sessions
- Analyze presentations and lectures
- Practice presentations and speeches

## 🛠️ Advanced Features

### Section Management
- **Save Sections**: Keep your favorite practice segments
- **Quick Load**: Instantly jump between saved sections
- **Smart Naming**: Automatic section naming with custom options
- **Export/Import**: Backup and share your sections *(coming soon)*

### Precision Controls
- **Fine-tuning**: Adjust points with millisecond precision
- **Nudge Controls**: Move points forward/backward by small increments
- **Timeline Markers**: Visual indicators on YouTube's progress bar
- **Loop Counter**: Track how many times you've practiced

### Smart Features
- **Auto-pause during ads**: Looping pauses during YouTube ads
- **Fullscreen compatibility**: Works in theater and fullscreen modes
- **Multiple video support**: Different settings for each video
- **Settings sync**: Your preferences follow you across devices

## 🎨 User Interface

The Looper for YouTube interface is designed to be:

- **🎯 Intuitive**: Clear, easy-to-understand controls
- **⚡ Fast**: Keyboard shortcuts for power users
- **🎨 Beautiful**: Modern design that complements YouTube
- **📱 Responsive**: Works on different screen sizes
- **♿ Accessible**: Screen reader friendly with ARIA labels

## 🔧 Technical Details

### Browser Compatibility
- ✅ Chrome (recommended)
- ✅ Edge (Chromium-based)
- ✅ Brave
- ✅ Other Chromium-based browsers

### Extension Permissions
The extension requires the following permissions:

- **storage**: Save loop sections and settings locally
- **activeTab**: Interact with YouTube video pages
- **tabs**: Detect when you're on YouTube
- **scripting**: Inject extension functionality
- **contextMenus**: Provide right-click menu options
- **alarms**: Manage background tasks

**Host permissions:**
- `https://www.youtube.com/*` - Work with YouTube videos
- `https://music.youtube.com/*` - Work with YouTube Music

### Privacy & Security
- 🔒 **No data collection**: Your usage data stays private
- 🏠 **Local storage only**: All data stored locally on your device
- 🛡️ **Minimal permissions**: Only requests necessary YouTube access
- 🔐 **Open source**: Full transparency with public code
- 📋 **Privacy policy**: Comprehensive privacy policy available

### Testing & Quality
- ✅ **Unit tests**: Comprehensive test coverage with Jest
- 🧪 **End-to-end tests**: Automated testing with Puppeteer
- 🔍 **Code quality**: Linting and best practices enforced
- 🚀 **Performance optimized**: No cache invalidation issues

### Performance
- 🚀 **Lightweight**: Minimal impact on browser performance
- ⚡ **Fast loading**: Optimized for quick startup
- 🔄 **Efficient looping**: Smooth playback without lag
- 💾 **Smart memory usage**: Efficient resource management

## 📖 Tips & Tricks

### For Musicians 🎵
- Use shorter loops (5-10 seconds) for difficult passages
- Set B point slightly before the actual end to avoid timing issues
- Save different sections with descriptive names like "Solo 1", "Bridge"
- Practice slowly first, then gradually increase playback speed

### For Dancers 💃
- Loop 8-count sections for easier learning
- Use slow-motion (YouTube's playback speed) with looping
- Save different formations or moves separately
- Practice with and without music to focus on technique

### For Language Learning 🗣️
- Loop short dialogue exchanges (2-3 sentences)
- Focus on one speaker at a time in conversations
- Combine with YouTube's captions for better understanding
- Practice shadowing technique by speaking along

## 🚨 Troubleshooting

### Common Issues

**Extension not working on YouTube:**
- Make sure you're on a YouTube video page (not YouTube homepage)
- Refresh the page and try again
- Check if the extension is enabled in chrome://extensions/

**Keyboard shortcuts not working:**
- Ensure no other extensions are using Alt+A, Alt+B, etc.
- Try clicking the extension icon first to activate it
- Check if you're in a text input field (shortcuts are disabled there)

**Loop points not saving:**
- Check if you have sufficient storage space
- Try clearing browser cache and cookies
- Ensure the extension has storage permission

**Performance issues:**
- Close other tabs with heavy extensions
- Restart your browser
- Check if the video is very long (may cause memory issues)

### Getting Help
- Check the [Issues](https://github.com/username/looper/issues) page for known problems
- Search existing discussions for solutions
- Create a new issue with detailed information about your problem

## 🤝 Contributing

We welcome contributions! Here's how you can help:

### 🐛 Report Issues
- Found a bug? [Open an issue](https://github.com/yourusername/looper/issues)
- Include steps to reproduce and browser information
- Screenshots help us understand the problem

### 💡 Suggest Features
- Have an idea? [Start a discussion](https://github.com/username/looper/discussions)
- Explain your use case and how it would help
- We love hearing from our users!

### 👨‍💻 Code Contributions
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Test thoroughly with `npm test` and `npm run test:e2e`
5. Submit a pull request

### Development Guidelines
- Follow the existing code style and structure
- Add tests for new features
- Update documentation as needed
- Ensure all tests pass before submitting

## 🗺️ Roadmap

### Version 0.2.0
- [ ] Export/Import sections
- [ ] Playback speed integration
- [ ] Enhanced keyboard shortcuts
- [ ] Mobile browser support
- [ ] Notification preferences
- [ ] Advanced section management

### Version 0.3.0
- [ ] Cloud sync across devices
- [ ] Collaboration features
- [ ] Advanced analytics
- [ ] Custom themes
- [ ] YouTube Music support

### Version 1.0.0
- [ ] Integration with music theory tools
- [ ] API for third-party integrations
- [ ] Professional features for educators
- [ ] Mobile app companion

## ⚠️ Current Status & Limitations

### Development Status
- **Current Version**: 0.1.0 (Alpha)
- **Status**: Under active development
- **Browser Support**: Chrome/Chromium-based browsers only
- **YouTube Support**: Standard YouTube videos (not live streams)

### Known Limitations
- **Live Streams**: Does not work with YouTube live content
- **Mobile**: No mobile browser support yet
- **YouTube Music**: Limited support for YouTube Music
- **Multiple Videos**: Some features may not work with multiple YouTube tabs
- **Browser Extensions**: May conflict with other YouTube-enhancing extensions

### Planned Improvements
- Better error handling and user feedback
- Enhanced performance for long videos
- Improved accessibility features
- Better integration with YouTube's interface changes


## 🙏 Acknowledgments

- Thanks to all the musicians, dancers, and learners who inspired this project
- Built with modern web technologies and love for education
- Special thanks to the open-source community for their amazing tools

---

**Made with ❤️ for practice and learning**

*Have questions? Found a bug? Want to contribute? We'd love to hear from you!*