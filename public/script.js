const talkButton = document.getElementById('talkButton');
const chatContainer = document.getElementById('chatContainer');
const statusText = document.getElementById('statusText');
const avatar = document.getElementById('avatar');

let recognition = null;
let isListening = false;
let isSpeaking = false;
let activeTimers = []; 
let wakeWordMode = true; 
let reminders = JSON.parse(localStorage.getItem('alexis_reminders') || '[]');
let todoList = JSON.parse(localStorage.getItem('alexis_todo') || '[]');
let speechSynthesisReady = false; 
let conversationMode = false; 
let conversationTimeout = null; 
let lastProcessedQuery = ''; 
let lastQueryTime = 0; 

/**
 * Initialize Web Speech API for speech recognition
 * Checks browser compatibility and sets up recognition object
 */
function initializeSpeechRecognition() {
    
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
        alert('❌ Your browser does not support speech recognition. Please use Chrome, Edge, or Safari.');
        talkButton.disabled = true;
        talkButton.classList.add('disabled');
        return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = wakeWordMode; 
    recognition.interimResults = false; 
    recognition.maxAlternatives = 1;

    
    recognition.onstart = () => {
        console.log('🎤 Recognition started');
        isListening = true;
        
        if (!wakeWordMode) {
            updateUI('listening', 'Listening... Speak now!');
        }
    };

    
    recognition.onresult = async (event) => {
        const transcript = event.results[0][0].transcript;
        console.log('📝 Recognized:', transcript);
        console.log('🔍 Conversation mode:', conversationMode);
        
        
        if (wakeWordMode) {
            const lowerTranscript = transcript.toLowerCase();
            
            
            const now = Date.now();
            if (transcript.toLowerCase() === lastProcessedQuery.toLowerCase() && 
                (now - lastQueryTime) < 3000) {
                console.log('⏭️ Skipping duplicate query');
                return;
            }
            
            
            const hasWakeWord = /^(hey|hi|hello)?\s*alexis/i.test(lowerTranscript) || 
                               lowerTranscript.startsWith('alexis');
            
            if (hasWakeWord) {
                console.log('🗣️ Wake word detected!');
                
                const command = transcript.replace(/^(hey|hi|hello)?\s*alexis[,\s]*/gi, '').trim();
                
                if (command) {
                   
                    updateUI('listening', 'Listening...');
                    addMessage('user', command);
                    lastProcessedQuery = command;
                    lastQueryTime = now;
                    await processQuery(command);
                } else {
                    
                    await speakResponse('Yes, how can I help you?');
                }
            } else {
                
                console.log('💬 Processing query without wake word');
                updateUI('listening', 'Listening...');
                addMessage('user', transcript);
                lastProcessedQuery = transcript;
                lastQueryTime = now;
                await processQuery(transcript);
            }
            
            
            return;
        }
        
        
        addMessage('user', transcript);
        await processQuery(transcript);
    };

    
    recognition.onend = () => {
        console.log('🎤 Recognition ended');
        const wasListening = isListening;
        isListening = false;
        
        
        if (!isSpeaking && wasListening) {
            setTimeout(() => {
                
                if (!wakeWordMode) {
                    wakeWordMode = true;
                    recognition.continuous = true;
                }
                
                
                if (!isListening) {
                    try {
                        recognition.start();
                        console.log('✅ Recognition restarted');
                        updateUI('idle', 'Ready');
                    } catch (e) {
                        console.log('⚠️ Restart failed:', e.message);
                        
                    }
                }
            }, 300);
        }
    };

    
    recognition.onerror = (event) => {
        console.error('❌ Speech recognition error:', event.error);
        isListening = false;
        
        
        if (event.error === 'no-speech' && wakeWordMode) {
            console.log('No speech detected, continuing to listen...');
            return; 
        }
        
        let errorMessage = 'Error occurred. Please try again.';
        
        switch(event.error) {
            case 'no-speech':
                errorMessage = 'No speech detected. Please try again.';
                break;
            case 'audio-capture':
                errorMessage = 'Microphone not found. Please check your settings.';
                break;
            case 'not-allowed':
                errorMessage = 'Microphone access denied. Please allow microphone access.';
                break;
            case 'aborted':
                
                return;
        }
        
        updateUI('idle', errorMessage);
        avatar.classList.add('shake');
        setTimeout(() => avatar.classList.remove('shake'), 500);
    };

    console.log('✅ Speech recognition initialized');
}



