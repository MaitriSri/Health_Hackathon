// MindMate - Mental Wellness App JavaScript
// All functionality for mood tracking, journaling, breathing exercises, and insights

// ==================== STATE MANAGEMENT ====================
let selectedMood = null;
let breathingMode = 'box';
let breathingInterval = null;
let breathingPaused = false;
let breathingStep = 0;
let breathingTimers = [];
let breathingStepState = null;
let panicState = null;
let currentChart = null;
let activeChartType = 'stress';

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', () => {
    updateAllSliders();
    loadInsights();
});

// ==================== NAVIGATION ====================
function scrollToSection(id) {
    document.getElementById(id).scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center' 
    });
}

// ==================== MOOD SELECTION ====================
function selectMood(mood) {
    selectedMood = mood;
    document.querySelectorAll('.mood-option').forEach(el => el.classList.remove('selected'));
    document.querySelector(`[data-mood="${mood}"]`).classList.add('selected');
}

// ==================== SLIDER MANAGEMENT ====================
function updateSlider(id) {
    const slider = document.getElementById(id);
    const value = slider.value;
    document.getElementById(`${id}-value`).textContent = `${value}/5`;
    const fill = document.getElementById(`${id}-fill`);
    fill.style.width = `${(value - 1) * 25}%`;
}

function updateAllSliders() {
    ['stress', 'sleep', 'energy', 'focus'].forEach(id => updateSlider(id));
}

// ==================== TOAST NOTIFICATIONS ====================
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// ==================== CHECK-IN FUNCTIONALITY ====================
function saveCheckin() {
    if (!selectedMood) {
        alert('Please select your mood first!');
        return;
    }

    const entry = {
        date: new Date().toISOString().split('T')[0],
        timestamp: new Date().toISOString(),
        mood: selectedMood,
        stress: parseInt(document.getElementById('stress').value),
        sleep: parseInt(document.getElementById('sleep').value),
        energy: parseInt(document.getElementById('energy').value),
        focus: parseInt(document.getElementById('focus').value),
        overwhelmed: document.getElementById('overwhelmed').checked,
        oneWord: document.getElementById('oneword').value
    };

    let entries = JSON.parse(localStorage.getItem('mindmate_checkins') || '[]');
    entries.push(entry);
    localStorage.setItem('mindmate_checkins', JSON.stringify(entries));

    showToast('Saved locally ✔️');
    loadInsights();
}

// ==================== JOURNAL FUNCTIONALITY ====================
function saveJournal() {
    const drained = document.getElementById('drained').value;
    const better = document.getElementById('better').value;

    if (!drained && !better) {
        alert('Please write something in your journal!');
        return;
    }

    const entry = {
        timestamp: new Date().toISOString(),
        date: new Date().toISOString().split('T')[0],
        drained: drained,
        better: better
    };

    let journals = JSON.parse(localStorage.getItem('mindmate_journals') || '[]');
    journals.push(entry);
    localStorage.setItem('mindmate_journals', JSON.stringify(journals));

    document.getElementById('drained').value = '';
    document.getElementById('better').value = '';
    showToast('Journal saved ✔️');
}

// ==================== BREATHING EXERCISES ====================
function setBreathingMode(mode) {
    breathingMode = mode;
    resetBreathing();
    document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');

    if (mode === 'panic') {
        document.getElementById('panicProgress').style.display = 'block';
    } else {
        document.getElementById('panicProgress').style.display = 'none';
    }
}

function startBreathing() {
    if (breathingInterval) return;
    breathingPaused = false;
    breathingInterval = setInterval(() => {}, 1000000);

    if (breathingMode === 'panic' && panicState) {
        resumePanicReset();
        return;
    }

    if (breathingStepState) {
        resumeBreathingSequence();
        return;
    }

    breathingStep = 0;
    runBreathingCycle();
}

function pauseBreathing() {
    breathingPaused = true;
    if (breathingInterval) {
        clearInterval(breathingInterval);
        breathingInterval = null;
    }
    clearBreathingTimers();

    if (breathingStepState && breathingStepState.endAt) {
        breathingStepState.remaining = Math.max(0, breathingStepState.endAt - Date.now());
    }

    if (panicState && panicState.phaseEndAt) {
        panicState.phaseRemaining = Math.max(0, panicState.phaseEndAt - Date.now());
    }
}

