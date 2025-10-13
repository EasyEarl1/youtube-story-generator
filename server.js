const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const path = require('path');
const fs = require('fs').promises;
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

const app = express();
const PORT = 3004;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' })); // Increase payload limit for multiple images
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static('.'));

// Load configuration from config.js
let REPLICATE_API_TOKEN, AI33_API_KEY;
try {
    const config = require('./config.js');
    REPLICATE_API_TOKEN = config.REPLICATE_API_TOKEN;
    AI33_API_KEY = config.AI33_API_KEY;
} catch (error) {
    console.error('❌ config.js not found! Please copy config.example.js to config.js and add your API keys.');
    process.exit(1);
}

const REPLICATE_API_URL = 'https://api.replicate.com/v1/predictions';
const AI33_API_URL = 'https://api.ai33.pro/v1';

// Test API connection endpoint
app.get('/api/test-connection', async (req, res) => {
    try {
        const response = await fetch('https://api.replicate.com/v1/account', {
            headers: {
                'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json'
            }
        });

        if (response.ok) {
            const account = await response.json();
            res.json({ success: true, data: account });
        } else {
            res.status(response.status).json({ 
                success: false, 
                error: `HTTP ${response.status}: ${response.statusText}` 
            });
        }
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Create prediction endpoint
app.post('/api/predictions', async (req, res) => {
    try {
        const response = await fetch(REPLICATE_API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(req.body)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            return res.status(response.status).json({
                success: false,
                error: `API Error: ${response.status} - ${errorData.detail || 'Unknown error'}`
            });
        }

        const prediction = await response.json();
        res.json({ success: true, data: prediction });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Get prediction status endpoint
app.get('/api/predictions/:id', async (req, res) => {
    try {
        const response = await fetch(`${REPLICATE_API_URL}/${req.params.id}`, {
            headers: {
                'Authorization': `Token ${REPLICATE_API_TOKEN}`,
            }
        });

        if (!response.ok) {
            return res.status(response.status).json({
                success: false,
                error: `Failed to check prediction status: ${response.status}`
            });
        }

        const prediction = await response.json();
        res.json({ success: true, data: prediction });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// NEW: Concatenate audio segments endpoint
app.post('/api/concatenate-audio', async (req, res) => {
    try {
        const { audioUrls } = req.body;
        
        if (!audioUrls || audioUrls.length === 0) {
            return res.status(400).json({ error: 'No audio URLs provided' });
        }
        
        console.log(`🎵 Received request to concatenate ${audioUrls.length} audio segments`);
        
        // Create temp directory
        const tempDir = path.join(__dirname, 'temp');
        await fs.mkdir(tempDir, { recursive: true });
        
        const timestamp = Date.now();
        const outputPath = path.join(tempDir, `concatenated_audio_${timestamp}.wav`);
        
        // If only one segment, just download it
        if (audioUrls.length === 1) {
            console.log('Only one segment, downloading directly...');
            await downloadFile(audioUrls[0], outputPath);
        } else {
            // Concatenate multiple segments
            await concatenateAudioFiles(audioUrls, outputPath);
        }
        
        // Return a URL that the frontend can use to play/download the audio
        const audioUrl = `http://localhost:${PORT}/temp/concatenated_audio_${timestamp}.wav`;
        
        console.log(`✅ Audio concatenation complete! Audio available at: ${audioUrl}`);
        
        res.json({
            success: true,
            audioUrl: audioUrl,
            audioPath: outputPath
        });
        
    } catch (error) {
        console.error('❌ Audio concatenation error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// AI33.pro voice generation endpoint
app.post('/api/generate-voice-ai33', async (req, res) => {
    try {
        const { 
            text, 
            voiceId = 'zNsotODqUhvbJ5wMG7Ei', // Charles voice ID
            speed = 0.80, // Slow speed for dramatic storytelling
            stability = 0.50, // More stable
            similarity = 0.75 // High similarity
        } = req.body;
        
        console.log(`Generating voice with AI33.pro (${text.length} chars)...`);
        
        // Create TTS task with speed adjustment
        // Note: Speed is applied as a multiplier - lower = slower
        const requestBody = {
            text: text,
            model_id: 'eleven_multilingual_v2',
            with_transcript: false,
            voice_settings: {
                stability: stability,
                similarity_boost: similarity,
                style: 0.0,
                use_speaker_boost: true,
                speed: speed // Speed multiplier (0.25 to 4.0, where 0.8 = 80% speed = slower)
            }
        };
        
        console.log('AI33.pro request:', JSON.stringify(requestBody, null, 2));
        
        // Retry logic for initial request
        let createResponse;
        let retryCount = 0;
        const maxRetries = 3;
        
        while (retryCount < maxRetries) {
            try {
                createResponse = await fetch(`${AI33_API_URL}/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'xi-api-key': AI33_API_KEY
                    },
                    body: JSON.stringify(requestBody)
                });
                break; // Success, exit retry loop
            } catch (error) {
                retryCount++;
                console.log(`Initial request failed (attempt ${retryCount}/${maxRetries}): ${error.message}`);
                if (retryCount >= maxRetries) {
                    throw new Error(`Failed to create voice generation task after ${maxRetries} attempts: ${error.message}`);
                }
                await new Promise(resolve => setTimeout(resolve, 1000 * retryCount)); // Exponential backoff
            }
        }
        
        if (!createResponse.ok) {
            const errorText = await createResponse.text();
            console.error('AI33.pro error response:', errorText);
            throw new Error(`AI33 TTS failed: ${createResponse.status} - ${errorText}`);
        }
        
        const createData = await createResponse.json();
        const taskId = createData.task_id;
        
        console.log(`Task created: ${taskId}, polling for completion...`);
        
        // Poll for completion with retry logic
        let attempts = 0;
        const maxAttempts = 60;
        
        while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
            
            try {
                const taskResponse = await fetch(`${AI33_API_URL}/task/${taskId}`, {
                    headers: {
                        'Content-Type': 'application/json',
                        'xi-api-key': AI33_API_KEY
                    }
                });
                
                if (!taskResponse.ok) {
                    throw new Error(`Task check failed: ${taskResponse.status}`);
                }
                
                const taskData = await taskResponse.json();
                
                if (taskData.status === 'done') {
                    console.log('Voice generation complete!');
                    return res.json({
                        success: true,
                        audioUrl: taskData.metadata.audio_url,
                        creditsRemain: createData.ec_remain_credits
                    });
                } else if (taskData.status === 'error') {
                    throw new Error(taskData.error_message || 'Voice generation failed');
                }
                
                console.log(`Progress: ${taskData.progress || 0}%`);
            } catch (error) {
                console.log(`Network error on attempt ${attempts + 1}, retrying... (${error.message})`);
                if (attempts >= maxAttempts - 1) {
                    throw new Error(`Voice generation failed after ${maxAttempts} attempts: ${error.message}`);
                }
            }
            
            attempts++;
        }
        
        throw new Error('Voice generation timed out');
        
    } catch (error) {
        console.error('❌ AI33 voice generation error:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            voiceId: req.body.voiceId,
            textLength: req.body.text?.length
        });
        res.status(500).json({
            success: false,
            error: error.message || 'Voice generation failed'
        });
    }
});

// Get available voices endpoint
app.get('/api/voices', async (req, res) => {
    try {
        const response = await fetch(`${AI33_API_URL}/voices`, {
            headers: {
                'xi-api-key': AI33_API_KEY
            }
        });
        
        if (!response.ok) {
            throw new Error(`Failed to fetch voices: ${response.status}`);
        }
        
        const data = await response.json();
        res.json(data);
    } catch (error) {
        console.error('Error fetching voices:', error);
        res.status(500).json({ error: error.message });
    }
});

// Upload custom image endpoint
app.post('/api/upload-image', async (req, res) => {
    try {
        const { imageData, timestamp, index } = req.body;
        
        // Create temp directory if needed
        const tempDir = path.join(__dirname, 'temp');
        await fs.mkdir(tempDir, { recursive: true });
        
        // Decode base64 and save
        const base64Data = imageData.split(',')[1];
        const imageBuffer = Buffer.from(base64Data, 'base64');
        const imagePath = path.join(tempDir, `image_${timestamp}_${index}.jpg`);
        
        await fs.writeFile(imagePath, imageBuffer);
        
        res.json({
            success: true,
            localPath: imagePath,
            imageUrl: imageData
        });
    } catch (error) {
        console.error('Image upload error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Generate multiple images for review endpoint
app.post('/api/generate-images', async (req, res) => {
    try {
        const { script, title, systemPrompt = '' } = req.body;
        
        console.log('Generating 5 scene images...');
        if (systemPrompt) {
            console.log('Using custom system prompt:', systemPrompt.substring(0, 100) + '...');
        }
        
        // Create temp directory if it doesn't exist
        const tempDir = path.join(__dirname, 'temp');
        try {
            await fs.mkdir(tempDir, { recursive: true });
        } catch (err) {
            // Directory might already exist
        }
        
        const timestamp = Date.now();
        const images = [];
        
        console.log(`📛 Using title for prompts: "${title}"`);
        
        // Use AI to generate 5 custom image prompts based on title and script
        console.log('🤖 Asking AI to generate 5 scene-specific image prompts...');
        const imagePrompts = await generateImagePromptsWithAI(title, script, systemPrompt);
        
        // Generate 5 different scene images using AI-generated prompts
        for (let i = 0; i < 5; i++) {
            const imagePrompt = imagePrompts[i];
            console.log(`Generating image ${i + 1}/5 with AI prompt: ${imagePrompt.substring(0, 80)}...`);
            
            try {
                const imageResponse = await fetch('https://api.replicate.com/v1/models/bytedance/seedream-4/predictions', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        input: {
                            prompt: imagePrompt,
                            size: "custom",
                            width: 1920,
                            height: 1080,
                            aspect_ratio: "16:9",
                            max_images: 1,
                            sequential_image_generation: "disabled"
                        }
                    })
                });

                if (!imageResponse.ok) {
                    throw new Error(`Image generation failed: ${imageResponse.status}`);
                }

                let prediction = await imageResponse.json();
                
                // Poll for completion
                while (prediction.status !== 'succeeded' && prediction.status !== 'failed') {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    
                    const statusResponse = await fetch(`${REPLICATE_API_URL}/${prediction.id}`, {
                        headers: {
                            'Authorization': `Token ${REPLICATE_API_TOKEN}`,
                        }
                    });
                    
                    prediction = await statusResponse.json();
                }

                if (prediction.status === 'failed') {
                    throw new Error('Image generation failed');
                }

                const imageUrl = prediction.output[0];
                const imagePath = path.join(tempDir, `image_${timestamp}_${i}.jpg`);
        await downloadFile(imageUrl, imagePath);
                
                images.push({
                    index: i,
                    url: imageUrl,
                    localPath: imagePath,
                    prompt: imagePrompt
                });
                
            } catch (error) {
                console.error(`Error generating image ${i + 1}:`, error);
                // Continue with other images even if one fails
            }
        }
        
        res.json({
            success: true,
            images: images,
            timestamp: timestamp
        });
        
    } catch (error) {
        console.error('Image generation error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Video generation endpoint (now with multiple images)
app.post('/api/generate-video', async (req, res) => {
    try {
        const { images, audioUrl, audioSegments, script, title, timestamp } = req.body;
        
        console.log('Starting multi-image video generation...');
        
        // Create temp directory if it doesn't exist
        const tempDir = path.join(__dirname, 'temp');
        try {
            await fs.mkdir(tempDir, { recursive: true });
        } catch (err) {
            // Directory might already exist
        }
        
        const videoTimestamp = Date.now();
        const outputPath = path.join(tempDir, `video_${videoTimestamp}.mp4`);
        const audioPath = path.join(tempDir, `audio_${videoTimestamp}.wav`);
        
        // Handle audio - either concatenate segments or use single URL
        console.log(`Audio segments: ${audioSegments ? audioSegments.length : 'none'}, Audio URL: ${audioUrl ? 'provided' : 'none'}`);
        
        if (audioSegments && audioSegments.length > 0) {
            if (audioSegments.length > 1) {
                // Multiple audio segments - concatenate on server
                console.log(`Concatenating ${audioSegments.length} audio segments...`);
                await concatenateAudioFiles(audioSegments, audioPath);
            } else {
                // Single audio segment - download directly
                console.log('Processing single audio segment...');
                await downloadFile(audioSegments[0], audioPath);
            }
        } else if (audioUrl) {
            // Single audio file
            console.log('Processing single audio file...');
            if (audioUrl.startsWith('data:')) {
                // Data URL
                console.log('Saving data URL audio...');
                const base64Data = audioUrl.split(',')[1];
                const audioBuffer = Buffer.from(base64Data, 'base64');
                await fs.writeFile(audioPath, audioBuffer);
                console.log(`Audio saved: ${audioBuffer.length} bytes`);
            } else if (audioUrl.startsWith('http://') || audioUrl.startsWith('https://')) {
                // HTTP URL
                console.log('Downloading audio...');
        await downloadFile(audioUrl, audioPath);
            } else {
                throw new Error(`Invalid audio format. Please refresh and try again.`);
            }
        } else {
            throw new Error('No audio provided');
        }
        
        // Get audio duration
        const duration = await getAudioDuration(audioPath);
        console.log(`Audio duration: ${duration} seconds`);
        
        // Generate video with multiple images and Ken Burns effect
        console.log('Generating video with multiple images...');
        // Enable fast mode for testing (720p instead of 1080p)
        const fastMode = true; // Set to true for faster rendering
        try {
            await generateMultiImageVideo(images, audioPath, duration, outputPath, fastMode);
            console.log('Video generation completed successfully');
        } catch (error) {
            console.error('Video generation failed:', error.message);
            throw error;
        }
        
        // Move final video to output folder (permanent storage)
        const outputDir = path.join(__dirname, 'output');
        await fs.mkdir(outputDir, { recursive: true });
        
        const videoFilename = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_${videoTimestamp}.mp4`;
        const finalVideoPath = path.join(outputDir, videoFilename);
        
        console.log('Moving video to output folder...');
        await fs.rename(outputPath, finalVideoPath);
        console.log(`Video saved to: ${finalVideoPath}`);
        
        // Clean up temp files (but keep final video in output folder)
        setTimeout(async () => {
            try {
                await fs.unlink(audioPath);
                // Clean up image files
                for (const image of images) {
                    try {
                        await fs.unlink(image.localPath);
                    } catch (err) {
                        // Image might already be cleaned up
                    }
                }
            } catch (err) {
                console.error('Error cleaning up temp files:', err);
            }
        }, 60000); // Clean up after 1 minute
        
        res.json({
            success: true,
            videoPath: `/output/${videoFilename}`,
            filename: videoFilename
        });
        
    } catch (error) {
        console.error('Video generation error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Helper function to download files with retry logic
async function downloadFile(url, outputPath, retries = 3) {
    for (let i = 0; i < retries; i++) {
        try {
            console.log(`Downloading ${path.basename(outputPath)}... (attempt ${i + 1}/${retries})`);
            const response = await fetch(url, { 
                timeout: 60000,
                headers: {
                    'User-Agent': 'Mozilla/5.0'
                }
            });
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
    const buffer = await response.arrayBuffer();
    await fs.writeFile(outputPath, Buffer.from(buffer));
            console.log(`Successfully downloaded ${path.basename(outputPath)}`);
            return;
        } catch (error) {
            console.error(`Download attempt ${i + 1} failed:`, error.message);
            if (i === retries - 1) {
                throw new Error(`Failed to download after ${retries} attempts: ${error.message}`);
            }
            // Wait before retrying (exponential backoff)
            await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1)));
        }
    }
}

// Get audio duration using ffprobe
async function getAudioDuration(audioPath) {
    const { stdout } = await execAsync(
        `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}"`
    );
    return parseFloat(stdout.trim());
}

// Concatenate multiple audio files using FFmpeg
async function concatenateAudioFiles(audioUrls, outputPath) {
    const tempDir = path.dirname(outputPath);
    const audioFiles = [];
    
    console.log(`🎵 Starting concatenation of ${audioUrls.length} audio segments...`);
    console.log('📋 Audio URLs to process:', audioUrls);
    
    try {
        // Download all audio segments
        for (let i = 0; i < audioUrls.length; i++) {
            const audioPath = path.join(tempDir, `audio_segment_${i}.wav`);
            console.log(`📥 Downloading audio segment ${i + 1}/${audioUrls.length}: ${audioUrls[i]}`);
            
            await downloadFile(audioUrls[i], audioPath);
            
            // Verify file was downloaded and has content
            const stats = await fs.stat(audioPath);
            console.log(`✅ Downloaded segment ${i + 1} to ${audioPath} (${stats.size} bytes)`);
            
            audioFiles.push(audioPath);
        }
        
        console.log(`🎯 All ${audioFiles.length} audio segments downloaded successfully`);
        
        // Create concat file list for FFmpeg
        const concatListPath = path.join(tempDir, 'audio_concat_list.txt');
        const fileList = audioFiles.map(f => `file '${path.basename(f)}'`).join('\n');
        await fs.writeFile(concatListPath, fileList);
        
        console.log('📝 Created concat file list:');
        console.log(fileList);
        
        // Concatenate using FFmpeg with proper audio format
        console.log('🔧 Concatenating audio segments with FFmpeg...');
        const outputFilename = path.basename(outputPath);
        const ffmpegCommand = `ffmpeg -f concat -safe 0 -i "${path.basename(concatListPath)}" -c:a pcm_s16le -ar 44100 -y "${outputFilename}"`;
        console.log(`FFmpeg command: ${ffmpegCommand}`);
        
        await execAsync(ffmpegCommand, { cwd: tempDir });
        
        // Verify the output file
        const outputStats = await fs.stat(outputPath);
        console.log(`🎉 Audio concatenation complete! Output: ${outputPath} (${outputStats.size} bytes)`);
        
        // Clean up segment files
        for (const audioFile of audioFiles) {
            try {
                await fs.unlink(audioFile);
                console.log(`🗑️ Cleaned up: ${path.basename(audioFile)}`);
            } catch (error) {
                console.warn(`⚠️ Failed to clean up ${audioFile}:`, error.message);
            }
        }
        
        try {
            await fs.unlink(concatListPath);
            console.log(`🗑️ Cleaned up concat list: ${path.basename(concatListPath)}`);
        } catch (error) {
            console.warn(`⚠️ Failed to clean up concat list:`, error.message);
        }
        
        console.log('✅ Audio concatenation process completed successfully');
        return outputPath;
        
    } catch (error) {
        console.error('❌ Audio concatenation error:', error);
        throw error;
    }
}

// Ask Claude to generate 5 complete image prompts based on title and script
async function generateImagePromptsWithAI(title, script, customSystemPrompt = '') {
    const scriptExcerpt = script.substring(0, 2000);
    
    const promptRequest = `You are an expert at creating image generation prompts. Based on this title and script, create 5 detailed image prompts for different key scenes.

Title: "${title}"
Script: "${scriptExcerpt}"

Generate 5 distinct image prompts (one for each key scene: arrival, conflict, discovery, reflection, climax).

Each prompt should:
1. Feature the main character(s) prominently
2. Match the genre and tone of the story
3. Be highly detailed and specific
4. Include composition, lighting, mood, and technical specs
5. ALWAYS start with "NO TEXT OR WRITING OF ANY KIND"
6. End with "Pure visual imagery without any text, words, letters, signs, or written elements"

${customSystemPrompt ? `Custom style to apply: ${customSystemPrompt}` : ''}

Respond with a JSON array of exactly 5 prompts:
["prompt 1", "prompt 2", "prompt 3", "prompt 4", "prompt 5"]`;

    try {
        const response = await fetch('https://api.replicate.com/v1/predictions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${REPLICATE_API_TOKEN}`,
                'Content-Type': 'application/json',
                'Prefer': 'wait'
            },
            body: JSON.stringify({
                version: "02e509c789964a7ea8736978a43525956ef40397be9033abf9fd2badfe68c9e3",
                input: {
                    prompt: promptRequest,
                    max_new_tokens: 2000,
                    temperature: 0.7,
                    top_p: 0.9,
                    repetition_penalty: 1.1
                }
            })
        });

        const prediction = await response.json();
        
        // Poll for completion
        let result = prediction;
        let attempts = 0;
        while (result.status !== 'succeeded' && result.status !== 'failed' && attempts < 60) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            const pollResponse = await fetch(`https://api.replicate.com/v1/predictions/${result.id}`, {
                headers: { 'Authorization': `Bearer ${REPLICATE_API_TOKEN}` }
            });
            result = await pollResponse.json();
            attempts++;
        }

        if (result.status === 'succeeded' && result.output) {
            const outputText = Array.isArray(result.output) ? result.output.join('') : result.output;
            const jsonMatch = outputText.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
                const prompts = JSON.parse(jsonMatch[0]);
                if (Array.isArray(prompts) && prompts.length === 5) {
                    console.log('✅ AI generated 5 custom image prompts successfully!');
                    return prompts;
                }
            }
        }
    } catch (error) {
        console.error('❌ AI image prompt generation error:', error);
    }

    // Fallback: Use pattern-matched style
    console.log('⚠️ Using fallback pattern-matched prompts');
    return generateFallbackImagePrompts(title, script);
}

// Fallback: Generate prompts using pattern matching
function generateFallbackImagePrompts(title, script) {
    const titleLower = title.toLowerCase();
    const scriptLower = script.toLowerCase();
    
    console.log('🎨 Creating fallback prompts based on genre detection');
    
    // Detect style
    let style = '';
    if (titleLower.includes('fallout') || scriptLower.includes('wasteland')) {
        style = 'Post-apocalyptic photorealism, wasteland aesthetic, dusty ruins. Sepia tones with irradiated green accents, Fallout game aesthetic';
    } else if (titleLower.includes('elden ring') || scriptLower.includes('erdtree')) {
        style = 'Dark fantasy, cinematic lighting, painterly Unreal Engine render. Volumetric fog, golden leaves, glowing runes';
    } else {
        style = 'Cinematic photorealism, dramatic lighting, professional cinematography. 8K quality, atmospheric depth';
    }
    
    const sceneTypes = [
        'arriving in a new world, wide establishing shot',
        'in intense action/combat, dynamic composition',
        'discovering something important, mysterious lighting',
        'in a quiet reflective moment, atmospheric mood',
        'in epic climactic scene, dramatic hero shot'
    ];
    
    return sceneTypes.map((sceneType, i) => 
        `NO TEXT OR WRITING OF ANY KIND. ${title} ${sceneType}. ${style}. Character prominently featured. Pure visual imagery without any text, words, letters, signs, or written elements.`
    );
}

// OLD UNUSED CODE - keeping style templates for reference
function __unusedStyleTemplates() {
    const styleTemplates = {
        // Sci-Fi & Post-Apocalyptic
        fallout: `Overall Style: Post-apocalyptic photorealism, wasteland aesthetic, dusty ruins and radioactive atmosphere. Sepia tones with irradiated green accents, harsh sunlight through debris, gritty weathered textures. 8K, cinematic composition, desolate landscapes, Fallout game aesthetic. Mood: desolate, survivalist, atmospheric.`,
        cyberpunk: `Overall Style: Photorealistic sci-fi, neon cyberpunk aesthetic, rain-soaked streets and holographic displays. Pink and blue lighting, chromatic aberration, atmospheric haze and smoke. 8K, shot on ARRI ALEXA, Blade Runner aesthetic, cinematic color grading. Mood: dystopian, gritty, neon-noir.`,
        scifi: `Overall Style: Epic sci-fi, photorealistic space opera, sleek futuristic technology. Cool blues and whites, dramatic star-lit voids, metallic surfaces. High-tech detail, lens flares, cinematic lighting. Mood: awe-inspiring, futuristic, grand.`,
        
        // Fantasy & Medieval
        'elden ring': `Overall Style: Dark fantasy, cinematic lighting, painterly, Unreal Engine render. Volumetric fog, drifting golden leaves, glowing runes. Warm gold vs cold blue color contrast. Soft depth of field, light rays, detailed textures. Mood: dramatic, atmospheric, cinematic.`,
        medieval: `Overall Style: Epic medieval fantasy, photorealistic period detail, castle architecture and misty landscapes. Warm torchlight, cold steel, atmospheric fog. Cinematic composition, Game of Thrones aesthetic, dramatic shadows. Mood: heroic, mythic, grand.`,
        'lord of the rings': `Overall Style: Epic high fantasy, painterly cinematography, sweeping New Zealand landscapes. Warm golden hour, mystical atmosphere, ancient forests and mountains. Peter Jackson aesthetic, Unreal Engine quality, dramatic composition. Mood: epic, mythological, timeless.`,
        
        // Anime & Animation
        anime: `Overall Style: High-quality anime, detailed cel animation, vibrant colors and dynamic action poses. Soft shading, dramatic lighting, expressive character work. Studio trigger/ufotable quality, cinematic composition, detailed backgrounds. Mood: energetic, emotional, stylized.`,
        ghibli: `Overall Style: Studio Ghibli aesthetic, soft watercolor, dreamy pastoral scenes and whimsical clouds. Warm sunlight, gentle colors, hand-painted feel. Miyazaki composition, peaceful atmosphere, highly detailed backgrounds. Mood: magical, nostalgic, serene.`,
        
        // Historical & Period
        western: `Overall Style: Classic Western cinematography, dusty frontier towns, dramatic desert landscapes. Warm golden hour, sepia undertones, weathered textures. Shot on 70mm film, Sergio Leone aesthetic, dramatic shadows. Mood: rugged, timeless, cinematic.`,
        roman: `Overall Style: Epic historical drama, photorealistic ancient Rome, marble architecture and dusty arenas. Golden hour lighting, warm Mediterranean tones, period-accurate details. Gladiator aesthetic, 70mm film quality, dramatic composition. Mood: heroic, grand, classical.`,
        
        // Horror & Dark
        horror: `Overall Style: Cinematic horror, atmospheric dread, deep shadows and fog. Desaturated colors with blood red accents, practical effects aesthetic, grainy texture. A24 horror quality, dramatic lighting, unsettling composition. Mood: tense, ominous, terrifying.`,
        
        // Default fallback
        default: `Overall Style: Cinematic photorealism, dramatic lighting, professional cinematography. Atmospheric depth, detailed textures, rich color palette. 8K quality, Unreal Engine render, dramatic composition. Mood: epic, cinematic, immersive.`
    };
    
    // Smart genre detection
    let selectedStyle = styleTemplates.default;
    
    // Check title and script for genre keywords
    if (titleLower.includes('fallout') || scriptLower.includes('wasteland') || scriptLower.includes('pip-boy')) {
        selectedStyle = styleTemplates.fallout;
    } else if (titleLower.includes('cyberpunk') || titleLower.includes('cyber') || scriptLower.includes('neon')) {
        selectedStyle = styleTemplates.cyberpunk;
    } else if (titleLower.includes('elden ring') || scriptLower.includes('erdtree') || scriptLower.includes('tarnished')) {
        selectedStyle = styleTemplates['elden ring'];
    } else if (titleLower.includes('anime') || titleLower.includes('naruto') || titleLower.includes('goku')) {
        selectedStyle = styleTemplates.anime;
    } else if (titleLower.includes('ghibli') || titleLower.includes('totoro') || titleLower.includes('miyazaki')) {
        selectedStyle = styleTemplates.ghibli;
    } else if (titleLower.includes('western') || titleLower.includes('cowboy') || scriptLower.includes('revolver')) {
        selectedStyle = styleTemplates.western;
    } else if (titleLower.includes('rome') || titleLower.includes('roman') || titleLower.includes('caesar')) {
        selectedStyle = styleTemplates.roman;
    } else if (titleLower.includes('medieval') || titleLower.includes('knight') || titleLower.includes('castle')) {
        selectedStyle = styleTemplates.medieval;
    } else if (titleLower.includes('lord of the rings') || titleLower.includes('lotr') || titleLower.includes('middle earth')) {
        selectedStyle = styleTemplates['lord of the rings'];
    } else if (titleLower.includes('horror') || titleLower.includes('scary') || scriptLower.includes('terror')) {
        selectedStyle = styleTemplates.horror;
    } else if (scriptLower.includes('space') || scriptLower.includes('galaxy') || titleLower.includes('star')) {
        selectedStyle = styleTemplates.scifi;
    }
    
    console.log('✅ Selected style template based on content analysis');
    return selectedStyle;
}

// AI-powered analysis of ALL scenes at once (optimized - single API call)
async function analyzeAllScenes(script, totalScenes, videoTitle) {
    // Split script into scenes
    const words = script.trim().split(/\s+/);
    const wordsPerScene = Math.ceil(words.length / totalScenes);
    const scenes = [];
    
    for (let i = 0; i < totalScenes; i++) {
        const startWord = i * wordsPerScene;
        const endWord = Math.min((i + 1) * wordsPerScene, words.length);
        const sceneText = words.slice(startWord, endWord).join(' ');
        scenes.push(sceneText.substring(0, 800)); // Limit each scene to 800 chars
    }
    
    const analysisPrompt = `You are an expert at analyzing narrative scenes for visual artwork generation in the style of Elden Ring.

Analyze these ${totalScenes} scene excerpts from a story and provide scene-by-scene analysis for image generation.

${scenes.map((scene, i) => `SCENE ${i + 1}:\n${scene}\n`).join('\n')}

For each scene, identify:
1. Main character(s) who should appear
2. Scene type (arrival/combat/discovery/reflection/climactic/mystical/other)
3. Key visual elements
4. Emotional mood

Respond ONLY with valid JSON array in this exact format:
[
  {
    "characters": ["character name 1"],
    "sceneType": "arrival",
    "visualElements": ["element 1", "element 2", "element 3"],
    "mood": "dramatic"
  },
  // ... one object per scene
]`;

    try {
        console.log('🤖 Analyzing all 5 scenes with AI (single optimized call)...');
        
        // Use the working predictions endpoint
        const response = await fetch(`${process.env.REPLICATE_API_URL || 'http://localhost:3004'}/api/predictions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                version: "anthropic/claude-3.7-sonnet",
                input: {
                    prompt: analysisPrompt,
                    max_new_tokens: 1500,
                    temperature: 0.3,
                    top_p: 0.9,
                    repetition_penalty: 1.1
                }
            })
        });

        if (!response.ok) {
            throw new Error(`Predictions API error: ${response.status}`);
        }

        const result = await response.json();
        
        if (result.success && result.data && result.data.output) {
            const outputText = Array.isArray(result.data.output) ? result.data.output.join('') : result.data.output;
            const jsonMatch = outputText.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
                const analyzed = JSON.parse(jsonMatch[0]);
                console.log('✅ AI scene analysis complete!');
                return analyzed;
            }
        }
    } catch (error) {
        console.error('❌ Scene analysis error:', error);
    }

    // Fallback if AI fails - use video title directly
    console.log(`⚠️ Using fallback scene analysis with title: ${videoTitle}`);
    return Array(totalScenes).fill(null).map((_, i) => ({
        characters: [videoTitle],
        sceneType: ['arrival', 'combat', 'discovery', 'reflection', 'climactic'][i % 5],
        visualElements: ['Erdtree in background', 'golden mist', 'atmospheric lighting'],
        mood: 'dramatic'
    }));
}

// Generate scene-specific prompt using pre-analyzed data
function generateScenePrompt(sceneAnalysis, sceneIndex, customSystemPrompt = '') {
    const characterList = sceneAnalysis.characters.join(' and ');
    const visualElements = sceneAnalysis.visualElements.join(', ');
    
    console.log(`📸 Scene ${sceneIndex + 1} - Characters: ${characterList}, Type: ${sceneAnalysis.sceneType}, Mood: ${sceneAnalysis.mood}`);
    
    // Map scene types to Elden Ring cinematic descriptions
    const sceneTypeDescriptions = {
        arrival: `Arrival Scene — ${characterList} stepping through golden mist, first glimpse of the Erdtree in the distance. Wide shot, glowing horizon, light rays cutting through fog. Character(s) in center frame.`,
        combat: `Combat Scene — ${characterList} mid-battle, clearly visible and prominent in action. Sparks, motion blur, dust in the air, dynamic lighting. Hero shot with character(s) in dramatic combat pose.`,
        discovery: `Discovery Scene — ${characterList} approaching or examining something important. Closer shot, strong side-light illuminating character(s), mysterious warm glow, sense of wonder.`,
        reflection: `Reflection Scene — Quiet, ${sceneAnalysis.mood} mood. ${characterList} in a contemplative moment. Erdtree faintly visible, atmospheric elements (rain, leaves, fog). Character(s) as emotional center.`,
        climactic: `Climactic Scene — Epic wide shot showing ${characterList} in a pivotal moment. Erdtree towering in background, storm or divine energy, dramatic lighting. Hero composition.`,
        mystical: `Mystical Scene — ${characterList} surrounded by supernatural elements. Floating runes, spectral forms, or divine light. Ethereal, painterly contrast.`,
        other: `Dramatic Scene — ${characterList} in a significant story moment. ${visualElements}. Cinematic composition with character(s) as focal point.`
    };
    
    const sceneDescription = sceneTypeDescriptions[sceneAnalysis.sceneType] || sceneTypeDescriptions.other;
    
    // Use custom system prompt if provided, otherwise use default Elden Ring style
    const styleSection = customSystemPrompt ? customSystemPrompt : 
        `Overall Style: Dark fantasy, cinematic lighting, painterly, Unreal Engine render. Volumetric fog, drifting golden leaves, glowing runes. Warm gold vs cold blue color contrast. Soft depth of field, light rays, detailed textures.

Mood: ${sceneAnalysis.mood}, atmospheric, cinematic.`;
    
    const basePrompt = `NO TEXT OR WRITING OF ANY KIND. Create a cinematic fantasy artwork featuring ${characterList} as the main subject(s). ${sceneDescription}

Scene Elements: ${visualElements}

CRITICAL: ${characterList} must be clearly visible and the primary focus of the image. All listed characters should be prominent and recognizable in the frame.

${styleSection}

Pure visual imagery without any text, words, letters, signs, or written elements whatsoever.`;
    
    return basePrompt;
}


// Generate video with multiple images and Ken Burns effect
async function generateMultiImageVideo(images, audioPath, duration, outputPath, fastMode = false) {
    const segmentDuration = duration / 5; // Each image gets 1/5 of the video
    
    // Fast mode settings
    const videoWidth = fastMode ? 1280 : 1920;
    const videoHeight = fastMode ? 720 : 1080;
    const videoFps = fastMode ? 24 : 30;
    
    // Get temp directory first
    const tempDir = path.dirname(images[0].localPath);
    
    // Build complex filter for multiple images with transitions
    let filterComplex = '';
    let inputFiles = '';
    
    // Add snow overlay as first input (will loop, slowed down 50%)
    const snowOverlayFilename = 'Smooth_Winter_Snowfall_Overlay_Loop_original_2026627.mov';
    const snowOverlayFullPath = path.join(__dirname, snowOverlayFilename);
    
    // Copy snow overlay to temp directory for relative path access
    const snowTempPath = path.join(tempDir, snowOverlayFilename);
    try {
        await fs.copyFile(snowOverlayFullPath, snowTempPath);
        console.log('Snow overlay copied to temp directory');
    } catch (err) {
        console.log('Snow overlay copy error:', err.message);
    }
    
    // Verify all files exist before running FFmpeg
    console.log('Checking files in temp directory...');
    console.log('Temp directory:', tempDir);
    console.log('Snow overlay:', snowTempPath);
    for (let i = 0; i < images.length; i++) {
        console.log(`Image ${i}:`, images[i].localPath);
    }
    console.log('Audio:', audioPath);
    
    inputFiles += `-stream_loop -1 -i "${snowOverlayFilename}" `;
    
    // Add all image inputs (now starting at index 1)
    for (let i = 0; i < images.length; i++) {
        const imageFilename = path.basename(images[i].localPath);
        inputFiles += `-loop 1 -i "${imageFilename}" `;
    }
    
    // Add audio input
    const audioFilename = path.basename(audioPath);
    inputFiles += `-i "${audioFilename}" `;
    
    // Build filter chain with ORIGINAL working Ken Burns (from GitHub)
    let filterParts = [];
    
    for (let i = 0; i < images.length; i++) {
        const inputIndex = i + 1; // Add 1 because snow overlay is at index 0
        
        // Simplified zoompan for faster rendering
        filterParts.push(
            `[${inputIndex}:v]scale=${videoWidth}:${videoHeight}:force_original_aspect_ratio=increase,crop=${videoWidth}:${videoHeight},` +
            `zoompan=z='if(lte(mod(time,60),30),1+0.2*mod(time,60)/30,1.2-0.2*(mod(time,60)-30)/30)':d=1:s=${videoWidth}x${videoHeight}:fps=${videoFps},` +
            `trim=duration=${segmentDuration},` +
            `setpts=PTS-STARTPTS,` +
            `format=yuv420p[img${i}]`
        );
    }
    
    // Concatenate all images
    const concatInputs = images.map((_, i) => `[img${i}]`).join('');
    
    // Scale and prepare snow overlay (simplified for speed)
    filterComplex = `[0:v]scale=${videoWidth}:${videoHeight},` +
        `format=yuva420p,` +
        `colorkey=black:0.4:0.2,` +
        `setpts=1.5*PTS[snow];` +
        filterParts.join(';') + `;` +
        `${concatInputs}concat=n=${images.length}:v=1:a=0[video];` +
        `[video][snow]overlay=0:0[outv]`;
    
    // Prepare output filename
    const outputFilename = path.basename(outputPath);
    
    const audioIndex = images.length + 1; // Snow overlay (0) + images (1-5) + audio (6)
    const ffmpegCommand = `ffmpeg ${inputFiles}` +
        `-filter_complex "${filterComplex}" ` +
        `-map "[outv]" -map ${audioIndex}:a ` +
        `-c:v h264_nvenc -preset p1 -tune hq -rc vbr -cq 20 -b:v 8M -bf 2 ` +
        `-c:a aac -b:a 192k -ac 2 ` +
        `-threads 16 -thread_type slice -async 1 -vsync cfr ` +
        `-shortest -t ${duration} ` +
        `-y "${outputFilename}"`;
    
    console.log('Running FFmpeg with multiple images in directory:', tempDir);
    console.log(`Processing ${images.length} images, ${segmentDuration.toFixed(2)}s each`);
    
    try {
        console.log('Running FFmpeg command:', ffmpegCommand);
        const { stdout, stderr} = await execAsync(ffmpegCommand, { 
            cwd: tempDir,
            maxBuffer: 1024 * 1024 * 10 
        });
        console.log('FFmpeg completed successfully');
        if (stderr) console.log('FFmpeg stderr:', stderr);
    } catch (error) {
        console.error('FFmpeg error details:', error.stderr || error.message);
        console.error('FFmpeg command that failed:', ffmpegCommand);
        throw new Error(`Video generation failed: ${error.message}`);
    }
}

// Serve the main application
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📱 Main app: http://localhost:${PORT}`);
    console.log(`🧪 Test page: http://localhost:${PORT}/test.html`);
    console.log(`⚙️ Setup guide: http://localhost:${PORT}/setup.html`);
    console.log(`\n💡 If port ${PORT} is also in use, try:`);
    console.log(`   - Kill existing processes: netstat -ano | findstr :${PORT}`);
    console.log(`   - Or change PORT in server.js to another number (like 3003, 3004, etc.)`);
});
