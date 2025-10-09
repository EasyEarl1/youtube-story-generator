# YouTube Story Video Generator

A fully automated web application that creates complete YouTube story videos with AI-generated scripts, voice-overs, images, **and final video editing with Ken Burns effects and subtitles**.

## ✨ Features

### Content Generation
- **AI Script Generation**: Uses Claude 3.7 Sonnet for superior story writing
- **Multi-Part Generation**: Creates complete 20-40 minute stories (or 1-minute test videos)
- **AI Story Recap**: Ensures continuity between script parts
- **Voice Over Generation**: Natural-sounding narration using Minimax speech-02-turbo
- **Image Generation**: High-quality 1920x1080 cinematic images using ByteDance/Seedream-4

### Automated Video Editing 🎬 NEW!
- **Ken Burns Effect**: Smooth zoom in/out animation that loops every 2 minutes
- **Auto-Subtitle Generation**: Synchronized subtitles with professional styling
- **WAV Audio Export**: Premier Pro-compatible audio format
- **One-Click Video Export**: Complete MP4 ready for YouTube upload
- **FFmpeg Integration**: Professional video compositing

### UI/UX
- **Modern Interface**: Clean, responsive design with real-time progress tracking
- **Download Support**: Download scripts, audio (WAV), images, and final video
- **Error Handling**: Comprehensive error messages and retry functionality

## 🎥 Video Output

Each generated video includes:
- 1920x1080 HD resolution
- Ken Burns zoom animation (1.0x → 1.3x → 1.0x every 2 minutes)
- Professional subtitles (white text, black outline, bottom-aligned)
- High-quality audio (AAC 192kbps)
- H.264 video codec for maximum compatibility

## 🚀 Quick Start

### Prerequisites
- Node.js installed
- FFmpeg installed (required for video generation)
- Replicate API account

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/EasyEarl1/youtube-story-generator.git
cd youtube-story-generator
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure API Token**
- Open `server.js` and `config.js`
- Replace `YOUR_REPLICATE_API_TOKEN_HERE` with your actual token from [Replicate](https://replicate.com)

4. **Start the server**
```bash
npm start
```
Or use the provided scripts:
- Windows: `start.bat`
- Unix/Mac: `./start.sh`

5. **Open your browser**
Navigate to `http://localhost:3004`

## 📝 Usage

### Test Mode (1-minute videos)
Currently configured for quick testing:
1. Enter a video title (e.g., "What If Goku Arrived in Elden Ring?")
2. Optionally add custom story style requirements
3. Click "Generate Story Video"
4. Wait for all steps to complete
5. Download your final video!

### Production Mode (20-40 minutes)
To switch to full-length videos, revert the changes in `script.js` from single-part to multi-part generation.

## 🎨 Story Template

The application uses an epic narrative structure:
1. **Prologue**: Mysterious arrival/descent into the world
2. **Act I**: First encounters, world reactions, establishing power
3. **Act II**: Conflicts of ideals, philosophical clashes, character development
4. **Act III**: Great confrontation, epic battle, transformation
5. **Epilogue**: Resolution, legacy, mythic conclusion

Style: Epic, cinematic, mythic tone with atmosphere and philosophical depth.

## 🛠️ Technical Stack

### AI Models (via Replicate)
- **Script**: Claude 3.7 Sonnet (8K token output limit, multi-part generation)
- **Voice**: Minimax speech-02-turbo
- **Image**: ByteDance/Seedream-4

### Backend
- **Server**: Node.js + Express
- **Video Processing**: FFmpeg
- **Audio Concatenation**: Web Audio API + WAV encoding

### Frontend
- Vanilla JavaScript
- Modern CSS with gradient backgrounds
- Font Awesome icons

## 📂 File Structure

```
├── server.js           # Express server + video generation endpoints
├── script.js           # Frontend logic and AI API calls
├── index.html          # Main UI
├── styles.css          # Styling
├── config.js           # Configuration (API tokens, settings)
├── package.json        # Dependencies
├── temp/               # Temporary files during video generation
└── README.md           # This file
```

## ⚙️ Configuration

### Video Settings
Edit in `server.js` → `generateVideoWithEffects()`:
- **Resolution**: Default 1920x1080
- **Zoom Range**: 1.0x to 1.3x (30% zoom)
- **Zoom Cycle**: 120 seconds (2 minutes)
- **Subtitle Style**: Arial Black, 24px, white with black outline
- **Video Codec**: H.264, CRF 23, medium preset

### Script Length
Edit in `script.js` → `generateScriptInParts()`:
- **Test Mode**: ~150-200 words (1 minute)
- **Production Mode**: ~10,000-13,000 words (40-50 minutes)

### Subtitle Timing
Edit in `server.js` → `generateSubtitles()`:
- **Words per subtitle**: 6 (default)
- **Timing**: Auto-calculated based on audio duration

## 🐛 Troubleshooting

### "API Error: 401"
- Check your Replicate API token in `server.js` and `config.js`

### "Video generation failed"
- Ensure FFmpeg is installed: `ffmpeg -version`
- Check server console for detailed error messages

### Script cuts off mid-sentence
- This is fixed! Multi-part generation with AI recap ensures complete stories

### Port 3004 already in use
- Change `PORT` in `server.js` to another number (e.g., 3003, 3005)

## 💡 Tips

### Best Video Titles
- "What If [Character] Arrived in [Universe]?"
- "The Legend of [Concept] in [Setting]"
- Use mythic, epic themes for best results

### Faster Testing
- Use 1-minute test mode (already configured)
- Test with short, simple titles first

### Cost Optimization
- Each generation costs ~$0.10-0.30 in API credits
- Test mode reduces costs significantly

## 📜 Recent Updates

### v2.0 (Latest)
- ✅ Added automated video editing with FFmpeg
- ✅ Ken Burns effect implementation
- ✅ Auto-subtitle generation
- ✅ WAV audio export
- ✅ Multi-part script generation with AI recap
- ✅ 20-40 minute video support
- ✅ 1-minute test mode

### v1.0
- Initial release with script, voice, and image generation

## 🤝 Contributing

Contributions welcome! Feel free to submit issues or pull requests.

## 📄 License

MIT License - feel free to use this for your own projects!

## 🙏 Credits

- **Replicate**: AI model hosting
- **Anthropic**: Claude 3.7 Sonnet
- **Minimax**: Voice synthesis
- **ByteDance**: Seedream-4 image generation
- **FFmpeg**: Video processing
