// Configuration - API endpoints now go through our backend proxy
const API_BASE_URL = 'http://localhost:3004/api';

// DOM elements
const videoTitleInput = document.getElementById('videoTitle');
const storyPromptInput = document.getElementById('storyPrompt');
const generateBtn = document.getElementById('generateBtn');
const progressSection = document.getElementById('progressSection');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const resultsSection = document.getElementById('resultsSection');
const errorSection = document.getElementById('errorSection');
const errorMessage = document.getElementById('errorMessage');
const retryBtn = document.getElementById('retryBtn');

// Result elements
const scriptContent = document.getElementById('scriptContent');
const audioPlayer = document.getElementById('audioPlayer');
const audioElement = document.getElementById('audioElement');
const audioStatus = document.getElementById('audioStatus');
const imagesContainer = document.getElementById('imagesContainer');
const imagesGrid = document.getElementById('imagesGrid');
const imagesStatus = document.getElementById('imagesStatus');
const firstImageUpload = document.getElementById('firstImageUpload');
const uploadFirstImageBtn = document.getElementById('uploadFirstImageBtn');
const generateVideoBtn = document.getElementById('generateVideoBtn');

// Download buttons
const downloadScriptBtn = document.getElementById('downloadScriptBtn');
const downloadAudioBtn = document.getElementById('downloadAudioBtn');
const downloadVideoBtn = document.getElementById('downloadVideoBtn');

// Story outline template (disabled for 1-minute test mode)
// NOTE: Switch back to full 20-40 min mode by reverting to multi-part generation
const STORY_OUTLINE = `
[TEST MODE: Generating 1-minute videos for quick testing]
Create a complete mini-story with beginning, middle, and end.
Keep it cinematic and engaging despite the short length.
`;

// Event listeners
generateBtn.addEventListener('click', generateVideo);
retryBtn.addEventListener('click', retryGeneration);
downloadScriptBtn.addEventListener('click', downloadScript);
downloadAudioBtn.addEventListener('click', downloadAudio);
downloadVideoBtn.addEventListener('click', downloadVideo);
uploadFirstImageBtn.addEventListener('click', uploadFirstImage);
generateVideoBtn.addEventListener('click', generateVideoFromImages);

// Allow Enter key to trigger generation
videoTitleInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !generateBtn.disabled) {
        generateVideo();
    }
});

// State management
let currentScript = '';
let currentAudioUrl = '';
let currentImages = [];
let currentAudioSegments = [];
let currentVideoUrl = '';
let currentVideoFilename = '';
let currentTimestamp = null;

async function generateVideo() {
    const title = videoTitleInput.value.trim();
    const storyPrompt = storyPromptInput.value.trim();
    
    if (!title) {
        showError('Please enter a video title');
        return;
    }

    // Reset state
    currentScript = '';
    currentAudioUrl = '';
    currentImages = [];
    currentVideoUrl = '';
    currentTimestamp = null;

    // API token is now handled by the backend server

    try {
        // Reset UI state
        resetUI();
        showProgress();
        
        // Step 1: Generate script (TEST MODE: 1-minute video)
        updateProgress(10, 'Generating 1-minute test script...');
        const script = await generateScript(title, storyPrompt);
        updateProgress(30, 'Test script complete!');
        currentScript = script;
        displayScript(script);
        
        // Step 2: Generate voice over
        updateProgress(50, 'Generating voice over with Minimax...');
        const audioUrl = await generateVoiceOver(script);
        currentAudioUrl = audioUrl;
        displayAudio(audioUrl);
        
        // Step 3: Generate multiple scene images
        updateProgress(55, 'Generating 5 scene images...');
        const imagesData = await generateImages(script, title);
        currentImages = imagesData.images;
        currentTimestamp = imagesData.timestamp;
        displayImages(imagesData.images);
        
        // Step 4: Show video generation button (user can review images first)
        updateProgress(70, 'Images generated! Review and generate video when ready.');
        setTimeout(() => {
            hideProgress();
            showResults();
        }, 1000);
        
        
    } catch (error) {
        console.error('Generation error:', error);
        showError(error.message || 'An error occurred during generation');
    }
}