/**
 * Handle talk button click
 * Starts or stops speech recognition
 */
talkButton.addEventListener('click', () => {
    if (!recognition) {
        alert('Speech recognition not available');
        return;
    }

    
    speechSynthesisReady = true;
    
    
    const audioNotice = document.getElementById('audioNotice');
    if (audioNotice) {
        audioNotice.style.display = 'none';
    }

    if (!isSpeaking) {
        
        if (isListening) {
            recognition.stop();
        }
        
        
        wakeWordMode = false;
        recognition.continuous = false;
        
        
        setTimeout(() => {
            try {
                recognition.start();
                updateUI('listening', 'Listening... Speak now!');
            } catch (error) {
                console.error('Error starting recognition:', error);
                updateUI('idle', 'Error starting microphone');
                
                wakeWordMode = true;
                recognition.continuous = true;
            }
        }, 200);
    }
});



/**
 * Send user query to backend and get AI response
 * @param {string} query - User's spoken question
 */
async function processQuery(query) {
    updateUI('thinking', 'Alexis is thinking...');

    try {
        
        const response = await fetch('http://localhost:3000/api/ask', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ query: query })
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        if (data.success && data.answer) {
            
            if (data.answer === 'CLEAR_CHAT_COMMAND') {
                clearChat();
                const confirmMsg = 'Chat history cleared.';
                addMessage('assistant', confirmMsg);
                await speakResponse(confirmMsg);
                return;
            }
            
            
            if (data.answer === 'REMINDER_COMMAND') {
                handleReminderCommand(query);
                return;
            }
            
            
            if (data.answer === 'TODO_COMMAND') {
                handleTodoCommand(query);
                return;
            }
            
            
            if (data.answer === 'SHOW_LIST_COMMAND') {
                showListsCommand(query);
                return;
            }
            
            
            if (data.answer === 'PLAY_MUSIC_COMMAND') {
                handleMusicCommand(query);
                return;
            }
            
            
            if (data.answer === 'LOCATION_COMMAND') {
                handleLocationCommand(query);
                return;
            }
            
            
            addMessage('assistant', data.answer);
            
            
            handleTimerCommand(query, data.answer);
            
           
            await speakResponse(data.answer);
        } else {
            throw new Error(data.error || 'Failed to get response');
        }

    } catch (error) {
        console.error('❌ Error processing query:', error);
        const errorMsg = 'Sorry, I encountered an error. Please make sure the server is running.';
        addMessage('assistant', errorMsg);
        await speakResponse(errorMsg);
    }
}



/**
 * Convert text to speech using ElevenLabs or browser TTS
 * @param {string} text - Text to speak
 */
async function speakResponse(text) {
    updateUI('speaking', 'Alexis is speaking...');
    isSpeaking = true;

    try {
        
        const useElevenLabs = await tryElevenLabsTTS(text);
        
        if (!useElevenLabs) {
            
            useBrowserTTS(text);
        }
    } catch (error) {
        console.error('❌ TTS Error:', error);
        
        useBrowserTTS(text);
    }
}

/**
 * Try to use ElevenLabs TTS API
 * @param {string} text - Text to speak
 * @returns {boolean} - True if successful, false if should use fallback
 */
