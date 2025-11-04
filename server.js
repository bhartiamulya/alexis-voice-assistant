const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const fetch = require('node-fetch');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors()); 
app.use(express.json()); 
app.use(express.static('public')); 

app.get('/background.jpg', (req, res) => {
    res.sendFile(__dirname + '/background.jpg');
});

app.post('/api/ask', async (req, res) => {
    try {
        const { query } = req.body;

        if (!query || query.trim() === '') {
            return res.status(400).json({ 
                success: false, 
                error: 'Query is required' 
            });
        }

        console.log('📝 User Query:', query);

        const specialResponse = await handleSpecialCommands(query);
        
        if (specialResponse) {
            console.log('⚡ Special Command Response:', specialResponse);
            return res.json({ 
                success: true, 
                answer: specialResponse 
            });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.status(500).json({ 
                success: false, 
                error: 'Gemini API key not configured' 
            });
        }

        const answer = await callGeminiAPI(query);

        console.log('🤖 Alexis Response:', answer);

        res.json({ 
            success: true, 
            answer: answer 
        });

    } catch (error) {
        console.error('❌ Error processing request:', error.message);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to process your request. Please try again.' 
        });
    }
});

/**
 * Handle special commands like weather, time, calculator, etc.
 * @param {string} query - User's query
 * @returns {string|null} - Response if special command, null otherwise
 */
async function handleSpecialCommands(query) {
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('play') && (lowerQuery.includes('song') || lowerQuery.includes('music') || 
        lowerQuery.match(/play\s+[a-z]/i))) {
        return 'PLAY_MUSIC_COMMAND';
    }

    if (lowerQuery.includes('near me') || lowerQuery.includes('nearby') || 
        lowerQuery.includes('find restaurants') || lowerQuery.includes('find places') ||
        lowerQuery.includes('find coffee') || lowerQuery.includes('find gas') ||
        lowerQuery.includes('find hospital') || lowerQuery.includes('find pharmacy') ||
        lowerQuery.includes('find bank') || lowerQuery.includes('find atm')) {
        return 'LOCATION_COMMAND';
    }

    if (lowerQuery.includes('clear chat') || lowerQuery.includes('clear history') || 
        lowerQuery.includes('delete chat') || lowerQuery.includes('clear conversation')) {
        return 'CLEAR_CHAT_COMMAND';
    }

    if (lowerQuery.includes('news') || lowerQuery.includes('headlines')) {
        return await getNews();
    }

    if (lowerQuery.includes('weather')) {
        return await getWeather(query);
    }

    if (lowerQuery.includes('time') || lowerQuery.includes('what time')) {
        const now = new Date();
        return `The current time is ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
    }

    if ((lowerQuery.includes('date') || lowerQuery.includes('what day')) && !lowerQuery.includes('news')) {
        const now = new Date();
        return `Today is ${now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`;
    }
    
    if (lowerQuery === 'today' || lowerQuery === 'what is today') {
        const now = new Date();
        return `Today is ${now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`;
    }

    const mathMatch = query.match(/(?:calculate|compute)\s+(.+)/i);
    if (mathMatch || (/[\d+\-*/()]+/.test(query) && /[+\-*/]/.test(query))) {
        return calculateMath(query);
    }

    if (lowerQuery.includes('wikipedia') || 
        (lowerQuery.includes('who is') && lowerQuery.split(' ').length <= 5) ||
        (lowerQuery.includes('tell me about') && lowerQuery.split(' ').length <= 6)) {
        return await searchWikipedia(query);
    }

    if (lowerQuery.includes('remind me') || lowerQuery.includes('set reminder')) {
        return 'REMINDER_COMMAND';
    }

    if (lowerQuery.includes('add to my list') || lowerQuery.includes('add to list') || 
        lowerQuery.includes('shopping list') || lowerQuery.includes('todo')) {
        return 'TODO_COMMAND';
    }

    if (lowerQuery.includes('show reminders') || lowerQuery.includes('my reminders') ||
        lowerQuery.includes('show list') || lowerQuery.includes('my list')) {
        return 'SHOW_LIST_COMMAND';
    }

    if (lowerQuery.includes('set timer') || lowerQuery.includes('set alarm')) {
        const timeMatch = query.match(/(\d+)\s*(second|minute|hour)/i);
        if (timeMatch) {
            return `Timer set for ${timeMatch[1]} ${timeMatch[2]}${timeMatch[1] > 1 ? 's' : ''}. I'll notify you when it's done!`;
        }
    }

    return null; 
}

async function getWeather(query) {
    const API_KEY = process.env.OPENWEATHER_API_KEY;
    
    if (!API_KEY) {
        return "Weather feature requires an OpenWeather API key. You can get one free at openweathermap.org";
    }

    
    let city = 'London'; // default
    const cityMatch = query.match(/in\s+([a-z\s]+)/i);
    if (cityMatch) {
        city = cityMatch[1].trim();
    }

    try {
        const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.cod === 200) {
            const temp = Math.round(data.main.temp);
            const feelsLike = Math.round(data.main.feels_like);
            const description = data.weather[0].description;
            const humidity = data.main.humidity;
            
            return `The weather in ${data.name} is ${description} with a temperature of ${temp}°C, feels like ${feelsLike}°C. Humidity is ${humidity}%.`;
        } else {
            return `Sorry, I couldn't find weather information for ${city}.`;
        }
    } catch (error) {
        console.error('Weather API error:', error);
        return "Sorry, I couldn't fetch the weather right now.";
    }
}