async function generateScript(title, storyPrompt = '') {
    // Generate script in 2-3 parts to avoid token limits
    const parts = await generateScriptInParts(title, storyPrompt);
    return parts.join('\n\n');
}

async function generateScriptInParts(title, storyPrompt = '') {
    const parts = [];
    
    // FOR TESTING: Generate 1-minute video script (approximately 150-200 words)
    console.log('Generating 1-minute test script...');
    const testPrompt = `Create a COMPLETE 1-MINUTE YouTube story script based on this title: "${title}".

CRITICAL: This script MUST be exactly 1 minute long when read aloud. That means approximately 150-200 words total.

Write a COMPLETE mini-story with:
- Quick dramatic opening (2 sentences)
- Core conflict or mystery (3-4 sentences)
- Brief climax (2-3 sentences)
- Conclusive ending (1-2 sentences)

TESTING MODE: Keep it SHORT but COMPLETE.`;

    // Add custom story prompt if provided
    let customPrompt = '';
    if (storyPrompt && storyPrompt.trim()) {
        const truncatedPrompt = storyPrompt.length > 500 ? storyPrompt.substring(0, 500) + "..." : storyPrompt;
        customPrompt = `\n\nStyle: ${truncatedPrompt}`;
    }

    const fullPrompt = testPrompt + customPrompt + `

CRITICAL FORMATTING: Do NOT include any of the following:
- No markdown headers (# ## ###)
- No section titles or chapter headings
- No timing cues or visual descriptions
- No formatting or structure markers
- No "Prologue", "Act I", "Epilogue" labels
- No title repetition like "# What If Darth Vader Entered Elden Ring?"
- No "## Prologue — The Arrival" or similar headers
- No bracketed descriptions like "*[The following is the complete narrative script...]*"
- No asterisks or brackets around text
- No explanatory text about the script
- No meta-commentary about the content

ABSOLUTELY FORBIDDEN: Do not start with any of these:
- "*[The following is..."
- "# What If..."
- "## Prologue"
- Any bracketed text
- Any asterisk formatting
- Any explanatory text

Write ONLY the pure story content that can be read aloud as a voice-over. Start directly with the story narrative, not with titles, headers, or any formatting. Begin immediately with the actual story content - the first word should be part of the story itself, not any description or formatting.

TTS REQUIREMENTS:
- Write in natural, flowing prose that sounds natural when spoken
- Use proper punctuation for natural pauses and intonation
- Write dialogue in natural speech patterns
- Keep it concise but complete - 150-200 words MAXIMUM`;

    // Generate single short script for testing
    const response = await callReplicateAPI({
        version: "anthropic/claude-3.7-sonnet",
        input: {
            prompt: fullPrompt,
            max_new_tokens: 500,
            temperature: 0.8,
            top_p: 0.9,
            repetition_penalty: 1.1
        }
    });
    
    const scriptRaw = response.output.join('');
    const scriptClean = cleanScriptForTTS(scriptRaw);
    
    console.log(`Test script generated: ${scriptClean.length} characters (~${Math.round(scriptClean.split(' ').length / 2.5)} seconds)`);
    
    return [scriptClean];
}