function resetBreathing() {
    breathingPaused = false;
    breathingStep = 0;
    if (breathingInterval) {
        clearInterval(breathingInterval);
        breathingInterval = null;
    }
    clearBreathingTimers();
    breathingStepState = null;
    panicState = null;
    document.getElementById('breathingCircle').className = 'breathing-circle';
    document.getElementById('breathingText').textContent = 'Ready';
    document.getElementById('panicProgressFill').style.width = '0%';
}

function runBreathingCycle() {
    const circle = document.getElementById('breathingCircle');
    const text = document.getElementById('breathingText');

    if (breathingMode === 'box') {
        startBoxBreathing(circle, text);
    } else if (breathingMode === '478') {
        start478Breathing(circle, text);
    } else if (breathingMode === 'panic') {
        startPanicReset(circle, text);
    }
}

function clearBreathingTimers() {
    breathingTimers.forEach(id => {
        clearTimeout(id);
        clearInterval(id);
    });
    breathingTimers = [];
}

function startBoxBreathing(circle, text) {
    const steps = [
        { duration: 6000, text: 'Inhale', class: 'inhale' },
        { duration: 6000, text: 'Hold', class: 'inhale' },
        { duration: 6000, text: 'Exhale', class: 'exhale' },
        { duration: 6000, text: 'Hold', class: 'exhale' }
    ];
    startBreathingSequence(steps, circle, text);
}

function start478Breathing(circle, text) {
    const steps = [
        { duration: 4000, text: 'Inhale', class: 'inhale' },
        { duration: 7000, text: 'Hold', class: 'inhale' },
        { duration: 8000, text: 'Exhale', class: 'exhale' }
    ];
    startBreathingSequence(steps, circle, text);
}

function startBreathingSequence(steps, circle, text) {
    breathingStepState = { steps, index: 0, remaining: steps[0].duration, endAt: null };
    runBreathingStep(steps, circle, text, 0, steps[0].duration);
}

function runBreathingStep(steps, circle, text, index, duration) {
    const step = steps[index];
    text.textContent = step.text;
    circle.className = `breathing-circle ${step.class}`;

    breathingStepState = {
        steps,
        index,
        remaining: duration,
        endAt: Date.now() + duration
    };

    const timeoutId = setTimeout(() => {
        if (breathingPaused) return;
        const nextIndex = (index + 1) % steps.length;
        runBreathingStep(steps, circle, text, nextIndex, steps[nextIndex].duration);
    }, duration);

    breathingTimers.push(timeoutId);
}

function resumeBreathingSequence() {
    const circle = document.getElementById('breathingCircle');
    const text = document.getElementById('breathingText');
    const { steps, index, remaining } = breathingStepState;

    if (!steps || remaining <= 0) {
        breathingStepState = null;
        runBreathingCycle();
        return;
    }

    runBreathingStep(steps, circle, text, index, remaining);
}

function startPanicReset(circle, text) {
    const progressFill = document.getElementById('panicProgressFill');
    const totalDuration = 30000;
    const phaseDuration = 5000;

    panicState = {
        totalDuration,
        phaseDuration,
        elapsed: 0,
        phase: 'inhale',
        phaseRemaining: phaseDuration,
        phaseEndAt: null,
        lastTick: null
    };

    progressFill.style.width = '0%';
    runPanicPhase(circle, text, 'inhale', phaseDuration);
    startPanicProgress(circle, text, progressFill);
}

function runPanicPhase(circle, text, phase, duration) {
    if (breathingPaused || !panicState) return;
    panicState.phase = phase;
    panicState.phaseRemaining = duration;
    panicState.phaseEndAt = Date.now() + duration;

    if (phase === 'inhale') {
        text.textContent = 'Breathe\nIn';
        circle.className = 'breathing-circle inhale';
    } else {
        text.textContent = 'Breathe\nOut';
        circle.className = 'breathing-circle exhale';
    }

    const timeoutId = setTimeout(() => {
        if (breathingPaused || !panicState) return;
        const nextPhase = phase === 'inhale' ? 'exhale' : 'inhale';
        runPanicPhase(circle, text, nextPhase, panicState.phaseDuration);
    }, duration);

    breathingTimers.push(timeoutId);
}

