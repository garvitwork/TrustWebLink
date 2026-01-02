const API_URL = 'https://trustworthiness-scoring-web-app-api.onrender.com';

let currentModelId = null;

// Test API connection on page load
async function testAPIConnection() {
    try {
        const response = await fetch(`${API_URL}/health`, { mode: 'cors' });
        if (response.ok) {
            console.log('✓ API connection successful');
            return true;
        }
    } catch (error) {
        console.error('⚠ API connection failed:', error);
        showGlobalWarning();
        return false;
    }
}

function showGlobalWarning() {
    const warning = document.createElement('div');
    warning.className = 'global-warning';
    warning.innerHTML = `
        <strong>⚠ Connection Issue</strong><br>
        Cannot connect to API server. Please check:
        <ul>
            <li>API URL: ${API_URL}</li>
            <li>Server may be starting up (Render free tier takes ~1 min)</li>
            <li>CORS settings may need adjustment</li>
        </ul>
    `;
    document.querySelector('.container').insertBefore(warning, document.querySelector('.container').firstChild);
}

// Upload model and data files
async function uploadFiles() {
    const modelFile = document.getElementById('modelFile').files[0];
    const dataFile = document.getElementById('dataFile').files[0];
    const statusDiv = document.getElementById('uploadStatus');

    if (!modelFile || !dataFile) {
        showStatus('Please select both model and data files', 'error');
        return;
    }

    const formData = new FormData();
    formData.append('model_file', modelFile);
    formData.append('data_file', dataFile);

    // Show detailed upload progress
    statusDiv.innerHTML = `
        <div class="progress-container">
            <div class="progress-step active">
                <div class="spinner-small"></div>
                <span>Uploading files to server...</span>
            </div>
        </div>
    `;
    statusDiv.className = 'status-message info';

    try {
        const response = await fetch(`${API_URL}/upload`, {
            method: 'POST',
            body: formData,
            mode: 'cors'
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server returned ${response.status}: ${errorText}`);
        }

        const result = await response.json();

        currentModelId = result.model_id;
        
        // Show success with details
        statusDiv.innerHTML = `
            <div class="progress-container">
                <div class="progress-step completed">
                    <span class="checkmark">✓</span>
                    <span>Upload completed!</span>
                </div>
            </div>
            <div class="model-info">
                <p><strong>Model ID:</strong> ${result.model_id}</p>
                <p><strong>Format:</strong> ${result.supported_format}</p>
                <p><strong>Data Samples:</strong> ${result.data_samples}</p>
                <p><strong>Features:</strong> ${result.features.join(', ')}</p>
            </div>
        `;
        statusDiv.className = 'status-message success';

        // Show next step indicator
        statusDiv.innerHTML += `
            <div class="progress-container" style="margin-top: 15px;">
                <div class="progress-step active">
                    <div class="spinner-small"></div>
                    <span>Starting prediction analysis...</span>
                </div>
            </div>
        `;

        // Automatically run predictions
        setTimeout(() => makePredictions(result.model_id), 1500);
        
    } catch (error) {
        console.error('Upload error:', error);
        statusDiv.innerHTML = `
            <div class="error-details">
                <p><strong>Upload Failed</strong></p>
                <p>${error.message}</p>
                <p style="margin-top: 10px; font-size: 0.9rem;">
                    <strong>Troubleshooting:</strong><br>
                    • Check if the API server is running<br>
                    • Verify file formats (.pkl/.pt/.h5 for model, .csv for data)<br>
                    • Check browser console for CORS errors
                </p>
            </div>
        `;
        statusDiv.className = 'status-message error';
    }
}

// Make predictions on all data
async function makePredictions(modelId) {
    const resultsSection = document.getElementById('resultsSection');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const resultsDiv = document.getElementById('results');
    const statusDiv = document.getElementById('uploadStatus');

    resultsSection.classList.remove('hidden');
    loadingSpinner.classList.remove('hidden');
    resultsDiv.classList.add('hidden');

    // Show detailed processing steps
    loadingSpinner.innerHTML = `
        <div class="processing-steps">
            <div class="process-step active">
                <div class="spinner"></div>
                <h3>Step 1: Loading Model</h3>
                <p>Retrieving your trained model from storage...</p>
            </div>
        </div>
    `;

    try {
        // Simulate processing steps for better UX
        setTimeout(() => {
            loadingSpinner.innerHTML = `
                <div class="processing-steps">
                    <div class="process-step completed">
                        <span class="checkmark-large">✓</span>
                        <h3>Step 1: Model Loaded</h3>
                    </div>
                    <div class="process-step active">
                        <div class="spinner"></div>
                        <h3>Step 2: Processing Data</h3>
                        <p>Running predictions on all data samples...</p>
                        <p class="detail">This may take a moment for large datasets</p>
                    </div>
                </div>
            `;
        }, 1000);

        setTimeout(() => {
            loadingSpinner.innerHTML = `
                <div class="processing-steps">
                    <div class="process-step completed">
                        <span class="checkmark-large">✓</span>
                        <h3>Step 1: Model Loaded</h3>
                    </div>
                    <div class="process-step completed">
                        <span class="checkmark-large">✓</span>
                        <h3>Step 2: Predictions Complete</h3>
                    </div>
                    <div class="process-step active">
                        <div class="spinner"></div>
                        <h3>Step 3: Calculating Trust Scores</h3>
                        <p>Computing 5 trust metrics for reliability analysis...</p>
                        <ul style="text-align: left; margin-top: 10px; font-size: 0.9rem;">
                            <li>✓ Confidence Consistency</li>
                            <li>✓ Data Familiarity</li>
                            <li>✓ Agreement Score</li>
                            <li>✓ Explanation Stability</li>
                            <li>✓ Historical Error Rate</li>
                        </ul>
                    </div>
                </div>
            `;
        }, 2000);

        const response = await fetch(`${API_URL}/predict`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model_id: modelId
            }),
            mode: 'cors'
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server returned ${response.status}: ${errorText}`);
        }

        const result = await response.json();

        // Show completion before displaying results
        loadingSpinner.innerHTML = `
            <div class="processing-steps">
                <div class="process-step completed">
                    <span class="checkmark-large">✓</span>
                    <h3>Analysis Complete!</h3>
                    <p>Preparing your trust score results...</p>
                </div>
            </div>
        `;

        // Wait a moment then display results
        setTimeout(() => {
            displayResults(result);
            loadingSpinner.classList.add('hidden');
        }, 1000);

    } catch (error) {
        console.error('Prediction error:', error);
        loadingSpinner.innerHTML = `
            <div class="error-details">
                <p><strong>Prediction Failed</strong></p>
                <p>${error.message}</p>
                <p style="margin-top: 10px; font-size: 0.9rem;">
                    <strong>Possible causes:</strong><br>
                    • Model not found (check model_id)<br>
                    • Data format mismatch<br>
                    • Server processing error
                </p>
                <button onclick="loadModels()" class="btn-small" style="margin-top: 15px;">
                    View Available Models
                </button>
            </div>
        `;
    }
}