function cleanScriptForTTS(script) {
    // Remove any remaining formatting issues
    let cleanedScript = script;
    
    // Remove markdown headers
    cleanedScript = cleanedScript.replace(/^#+\s*.*$/gm, '');
    
    // Remove bracketed descriptions
    cleanedScript = cleanedScript.replace(/\*\[.*?\]\*/g, '');
    
    // Remove asterisk formatting
    cleanedScript = cleanedScript.replace(/\*([^*]+)\*/g, '$1');
    
    // Remove any remaining brackets
    cleanedScript = cleanedScript.replace(/\[([^\]]+)\]/g, '$1');
    
    // Clean up multiple spaces and line breaks
    cleanedScript = cleanedScript.replace(/\n\s*\n\s*\n/g, '\n\n');
    cleanedScript = cleanedScript.replace(/[ \t]+/g, ' ');
    
    // Ensure proper sentence endings
    cleanedScript = cleanedScript.replace(/([.!?])\s*([A-Z])/g, '$1 $2');
    
    // Remove any leading/trailing whitespace
    cleanedScript = cleanedScript.trim();
    
    // Ensure it starts with actual story content
    const lines = cleanedScript.split('\n');
    const firstContentLine = lines.find(line => 
        line.trim() && 
        !line.match(/^#+\s/) && 
        !line.match(/^\*\[/) &&
        !line.match(/^\[/) &&
        line.trim().length > 10
    );
    
    if (firstContentLine) {
        const startIndex = lines.indexOf(firstContentLine);
        cleanedScript = lines.slice(startIndex).join('\n').trim();
    }
    
    return cleanedScript;
}

function splitScriptForVoiceOver(script) {
    const maxLength = 4000; // Leave some buffer under 5000 limit
    const segments = [];
    
    if (script.length <= maxLength) {
        return [script];
    }
    
    // Split at natural break points
    const sentences = script.split(/[.!?]+/);
    let currentSegment = '';
    
    for (let i = 0; i < sentences.length; i++) {
        const sentence = sentences[i].trim();
        if (!sentence) continue;
        
        // Add sentence back with punctuation
        const fullSentence = sentence + (script.includes(sentence + '.') ? '.' : 
                                        script.includes(sentence + '!') ? '!' : 
                                        script.includes(sentence + '?') ? '?' : '.');
        
        // Check if adding this sentence would exceed limit
        if (currentSegment.length + fullSentence.length > maxLength && currentSegment.length > 0) {
            segments.push(currentSegment.trim());
            currentSegment = fullSentence;
        } else {
            currentSegment += (currentSegment ? ' ' : '') + fullSentence;
        }
    }
    
    // Add the last segment if it has content
    if (currentSegment.trim()) {
        segments.push(currentSegment.trim());
    }
    
    return segments;
}

async function concatenateAudioSegments(audioUrls) {
    if (audioUrls.length === 1) {
        return audioUrls[0];
    }
    
    console.log(`Concatenating ${audioUrls.length} audio segments...`);
    
    try {
        // Create audio context
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const audioBuffers = [];
        
        // Load all audio files
        for (let i = 0; i < audioUrls.length; i++) {
            console.log(`Loading audio segment ${i + 1}/${audioUrls.length}`);
            const response = await fetch(audioUrls[i]);
            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
            audioBuffers.push(audioBuffer);
        }
        
        // Calculate total length
        const totalLength = audioBuffers.reduce((sum, buffer) => sum + buffer.length, 0);
        
        // Create new buffer for concatenated audio
        const concatenatedBuffer = audioContext.createBuffer(
            audioBuffers[0].numberOfChannels,
            totalLength,
            audioBuffers[0].sampleRate
        );
        
        // Copy audio data
        let offset = 0;
        for (const buffer of audioBuffers) {
            for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
                const sourceData = buffer.getChannelData(channel);
                const destData = concatenatedBuffer.getChannelData(channel);
                destData.set(sourceData, offset);
            }
            offset += buffer.length;
        }
        
        // Convert to blob and create URL
        const audioBlob = await audioBufferToBlob(concatenatedBuffer);
        const concatenatedUrl = URL.createObjectURL(audioBlob);
        
        console.log('Audio concatenation complete');
        return concatenatedUrl;
        
    } catch (error) {
        console.error('Audio concatenation failed:', error);
        // Fallback: return first segment
        return audioUrls[0];
    }
}

async function audioBufferToBlob(audioBuffer) {
    const numberOfChannels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const length = audioBuffer.length;
    
    // Create WAV file
    const buffer = new ArrayBuffer(44 + length * numberOfChannels * 2);
    const view = new DataView(buffer);
    
    // WAV header
    const writeString = (offset, string) => {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    };
    
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + length * numberOfChannels * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numberOfChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numberOfChannels * 2, true);
    view.setUint16(32, numberOfChannels * 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, length * numberOfChannels * 2, true);
    
    // Convert float samples to 16-bit PCM
    let offset = 44;
    for (let i = 0; i < length; i++) {
        for (let channel = 0; channel < numberOfChannels; channel++) {
            const sample = Math.max(-1, Math.min(1, audioBuffer.getChannelData(channel)[i]));
            view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
            offset += 2;
        }
    }
    
    return new Blob([buffer], { type: 'audio/wav' });
}

async function generateVoiceOver(script) {
    // Split script into segments if needed
    const segments = splitScriptForVoiceOver(script);
    console.log(`Script split into ${segments.length} segments`);
    
    if (segments.length === 1) {
        // Single segment - use original method
        const response = await callReplicateAPI({
            version: "minimax/speech-02-turbo",
            input: {
                text: script,
                voice_id: "Patient_Man",
                pitch: -1,
                speed: 1,
                volume: 1,
                bitrate: 128000,
                channel: "mono",
                emotion: "fearful",
                sample_rate: 32000,
                language_boost: "English",
                english_normalization: true
            }
        });
        return response.output;
    }
    
    // Multiple segments - generate in parallel
    const voicePromises = segments.map((segment, index) => {
        console.log(`Generating voice for segment ${index + 1}/${segments.length}`);
        return callReplicateAPI({
            version: "minimax/speech-02-turbo",
            input: {
                text: segment,
                voice_id: "Patient_Man",
                pitch: -1,
                speed: 1,
                volume: 1,
                bitrate: 128000,
                channel: "mono",
                emotion: "fearful",
                sample_rate: 32000,
                language_boost: "English",
                english_normalization: true
            }
        });
    });
    
    // Wait for all voice generations to complete
    const responses = await Promise.all(voicePromises);
    const audioUrls = responses.map(response => response.output);
    
    // Store segments for concatenation
    currentAudioSegments = audioUrls;
    
    // Concatenate all segments into one audio file
    const concatenatedAudioUrl = await concatenateAudioSegments(audioUrls);
    return concatenatedAudioUrl;
}

async function generateCinematicPrompt(title) {
    const cinematicPromptRequest = `You are an AI cinematic visual director.
Your task is to create highly detailed, painterly image prompts that evoke the solemn, mythic tone of Elden Ring — atmospheric, grounded, and cinematic rather than flashy.
The goal is to generate prompts for thumbnails that look like movie key art, not game fanart.

VIDEO_TITLE: ${title}

Your Task

Interpret the title as a cinematic myth or legend.

Focus on awe, mystery, and solitude.

Avoid "battle posters" or "action scenes."

Describe a single, powerful moment of silence, confrontation, or revelation.

Use fog, light, ruins, and vast landscapes to build emotion.

Use painterly realism — not bright fantasy colors.

Output one final image prompt designed for models like SDXL, DALL·E 3, or Leonardo AI.

Output Format
IMAGE PROMPT:
A cinematic dark-fantasy scene showing [main subject from the title] in [environment]. 
The composition captures a quiet, mythic moment rather than an action pose. 
Soft light cuts through mist and smoke; the tone is somber, grounded, and painterly. 
Ruins, fog, and vast landscapes stretch behind, evoking decay and divinity. 
Subtle golden or crimson light contrasts against gray stone and ash skies. 
Painterly realism, detailed textures, cinematic lighting, atmospheric depth, 16:9 aspect ratio, inspired by Elden Ring concept art.

Stylistic Rules

Mood: solemn, mysterious, melancholic grandeur.

Lighting: directional, fog-filtered, moody (e.g. twilight, dawn, ember glow).

Palette: desaturated golds, ash grays, muted reds, faint blue shadows.

Composition: wide shots, character silhouetted or facing away, distant ruins or trees framing the subject.

Avoid: cartoon tones, saturated fantasy hues, explosions, over-detailing in the background.

Output ONLY the image prompt, nothing else.`;

    const response = await callReplicateAPI({
        version: "anthropic/claude-3.7-sonnet",
        input: {
            prompt: cinematicPromptRequest,
            max_new_tokens: 500,
            temperature: 0.8,
            top_p: 0.9,
            repetition_penalty: 1.1
        }
    });

    return response.output.join('').trim();
}

async function generateFinalVideo(imageUrl, audioUrl, script, title) {
    console.log('Generating final video with effects...');
    
    const response = await fetch(`${API_BASE_URL}/generate-video`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            imageUrl,
            audioUrl,
            script,
            title
        })
    });
    
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Video generation failed: ${response.status}`);
    }
    
    const result = await response.json();
    
    if (!result.success) {
        throw new Error(result.error || 'Video generation failed');
    }
    
    return {
        video: result.video,
        filename: result.filename
    };
}

async function generateImage(title, script) {
    // First generate a cinematic prompt using ChatGPT
    const cinematicPrompt = await generateCinematicPrompt(title);
    
    // Add technical specifications to the prompt
    const finalPrompt = `${cinematicPrompt}. Cinematic composition, 16:9 ratio, extremely detailed and realistic, high quality, 1920x1080 resolution.`;

    const response = await callReplicateAPI({
        version: "bytedance/seedream-4",
        input: {
            prompt: finalPrompt,
            size: "custom",
            width: 1920,
            height: 1080,
            max_images: 1,
            aspect_ratio: "16:9",
            sequential_image_generation: "disabled"
        }
    });

    // Handle different output formats from different models
    if (Array.isArray(response.output)) {
        return response.output[0];
    } else {
        return response.output;
    }
}

async function callReplicateAPI(payload) {
    const response = await fetch(`${API_BASE_URL}/predictions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `API Error: ${response.status}`);
    }

    const result = await response.json();
    if (!result.success) {
        throw new Error(result.error);
    }

    const prediction = result.data;
    
    // Poll for completion
    return await pollForCompletion(prediction.id);
}