function startPanicProgress(circle, text, progressFill) {
    if (!panicState) return;
    panicState.lastTick = Date.now();

    const intervalId = setInterval(() => {
        if (!panicState || breathingPaused) return;

        const now = Date.now();
        const delta = now - panicState.lastTick;
        panicState.elapsed += delta;
        panicState.lastTick = now;

        const progress = Math.min(1, panicState.elapsed / panicState.totalDuration);
        progressFill.style.width = `${progress * 100}%`;

        if (panicState.elapsed >= panicState.totalDuration) {
            clearBreathingTimers();
            text.textContent = 'Complete!';
            progressFill.style.width = '100%';
            const doneId = setTimeout(() => resetBreathing(), 2000);
            breathingTimers.push(doneId);
        }
    }, 200);

    breathingTimers.push(intervalId);
}

function resumePanicReset() {
    const circle = document.getElementById('breathingCircle');
    const text = document.getElementById('breathingText');
    const progressFill = document.getElementById('panicProgressFill');

    if (!panicState) {
        startPanicReset(circle, text);
        return;
    }

    if (panicState.elapsed >= panicState.totalDuration) {
        resetBreathing();
        return;
    }

    const phaseDuration = Math.max(500, panicState.phaseRemaining || panicState.phaseDuration);
    runPanicPhase(circle, text, panicState.phase, phaseDuration);
    startPanicProgress(circle, text, progressFill);
}

// ==================== INSIGHTS & CHARTS ====================
function toggleChart(type) {
    activeChartType = type;
    document.querySelectorAll('.chart-toggle').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    loadInsights();
}

function loadInsights() {
    const entries = JSON.parse(localStorage.getItem('mindmate_checkins') || '[]');

    updateSmartInsight(entries);
    updateTomorrowForecast(entries);
    updateStreak(entries);

    const last7Days = entries.slice(-7);
    const hasData = last7Days.length > 0;
    const labels = hasData
        ? last7Days.map(e => {
            const date = new Date(e.date);
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        })
        : [];

    const datasets = {
        stress: {
            label: 'Stress Level',
            data: last7Days.map(e => e.stress),
            borderColor: '#EF4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            tension: 0.4
        },
        sleep: {
            label: 'Sleep Quality',
            data: last7Days.map(e => e.sleep),
            borderColor: '#8B5CF6',
            backgroundColor: 'rgba(139, 92, 246, 0.1)',
            tension: 0.4
        },
        energy: {
            label: 'Energy Level',
            data: last7Days.map(e => e.energy),
            borderColor: '#10B981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            tension: 0.4
        }
    };

    if (currentChart) {
        currentChart.destroy();
    }

    const ctx = document.getElementById('insightsChart').getContext('2d');
    currentChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [datasets[activeChartType]]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    labels: {
                        font: {
                            family: 'Poppins',
                            size: 12
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 5,
                    ticks: {
                        stepSize: 1,
                        font: {
                            family: 'Poppins'
                        }
                    }
                },
                x: {
                    ticks: {
                        font: {
                            family: 'Poppins'
                        }
                    }
                }
            }
        }
    });

    document.getElementById('emptyState').style.display = hasData ? 'none' : 'flex';
}

function updateSmartInsight(entries) {
    const insightEl = document.getElementById('smartInsightText');
    const last7 = entries.slice(-7);

    if (last7.length === 0) {
        insightEl.textContent = 'Add a few check-ins to unlock your insight.';
        return;
    }

    const avg = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
    const avgStress = avg(last7.map(e => e.stress));
    const avgSleep = avg(last7.map(e => e.sleep));
    const avgEnergy = avg(last7.map(e => e.energy));

    if (avgSleep < 3 && avgStress > 3) {
        insightEl.textContent = 'Poor sleep appears to be increasing your stress.';
    } else if (avgEnergy < 3) {
        insightEl.textContent = 'Your energy has been low recently. Consider rest.';
    } else {
        insightEl.textContent = 'You are fairly balanced lately.';
    }
}

function updateTomorrowForecast(entries) {
    const forecastEl = document.getElementById('tomorrowForecastText');
    const last3 = entries.slice(-3).map(e => e.stress);

    if (last3.length < 3) {
        forecastEl.textContent = 'Add more check-ins to forecast tomorrow.';
        return;
    }

    const [a, b, c] = last3;
    if (a < b && b < c) {
        forecastEl.textContent = 'Tomorrow may feel stressful.';
    } else if (a > b && b > c) {
        forecastEl.textContent = 'Tomorrow looks lighter.';
    } else {
        forecastEl.textContent = 'Tomorrow looks steady.';
    }
}

