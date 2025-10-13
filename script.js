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

// Story outline template - Full 20-40 minute mode
const STORY_OUTLINE = `
Create an epic, cinematic story following this 5-act structure:

**PROLOGUE (Act 0) - The Arrival**
- Mysterious arrival or descent into a new world
- Sense of awe and wonder
- Foreshadowing of conflicts to come

**ACT I - First Encounters**
- Initial reactions from inhabitants
- Establishing the protagonist's power and nature
- World-building and atmosphere
- First conflicts or misunderstandings

**ACT II - Conflicts of Ideals**
- Philosophical clashes between different worldviews
- Character development and moral dilemmas
- Rising tensions and alliances forming
- Exploration of themes and deeper conflicts

**ACT III - The Great Confrontation**
- Epic battle or ultimate challenge
- All forces converging
- Transformation and revelation
- Climactic moments of triumph or tragedy

**EPILOGUE (Act IV) - Resolution**
- Aftermath and consequences
- Legacy and lasting impact
- Mythic conclusion
- Reflection on the journey

Style: Epic, mythic tone with philosophical depth. Rich atmosphere and vivid descriptions. 
Target: 10,000-13,000 words for a compelling 40-50 minute narration.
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
    const videoLength = parseInt(document.getElementById('videoLength').value) || 30;
    
    if (!title) {
        showError('Please enter a video title');
        return;
    }

    // Reset state
    currentScript = '';
    currentAudioUrl = '';
    currentImages = [];
    currentAudioSegments = [];
    currentVideoUrl = '';
    currentTimestamp = null;

    // API token is now handled by the backend server

    try {
        // Reset UI state
        resetUI();
        showProgress();
        
        // Step 1: Generate script with custom length
        updateProgress(10, `Generating ${videoLength}-minute epic story script...`);
        const script = await generateScript(title, storyPrompt, videoLength);
        updateProgress(30, 'Epic script complete!');
        currentScript = script;
        displayScript(script);
        
        // Step 2: Generate voice over
        updateProgress(50, 'Generating voice over with Minimax...');
        const audioUrl = await generateVoiceOver(script);
        currentAudioUrl = audioUrl;
        displayAudio(audioUrl);
        
        // Step 3: Generate multiple scene images
        updateProgress(55, 'Generating 5 scene images...');
        const imageSystemPrompt = document.getElementById('imageSystemPrompt').value.trim();
        const imagesData = await generateImages(script, title, imageSystemPrompt);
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

async function generateScript(title, storyPrompt = '', videoLength = 30) {
    // Generate script in 2-3 parts to avoid token limits
    const parts = await generateScriptInParts(title, storyPrompt, videoLength);
    return parts.join('\n\n');
}

async function generateScriptInParts(title, storyPrompt = '', videoLength = 30) {
    const parts = [];
    
    // Generate story in multiple parts based on requested length
    const wordsPerMinute = 150; // Average speaking speed
    const targetWords = videoLength * wordsPerMinute;
    console.log('Generating full-length epic story script...');
    
    // Calculate words per part (divide total by 3 parts)
    const wordsPerPart = Math.floor(targetWords / 3);
    const part1Words = Math.floor(wordsPerPart * 0.9); // Slightly shorter for intro
    const part2Words = wordsPerPart;
    const part3Words = Math.floor(wordsPerPart * 1.1); // Slightly longer for climax
    
    console.log(`Target: ${videoLength} minutes = ${targetWords} words (${part1Words} + ${part2Words} + ${part3Words} words)`);

    // Part 1: Prologue + Act I
    const part1Prompt = `Create Part 1 of an epic ${videoLength}-minute YouTube story: "${title}".

**PROLOGUE - The Arrival (${Math.floor(part1Words * 0.2)} words)**
${STORY_OUTLINE}

Write an immersive, atmospheric opening that sets the tone and introduces the protagonist's arrival.

**ACT I - First Encounters (${Math.floor(part1Words * 0.8)} words)**
Detail the initial reactions, world-building, and first conflicts. Build atmosphere and intrigue.

TARGET: ${part1Words} words total for Part 1.`;

    // Part 2: Act II
    const part2Prompt = `Continue the epic story "${title}" - Part 2.

You are continuing from Part 1. DO NOT repeat the prologue or Act I.

**ACT II - Conflicts of Ideals (${part2Words} words)**
Deep philosophical exploration, character development, rising tensions, and complex moral dilemmas.
Build towards the climax with escalating conflicts.

TARGET: ${part2Words} words for Part 2.`;

    // Part 3: Act III + Epilogue
    const part3Prompt = `Complete the epic story "${title}" - Part 3 (FINAL).

You are continuing from Parts 1 and 2. DO NOT repeat previous acts.

**ACT III - The Great Confrontation (${Math.floor(part3Words * 0.8)} words)**
The ultimate battle or challenge. All forces converge. Epic climax and resolution.

