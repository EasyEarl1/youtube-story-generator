const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = 3004;

// Middleware
app.use(cors());
app.use(express.json());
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