function updateStreak(entries) {
    const streakEl = document.getElementById('streakText');
    if (entries.length === 0) {
        streakEl.textContent = '🔥 0 day streak';
        return;
    }

    const uniqueDates = Array.from(new Set(entries.map(e => e.date)));
    uniqueDates.sort((a, b) => new Date(a) - new Date(b));

    let streak = 1;
    for (let i = uniqueDates.length - 1; i > 0; i--) {
        const current = new Date(`${uniqueDates[i]}T00:00:00`);
        const previous = new Date(`${uniqueDates[i - 1]}T00:00:00`);
        const diffDays = Math.round((current - previous) / (1000 * 60 * 60 * 24));

        if (diffDays === 1) {
            streak++;
        } else {
            break;
        }
    }

    streakEl.textContent = `🔥 ${streak} day streak`;
}

// ==================== DATA MANAGEMENT ====================
function clearAllData() {
    if (confirm('Are you sure you want to clear all your data? This cannot be undone.')) {
        localStorage.removeItem('mindmate_checkins');
        localStorage.removeItem('mindmate_journals');
        showToast('All data cleared');
        loadInsights();
        location.reload();
    }
}

// ==================== CALM PARTICLE BACKGROUND ==================== 
(function initCalmParticles() {
    const canvas = document.getElementById('calmParticles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId = null;
    let isActive = true;

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const particles = [];
    const particleCount = 60;
    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let mouseActive = false;

    class Particle {
        constructor() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.radius = Math.random() * 2.5 + 1;
            this.opacity = Math.random() * 0.5 + 0.4;
            this.vx = (Math.random() - 0.5) * 0.4;
            this.vy = (Math.random() - 0.5) * 0.4;
            this.targetX = this.x;
            this.targetY = this.y;
            this.attractionForce = 0.008;
        }

        update() {
            // Gentle drift
            this.targetX += (Math.random() - 0.5) * 0.3;
            this.targetY += (Math.random() - 0.5) * 0.3;

            // Cursor interaction - soft attraction/repulsion
            if (mouseActive) {
                const dx = mouseX - this.x;
                const dy = mouseY - this.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                const maxDistance = 150;

                if (distance < maxDistance) {
                    const force = (maxDistance - distance) / maxDistance;
                    this.targetX -= (dx / distance) * force * 60;
                    this.targetY -= (dy / distance) * force * 60;
                }
            }

            // Smooth movement toward target
            this.vx += (this.targetX - this.x) * 0.02;
            this.vy += (this.targetY - this.y) * 0.02;
            this.vx *= 0.95;
            this.vy *= 0.95;
            this.x += this.vx;
            this.y += this.vy;

            // Soft wrap around edges with buffer zone
            const buffer = 40;
            if (this.x < -buffer) this.x = canvas.width + buffer;
            if (this.x > canvas.width + buffer) this.x = -buffer;
            if (this.y < -buffer) this.y = canvas.height + buffer;
            if (this.y > canvas.height + buffer) this.y = -buffer;
        }

        draw() {
            let opacity = this.opacity;
            
            // Fade out near edges
            const edgeFade = 30;
            if (this.x < edgeFade) opacity *= this.x / edgeFade;
            if (this.x > canvas.width - edgeFade) opacity *= (canvas.width - this.x) / edgeFade;
            if (this.y < edgeFade) opacity *= this.y / edgeFade;
            if (this.y > canvas.height - edgeFade) opacity *= (canvas.height - this.y) / edgeFade;

            opacity = Math.max(0, Math.min(1, opacity));

            ctx.fillStyle = `rgba(99, 102, 241, ${opacity})`;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Initialize particles
    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
    }

    function animate() {
        if (!isActive) {
            animationId = requestAnimationFrame(animate);
            return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        particles.forEach(particle => {
            particle.update();
            particle.draw();
        });

        animationId = requestAnimationFrame(animate);
    }

    // Mouse tracking
    document.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        mouseActive = true;
    });

    document.addEventListener('mouseleave', () => {
        mouseActive = false;
    });

    // Touch tracking
    document.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            mouseX = e.touches[0].clientX;
            mouseY = e.touches[0].clientY;
            mouseActive = true;
        }
    });

    document.addEventListener('touchend', () => {
        mouseActive = false;
    });

    // Pause when tab is inactive
    document.addEventListener('visibilitychange', () => {
        isActive = !document.hidden;
    });

    animate();
})();