async function tryElevenLabsTTS(text) {
    try {
        const response = await fetch('http://localhost:3000/api/tts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ text: text })
        });

        
        const contentType = response.headers.get('content-type');
        
        if (contentType && contentType.includes('audio')) {
            
            const audioBlob = await response.blob();
            const audioUrl = URL.createObjectURL(audioBlob);
            const audio = new Audio(audioUrl);
            
            audio.onended = () => {
                console.log('✅ Audio finished');
                isSpeaking = false;
                URL.revokeObjectURL(audioUrl);
               
                updateUI('idle', 'Ready');
            };
            
            audio.onerror = () => {
                console.error('Audio playback error');
                isSpeaking = false;
                
                updateUI('idle', 'Ready');
            };
            
            await audio.play();
            return true; 
        } else {
            
            return false;
        }
    } catch (error) {
        console.log('ElevenLabs not available, using browser TTS');
        return false;
    }
}

/**
 * Use browser's built-in speech synthesis
 * @param {string} text - Text to speak
 */
function useBrowserTTS(text) {
    
    if (!('speechSynthesis' in window)) {
        console.error('Browser does not support speech synthesis');
        isSpeaking = false;
        return;
    }
    
    
    if (!speechSynthesisReady) {
        console.log('⚠️ Speech synthesis not ready. Text displayed without audio.');
        console.log('💡 Click the "Press to Talk" button to enable audio responses.');
        
        
        const audioNotice = document.getElementById('audioNotice');
        if (audioNotice) {
            audioNotice.style.display = 'block';
        }
        
        isSpeaking = false;
        return;
    }

    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.9; 
    utterance.pitch = 1.1; 
    utterance.volume = 1.0;

    
    const voices = speechSynthesis.getVoices();
    const femaleVoice = voices.find(voice => 
        voice.name.includes('Female') || 
        voice.name.includes('Samantha') ||
        voice.name.includes('Victoria') ||
        voice.name.includes('Zira')
    );
    
    if (femaleVoice) {
        utterance.voice = femaleVoice;
    }

    
    utterance.onend = () => {
        console.log('✅ Speech finished');
        isSpeaking = false;
       
        updateUI('idle', 'Ready');
    };

    utterance.onerror = (event) => {
        console.error('Speech synthesis error:', event);
        isSpeaking = false;
        
        if (event.error === 'not-allowed') {
            console.log('⚠️ Speech requires click interaction. Response shown as text only.');
            console.log('💡 Click anywhere on the page, then try again for audio.');
            speechSynthesisReady = false; // Mark as not ready
        }
        
        
        updateUI('idle', 'Ready');
    };

    
    try {
        
        speechSynthesis.cancel();
        speechSynthesis.speak(utterance);
    } catch (error) {
        console.error('Error speaking:', error);
        isSpeaking = false;
    }
}


/**
 * Update UI based on current state
 * @param {string} state - Current state: 'idle', 'listening', 'thinking', 'speaking'
 * @param {string} message - Status message to display
 */
function updateUI(state, message) {
    
    statusText.textContent = message;

    
    avatar.classList.remove('listening', 'thinking', 'speaking');
    talkButton.classList.remove('listening', 'disabled');

    
    const buttonText = talkButton.querySelector('.button-text');

    switch(state) {
        case 'listening':
            avatar.classList.add('listening');
            talkButton.classList.add('listening');
            buttonText.textContent = 'Listening...';
            break;
        
        case 'thinking':
            avatar.classList.add('thinking');
            talkButton.classList.add('disabled');
            buttonText.textContent = 'Processing...';
            break;
        
        case 'speaking':
            avatar.classList.add('speaking');
            talkButton.classList.add('disabled');
            buttonText.textContent = 'Speaking...';
            break;
        
        case 'idle':
        default:
            buttonText.textContent = 'Press to Talk';
            break;
    }
}

/**
 * Add a message to the chat container
 * @param {string} sender - 'user' or 'assistant'
 * @param {string} text - Message text
 */
