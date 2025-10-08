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
const imageContainer = document.getElementById('imageContainer');
const storyImage = document.getElementById('storyImage');
const imageStatus = document.getElementById('imageStatus');

// Download buttons
const downloadScriptBtn = document.getElementById('downloadScriptBtn');
const downloadAudioBtn = document.getElementById('downloadAudioBtn');
const downloadImageBtn = document.getElementById('downloadImageBtn');

// Story outline template
const STORY_OUTLINE = `
Create a 20-40 minute epic story with this structure:
1. Prologue: Mysterious arrival/descent into the world
2. Act I: First encounters, world reactions, establishing power
3. Act II: Conflicts of ideals, philosophical clashes, character development
4. Act III: Great confrontation, epic battle, transformation
5. Epilogue: Resolution, legacy, mythic conclusion

Style: Epic, cinematic, mythic tone. Focus on atmosphere, character depth, and philosophical themes.
Make it engaging for YouTube viewers with dramatic pacing and compelling narrative.
`;

// Event listeners
generateBtn.addEventListener('click', generateVideo);
retryBtn.addEventListener('click', retryGeneration);
downloadScriptBtn.addEventListener('click', downloadScript);
downloadAudioBtn.addEventListener('click', downloadAudio);
downloadImageBtn.addEventListener('click', downloadImage);

// Allow Enter key to trigger generation
videoTitleInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !generateBtn.disabled) {
        generateVideo();
    }
});

// State management
let currentScript = '';
let currentAudioUrl = '';
let currentImageUrl = '';
let currentAudioSegments = [];