async function pollForCompletion(predictionId) {
    const maxAttempts = 60; // 5 minutes max
    let attempts = 0;

    while (attempts < maxAttempts) {
        const response = await fetch(`${API_BASE_URL}/predictions/${predictionId}`);

        if (!response.ok) {
            throw new Error(`Failed to check prediction status: ${response.status}`);
        }

        const result = await response.json();
        if (!result.success) {
            throw new Error(result.error);
        }

        const prediction = result.data;

        if (prediction.status === 'succeeded') {
            return prediction;
        } else if (prediction.status === 'failed') {
            throw new Error(`Prediction failed: ${prediction.error || 'Unknown error'}`);
        }

        // Wait 5 seconds before next poll
        await new Promise(resolve => setTimeout(resolve, 5000));
        attempts++;
    }

    throw new Error('Prediction timed out after 5 minutes');
}

function updateProgress(percentage, text) {
    progressFill.style.width = `${percentage}%`;
    progressText.textContent = text;
}

function showProgress() {
    progressSection.style.display = 'block';
    generateBtn.disabled = true;
    generateBtn.innerHTML = '<i class="fas fa-spinner loading"></i> Generating...';
}

function hideProgress() {
    progressSection.style.display = 'none';
    generateBtn.disabled = false;
    generateBtn.innerHTML = '<i class="fas fa-magic"></i> Generate Story Video';
}

