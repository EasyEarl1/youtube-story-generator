# YouTube Story Video Generator

A web application that automates the creation of compelling 3-minute YouTube story videos using AI. Generate scripts, voice-overs, and images with just a video title.

## Features

- **AI Script Generation**: Uses GPT-4 (via Replicate) to create engaging story scripts based on a proven template
- **Voice Over Generation**: Creates natural-sounding voice overs using Minimax speech-02-turbo
- **Image Generation**: Generates high-quality 1920x1080 images using NanoBanan
- **Modern UI**: Clean, responsive interface with real-time progress tracking
- **Download Support**: Download generated scripts, audio, and images

## Story Template

The application uses a proven story structure optimized for YouTube:

1. **Two-line hook**: disappearance + decades-later object
2. **Humanization**: habits, heirlooms, unique visual traits
3. **Vanishing & failed search**: procedural detail, time jump
4. **Inciting clue appears**: found object → specialist analysis
5. **Breadcrumb staircase**: photos → site → hidden space → personal artifact
6. **Witness-from-the-past**: letter, carving, tape that reframes the case
7. **Authority record**: burned orders, archived file, lab result
8. **Second hook inside Act III**: document hinting at survival/escape
9. **Emotional crest**: reunion or dignified closure
10. **Quiet moral & CTA**: conclusion with call-to-action

## Setup Instructions

### 1. Get Your Replicate API Token

1. Go to [Replicate](https://replicate.com)
2. Create an account or sign in
3. Go to your account settings and generate an API token
4. Copy the token

### 2. Configure the Application

1. Open `script.js` in a text editor
2. Find the line: `const REPLICATE_API_TOKEN = 'your_replicate_api_token_here';`
3. Replace `'your_replicate_api_token_here'` with your actual API token
4. Save the file

### 3. Run the Application

1. Open `index.html` in your web browser
2. Enter a video title (e.g., "The Mysterious Camera Found in the Abandoned Mine")
3. Click "Generate Story Video"
4. Wait for the AI to generate script, voice over, and image
5. Download the results

## API Models Used

- **Script Generation**: Meta Llama 3 70B Instruct (GPT-4 alternative)
- **Voice Generation**: Minimax speech-02-turbo
- **Image Generation**: NanoBanan

## File Structure

```
├── index.html          # Main application interface
├── styles.css          # Styling and responsive design
├── script.js           # Main application logic and API calls
├── config.js           # Configuration file
└── README.md           # This file
```

## Usage Tips

1. **Title Examples**:
   - "The Mysterious Camera Found in the Abandoned Mine"
   - "The Diary That Revealed a 50-Year Secret"
   - "The Voice Recording That Changed Everything"
   - "The Photo That Led to an Impossible Discovery"

2. **Generation Time**: Each video takes approximately 2-5 minutes to generate
3. **Quality**: Results depend on the AI models and may vary
4. **Cost**: Each generation uses Replicate credits (check their pricing)

## Troubleshooting

### Common Issues

1. **"Please configure your Replicate API token"**
   - Make sure you've added your API token to `script.js`

2. **"API Error: 401"**
   - Check that your API token is correct and valid

3. **"Prediction timed out"**
   - The AI model took too long to respond. Try again with a different title

4. **Generation fails**
   - Check your internet connection
   - Verify your Replicate account has sufficient credits
   - Try a simpler, shorter title

### Debug Mode

Open your browser's developer tools (F12) to see detailed error messages and API responses.

## Customization

### Changing Models

Edit the model versions in `script.js`:

```javascript
// For different script generation models
version: "openai/gpt-4", // or other available models

// For different voice models  
version: "elevenlabs/eleven-multilingual-v2", // or other voice models

// For different image models
version: "stability-ai/stable-diffusion", // or other image models
```

### Modifying Story Template

Edit the `STORY_OUTLINE` variable in `script.js` to customize the story structure.

### UI Customization

Modify `styles.css` to change colors, fonts, and layout.

## License

This project is open source and available under the MIT License.

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Verify your Replicate API token and credits
3. Check Replicate's documentation for model-specific requirements

## Credits

- **Replicate**: AI model hosting and API
- **Meta**: Llama 3 model
- **Minimax**: Voice synthesis
- **NanoBanan**: Image generation