function addMessage(sender, text) {
    
    const welcomeMessage = chatContainer.querySelector('.welcome-message');
    if (welcomeMessage) {
        welcomeMessage.remove();
    }

    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;

    const label = document.createElement('div');
    label.className = 'message-label';
    label.innerHTML = sender === 'user' 
        ? '<span>You</span>' 
        : '<span>Alexis</span>';

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.textContent = text;

    messageDiv.appendChild(label);
    messageDiv.appendChild(bubble);
    chatContainer.appendChild(messageDiv);

    
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

/**
 * Clear all chat messages
 */
function clearChat() {
   
    const messages = chatContainer.querySelectorAll('.message');
    messages.forEach(msg => msg.remove());
    
   
    const welcomeDiv = document.createElement('div');
    welcomeDiv.className = 'welcome-message';
    welcomeDiv.innerHTML = `
        <p>Welcome to Alexis Personal Assistant</p>
        <p>Say "Hey Alexis" followed by your question</p>
    `;
    chatContainer.appendChild(welcomeDiv);
}



/**
 * Initialize the application when page loads
 */
window.addEventListener('load', () => {
    console.log('🎤 Alexis Voice Assistant Loaded');
    
    
    initializeSpeechRecognition();
    
    
    if ('speechSynthesis' in window) {
        
        speechSynthesis.getVoices();
        
        
        const initSpeechSynthesis = () => {
            if (!speechSynthesisReady) {
                
                const utterance = new SpeechSynthesisUtterance(' ');
                utterance.volume = 0.01;
                utterance.rate = 10;
                
                utterance.onend = () => {
                    speechSynthesisReady = true;
                    console.log('✅ Speech synthesis initialized and ready');
                };
                
                utterance.onerror = () => {
                    
                    speechSynthesisReady = true;
                    console.log('✅ Speech synthesis marked ready');
                };
                
                try {
                    speechSynthesis.speak(utterance);
                } catch (e) {
                    speechSynthesisReady = true;
                }
            }
        };
        
        document.addEventListener('click', initSpeechSynthesis);
        document.addEventListener('keydown', initSpeechSynthesis);
        document.addEventListener('touchstart', initSpeechSynthesis);
        
        setTimeout(() => {
            initSpeechSynthesis();
        }, 2000);
    }
    
    
    setTimeout(() => {
        if (recognition) {
            try {
                recognition.start();
                updateUI('idle', 'Ready');
                console.log('✅ Wake word detection started automatically');
            } catch (e) {
                console.error('Error auto-starting recognition:', e);
            }
        }
    }, 1000);
    
    if ('speechSynthesis' in window) {
        speechSynthesis.getVoices();
       
        speechSynthesis.onvoiceschanged = () => {
            speechSynthesis.getVoices();
        };
    }
    
    
    checkServerHealth();
});

/**
 * Check if backend server is running
 */
async function checkServerHealth() {
    try {
        const response = await fetch('http://localhost:3000/api/health');
        const data = await response.json();
        console.log('✅ Server Status:', data);
        
        if (!data.geminiConfigured) {
            console.warn('⚠️ Gemini API key not configured!');
        }
    } catch (error) {
        console.warn('⚠️ Cannot connect to server. Make sure it is running on port 3000');
    }
}



/**
 * Handle timer commands
 * @param {string} query - Original query
 * @param {string} response - Server response
 */
function handleTimerCommand(query, response) {
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('set timer') || lowerQuery.includes('set alarm')) {
        const timeMatch = query.match(/(\d+)\s*(second|minute|hour)/i);
        
        if (timeMatch) {
            const amount = parseInt(timeMatch[1]);
            const unit = timeMatch[2].toLowerCase();
            
            let milliseconds = 0;
            if (unit.startsWith('second')) {
                milliseconds = amount * 1000;
            } else if (unit.startsWith('minute')) {
                milliseconds = amount * 60 * 1000;
            } else if (unit.startsWith('hour')) {
                milliseconds = amount * 60 * 60 * 1000;
            }
            
            
            const timerId = setTimeout(() => {
                timerAlert(amount, unit);
            }, milliseconds);
            
            activeTimers.push(timerId);
            console.log(`⏰ Timer set for ${amount} ${unit}(s)`);
        }
    }
}

/**
 * Alert when timer is done
 * @param {number} amount - Timer amount
 * @param {string} unit - Time unit
 */
