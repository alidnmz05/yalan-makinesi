const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const statusText = document.getElementById('status-text');
const stressBar = document.getElementById('stress-bar');
const pulseVal = document.getElementById('pulse-val');
const resultScreen = document.getElementById('result-screen');
const resultPercent = document.getElementById('result-percent');
const scanLine = document.querySelector('.scan-line');
const scanSound = document.getElementById('scanSound');
const resultSound = document.getElementById('resultSound');

let audioCtx;
let analyser;
let bufferLength;
let dataArray;
let animationId;
let isRecording = false;

// Visualizer Setup
const canvas = document.getElementById('waveform');
const canvasCtx = canvas.getContext('2d');

function draw() {
    if (!isRecording) return;
    animationId = requestAnimationFrame(draw);
    analyser.getByteTimeDomainData(dataArray);

    canvasCtx.fillStyle = 'rgb(0, 0, 0)';
    canvasCtx.fillRect(0, 0, canvas.width, canvas.height);

    canvasCtx.lineWidth = 2;
    canvasCtx.strokeStyle = isRecording ? '#00ff41' : '#333';
    canvasCtx.beginPath();

    let sliceWidth = canvas.width * 1.0 / bufferLength;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
        let v = dataArray[i] / 128.0;
        let y = v * canvas.height / 2;

        if (i === 0) {
            canvasCtx.moveTo(x, y);
        } else {
            canvasCtx.lineTo(x, y);
        }

        x += sliceWidth;
    }

    canvasCtx.lineTo(canvas.width, canvas.height / 2);
    canvasCtx.stroke();
}

// Synthetic Sound Generator
const playTone = (freq, type, duration) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
};

async function startRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        const source = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 2048;
        bufferLength = analyser.frequencyBinCount;
        dataArray = new Uint8Array(bufferLength);

        source.connect(analyser);
        
        isRecording = true;
        draw();
        
        // UI Updates
        statusText.innerText = "DİNLENİYOR...";
        scanLine.style.display = 'block';
        startBtn.classList.add('hidden');
        
        // Try to play scan sound
        scanSound.play().catch(() => {
            const interval = setInterval(() => {
                if(!isRecording) clearInterval(interval);
                else playTone(440, 'sine', 0.1);
            }, 500);
        });

        // Sync Stress and BPM with Volume level
        const syncData = () => {
            if(!isRecording) return;
            
            const frequencyData = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(frequencyData);
            
            // Calculate average volume
            let sum = 0;
            for(let i = 0; i < frequencyData.length; i++) {
                sum += frequencyData[i];
            }
            let averageVolume = sum / frequencyData.length;
            
            // Map volume to BPM (60 - 160 range)
            let bpm = Math.floor(60 + (averageVolume * 1.5));
            bpm = Math.min(Math.max(bpm, 70), 180); // Keep it realistic
            pulseVal.innerText = bpm + ' BPM';
            
            // Map volume to Stress Bar (base 20% + audio impact)
            let stress = 20 + (averageVolume * 0.8);
            stressBar.style.width = Math.min(stress, 100) + '%';

            animationId = requestAnimationFrame(syncData);
        };
        syncData();

        // Sonuç ekranına geçiş ses bitince olsun (Eğer ses dosyası varsa)
        // Ya da manuel olarak 5-10 saniye arası bir sürede sonuç verelim.
        // Ama ses dosyasını "kapanış" olarak kullanmak istediği için 
        // önce sesi oynatıp sonra ekranı açabiliriz.
        
        setTimeout(() => {
            isRecording = false;
            showResult();
        }, 5000); // 5 saniye dinleme

    } catch (err) {
        console.error('Error accessing microphone:', err);
        alert('Mikrofon erişimi reddedildi. Lütfen izin verin.');
    }
}

function showResult() {
    isRecording = false;
    cancelAnimationFrame(animationId);
    scanSound.pause();
    scanSound.currentTime = 0;
    
    statusText.innerText = "ANALİZ TAMAMLANDI";
    scanLine.style.display = 'none';
    
    // Play result sound with maximum volume
    resultSound.volume = 1.0; 
    resultSound.play().catch(e => {
        console.log("Ses çalınamadı (tarayıcı kısıtlaması):", e);
        // Fallback synth alert
        playTone(150, 'sawtooth', 1);
        setTimeout(() => playTone(100, 'sawtooth', 1), 200);
    });

    // Show result screen
    resultScreen.classList.add('active');
    
    // Count up to 100% Lie
    let count = 0;
    const resultLabel = document.getElementById('result-label');
    resultLabel.innerText = "YALAN TESPİT EDİLDİ";
    
    const countInterval = setInterval(() => {
        if (count >= 100) {
            clearInterval(countInterval);
            resultPercent.innerText = "%100";
            resultPercent.style.color = "#ff003c";
            pulseVal.innerText = '145 BPM';
            stressBar.style.width = '100%';
            stressBar.style.backgroundColor = '#ff003c';
            resetBtn.classList.remove('hidden');
        } else {
            count += 2;
            resultPercent.innerText = "%" + count;
        }
    }, 20);
}

function reset() {
    resultScreen.classList.remove('active');
    resetBtn.classList.add('hidden');
    startBtn.classList.remove('hidden');
    statusText.innerText = "BEKLEMEDE...";
    stressBar.style.width = '20%';
    stressBar.style.backgroundColor = '#00ff41';
    pulseVal.innerText = '72 BPM';
    
    // Clear canvas
    canvasCtx.fillStyle = 'rgb(0, 0, 0)';
    canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
}

startBtn.addEventListener('click', () => {
    // Resume audio context if it was suspended
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    startRecording();
});

resetBtn.addEventListener('click', reset);

// Initial canvas size
canvas.width = canvas.offsetWidth;
canvas.height = canvas.offsetHeight;
window.addEventListener('resize', () => {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
});
