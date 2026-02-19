const API_URL = 'https://trustworthiness-scoring-web-app-api.onrender.com';

let pollInterval = null;

// ── Server health check ────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
    const statusEl = document.getElementById('serverStatus');
    try {
        const res = await fetch(`${API_URL}/health`, { cache: 'no-cache' });
        if (res.ok) {
            statusEl.textContent = 'API Online';
        } else {
            statusEl.textContent = 'API Unreachable';
        }
    } catch {
        statusEl.textContent = 'Server Sleeping — Wake it first';
    }
});

async function wakeUpServer() {
    const btn = document.getElementById('wakeBtn');
    const statusEl = document.getElementById('serverStatus');
    btn.disabled = true;
    btn.textContent = '⏳ Waking...';
    statusEl.textContent = 'Waking server (30–60s)…';

    try {
        const res = await fetch(`${API_URL}/health`, { cache: 'no-cache' });
        if (res.ok) {
            statusEl.textContent = 'API Online';
            showAlert('Server is awake and ready!', 'success');
        }
    } catch {
        statusEl.textContent = 'Wake failed — try again';
        showAlert('Wake-up failed. Try uploading anyway — it may still respond.', 'error');
    } finally {
        btn.textContent = '⚡ Wake Server';
        btn.disabled = false;
    }
}

// ── Drag & Drop ────────────────────────────────────────────────────
function handleDragOver(e, zoneId) {
    e.preventDefault();
    document.getElementById(zoneId).classList.add('drag-over');
}
function handleDragLeave(zoneId) {
    document.getElementById(zoneId).classList.remove('drag-over');
}
function handleDrop(e, type) {
    e.preventDefault();
    const zoneId = type === 'model' ? 'modelDrop' : 'dataDrop';
    document.getElementById(zoneId).classList.remove('drag-over');

    const file = e.dataTransfer.files[0];
    if (!file) return;

    const inputId = type === 'model' ? 'modelFile' : 'dataFile';
    const dt = new DataTransfer();
    dt.items.add(file);
    document.getElementById(inputId).files = dt.files;
    applyFileSelected(type, file.name);
}

function handleFileSelect(type) {
    const input = document.getElementById(type === 'model' ? 'modelFile' : 'dataFile');
    if (input.files.length > 0) applyFileSelected(type, input.files[0].name);
}

function applyFileSelected(type, filename) {
    const zoneId  = type === 'model' ? 'modelDrop'  : 'dataDrop';
    const labelId = type === 'model' ? 'modelLabel' : 'dataLabel';
    const checkId = type === 'model' ? 'modelCheck' : 'dataCheck';

    const zone  = document.getElementById(zoneId);
    const label = document.getElementById(labelId);
    const check = document.getElementById(checkId);

    zone.classList.add('has-file');
    label.innerHTML = `<strong>${truncate(filename, 22)}</strong><span>Ready to upload</span>`;
    check.classList.remove('hidden');

    checkUploadReady();
}

function checkUploadReady() {
    const model = document.getElementById('modelFile').files[0];
    const data  = document.getElementById('dataFile').files[0];
    document.getElementById('uploadBtn').disabled = !(model && data);
}

function truncate(str, n) {
    return str.length > n ? str.slice(0, n - 1) + '…' : str;
}

