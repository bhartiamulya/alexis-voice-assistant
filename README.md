# Alexis - Voice Assistant

A full-stack voice-activated personal assistant powered by Google Gemini AI, featuring speech recognition, text-to-speech, and real-time command processing.

## Features

### Voice Interaction
- **Always-on listening** - No wake word required, just start talking
- **Speech recognition** - Web Speech API for voice input
- **Text-to-speech** - Browser-based audio responses
- **Continuous conversation** - Natural dialogue flow

###  AI-Powered Responses
- **Google Gemini 2.5 Flash** - Advanced language model for intelligent responses
- **Context-aware** - Maintains conversation context
- **Professional tone** - Configured to identify as Alexis

###  Built-in Commands

#### Information Services
- **Time & Date** - "What time is it?", "What's today's date?"
- **Weather** - "What's the weather in London?" (requires OpenWeather API key)
- **News Headlines** - "Tell me the news" (requires News API key)
- **Wikipedia Search** - "Who is Albert Einstein?", "Tell me about Mars"

#### Utilities
- **Calculator** - "Calculate 25 times 17"
- **Timers & Alarms** - "Set timer for 5 minutes"
- **Reminders** - "Remind me to call John"
- **To-Do Lists** - "Add milk to my list", "Show my list"

#### Location & Entertainment
- **Location Services** - "Find restaurants near me", "Find coffee shops nearby"
- **Music Playback** - "Play Shape of You" (opens YouTube)

#### Chat Management
- **Clear History** - "Clear chat"

## Tech Stack

### Frontend
- **HTML5** - Semantic markup
- **CSS3** - Modern dark theme with glass morphism
- **Vanilla JavaScript** - No frameworks, pure ES6+
- **Web Speech API** - Speech recognition and synthesis

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web server framework
- **Google Gemini API** - AI language model
- **OpenWeather API** - Weather data (optional)
- **News API** - News headlines (optional)

## Usage

### First Time Setup
1. Click the **"Press to Talk"** button once to enable audio responses
2. Allow microphone access when prompted
3. Allow location access for location-based features (optional)

### Using Voice Commands
- Just start talking! No wake word needed
- Or click "Press to Talk" for manual activation
- Speak clearly and wait for response

### Example Commands
```
"What time is it?"
"Tell me a joke"
"What's the weather in Paris?"
"Calculate 156 divided by 12"
"Set timer for 10 minutes"
"Play Bohemian Rhapsody"
"Find restaurants near me"
"Remind me to exercise"
"Who is Elon Musk?"
```

## Project Structure

```
alexis-voice-assistant/
├── public/
│   ├── index.html          # Frontend UI
│   ├── script.js           # Client-side logic
│   └── styles.css          # Styling
├── server.js               # Backend server
├── .env                    # Environment variables (not in git)
├── .env.example            # Example env file
├── .gitignore              # Git ignore rules
├── package.json            # Dependencies
├── background.jpg          # Custom background (optional)
└── README.md               # Documentation
```

## Features in Detail

### Speech Recognition
- Continuous listening mode
- Automatic restart on errors
- Duplicate query prevention
- No-speech error handling

### Command Priority System
1. Music playback (highest)
2. Location services
3. Clear chat
4. News
5. Weather
6. Time/Date
7. Calculator
8. Wikipedia
9. Reminders/To-do
10. Timers
11. Gemini AI (fallback)





   