// Display prediction results
function displayResults(result) {
    const resultsDiv = document.getElementById('results');
    resultsDiv.classList.remove('hidden');

    // Average score with color coding
    const avgScore = result.avg_trust_score;
    const scoreCircle = document.querySelector('.score-circle');
    document.getElementById('avgScore').textContent = avgScore.toFixed(1);
    
    if (avgScore >= 80) {
        scoreCircle.className = 'score-circle high';
    } else if (avgScore >= 50) {
        scoreCircle.className = 'score-circle medium';
    } else {
        scoreCircle.className = 'score-circle low';
    }

    // Explanation
    document.getElementById('trustExplanation').textContent = result.explanation;

    // Metrics
    document.getElementById('totalPredictions').textContent = result.total_predictions;
    document.getElementById('minScore').textContent = result.min_trust_score.toFixed(1);
    document.getElementById('maxScore').textContent = result.max_trust_score.toFixed(1);

    // Breakdown
    const breakdownDiv = document.getElementById('breakdownDetails');
    breakdownDiv.innerHTML = '';
    for (const [metric, value] of Object.entries(result.trust_breakdown)) {
        const metricBar = document.createElement('div');
        metricBar.className = 'metric-bar';
        metricBar.innerHTML = `
            <div class="metric-label">${formatMetricName(metric)}</div>
            <div class="bar-container">
                <div class="bar-fill" style="width: ${value}%"></div>
                <span class="bar-value">${value.toFixed(1)}</span>
            </div>
        `;
        breakdownDiv.appendChild(metricBar);
    }

    // Sample predictions
    if (result.sample_predictions && result.sample_predictions.length > 0) {
        const samplesDiv = document.getElementById('samplePredictions');
        samplesDiv.innerHTML = '<ul>' + 
            result.sample_predictions.map((pred, idx) => 
                `<li>Prediction ${idx + 1}: ${JSON.stringify(pred)}</li>`
            ).join('') + 
            '</ul>';
    }
}

// Load and display models list
async function loadModels() {
    const modelsDiv = document.getElementById('modelsList');
    modelsDiv.classList.remove('hidden-initially');
    modelsDiv.innerHTML = '<p>Checking server...</p>';

    try {
        const response = await fetch(`${API_URL}/models`, { mode: 'cors' });
        const result = await response.json();

        if (response.ok && result.models.length > 0) {
            modelsDiv.innerHTML = `
                <div class="models-info">
                    <p>Found ${result.models.length} model(s) on server</p>
                </div>
                <div class="models-table">
                    ${result.models.map(model => `
                        <div class="model-row">
                            <div>
                                <strong>${model.model_id}</strong>
                                <p>${model.model_format} | ${model.data_samples} samples</p>
                                <p class="timestamp">${new Date(model.upload_timestamp).toLocaleString()}</p>
                            </div>
                            <button onclick="makePredictions('${model.model_id}')" class="btn-small">
                                Analyze
                            </button>
                        </div>
                    `).join('')}
                </div>
            `;
        } else {
            modelsDiv.innerHTML = '<p class="empty-state">✓ Server is clean. No previous models found.<br><br>Upload your first model above to begin!</p>';
        }
    } catch (error) {
        modelsDiv.innerHTML = `<p class="empty-state">Could not check server. Upload a new model above to start fresh.</p>`;
    }
}

// Helper functions
function showStatus(message, type) {
    const statusDiv = document.getElementById('uploadStatus');
    statusDiv.className = `status-message ${type}`;
    statusDiv.textContent = message;
}

function formatMetricName(name) {
    return name.split('_').map(word => 
        word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
}

// Load models on page load
window.addEventListener('DOMContentLoaded', () => {
    testAPIConnection();
    // Don't auto-load models - let user check manually
});