async function getNews() {
    const API_KEY = process.env.NEWS_API_KEY;
    
    if (!API_KEY) {
        return "News feature requires a News API key. You can get one free at newsapi.org";
    }

    try {
        const url = `https://newsapi.org/v2/top-headlines?country=us&pageSize=3&apiKey=${API_KEY}`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.status === 'ok' && data.articles.length > 0) {
            let newsText = "Here are the top headlines: ";
            data.articles.slice(0, 3).forEach((article, index) => {
                newsText += `${index + 1}. ${article.title}. `;
            });
            return newsText;
        } else {
            return "Sorry, I couldn't fetch the news right now.";
        }
    } catch (error) {
        console.error('News API error:', error);
        return "Sorry, I couldn't fetch the news right now.";
    }
}


function calculateMath(query) {
    try {
        
        const mathExpression = query.replace(/what is|calculate|compute|equals?/gi, '').trim();
        
        
        const sanitized = mathExpression.replace(/[^0-9+\-*/().\s]/g, '');
        
        if (!sanitized) {
            return null;
        }

        const result = Function('"use strict"; return (' + sanitized + ')')();
        
        if (isNaN(result) || !isFinite(result)) {
            return null;
        }

        return `The answer is ${result}`;
    } catch (error) {
        return null; 
    }
}

async function searchWikipedia(query) {
    try {
        let searchTerm = query
            .replace(/wikipedia|tell me about|who is|what is|search for/gi, '')
            .trim();
        
        if (!searchTerm) {
            return null;
        }

        const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(searchTerm)}`;
        
        const response = await fetch(url);
        const data = await response.json();

        if (data.type === 'standard' && data.extract) {
            
            const sentences = data.extract.split('. ').slice(0, 2).join('. ');
            return `${sentences}. Would you like to know more?`;
        } else {
            return `I couldn't find information about ${searchTerm} on Wikipedia.`;
        }
    } catch (error) {
        console.error('Wikipedia API error:', error);
        return null; 
    }
}

/**
 * Function to call Gemini 2.5 Flash API
 * @param {string} userQuery - The user's question
 * @returns {string} - AI generated response
 */