function showResults() {
    resultsSection.style.display = 'block';
    errorSection.style.display = 'none';
}

function showError(message) {
    errorMessage.textContent = message;
    errorSection.style.display = 'block';
    resultsSection.style.display = 'none';
    hideProgress();
}

function resetUI() {
    resultsSection.style.display = 'none';
    errorSection.style.display = 'none';
    scriptContent.textContent = '';
    audioPlayer.style.display = 'none';
    imagesContainer.style.display = 'none';
    const videoPlayer = document.getElementById('videoPlayer');
    if (videoPlayer) videoPlayer.style.display = 'none';
    downloadScriptBtn.style.display = 'none';
    downloadAudioBtn.style.display = 'none';
    generateVideoBtn.style.display = 'none';
    if (downloadVideoBtn) downloadVideoBtn.style.display = 'none';
    audioStatus.style.display = 'none';
    imagesStatus.style.display = 'none';
    const videoStatus = document.getElementById('videoStatus');
    if (videoStatus) videoStatus.style.display = 'none';
}

function displayScript(script) {
    scriptContent.textContent = script;
    downloadScriptBtn.style.display = 'inline-flex';
}

function displayAudio(audioUrl) {
    audioElement.src = audioUrl;
    audioPlayer.style.display = 'block';
    audioStatus.style.display = 'none';
    downloadAudioBtn.style.display = 'inline-flex';
}