async function timerAlert(amount, unit) {
    const message = `Your ${amount} ${unit} timer is done!`;
    
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Alexis Timer', {
            body: message,
            icon: '🔔'
        });
    }
    
    
    addMessage('assistant', message);
    
    
    await speakResponse(message);
    
    
    playAlertSound();
}

/**
 * Play alert sound
 */
function playAlertSound() {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
}


if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
}


/**
 * Handle reminder commands
 * @param {string} query - Original query
 */
async function handleReminderCommand(query) {
    const reminderText = query.replace(/remind me to|remind me|set reminder/gi, '').trim();
    
    if (reminderText) {
        reminders.push({
            id: Date.now(),
            text: reminderText,
            created: new Date().toLocaleString()
        });
        localStorage.setItem('alexis_reminders', JSON.stringify(reminders));
        
        const confirmMsg = `Reminder added: ${reminderText}`;
        addMessage('assistant', confirmMsg);
        await speakResponse(confirmMsg);
    } else {
        const errorMsg = 'What would you like me to remind you about?';
        addMessage('assistant', errorMsg);
        await speakResponse(errorMsg);
    }
}

/**
 * Handle to-do list commands
 * @param {string} query - Original query
 */
async function handleTodoCommand(query) {
    const todoText = query.replace(/add to my list|add to list|shopping list|todo/gi, '').trim();
    
    if (todoText) {
        todoList.push({
            id: Date.now(),
            text: todoText,
            completed: false,
            created: new Date().toLocaleString()
        });
        localStorage.setItem('alexis_todo', JSON.stringify(todoList));
        
        const confirmMsg = `Added to your list: ${todoText}`;
        addMessage('assistant', confirmMsg);
        await speakResponse(confirmMsg);
    } else {
        const errorMsg = 'What would you like to add to your list?';
        addMessage('assistant', errorMsg);
        await speakResponse(errorMsg);
    }
}

/**
 * Show reminders and to-do lists
 * @param {string} query - Original query
 */
async function showListsCommand(query) {
    const lowerQuery = query.toLowerCase();
    let message = '';
    
    if (lowerQuery.includes('reminder')) {
        if (reminders.length === 0) {
            message = 'You have no reminders.';
        } else {
            message = `You have ${reminders.length} reminder${reminders.length > 1 ? 's' : ''}: `;
            reminders.forEach((reminder, index) => {
                message += `${index + 1}. ${reminder.text}. `;
            });
        }
    } else {
        if (todoList.length === 0) {
            message = 'Your list is empty.';
        } else {
            const incomplete = todoList.filter(item => !item.completed);
            message = `You have ${incomplete.length} item${incomplete.length > 1 ? 's' : ''} on your list: `;
            incomplete.forEach((item, index) => {
                message += `${index + 1}. ${item.text}. `;
            });
        }
    }
    
    addMessage('assistant', message);
    await speakResponse(message);
}


/**
 * Start or restart conversation timeout
 * Exits conversation mode after 10 seconds of no interaction
 */
function startConversationTimeout() {
    
    if (conversationTimeout) {
        clearTimeout(conversationTimeout);
    }
    
    
    conversationTimeout = setTimeout(() => {
        conversationMode = false;
        console.log('💤 Conversation mode ended (timeout)');
    }, 30000); // 30 seconds
}


/**
 * Toggle wake word mode
 */
function toggleWakeWordMode() {
    wakeWordMode = !wakeWordMode;
    const toggleButton = document.getElementById('wakeWordToggle');
    
    if (wakeWordMode) {
        
        recognition.continuous = true;
        toggleButton.textContent = 'Disable "Hey Alexis"';
        toggleButton.classList.add('active');
        talkButton.disabled = true;
        talkButton.classList.add('disabled');
        
        try {
            recognition.start();
            updateUI('listening', 'Wake word mode active. Say "Hey Alexis"');
            console.log('Wake word mode activated');
        } catch (e) {
            console.error('Error starting wake word mode:', e);
        }
    } else {
        
        recognition.continuous = false;
        toggleButton.textContent = 'Enable "Hey Alexis"';
        toggleButton.classList.remove('active');
        talkButton.disabled = false;
        talkButton.classList.remove('disabled');
        
        if (isListening) {
            recognition.stop();
        }
        updateUI('idle', 'Press the button to talk');
        console.log('Wake word mode deactivated');
    }
}