// ── Upload ─────────────────────────────────────────────────────────
async function uploadFiles() {
    const modelFile = document.getElementById('modelFile').files[0];
    const dataFile  = document.getElementById('dataFile').files[0];
    if (!modelFile || !dataFile) return;

    const uploadBtn = document.getElementById('uploadBtn');
    uploadBtn.disabled = true;
    uploadBtn.innerHTML = `<div class="spinner-ring" style="width:16px;height:16px;border-width:2px;border-color:rgba(0,0,0,0.2);border-top-color:#0a0d12"></div> Uploading…`;

    showAlert('Uploading to server…', 'info');

    const formData = new FormData();
    formData.append('model_file', modelFile);
    formData.append('data_file', dataFile);

    try {
        const res = await fetch(`${API_URL}/upload`, { method: 'POST', body: formData });

        if (!res.ok) {
            const err = await res.json().catch(() => ({ detail: res.statusText }));
            throw new Error(err.detail || 'Upload failed');
        }

        const result = await res.json();

        const featuresStr = Array.isArray(result.features)
            ? result.features.join(', ')
            : result.features || 'N/A';

        showAlert(`
            <div><strong>Upload successful</strong></div>
            <div class="model-details">
                <p><strong>Model ID</strong><br>${result.model_id}</p>
                <p><strong>Format</strong><br>${result.supported_format}</p>
                <p><strong>Samples</strong><br>${result.data_samples}</p>
                <p><strong>Features</strong><br>${featuresStr}</p>
            </div>`, 'success');

        uploadBtn.innerHTML = '✓ Uploaded — Analyzing…';

        setTimeout(() => startPrediction(result.model_id), 1200);

    } catch (err) {
        showAlert(`Upload failed: ${err.message}`, 'error');
        uploadBtn.disabled = false;
        uploadBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 16 12 12 8 16"></polyline><line x1="12" y1="12" x2="12" y2="21"></line><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"></path></svg> Upload & Analyze`;
    }
}

// ── Prediction ─────────────────────────────────────────────────────
async function startPrediction(modelId) {
    const section = document.getElementById('resultsSection');
    section.classList.remove('hidden');
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });

    setPipelineStep(1);

    try {
        const res = await fetch(`${API_URL}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model_id: modelId, batch_size: 100 })
        });

        if (!res.ok) throw new Error('Prediction request failed');
        const result = await res.json();

        setPipelineStep(2);
        if (result.job_id) {
            pollJobStatus(result.job_id);
        } else if (result.avg_trust_score !== undefined) {
            // Synchronous response
            setPipelineStep(3);
            setTimeout(() => displayResults(result), 600);
        }

    } catch (err) {
        document.getElementById('loadingContainer').innerHTML = `
            <div class="alert alert-error">
                <span class="alert-icon">⚠</span>
                <div>Prediction failed: ${err.message}</div>
            </div>`;
    }
}

async function pollJobStatus(jobId) {
    const progressInfo = document.getElementById('progressInfo');
    progressInfo.style.display = 'block';
    if (pollInterval) clearInterval(pollInterval);

    pollInterval = setInterval(async () => {
        try {
            const res  = await fetch(`${API_URL}/job/${jobId}`);
            if (!res.ok) throw new Error('Status fetch failed');
            const job  = await res.json();

            const progress = job.progress || 0;
            document.getElementById('progressFill').style.width = `${progress}%`;
            document.getElementById('progressPercent').textContent = `${Math.round(progress)}%`;

            if (job.processed_predictions && job.total_predictions) {
                document.getElementById('progressText').textContent =
                    `Processing ${job.processed_predictions} / ${job.total_predictions}`;
            }

            if (job.status === 'completed') {
                clearInterval(pollInterval);
                setPipelineStep(3);
                setTimeout(() => displayResults(job), 500);
            } else if (job.status === 'failed') {
                clearInterval(pollInterval);
                document.getElementById('loadingContainer').innerHTML = `
                    <div class="alert alert-error">
                        <span class="alert-icon">✗</span>
                        <div>Job failed: ${job.error || 'Unknown error'}</div>
                    </div>`;
            }
        } catch (e) { console.warn('Poll error:', e); }
    }, 2000);
}

// ── Pipeline Steps ─────────────────────────────────────────────────
function setPipelineStep(step) {
    for (let i = 1; i <= 3; i++) {
        const el = document.getElementById(`pStep${i}`);
        if (!el) continue;
        el.classList.remove('inactive', 'done');
        const icon = el.querySelector('.ps-icon');

        if (i < step) {
            el.classList.add('done');
            icon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
        } else if (i === step) {
            icon.innerHTML = `<div class="spinner-ring"></div>`;
        } else {
            el.classList.add('inactive');
            icon.innerHTML = `<span class="ps-num">0${i}</span>`;
        }
    }
}

