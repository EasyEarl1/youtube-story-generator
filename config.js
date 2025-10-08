// Configuration file for YouTube Story Video Generator
// Copy this file to config.local.js and add your actual API tokens

const CONFIG = {
    // Replicate API Configuration
    REPLICATE_API_TOKEN: 'YOUR_REPLICATE_API_TOKEN_HERE',
    
    // Model versions (update these if needed)
    MODELS: {
        GPT4: "anthropic/claude-3.7-sonnet", // Using Claude 3.7 Sonnet for superior story writing
        VOICE: "minimax-ai/minimax-speech-02-turbo",
        IMAGE: "bytedance/seedream-4"
    },
    
    // Generation settings
    SETTINGS: {
        SCRIPT_MAX_TOKENS: 30000, // Maximum tokens for 20-40 minute scripts
        SCRIPT_TEMPERATURE: 0.8,
        IMAGE_STEPS: 50,
        IMAGE_GUIDANCE: 7.5,
        POLLING_INTERVAL: 5000, // 5 seconds
        MAX_POLLING_ATTEMPTS: 60 // 5 minutes max
    },
    
    // Voice settings for Minimax
    VOICE_SETTINGS: {
        PITCH: -1,
        SPEED: 1,
        VOLUME: 1,
        BITRATE: 128000,
        CHANNEL: "mono",
        EMOTION: "fearful",
        VOICE_ID: "Patient_Man",
        SAMPLE_RATE: 32000,
        LANGUAGE_BOOST: "English",
        ENGLISH_NORMALIZATION: true
    },
    
    // Image generation settings for ByteDance/Seedream-4
    IMAGE_SETTINGS: {
        SIZE: "custom",
        WIDTH: 1920,
        HEIGHT: 1080,
        MAX_IMAGES: 1,
        ASPECT_RATIO: "16:9",
        SEQUENTIAL_IMAGE_GENERATION: "disabled"
    },
    
    // UI settings
    UI: {
        PROGRESS_UPDATE_INTERVAL: 100,
        SHOW_SUCCESS_DELAY: 1000
    }
};

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG;
}