/**
 * Handle music playback commands
 * @param {string} query - User's music query
 */
async function handleMusicCommand(query) {
    
    const songMatch = query.match(/play\s+(?:song\s+|music\s+)?(.+)/i);
    const songName = songMatch ? songMatch[1].trim() : 'music';
    
    
    const searchQuery = encodeURIComponent(songName);
    const youtubeUrl = `https://www.youtube.com/results?search_query=${searchQuery}`;
    
    const message = `Opening YouTube to play "${songName}". Click the first result to play the song.`;
    addMessage('assistant', message);
    await speakResponse(message);
    
    
    window.open(youtubeUrl, '_blank');
}


/**
 * Handle location-based queries
 * @param {string} query - User's location query
 */
async function handleLocationCommand(query) {
    console.log('🗺️ Location command triggered:', query);
    
    if (!navigator.geolocation) {
        const errorMsg = 'Location services are not supported by your browser.';
        addMessage('assistant', errorMsg);
        await speakResponse(errorMsg);
        return;
    }
    
    const loadingMsg = 'Getting your location...';
    addMessage('assistant', loadingMsg);
    await speakResponse(loadingMsg);
    
    
    const options = {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 0
    };
    
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            console.log('✅ Location obtained:', position.coords);
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            
            
            let searchTerm = 'restaurants';
            const lowerQuery = query.toLowerCase();
            
            if (lowerQuery.includes('restaurant')) searchTerm = 'restaurants';
            else if (lowerQuery.includes('coffee') || lowerQuery.includes('cafe')) searchTerm = 'coffee shops';
            else if (lowerQuery.includes('gas') || lowerQuery.includes('petrol')) searchTerm = 'gas stations';
            else if (lowerQuery.includes('hospital')) searchTerm = 'hospitals';
            else if (lowerQuery.includes('pharmacy')) searchTerm = 'pharmacies';
            else if (lowerQuery.includes('atm') || lowerQuery.includes('bank')) searchTerm = 'banks';
            else if (lowerQuery.includes('store') || lowerQuery.includes('shop')) searchTerm = 'stores';
            
            console.log('🔍 Searching for:', searchTerm);
            
            const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchTerm)}/@${lat},${lon},15z`;
            
            const message = `Found ${searchTerm} near you! Opening Google Maps...`;
            addMessage('assistant', message);
            await speakResponse(message);
            
            console.log('🌐 Opening Maps:', mapsUrl);
            
            
            setTimeout(() => {
                window.open(mapsUrl, '_blank');
            }, 500);
        },
        async (error) => {
            console.error('❌ Location error:', error);
            
            let searchTerm = 'restaurants';
            const lowerQuery = query.toLowerCase();
            
            if (lowerQuery.includes('restaurant')) searchTerm = 'restaurants';
            else if (lowerQuery.includes('coffee') || lowerQuery.includes('cafe')) searchTerm = 'coffee shops';
            else if (lowerQuery.includes('gas') || lowerQuery.includes('petrol')) searchTerm = 'gas stations';
            else if (lowerQuery.includes('hospital')) searchTerm = 'hospitals';
            else if (lowerQuery.includes('pharmacy')) searchTerm = 'pharmacies';
            else if (lowerQuery.includes('atm') || lowerQuery.includes('bank')) searchTerm = 'banks';
            else if (lowerQuery.includes('store') || lowerQuery.includes('shop')) searchTerm = 'stores';
            
            
            const fallbackUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchTerm + ' near me')}`;
            
            const message = `Opening Google Maps to search for ${searchTerm}. Google Maps will use your device location.`;
            addMessage('assistant', message);
            await speakResponse(message);
            
            console.log('🌐 Opening Maps (fallback):', fallbackUrl);
            
            setTimeout(() => {
                window.open(fallbackUrl, '_blank');
            }, 500);
        },
        options
    );
}
