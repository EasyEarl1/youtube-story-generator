// Example configuration file
// Copy this to config.local.js and add your actual API tokens

const CONFIG = {
    // Your Replicate API token (get from https://replicate.com/account/api-tokens)
    REPLICATE_API_TOKEN: 'r8_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    
    // Alternative model configurations
    MODELS: {
        // For script generation - choose one:
        SCRIPT: "meta/meta-llama-3-70b-instruct",        // Default (free tier available)
        // SCRIPT: "openai/gpt-4",                       // More expensive but higher quality
        // SCRIPT: "anthropic/claude-3-sonnet",          // Alternative option
        
        // For voice generation:
        VOICE: "minimax-ai/minimax-speech-02-turbo",     // Default
        // VOICE: "elevenlabs/eleven-multilingual-v2",   // Alternative
        
        // For image generation:
        IMAGE: "nano-banan/nanobanan",                   // Default
        // IMAGE: "stability-ai/stable-diffusion-xl",    // Alternative
        // IMAGE: "runwayml/stable-diffusion-v1-5",      // Another option
    },
    
    // Generation settings you can customize
    SETTINGS: {
        // Script generation settings
        SCRIPT_MAX_TOKENS: 2000,
        SCRIPT_TEMPERATURE: 0.8,
        SCRIPT_TOP_P: 0.9,
        SCRIPT_REPETITION_PENALTY: 1.1,
        
        // Voice generation settings
        VOICE_SPEED: 1.0,
        VOICE_EMOTION: "neutral",
        VOICE_ID: "female_01",
        
        // Image generation settings
        IMAGE_WIDTH: 1920,
        IMAGE_HEIGHT: 1080,
        IMAGE_STEPS: 50,
        IMAGE_GUIDANCE_SCALE: 7.5,
        
        // Polling settings
        POLLING_INTERVAL: 5000,        // 5 seconds between status checks
        MAX_POLLING_ATTEMPTS: 60,      // 5 minutes maximum wait time
    },
    
    // UI customization
    UI: {
        PROGRESS_UPDATE_INTERVAL: 100,
        SHOW_SUCCESS_DELAY: 1000,
        THEME: "default", // "default", "dark", "minimal"
    }
};

// Usage example:
// 1. Copy this file to config.local.js
// 2. Replace the REPLICATE_API_TOKEN with your actual token
// 3. Customize any other settings as needed
// 4. Update script.js to import from config.local.js instead of having hardcoded values