async function callGeminiAPI(userQuery) {
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
    const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

    try {
        
        const systemPrompt = "You are Alexis, a personal AI assistant. When asked about your name or identity, always respond that you are Alexis. Be helpful, professional, and concise in your responses.";
        const fullPrompt = `${systemPrompt}\n\nUser: ${userQuery}\nAlexis:`;
        
        
        const requestBody = {
            contents: [{
                parts: [{
                    text: fullPrompt
                }]
            }],
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 500,
            }
        };

        
        const response = await fetch(GEMINI_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const errorData = await response.text();
            console.error('Gemini API Error Response:', errorData);
            console.error('Status:', response.status);
            console.error('API Key (first 10 chars):', GEMINI_API_KEY.substring(0, 10));
            throw new Error(`Gemini API returned status ${response.status}`);
        }

        const data = await response.json();
        console.log('✅ Gemini API Response received');

        
        if (data.candidates && data.candidates.length > 0) {
            const generatedText = data.candidates[0].content.parts[0].text;
            return generatedText;
        } else {
            console.error('No candidates in response:', JSON.stringify(data, null, 2));
            throw new Error('No response generated from Gemini');
        }

    } catch (error) {
        console.error('=== FULL ERROR DETAILS ===');
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
        console.error('========================');
        throw new Error('Failed to get response from Gemini AI');
    }
}


/**
 * Endpoint to convert text to speech using ElevenLabs
 * Accepts: { text: "text to convert" }
 * Returns: Audio stream
 */
app.post('/api/tts', async (req, res) => {
    try {
        const { text } = req.body;

        if (!text || text.trim() === '') {
            return res.status(400).json({ 
                success: false, 
                error: 'Text is required' 
            });
        }

        
        if (!process.env.ELEVENLABS_API_KEY) {
            return res.json({ 
                success: false, 
                useFallback: true,
                message: 'ElevenLabs not configured, use browser TTS' 
            });
        }

        console.log('🔊 Generating speech for:', text.substring(0, 50) + '...');

        const audioBuffer = await callElevenLabsAPI(text);

        
        res.set({
            'Content-Type': 'audio/mpeg',
            'Content-Length': audioBuffer.length
        });
        res.send(audioBuffer);

    } catch (error) {
        console.error('❌ TTS Error:', error.message);
        res.json({ 
            success: false, 
            useFallback: true,
            message: 'ElevenLabs failed, use browser TTS' 
        });
    }
});

/**
 * Function to call ElevenLabs Text-to-Speech API
 * @param {string} text - Text to convert to speech
 * @returns {Buffer} - Audio data
 */
async function callElevenLabsAPI(text) {
    const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
    const VOICE_ID = process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL'; // Default: Bella voice
    const ELEVENLABS_URL = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`;

    try {
        const response = await fetch(ELEVENLABS_URL, {
            method: 'POST',
            headers: {
                'Accept': 'audio/mpeg',
                'Content-Type': 'application/json',
                'xi-api-key': ELEVENLABS_API_KEY
            },
            body: JSON.stringify({
                text: text,
                model_id: 'eleven_monolingual_v1',
                voice_settings: {
                    stability: 0.5,
                    similarity_boost: 0.75
                }
            })
        });

        if (!response.ok) {
            throw new Error(`ElevenLabs API returned status ${response.status}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        return Buffer.from(arrayBuffer);

    } catch (error) {
        console.error('Error calling ElevenLabs API:', error);
        throw error;
    }
}


app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'healthy',
        service: 'Alexis Voice Assistant',
        geminiConfigured: !!process.env.GEMINI_API_KEY,
        elevenLabsConfigured: !!process.env.ELEVENLABS_API_KEY
    });
});



app.listen(PORT, () => {
    console.log('');
    console.log('🎤 ============================================');
    console.log('🎤  ALEXIS - Voice Assistant Server Running');
    console.log('🎤 ============================================');
    console.log(`🌐 Server: http://localhost:${PORT}`);
    console.log(`✅ Gemini API: ${process.env.GEMINI_API_KEY ? 'Configured' : '❌ NOT CONFIGURED'}`);
    console.log(`🔊 ElevenLabs: ${process.env.ELEVENLABS_API_KEY ? 'Configured' : 'Not configured (using browser TTS)'}`);
    console.log('🎤 ============================================');
    console.log('');
});
