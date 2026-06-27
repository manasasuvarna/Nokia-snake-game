// Audio System (Web Audio API)
class RetroAudio {
    constructor() {
        this.ctx = null;
        this.enabled = true;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    playTone(freq, duration, type = 'square', volume = 0.1) {
        if (!this.enabled) return;
        this.init();
        
        try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = type;
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
            
            gain.gain.setValueAtTime(volume, this.ctx.currentTime);
            // Quick decay for retro beeps
            gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        } catch (e) {
            console.warn("Audio Context failed to play tone:", e);
        }
    }

    playTick() {
        this.playTone(1500, 0.03, 'sine', 0.05);
    }

    playEat() {
        this.playTone(880, 0.08, 'square', 0.15);
        setTimeout(() => this.playTone(1200, 0.08, 'square', 0.15), 60);
    }

    playCrash() {
        // Sliding low pitch
        if (!this.enabled) return;
        this.init();
        try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(300, this.ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(60, this.ctx.currentTime + 0.5);
            
            gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.5);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start();
            osc.stop(this.ctx.currentTime + 0.5);
        } catch (e) {}
    }

    playNokiaTune() {
        if (!this.enabled) return;
        this.init();
        
        // Classic Nokia Connecting Tune Notes (Freq, Duration in seconds, Start Delay)
        const tempo = 0.14; // Duration of a 16th note
        const melody = [
            { f: 659.25, d: tempo },     // E5
            { f: 587.33, d: tempo },     // D5
            { f: 369.99, d: tempo * 2 }, // F#4
            { f: 415.30, d: tempo * 2 }, // G#4
            { f: 554.37, d: tempo },     // C#5
            { f: 493.88, d: tempo },     // B4
            { f: 293.66, d: tempo * 2 }, // D4
            { f: 329.63, d: tempo * 2 }, // E4
            { f: 493.88, d: tempo },     // B4
            { f: 440.00, d: tempo },     // A4
            { f: 277.18, d: tempo * 2 }, // C#4
            { f: 329.63, d: tempo * 2 }, // E4
            { f: 440.00, d: tempo * 4 }  // A4 (Long note)
        ];

        let timeOffset = 0;
        melody.forEach(note => {
            setTimeout(() => {
                this.playTone(note.f, note.d, 'square', 0.12);
            }, timeOffset * 1000);
            timeOffset += note.d + 0.02;
        });
    }
}

// Game Settings & State
const CONFIG = {
    cellWidth: 10,
    cellHeight: 10,
    gridCols: 20,
    gridRows: 13,
};

const audio = new RetroAudio();

// Game Variables
let snake = [];
let food = { x: 0, y: 0 };
let dx = 1; // Horizontal velocity
let dy = 0; // Vertical velocity
let nextDx = 1;
let nextDy = 0;
let score = 0;
let highscore = parseInt(localStorage.getItem('nokia_snake_highscore') || '0');
let difficultyLevel = 2; // 1 = Easy, 2 = Medium, 3 = Hard
let solidWalls = true;
let gameInterval = null;
let currentScreen = 'BOOT'; // BOOT, MENU, DIFFICULTY, HIGHSCORES, HELP, GAME, GAMEOVER
let isPaused = false;
let inputQueue = [];

// DOM Elements
const lcdDisplay = document.getElementById('lcd-display');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const screens = {
    BOOT: document.getElementById('screen-boot'),
    MENU: document.getElementById('screen-menu'),
    DIFFICULTY: document.getElementById('screen-difficulty'),
    HIGHSCORES: document.getElementById('screen-highscores'),
    HELP: document.getElementById('screen-help'),
    GAME: document.getElementById('screen-game'),
    GAMEOVER: document.getElementById('screen-gameover')
};

const currentScoreEl = document.getElementById('current-score');
const currentLevelEl = document.getElementById('current-level');
const gameoverScoreEl = document.getElementById('gameover-score');
const newHighScoreMsg = document.getElementById('new-high-score-msg');
const highscoreDisplayVal = document.getElementById('highscore-display-val');
const resetHighscoreBtn = document.getElementById('reset-highscore-btn');
const soundToggle = document.getElementById('sound-toggle');
const wallsToggle = document.getElementById('walls-toggle');
const pauseOverlay = document.getElementById('game-pause-overlay');
const wallIndicator = document.getElementById('hud-wall-indicator');

// Sound Config Listener
soundToggle.addEventListener('change', (e) => {
    audio.enabled = e.target.checked;
});

// Walls Config Listener
wallsToggle.addEventListener('change', (e) => {
    solidWalls = e.target.checked;
    wallIndicator.textContent = solidWalls ? '🧱' : '🌐';
});