async function generateVideo() {
    const title = videoTitleInput.value.trim();
    const storyPrompt = storyPromptInput.value.trim();
    
    if (!title) {
        showError('Please enter a video title');
        return;
    }

    // API token is now handled by the backend server

    try {
        // Reset UI state
        resetUI();
        showProgress();
        
        // Step 1: Generate script (in multiple parts)
        updateProgress(10, 'Generating story script - Part 1...');
        const script = await generateScript(title, storyPrompt);
        updateProgress(40, 'Story script generation complete!');
        currentScript = script;
        displayScript(script);
        
        // Step 2: Generate voice over
        updateProgress(50, 'Generating voice over with Minimax...');
        const audioUrl = await generateVoiceOver(script);
        currentAudioUrl = audioUrl;
        displayAudio(audioUrl);
        
        // Step 3: Generate cinematic prompt and image
        updateProgress(70, 'Creating cinematic image prompt with ChatGPT...');
        updateProgress(80, 'Generating story image with ByteDance/Seedream-4...');
        const imageUrl = await generateImage(title, script);
        currentImageUrl = imageUrl;
        displayImage(imageUrl);
        
        // Complete
        updateProgress(100, 'Video generation complete!');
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
    
    // Part 1: Beginning (Acts 1-2)
    console.log('Generating Part 1: Beginning and Rising Action...');
    const part1Prompt = `Create the BEGINNING of a 20-40 minute YouTube story script based on this title: "${title}".

CRITICAL: Write ONLY the first half of the story (Acts 1-2). This should be approximately 4,000-5,000 words. END at a natural mid-story point, NOT at the conclusion.

This is PART 1 of 2. Write the opening, world-building, character introduction, and rising conflict. DO NOT conclude the story.`;

    // Add custom story prompt if provided
    let customPrompt = '';
    if (storyPrompt) {
        const truncatedPrompt = storyPrompt.length > 2000 ? storyPrompt.substring(0, 2000) + "..." : storyPrompt;
        customPrompt = `\n\nCustom story style and requirements: "${truncatedPrompt}"`;
    }

    const part1Full = part1Prompt + customPrompt + `\n\n${STORY_OUTLINE}

IMPORTANT: Write the FIRST HALF of the story with:
- Character development and dialogue
- Detailed scene descriptions and atmosphere
- World-building and backstory
- Philosophical depth and thematic exploration
- Rising action and conflict

CRITICAL STRUCTURE NOTE: This is PART 1 - end at a cliffhanger or transition point. DO NOT resolve the story yet.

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
- Avoid abbreviations that don't sound natural when spoken (use "and" not "&")
- Use full words instead of symbols (use "and" not "+")
- Write dialogue in natural speech patterns
- Use descriptive language that creates atmosphere when spoken aloud
- Ensure smooth transitions between sentences and paragraphs
- Write for the ear, not the eye - focus on how it sounds when read aloud`;

    // Generate Part 1
    const response1 = await callReplicateAPI({
        version: "anthropic/claude-3.7-sonnet",
        input: {
            prompt: part1Full,
            max_new_tokens: 8000,
            temperature: 0.8,
            top_p: 0.9,
            repetition_penalty: 1.1
        }
    });
    
    const part1Raw = response1.output.join('');
    const part1Clean = cleanScriptForTTS(part1Raw);
    parts.push(part1Clean);
    
    console.log(`Part 1 generated: ${part1Clean.length} characters`);
    
    // Update progress if available
    if (typeof updateProgress === 'function') {
        updateProgress(25, 'Creating story recap for continuity...');
    }
    
    // Generate a recap of Part 1 for better context
    console.log('Generating recap of Part 1...');
    const recapPrompt = `Read the following story excerpt and create a BRIEF RECAP (200-300 words) of the key plot points, character developments, and current situation. This will be used to ensure continuity in the next part.

STORY EXCERPT:
${part1Clean}

Create a concise recap covering:
- Main characters introduced
- Key events that occurred
- Current situation/where the story stands
- Important conflicts or tensions established
- Any crucial world-building details

RECAP:`;

    const recapResponse = await callReplicateAPI({
        version: "anthropic/claude-3.7-sonnet",
        input: {
            prompt: recapPrompt,
            max_new_tokens: 500,
            temperature: 0.7,
            top_p: 0.9,
            repetition_penalty: 1.1
        }
    });
    
    const recap = recapResponse.output.join('').trim();
    console.log('Recap generated:', recap.substring(0, 200) + '...');
    
    // Update progress if available
    if (typeof updateProgress === 'function') {
        updateProgress(28, 'Generating story script - Part 2...');
    }
    
    // Part 2: Conclusion (Acts 3-5)
    console.log('Generating Part 2: Climax and Resolution...');
    const part2Prompt = `Continue and COMPLETE the YouTube story script for: "${title}".

CRITICAL: This is PART 2 of 2. Write the SECOND HALF and CONCLUSION of the story (Acts 3-5). This should be approximately 4,000-5,000 words.

STORY RECAP (for context - DO NOT repeat this):
${recap}

LAST SECTION OF PART 1 (continue from here):
${part1Clean.substring(part1Clean.length - 800)}

Now write the continuation with:
- The great confrontation and climax
- Character resolution and transformation
- Epic conclusion and epilogue
- Complete story resolution

IMPORTANT: Start seamlessly from where Part 1 ended. DO NOT restart the story or repeat previous content.` + customPrompt + `\n\n${STORY_OUTLINE}

CRITICAL FORMATTING: Do NOT include any of the following:
- No markdown headers (# ## ###)
- No section titles or chapter headings
- No timing cues or visual descriptions
- No formatting or structure markers
- No "Act III", "Epilogue" labels
- No bracketed descriptions
- No asterisks or brackets around text

Write ONLY the pure story content that can be read aloud. Continue the narrative naturally from where Part 1 ended.

TTS REQUIREMENTS:
- Write in natural, flowing prose that sounds natural when spoken
- Use proper punctuation for natural pauses and intonation
- Write dialogue in natural speech patterns
- Continue seamlessly from the previous part`;

    // Generate Part 2
    const response2 = await callReplicateAPI({
        version: "anthropic/claude-3.7-sonnet",
        input: {
            prompt: part2Prompt,
            max_new_tokens: 8000,
            temperature: 0.8,
            top_p: 0.9,
            repetition_penalty: 1.1
        }
    });
    
    const part2Raw = response2.output.join('');
    const part2Clean = cleanScriptForTTS(part2Raw);
    parts.push(part2Clean);
    
    console.log(`Part 2 generated: ${part2Clean.length} characters`);
    console.log(`Total script length: ${parts.join('\n\n').length} characters`);
    
    return parts;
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
    imageContainer.style.display = 'none';
    downloadScriptBtn.style.display = 'none';
    downloadAudioBtn.style.display = 'none';
    downloadImageBtn.style.display = 'none';
    audioStatus.style.display = 'none';
    imageStatus.style.display = 'none';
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

function displayImage(imageUrl) {
    storyImage.src = imageUrl;
    imageContainer.style.display = 'block';
    imageStatus.style.display = 'none';
    downloadImageBtn.style.display = 'inline-flex';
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

function downloadImage() {
    const a = document.createElement('a');
    a.href = currentImageUrl;
    a.download = `story_image_${Date.now()}.png`;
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
