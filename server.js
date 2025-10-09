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

// Your Replicate API token
const REPLICATE_API_TOKEN = 'YOUR_REPLICATE_API_TOKEN_HERE';
const REPLICATE_API_URL = 'https://api.replicate.com/v1/predictions';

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
        const { script, title } = req.body;
        
        console.log('Generating 5 scene images...');
        
        // Create temp directory if it doesn't exist
        const tempDir = path.join(__dirname, 'temp');
        try {
            await fs.mkdir(tempDir, { recursive: true });
        } catch (err) {
            // Directory might already exist
        }
        
        const timestamp = Date.now();
        const images = [];
        
        // Generate 5 different scene images
        for (let i = 0; i < 5; i++) {
            const imagePrompt = generateScenePrompt(script, i, 5);
            console.log(`Generating image ${i + 1}/5: ${imagePrompt.substring(0, 50)}...`);
            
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
        if (audioSegments && audioSegments.length > 1) {
            // Multiple audio segments - concatenate on server
            console.log(`Concatenating ${audioSegments.length} audio segments...`);
            await concatenateAudioFiles(audioSegments, audioPath);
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
        await generateMultiImageVideo(images, audioPath, duration, outputPath);
        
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
    
    try {
        // Download all audio segments
        for (let i = 0; i < audioUrls.length; i++) {
            const audioPath = path.join(tempDir, `audio_segment_${i}.wav`);
            console.log(`Downloading audio segment ${i + 1}/${audioUrls.length}...`);
            await downloadFile(audioUrls[i], audioPath);
            audioFiles.push(audioPath);
        }
        
        // Create concat file list for FFmpeg
        const concatListPath = path.join(tempDir, 'audio_concat_list.txt');
        const fileList = audioFiles.map(f => `file '${path.basename(f)}'`).join('\n');
        await fs.writeFile(concatListPath, fileList);
        
        // Concatenate using FFmpeg
        console.log('Concatenating audio segments...');
        const outputFilename = path.basename(outputPath);
        await execAsync(
            `ffmpeg -f concat -safe 0 -i "${path.basename(concatListPath)}" -c copy -y "${outputFilename}"`,
            { cwd: tempDir }
        );
        
        // Clean up segment files
        for (const audioFile of audioFiles) {
            await fs.unlink(audioFile);
        }
        await fs.unlink(concatListPath);
        
        console.log('Audio concatenation complete');
    } catch (error) {
        console.error('Audio concatenation error:', error);
        throw error;
    }
}

// Generate scene-specific prompts for different parts of the script
function generateScenePrompt(script, sceneIndex, totalScenes) {
    const words = script.trim().split(/\s+/);
    const wordsPerScene = Math.ceil(words.length / totalScenes);
    const startWord = sceneIndex * wordsPerScene;
    const endWord = Math.min((sceneIndex + 1) * wordsPerScene, words.length);
    const sceneText = words.slice(startWord, endWord).join(' ');
    
    const sceneTypes = [
        'opening scene, establishing shot, dramatic lighting',
        'mid-action scene, dynamic composition, cinematic',
        'climactic moment, intense atmosphere, high contrast',
        'resolution scene, atmospheric, moody lighting',
        'final scene, epic conclusion, dramatic finish'
    ];
    
    const basePrompt = `Cinematic scene from "${sceneText}", ${sceneTypes[sceneIndex]}, dark fantasy, high quality, detailed, professional photography, no text, no words, no letters, no captions, no subtitles`;
    
    return basePrompt;
}


// Generate video with multiple images and Ken Burns effect
async function generateMultiImageVideo(images, audioPath, duration, outputPath) {
    const segmentDuration = duration / 5; // Each image gets 1/5 of the video
    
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
        
        // ORIGINAL formula that worked: 1.0→1.3→1.0 every 2 min (120 seconds)
        // IMPORTANT: Must trim to exact segment duration for concat to work!
        filterParts.push(
            `[${inputIndex}:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,` +
            `zoompan=z='if(lte(mod(time,120),60),1+0.3*mod(time,120)/60,1.3-0.3*(mod(time,120)-60)/60)':d=${Math.floor(segmentDuration*30)}:s=1920x1080:fps=30,` +
            `trim=duration=${segmentDuration},` +
            `setpts=PTS-STARTPTS,` +
            `format=yuv420p[img${i}]`
        );
    }
    
    // Concatenate all images
    const concatInputs = images.map((_, i) => `[img${i}]`).join('');
    
    // Scale and prepare snow overlay (slowed down 50%, make black transparent, keep white snow)
    filterComplex = `[0:v]scale=1920:1080,` +
        `format=yuva420p,` +
        `colorkey=black:0.3:0.1,` +
        `colorchannelmixer=aa=0.5,` +
        `setpts=2*PTS[snow];` +
        filterParts.join(';') + `;` +
        `${concatInputs}concat=n=${images.length}:v=1:a=0[video];` +
        `[video][snow]overlay=0:0[outv]`;
    
    // Prepare output filename
    const outputFilename = path.basename(outputPath);
    
    const audioIndex = images.length + 1; // Snow overlay (0) + images (1-5) + audio (6)
    const ffmpegCommand = `ffmpeg ${inputFiles}` +
        `-filter_complex "${filterComplex}" ` +
        `-map "[outv]" -map ${audioIndex}:a ` +
        `-c:v h264_nvenc -preset p1 -tune ll -rc vbr -cq 26 -b:v 8M -maxrate 12M -bf 0 -c:a aac -b:a 128k ` +
        `-threads 12 -shortest -t ${duration} ` +
        `-y "${outputFilename}"`;
    
    console.log('Running FFmpeg with multiple images in directory:', tempDir);
    console.log(`Processing ${images.length} images, ${segmentDuration.toFixed(2)}s each`);
    
    try {
        const { stdout, stderr} = await execAsync(ffmpegCommand, { 
            cwd: tempDir,
            maxBuffer: 1024 * 1024 * 10 
        });
        console.log('FFmpeg completed successfully');
    } catch (error) {
        console.error('FFmpeg error details:', error.stderr || error.message);
        throw error;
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