// Menu state track
let menuIndex = 0;
let difficultyIndex = 1; // maps to Level 2 (Normal)

// Boot Sequence
function startBootSequence() {
    showScreen('BOOT');
    audio.playNokiaTune();
    setTimeout(() => {
        showScreen('MENU');
        updateMenuDOM();
    }, 3500);
}

// State Screen Switcher
function showScreen(screenKey) {
    currentScreen = screenKey;
    Object.keys(screens).forEach(key => {
        if (key === screenKey) {
            screens[key].classList.add('active');
        } else {
            screens[key].classList.remove('active');
        }
    });

    if (screenKey === 'HIGHSCORES') {
        highscoreDisplayVal.textContent = String(highscore).padStart(4, '0');
    }
}

// Menu Handlers
function updateMenuDOM() {
    const menuItems = screens.MENU.querySelectorAll('.menu-item');
    menuItems.forEach((item, index) => {
        if (index === menuIndex) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
}

function updateDifficultyDOM() {
    const items = screens.DIFFICULTY.querySelectorAll('.menu-item');
    items.forEach((item, index) => {
        if (index === difficultyIndex) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
}

// Navigation Controls
function navigateMenu(direction) {
    audio.playTick();
    if (currentScreen === 'MENU') {
        const menuItems = screens.MENU.querySelectorAll('.menu-item');
        if (direction === 'UP') {
            menuIndex = (menuIndex - 1 + menuItems.length) % menuItems.length;
        } else if (direction === 'DOWN') {
            menuIndex = (menuIndex + 1) % menuItems.length;
        }
        updateMenuDOM();
    } else if (currentScreen === 'DIFFICULTY') {
        const items = screens.DIFFICULTY.querySelectorAll('.menu-item');
        if (direction === 'UP') {
            difficultyIndex = (difficultyIndex - 1 + items.length) % items.length;
        } else if (direction === 'DOWN') {
            difficultyIndex = (difficultyIndex + 1) % items.length;
        }
        updateDifficultyDOM();
    }
}

function selectMenuOption() {
    audio.playTick();
    if (currentScreen === 'MENU') {
        const selectedItem = screens.MENU.querySelectorAll('.menu-item')[menuIndex];
        const action = selectedItem.getAttribute('data-action');
        if (action === 'start') {
            startGame();
        } else if (action === 'difficulty') {
            showScreen('DIFFICULTY');
            updateDifficultyDOM();
        } else if (action === 'highscores') {
            showScreen('HIGHSCORES');
        } else if (action === 'help') {
            showScreen('HELP');
        }
    } else if (currentScreen === 'DIFFICULTY') {
        difficultyLevel = difficultyIndex + 1;
        currentLevelEl.textContent = difficultyLevel;
        showScreen('MENU');
    } else if (currentScreen === 'HIGHSCORES' || currentScreen === 'HELP') {
        showScreen('MENU');
    } else if (currentScreen === 'GAMEOVER') {
        startGame();
    }
}

function goBack() {
    audio.playTick();
    if (currentScreen === 'DIFFICULTY' || currentScreen === 'HIGHSCORES' || currentScreen === 'HELP' || currentScreen === 'GAMEOVER') {
        showScreen('MENU');
    } else if (currentScreen === 'GAME') {
        endGame(false);
        showScreen('MENU');
    }
}

// Game Core Logic
function startGame() {
    showScreen('GAME');
    isPaused = false;
    pauseOverlay.classList.add('hidden');
    
    score = 0;
    currentScoreEl.textContent = '0000';
    
    // Clear direction
    dx = 1;
    dy = 0;
    nextDx = 1;
    nextDy = 0;
    inputQueue = [];

    // Snake start in center
    snake = [
        { x: 5, y: 6 },
        { x: 4, y: 6 },
        { x: 3, y: 6 }
    ];

    placeFood();

    // Determine speed interval
    // Level 1: 220ms, Level 2: 150ms, Level 3: 90ms
    const speed = difficultyLevel === 1 ? 220 : difficultyLevel === 2 ? 140 : 80;

    if (gameInterval) clearInterval(gameInterval);
    gameInterval = setInterval(gameLoop, speed);
}

function placeFood() {
    // Generate random coordinates inside grid
    let attempts = 0;
    while (attempts < 100) {
        const foodX = Math.floor(Math.random() * CONFIG.gridCols);
        const foodY = Math.floor(Math.random() * CONFIG.gridRows);
        
        // Check if food on snake
        const onSnake = snake.some(part => part.x === foodX && part.y === foodY);
        if (!onSnake) {
            food = { x: foodX, y: foodY };
            return;
        }
        attempts++;
    }
    // Fallback if full board
    food = { x: 0, y: 0 };
}

function togglePause() {
    if (currentScreen !== 'GAME') return;
    audio.playTick();
    isPaused = !isPaused;
    if (isPaused) {
        pauseOverlay.classList.remove('hidden');
    } else {
        pauseOverlay.classList.add('hidden');
    }
}

function gameLoop() {
    if (isPaused) return;

    // Pull next movement direction from queue to avoid double key-press collision bug
    if (inputQueue.length > 0) {
        const nextMove = inputQueue.shift();
        dx = nextMove.dx;
        dy = nextMove.dy;
    }

    // Next position
    let headX = snake[0].x + dx;
    let headY = snake[0].y + dy;

    // Handle Wall Collision / Warp
    if (solidWalls) {
        if (headX < 0 || headX >= CONFIG.gridCols || headY < 0 || headY >= CONFIG.gridRows) {
            triggerGameOver();
            return;
        }
    } else {
        // Wrap around walls
        if (headX < 0) headX = CONFIG.gridCols - 1;
        if (headX >= CONFIG.gridCols) headX = 0;
        if (headY < 0) headY = CONFIG.gridRows - 1;
        if (headY >= CONFIG.gridRows) headY = 0;
    }

    // Self Collision Check
    const selfCrash = snake.some((part, i) => i > 0 && part.x === headX && part.y === headY);
    if (selfCrash) {
        triggerGameOver();
        return;
    }

    // Add new head
    const newHead = { x: headX, y: headY };
    snake.unshift(newHead);

    // Food Eaten Check
    if (headX === food.x && headY === food.y) {
        score += 10 * difficultyLevel;
        currentScoreEl.textContent = String(score).padStart(4, '0');
        audio.playEat();
        placeFood();
    } else {
        // Pop tail
        snake.pop();
    }

    drawGame();
}

function drawGame() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw snake in monochrome LCD styling
    ctx.fillStyle = 'var(--lcd-pixel)';
    
    snake.forEach((part, index) => {
        const px = part.x * CONFIG.cellWidth;
        const py = part.y * CONFIG.cellHeight;
        
        if (index === 0) {
            // Draw head with eyes
            ctx.fillRect(px + 1, py + 1, CONFIG.cellWidth - 2, CONFIG.cellHeight - 2);
            
            // Tiny eyes dots
            ctx.fillStyle = 'var(--lcd-bg)';
            if (dy !== 0) { // moving up/down
                ctx.fillRect(px + 3, py + 4, 1, 1);
                ctx.fillRect(px + 6, py + 4, 1, 1);
            } else { // moving left/right
                ctx.fillRect(px + 4, py + 3, 1, 1);
                ctx.fillRect(px + 4, py + 6, 1, 1);
            }
            ctx.fillStyle = 'var(--lcd-pixel)';
        } else {
            // Draw body segments as retro square borders with a filled dot inside
            ctx.strokeRect(px + 1.5, py + 1.5, CONFIG.cellWidth - 3, CONFIG.cellHeight - 3);
            ctx.fillRect(px + 3.5, py + 3.5, CONFIG.cellWidth - 7, CONFIG.cellHeight - 7);
        }
    });

    // Draw food - blinking double outline retro cell
    const fx = food.x * CONFIG.cellWidth;
    const fy = food.y * CONFIG.cellHeight;
    ctx.fillRect(fx + 3, fy + 3, CONFIG.cellWidth - 6, CONFIG.cellHeight - 6);
    ctx.strokeRect(fx + 1.5, fy + 1.5, CONFIG.cellWidth - 3, CONFIG.cellHeight - 3);
}

function triggerGameOver() {
    clearInterval(gameInterval);
    audio.playCrash();
    
    gameoverScoreEl.textContent = score;
    
    // Check High Score
    if (score > highscore) {
        highscore = score;
        localStorage.setItem('nokia_snake_highscore', highscore);
        newHighScoreMsg.classList.remove('hidden');
    } else {
        newHighScoreMsg.classList.add('hidden');
    }

    setTimeout(() => {
        showScreen('GAMEOVER');
    }, 800);
}

function endGame(saveScore = true) {
    clearInterval(gameInterval);
}

// Direction Handler (Keyboard & Physical Keypad Clicks)
function changeDirection(direction) {
    if (currentScreen !== 'GAME' || isPaused) return;

    // Map arrow to velocity
    let targetDx = 0;
    let targetDy = 0;

    switch (direction) {
        case 'UP':
            targetDx = 0; targetDy = -1;
            break;
        case 'DOWN':
            targetDx = 0; targetDy = 1;
            break;
        case 'LEFT':
            targetDx = -1; targetDy = 0;
            break;
        case 'RIGHT':
            targetDx = 1; targetDy = 0;
            break;
    }

    // Get current checking direction from last element in queue, or current velocity
    let currentDx = dx;
    let currentDy = dy;
    if (inputQueue.length > 0) {
        currentDx = inputQueue[inputQueue.length - 1].dx;
        currentDy = inputQueue[inputQueue.length - 1].dy;
    }

    // Avoid running straight back into self
    if ((targetDx !== 0 && targetDx !== -currentDx) || (targetDy !== 0 && targetDy !== -currentDy)) {
        inputQueue.push({ dx: targetDx, dy: targetDy });
    }
}

// Keyboard Bindings Listener
window.addEventListener('keydown', (e) => {
    // Prevent default browser scrolling on arrow/space keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
    }

    // Init context on keystroke if blocked
    audio.init();

    const keyName = e.key.toLowerCase();
    
    // Virtual key highlight
    let buttonId = null;

    if (e.key === 'ArrowUp' || keyName === 'w' || e.key === '2') {
        buttonId = 'key-2';
        if (currentScreen === 'GAME') changeDirection('UP');
        else navigateMenu('UP');
    } else if (e.key === 'ArrowDown' || keyName === 's' || e.key === '8') {
        buttonId = 'key-8';
        if (currentScreen === 'GAME') changeDirection('DOWN');
        else navigateMenu('DOWN');
    } else if (e.key === 'ArrowLeft' || keyName === 'a' || e.key === '4') {
        buttonId = 'key-4';
        if (currentScreen === 'GAME') changeDirection('LEFT');
    } else if (e.key === 'ArrowRight' || keyName === 'd' || e.key === '6') {
        buttonId = 'key-6';
        if (currentScreen === 'GAME') changeDirection('RIGHT');
    } else if (e.key === 'Enter' || e.key === ' ' || e.key === '5') {
        buttonId = 'key-5';
        if (currentScreen === 'GAME') togglePause();
        else selectMenuOption();
    } else if (e.key === 'Backspace' || keyName === 'c' || e.key === 'Escape') {
        buttonId = 'key-soft-right';
        goBack();
    }

    // Animate physical keys on key press
    if (buttonId) {
        const btn = document.getElementById(buttonId);
        if (btn) {
            btn.classList.add('pressed');
            setTimeout(() => btn.classList.remove('pressed'), 120);
        }
    }
});

// Setup Physical Button Click Handlers on Nokia Casing
const keyMappings = {
    'key-2': () => { if (currentScreen === 'GAME') changeDirection('UP'); else navigateMenu('UP'); },
    'key-8': () => { if (currentScreen === 'GAME') changeDirection('DOWN'); else navigateMenu('DOWN'); },
    'key-4': () => { if (currentScreen === 'GAME') changeDirection('LEFT'); },
    'key-6': () => { if (currentScreen === 'GAME') changeDirection('RIGHT'); },
    'key-5': () => { if (currentScreen === 'GAME') togglePause(); else selectMenuOption(); },
    
    // Soft Left / Scroll button (acting as select / ok)
    'key-soft-left': () => { if (currentScreen !== 'GAME') selectMenuOption(); },
    
    // Soft Right button (acting as back / menu exit)
    'key-soft-right': () => { goBack(); },
    
    // Scroll key clicks
    'key-scroll': (e) => {
        // Detect click on top half or bottom half of the scroll button
        const rect = e.currentTarget.getBoundingClientRect();
        const y = e.clientY - rect.top;
        if (y < rect.height / 2) {
            // Clicked top half
            if (currentScreen === 'GAME') changeDirection('UP'); else navigateMenu('UP');
        } else {
            // Clicked bottom half
            if (currentScreen === 'GAME') changeDirection('DOWN'); else navigateMenu('DOWN');
        }
    }
};

Object.keys(keyMappings).forEach(id => {
    const element = document.getElementById(id);
    if (element) {
        element.addEventListener('click', (e) => {
            audio.init();
            keyMappings[id](e);
        });
    }
});

// High score reset handler
resetHighscoreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.playTick();
    highscore = 0;
    localStorage.setItem('nokia_snake_highscore', '0');
    highscoreDisplayVal.textContent = '0000';
});

// Setup Settings Panel Themes & Casing Color options
const themeBtns = document.querySelectorAll('.theme-btn');
themeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        themeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Remove existing theme classes and add selected
        lcdDisplay.className = 'lcd-screen ' + btn.getAttribute('data-theme');
        audio.playTick();
    });
});

const colorBtns = document.querySelectorAll('.color-btn');
const phoneCase = document.querySelector('.nokia-3310');
colorBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        colorBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Remove existing cover color classes and add selected
        phoneCase.className = 'nokia-3310 ' + btn.getAttribute('data-color');
        audio.playTick();
    });
});

// Kickoff
startBootSequence();