// ── Display Results ────────────────────────────────────────────────
function displayResults(job) {
    document.getElementById('loadingContainer').classList.add('hidden');
    const container = document.getElementById('resultsContainer');
    container.classList.remove('hidden');

    const avg = job.avg_trust_score ?? 0;

    // Gauge
    animateGauge(avg);

    // Verdict
    const verdictBadge = document.getElementById('verdictBadge');
    const gaugeFill    = document.getElementById('gaugeFill');
    if (avg >= 80) {
        verdictBadge.textContent = 'HIGH TRUST';
        verdictBadge.className   = 'verdict-badge';
        gaugeFill.classList.remove('amber','red');
    } else if (avg >= 50) {
        verdictBadge.textContent = 'MEDIUM TRUST';
        verdictBadge.className   = 'verdict-badge amber';
        gaugeFill.classList.add('amber');
    } else {
        verdictBadge.textContent = 'LOW TRUST';
        verdictBadge.className   = 'verdict-badge red';
        gaugeFill.classList.add('red');
    }

    document.getElementById('trustExplanation').textContent = job.explanation || '';
    document.getElementById('totalPredictions').textContent = job.total_predictions ?? '—';
    document.getElementById('minScore').textContent = job.min_trust_score != null ? job.min_trust_score.toFixed(1) : '—';
    document.getElementById('maxScore').textContent = job.max_trust_score != null ? job.max_trust_score.toFixed(1) : '—';

    // Breakdown bars
    const breakdownDiv = document.getElementById('metricsBreakdown');
    breakdownDiv.innerHTML = '';

    const breakdown = job.trust_breakdown || {};
    Object.entries(breakdown).forEach(([metric, value]) => {
        const colorClass = value >= 80 ? '' : value >= 50 ? 'amber' : 'red';
        const item = document.createElement('div');
        item.className = 'metric-item';
        item.innerHTML = `
            <div class="metric-header">
                <span class="metric-name">${formatMetricName(metric)}</span>
                <span class="metric-val mono">${value.toFixed(1)}</span>
            </div>
            <div class="metric-bar-track">
                <div class="metric-bar-fill ${colorClass}" data-target="${value}"></div>
            </div>`;
        breakdownDiv.appendChild(item);
    });

    // Animate bars after DOM insertion
    requestAnimationFrame(() => {
        document.querySelectorAll('.metric-bar-fill').forEach(el => {
            el.style.width = el.dataset.target + '%';
        });
    });
}

// ── Gauge Animation ────────────────────────────────────────────────
function animateGauge(score) {
    const fill   = document.getElementById('gaugeFill');
    const numEl  = document.getElementById('avgScore');
    const arcLen = 283; // half-circle arc length for r=90

    // Clamp 0–100
    const pct    = Math.max(0, Math.min(100, score)) / 100;
    const offset = arcLen - pct * arcLen;

    numEl.textContent = '0';

    // Animate number counter
    const duration = 1200;
    const start    = performance.now();
    function tick(now) {
        const t = Math.min((now - start) / duration, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        numEl.textContent = Math.round(score * ease).toFixed(1);
        if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    // SVG arc
    requestAnimationFrame(() => {
        fill.style.strokeDashoffset = offset;
    });
}

// ── Helpers ────────────────────────────────────────────────────────
function showAlert(html, type) {
    const icons = { success: '✓', error: '✗', info: 'ℹ' };
    document.getElementById('uploadStatus').innerHTML = `
        <div class="alert alert-${type}">
            <span class="alert-icon">${icons[type] || 'ℹ'}</span>
            <div>${html}</div>
        </div>`;
}

function formatMetricName(name) {
    return name.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}