function displayVideo(videoDataUrl) {
    const videoPlayer = document.getElementById('videoPlayer');
    const videoElement = document.getElementById('videoElement');
    const downloadVideoBtn = document.getElementById('downloadVideoBtn');
    
    videoElement.src = videoDataUrl;
    videoPlayer.style.display = 'block';
    downloadVideoBtn.style.display = 'inline-flex';
}

// New multi-image workflow functions
async function generateImages(script, title) {
    const response = await fetch(`${API_BASE_URL}/generate-images`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script, title })
    });
    
    if (!response.ok) {
        throw new Error(`Failed to generate images: ${response.status}`);
    }
    
    return await response.json();
}

function displayImages(images) {
    imagesGrid.innerHTML = '';
    imagesStatus.textContent = `Generated ${images.length} scene images`;
    
    images.forEach((image, index) => {
        const imageDiv = document.createElement('div');
        imageDiv.className = 'image-item';
        imageDiv.innerHTML = `
            <div class="image-label">Scene ${index + 1}</div>
            <img src="${image.url}" alt="Scene ${index + 1}" class="scene-image" />
            <div class="image-prompt">${image.prompt.substring(0, 100)}...</div>
        `;
        imagesGrid.appendChild(imageDiv);
    });
    
    imagesContainer.style.display = 'block';
    document.querySelector('.image-upload-section').style.display = 'block';
    generateVideoBtn.style.display = 'block';
}

async function uploadFirstImage() {
    const file = firstImageUpload.files[0];
    if (!file) {
        alert('Please select an image file');
        return;
    }
    
    // Convert file to base64
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            // Replace the first image with the uploaded one
            currentImages[0].url = e.target.result;
            currentImages[0].isUploaded = true;
            
            // Update the display
            const firstImage = imagesGrid.querySelector('.image-item img');
            if (firstImage) {
                firstImage.src = e.target.result;
            }
            
            alert('First image updated successfully!');
        } catch (error) {
            alert('Error uploading image: ' + error.message);
        }
    };
    reader.readAsDataURL(file);
}

async function generateVideoFromImages() {
    try {
        showProgress();
        updateProgress(75, 'Generating final video with multiple images...');
        
        const videoData = await generateFinalVideo(currentImages, currentAudioUrl, currentScript, videoTitleInput.value.trim(), currentTimestamp);
        currentVideoUrl = videoData.video;
        currentVideoFilename = videoData.filename;
        displayVideo(videoData.video);
        
        updateProgress(100, 'Video generation complete!');
        setTimeout(() => {
            hideProgress();
        }, 1000);
        
    } catch (error) {
        console.error('Video generation error:', error);
        showError(error.message || 'An error occurred during video generation');
    }
}

function downloadScript() {
    const blob = new Blob([currentScript], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `script_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
}

function downloadAudio() {
    const a = document.createElement('a');
    a.href = currentAudioUrl;
    a.download = `voiceover_${Date.now()}.wav`;
    a.click();
}

// Updated generateFinalVideo function for multiple images
async function generateFinalVideo(images, audioUrl, script, title, timestamp) {
    const response = await fetch(`${API_BASE_URL}/generate-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            images, 
            audioUrl, 
            script, 
            title,
            timestamp 
        })
    });
    
    if (!response.ok) {
        throw new Error(`Failed to generate video: ${response.status}`);
    }
    
    return await response.json();
}

function downloadVideo() {
    const a = document.createElement('a');
    a.href = currentVideoUrl;
    a.download = currentVideoFilename || `story_video_${Date.now()}.mp4`;
    a.click();
}

function retryGeneration() {
    generateVideo();
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    console.log('YouTube Story Video Generator loaded');
    console.log('Using backend proxy server for API calls');
});