**EPILOGUE - Legacy and Conclusion (${Math.floor(part3Words * 0.2)} words)**
Aftermath, lasting impact, and mythic conclusion. Tie everything together meaningfully.

TARGET: ${part3Words} words for Part 3. This is the FINAL part - provide a complete, satisfying conclusion.`;

    // Add custom story prompt if provided
    let customPrompt = '';
    if (storyPrompt && storyPrompt.trim()) {
        const truncatedPrompt = storyPrompt.length > 500 ? storyPrompt.substring(0, 500) + "..." : storyPrompt;
        customPrompt = `\n\nStyle: ${truncatedPrompt}`;
    }

    const formattingRules = `

CRITICAL FORMATTING:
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

Write ONLY the pure story content that can be read aloud as a voice-over. Start directly with the story narrative, not with any description or formatting. Begin immediately with the actual story content - the first word should be part of the story itself, not any description or formatting.

TTS REQUIREMENTS:
- Write in natural, flowing prose that sounds natural when spoken
- Use proper punctuation for natural pauses and intonation
- Write dialogue in natural speech patterns
- Keep sentences varied in length for natural rhythm
- Build tension and atmosphere through word choice and pacing`;

    // Generate Part 1 (Prologue + Act I)
    console.log('Generating Part 1 (Prologue + Act I)...');
    showProgress('Generating Part 1: Prologue + Act I...');
    const response1 = await callReplicateAPI({
        version: "anthropic/claude-3.7-sonnet",
        input: {
            prompt: part1Prompt + customPrompt + formattingRules,
            max_new_tokens: 8000,
            temperature: 0.8,
            top_p: 0.9,
            repetition_penalty: 1.1
        }
    });
    console.log('Part 1 generated successfully');
    const part1Clean = cleanScriptForTTS(response1.output.join(''));
    parts.push(part1Clean);
    
    // Generate Part 2 (Act II)
    console.log('Generating Part 2 (Act II)...');
    showProgress('Generating Part 2: Act II...');
    const part2FullPrompt = part2Prompt + customPrompt + `\n\nContext from Part 1:\n${part1Clean.substring(0, 1000)}...` + formattingRules;
    const response2 = await callReplicateAPI({
        version: "anthropic/claude-3.7-sonnet",
        input: {
            prompt: part2FullPrompt,
            max_new_tokens: 8000,
            temperature: 0.8,
            top_p: 0.9,
            repetition_penalty: 1.1
        }
    });
    console.log('Part 2 generated successfully');
    const part2Clean = cleanScriptForTTS(response2.output.join(''));
    parts.push(part2Clean);
    
    // Generate Part 3 (Act III + Epilogue)
    console.log('Generating Part 3 (Act III + Epilogue)...');
    showProgress('Generating Part 3: Act III + Epilogue...');
    const part3FullPrompt = part3Prompt + customPrompt + `\n\nContext from Part 2:\n${part2Clean.substring(0, 1000)}...` + formattingRules;
    const response3 = await callReplicateAPI({
        version: "anthropic/claude-3.7-sonnet",
        input: {
            prompt: part3FullPrompt,
            max_new_tokens: 8000,
            temperature: 0.8,
            top_p: 0.9,
            repetition_penalty: 1.1
        }
    });
    console.log('Part 3 generated successfully');
    const part3Clean = cleanScriptForTTS(response3.output.join(''));
    parts.push(part3Clean);
    
    console.log(`Full epic script generated: ${parts.join(' ').length} characters (~${Math.round(parts.join(' ').split(' ').length / 2.5)} seconds)`);
    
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
    // Split script into segments if needed (AI33.pro handles up to ~5000 chars)
    const segments = splitScriptForVoiceOver(script);
    console.log(`🎤 Script split into ${segments.length} segments for AI33.pro voice generation`);
    
    // Use AI33.pro (ElevenLabs) for all voice generation
    const voicePromises = segments.map((segment, index) => {
        console.log(`🎵 Generating voice segment ${index + 1}/${segments.length} with AI33.pro...`);
        return fetch(`${API_BASE_URL}/generate-voice-ai33`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                text: segment,
                voiceId: 'zNsotODqUhvbJ5wMG7Ei', // Charles voice ID
                speed: 0.70, // Slow speed for dramatic storytelling
                stability: 0.50, // More stable
                similarity: 0.75 // High similarity
            })
        }).then(res => {
            if (!res.ok) throw new Error(`Voice generation failed: ${res.status}`);
            return res.json();
        }).then(data => data.audioUrl);
    });
    
    // Wait for all voice generations to complete
    const audioUrls = await Promise.all(voicePromises);
    
    console.log(`✅ Voice generation completed! Generated ${audioUrls.length} audio segments`);
    console.log('🎵 All audio URLs:', audioUrls);
    
    // NOW CONCATENATE ALL AUDIO SEGMENTS ON THE SERVER
    console.log('🔧 Sending all audio segments to server for concatenation...');
    const concatResponse = await fetch(`${API_BASE_URL}/concatenate-audio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioUrls })
    });
    
    if (!concatResponse.ok) {
        throw new Error(`Audio concatenation failed: ${concatResponse.status}`);
    }
    
    const concatResult = await concatResponse.json();
    console.log('🎉 Audio concatenation complete! Combined audio URL:', concatResult.audioUrl);
    
    // Store the concatenated audio URL
    currentAudioSegments = audioUrls; // Keep original segments as backup
    
    // Return the CONCATENATED audio URL for display on dashboard
    return concatResult.audioUrl;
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
    const finalPrompt = `NO TEXT OR WRITING OF ANY KIND. ${cinematicPrompt}. Cinematic composition, 16:9 ratio, extremely detailed and realistic, high quality, 1920x1080 resolution. Pure visual imagery without any text, words, letters, signs, or written elements whatsoever`;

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

    console.log(`Starting to poll prediction ${predictionId}...`);

    while (attempts < maxAttempts) {
        try {
            const response = await fetch(`${API_BASE_URL}/predictions/${predictionId}`);

            if (!response.ok) {
                throw new Error(`Failed to check prediction status: ${response.status}`);
            }

            const result = await response.json();
            if (!result.success) {
                throw new Error(result.error);
            }

            const prediction = result.data;
            console.log(`Prediction ${predictionId} status: ${prediction.status} (attempt ${attempts + 1}/${maxAttempts})`);

            if (prediction.status === 'succeeded') {
                console.log(`Prediction ${predictionId} completed successfully!`);
                return prediction;
            } else if (prediction.status === 'failed') {
                throw new Error(`Prediction failed: ${prediction.error || 'Unknown error'}`);
            }

            // Wait 5 seconds before next poll
            await new Promise(resolve => setTimeout(resolve, 5000));
            attempts++;
        } catch (error) {
            console.log(`Polling error on attempt ${attempts + 1}: ${error.message}`);
            if (attempts >= maxAttempts - 1) {
                throw error;
            }
            // Wait a bit longer on error
            await new Promise(resolve => setTimeout(resolve, 10000));
            attempts++;
        }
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
async function generateImages(script, title, systemPrompt = '') {
    const response = await fetch(`${API_BASE_URL}/generate-images`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script, title, systemPrompt })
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
            const dataUrl = e.target.result;
            
            // Upload to server and get the new file path
            const response = await fetch(`${API_BASE_URL}/upload-image`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    imageData: dataUrl,
                    timestamp: currentTimestamp,
                    index: 0
                })
            });
            
            if (!response.ok) {
                throw new Error('Upload failed');
            }
            
            const result = await response.json();
            
            // Update the image data with new server path
            currentImages[0].url = result.imageUrl;
            currentImages[0].localPath = result.localPath;
            currentImages[0].isUploaded = true;
            
            // Update the display
            const firstImage = imagesGrid.querySelector('.image-item img');
            if (firstImage) {
                firstImage.src = dataUrl; // Show uploaded image in browser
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
        
        // Use the already-concatenated audio URL
        console.log('🎬 Using concatenated audio URL:', currentAudioUrl);
        
        const videoData = await generateFinalVideo(
            currentImages, 
            currentAudioUrl, 
            currentScript, 
            videoTitleInput.value.trim(), 
            currentTimestamp,
            null // No need to send segments, audio is already concatenated
        );
        
        // Handle both base64 video and video path
        if (videoData.video) {
            currentVideoUrl = videoData.video;
            displayVideo(videoData.video);
        } else if (videoData.videoPath) {
            currentVideoUrl = `http://localhost:3004${videoData.videoPath}`;
            displayVideo(currentVideoUrl);
        }
        currentVideoFilename = videoData.filename;
        
        updateProgress(100, 'Video generation complete!');
        setTimeout(() => {
            hideProgress();
        }, 1000);
        
    } catch (error) {
        console.error('Video generation error:', error);
        showError(error.message || 'An error occurred during video generation');
    }
}

// Convert blob URL to data URL
async function convertBlobToDataURL(blobUrl) {
    const response = await fetch(blobUrl);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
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
async function generateFinalVideo(images, audioUrl, script, title, timestamp, audioSegments = null) {
    console.log('🎬 Sending video generation request to server:', { 
        imagesCount: images.length, 
        audioUrl: audioUrl ? 'provided' : 'none', 
        audioSegmentsCount: audioSegments ? audioSegments.length : 0,
        audioSegments: audioSegments,
        script: script.substring(0, 100) + '...',
        title,
        timestamp 
    });
    
    const response = await fetch(`${API_BASE_URL}/generate-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            images, 
            audioUrl, 
            audioSegments,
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
