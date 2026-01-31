// analyzer.js - Handles image analysis functionality for Fashionsta

document.addEventListener('DOMContentLoaded', function() {
    // Initialize analyzer functionality if on the right page
    initializeAnalyzer();
});

function initializeAnalyzer() {
    const analyzerSection = document.getElementById('analyzer');
    if (!analyzerSection) return;
    
    // Tab switching
    const uploadTab = document.getElementById('uploadTab');
    const webcamTab = document.getElementById('webcamTab');
    const uploadSection = document.getElementById('uploadSection');
    const webcamSection = document.getElementById('webcamSection');
    
    if (uploadTab && webcamTab && uploadSection && webcamSection) {
        uploadTab.addEventListener('click', () => {
            uploadTab.classList.add('tab-active', 'border-pink-500', 'text-pink-600');
            uploadTab.classList.remove('text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300');
            webcamTab.classList.remove('tab-active', 'border-pink-500', 'text-pink-600');
            webcamTab.classList.add('text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300');
            uploadSection.classList.remove('hidden');
            webcamSection.classList.add('hidden');
        });
        
        webcamTab.addEventListener('click', () => {
            webcamTab.classList.add('tab-active', 'border-pink-500', 'text-pink-600');
            webcamTab.classList.remove('text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300');
            uploadTab.classList.remove('tab-active', 'border-pink-500', 'text-pink-600');
            uploadTab.classList.add('text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300');
            uploadSection.classList.add('hidden');
            webcamSection.classList.remove('hidden');
        });
    }
    
    // File upload handling
    const fileInput = document.getElementById('fileInput');
    const dropzone = document.getElementById('dropzone');
    const selectFileBtn = document.getElementById('selectFileBtn');
    const imagePreview = document.getElementById('imagePreview');
    const preview = document.getElementById('preview');
    const analyzeBtn = document.getElementById('analyzeBtn');
    
    if (fileInput && dropzone && selectFileBtn) {
        // File selection button
        selectFileBtn.addEventListener('click', () => {
            fileInput.click();
        });
        
        // File input change
        fileInput.addEventListener('change', (e) => {
            handleFileSelect(e.target.files[0]);
        });
        
        // Drag and drop
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('border-pink-500');
        });
        
        dropzone.addEventListener('dragleave', () => {
            dropzone.classList.remove('border-pink-500');
        });
        
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.classList.remove('border-pink-500');
            if (e.dataTransfer.files.length) {
                handleFileSelect(e.dataTransfer.files[0]);
            }
        });
    }
    
    // Analyze button
    if (analyzeBtn) {
        analyzeBtn.addEventListener('click', analyzeImage);
    }
    
    // Reset button
    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) {
        resetBtn.addEventListener('click', resetAnalyzer);
    }
}

function handleFileSelect(file) {
    if (!file) return;
    
    const fileInput = document.getElementById('fileInput');
    const dropzone = document.getElementById('dropzone');
    const imagePreview = document.getElementById('imagePreview');
    const preview = document.getElementById('preview');
    const analyzeBtn = document.getElementById('analyzeBtn');
    
    // Check if file is an image
    if (!file.type.match('image.*')) {
        showFlashMessage('Please select an image file (JPEG, PNG).', 'error');
        return;
    }
    
    // Create a FileReader to read the image
    const reader = new FileReader();
    reader.onload = function(e) {
        preview.src = e.target.result;
        dropzone.classList.add('hidden');
        imagePreview.classList.remove('hidden');
        analyzeBtn.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
}

function resetAnalyzer() {
    const fileInput = document.getElementById('fileInput');
    const dropzone = document.getElementById('dropzone');
    const imagePreview = document.getElementById('imagePreview');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const resultsSection = document.getElementById('resultsSection');
    
    // Reset form elements
    if (fileInput) fileInput.value = '';
    
    // Show/hide appropriate sections
    if (dropzone) dropzone.classList.remove('hidden');
    if (imagePreview) imagePreview.classList.add('hidden');
    if (analyzeBtn) analyzeBtn.classList.add('hidden');
    if (resultsSection) resultsSection.classList.add('hidden');
}

function analyzeImage() {
    const fileInput = document.getElementById('fileInput');
    const loadingState = document.getElementById('loadingState');
    const resultsSection = document.getElementById('resultsSection');
    
    if (!fileInput.files.length) {
        showFlashMessage('Please select an image first.', 'error');
        return;
    }
    
    // Show loading state
    if (loadingState) loadingState.classList.remove('hidden');
    if (resultsSection) resultsSection.classList.add('hidden');
    
    // Create form data for the API request
    const formData = new FormData();
    formData.append('image', fileInput.files[0]);
    
    // Send the request to the backend
    fetch('/analyze', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        loadingState.classList.add('hidden');
        if (!data.success) {
            const errorMsg = data.error || 'An error occurred during backend processing. Please try again.';
            showFlashMessage(errorMsg, 'error');
            console.error('Server error:', data.technical_details || 'No technical details provided');
            return;
        }
        // Only display results if success is true
        displayResults(data);
    })
    .catch(error => {
        loadingState.classList.add('hidden');
        showFlashMessage('An error occurred during backend processing. Please try again.', 'error');
        console.error('Network or parsing error:', error);
    });
}

function displayResults(data) {
    const resultsSection = document.getElementById('resultsSection');
    const genderResult = document.getElementById('genderResult');
    const faceShapeResult = document.getElementById('faceShapeResult');
    const skinToneResult = document.getElementById('skinToneResult');
    const faceShapeIcon = document.getElementById('faceShapeIcon');
    const outfitRecommendations = document.getElementById('outfitRecommendations');
    const accessoryRecommendations = document.getElementById('accessoryRecommendations');
    const fragranceRecommendations = document.getElementById('fragranceRecommendations');
    
    // Display frontend results from backend analysis
    if (genderResult) genderResult.textContent = capitalizeFirstLetter(data.analysis.gender);
    if (faceShapeResult) faceShapeResult.textContent = capitalizeFirstLetter(data.analysis.face_shape);
    if (skinToneResult) skinToneResult.textContent = capitalizeFirstLetter(data.analysis.skin_tone);
    
    // Set face shape icon
    if (faceShapeIcon) {
        faceShapeIcon.innerHTML = getFaceShapeIcon(data.analysis.face_shape);
    }
    
    // Display outfit recommendations
    if (outfitRecommendations && data.recommendations.outfits) {
        outfitRecommendations.innerHTML = '';
        
        if (data.recommendations.outfits.length === 0) {
            outfitRecommendations.innerHTML = '<p class="text-gray-500 text-center">No outfit recommendations found for your profile.</p>';
        } else {
            data.recommendations.outfits.forEach(outfit => {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-lg shadow-md overflow-hidden recommendation-card';
                
                // Create a JSON string of the recommendation data for saving
                const recommendationData = {
                    type: 'outfit',
                    outfit_link: outfit.link,
                    occasion: outfit.occasion || '',
                    confidence_score: outfit.confidence || 0.5
                };
                
                card.innerHTML = `
                    <div class="p-4">
                        <h4 class="text-lg font-medium text-gray-900 mb-2">${outfit.name || 'Outfit Recommendation'}</h4>
                        <p class="text-sm text-gray-600 mb-2">
                            ${outfit.occasion ? `Perfect for ${outfit.occasion}` : ''}
                        </p>
                        <div class="flex justify-between items-center mb-2">
                            <span class="text-sm text-gray-500">Confidence:</span>
                            <div class="flex items-center">
                                <div class="w-24 bg-gray-200 rounded-full h-2.5">
                                    <div class="bg-pink-600 h-2.5 rounded-full" style="width: ${(outfit.confidence || 0.5) * 100}%"></div>
                                </div>
                                <span class="ml-2 text-sm font-medium text-gray-700">${Math.round((outfit.confidence || 0.5) * 100)}%</span>
                            </div>
                        </div>
                        <div class="mt-3 flex justify-between">
                            <a href="${outfit.link}" target="_blank" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-white bg-gradient-to-r from-pink-500 to-orange-500 hover:opacity-90">
                                View Outfit
                            </a>
                            <button class="save-recommendation-btn inline-flex items-center px-3 py-1.5 border border-gray-300 text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50" data-recommendation='${JSON.stringify(recommendationData)}'>
                                Save
                            </button>
                        </div>
                    </div>
                `;
                outfitRecommendations.appendChild(card);
            });
        }
    }
    
    // Display accessory recommendations
    if (accessoryRecommendations && data.recommendations.accessories) {
        accessoryRecommendations.innerHTML = '';
        
        if (data.recommendations.accessories.length === 0) {
            accessoryRecommendations.innerHTML = '<p class="text-gray-500 text-center">No accessory recommendations found for your profile.</p>';
        } else {
            data.recommendations.accessories.forEach(accessory => {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-lg shadow-md overflow-hidden recommendation-card';
                
                // Create a JSON string of the recommendation data for saving
                const recommendationData = {
                    type: 'accessory',
                    accessory_link: accessory.link,
                    accessory_type: accessory.type || 'Accessory'
                };
                
                card.innerHTML = `
                    <div class="p-4">
                        <h4 class="text-lg font-medium text-gray-900 mb-2">${accessory.name || capitalizeFirstLetter(accessory.type || 'Accessory')}</h4>
                        <p class="text-sm text-gray-600 mb-2">
                            Complements your face shape and style
                        </p>
                        <div class="mt-3 flex justify-between">
                            <a href="${accessory.link}" target="_blank" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-white bg-gradient-to-r from-pink-500 to-orange-500 hover:opacity-90">
                                View Accessory
                            </a>
                            <button class="save-recommendation-btn inline-flex items-center px-3 py-1.5 border border-gray-300 text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50" data-recommendation='${JSON.stringify(recommendationData)}'>
                                Save
                            </button>
                        </div>
                    </div>
                `;
                accessoryRecommendations.appendChild(card);
            });
        }
    }
    
    // Show results section
    resultsSection.classList.remove('hidden');
    
    // Scroll to results
    resultsSection.scrollIntoView({ behavior: 'smooth' });
}

// Helper functions
function capitalizeFirstLetter(string) {
    if (!string) return '';
    return string.charAt(0).toUpperCase() + string.slice(1).toLowerCase();
}

function getFaceShapeIcon(faceShape) {
    if (!faceShape) return '';
    
    const shapes = {
        'oval': `<svg viewBox="0 0 100 140" class="h-24 w-24 mx-auto text-pink-500" fill="currentColor">
            <ellipse cx="50" cy="70" rx="30" ry="45"/>
        </svg>`,
        'round': `<svg viewBox="0 0 100 100" class="h-24 w-24 mx-auto text-pink-500" fill="currentColor">
            <circle cx="50" cy="50" r="40"/>
        </svg>`,
        'square': `<svg viewBox="0 0 100 100" class="h-24 w-24 mx-auto text-pink-500" fill="currentColor">
            <rect x="10" y="10" width="80" height="80" rx="10"/>
        </svg>`,
        'rectangle': `<svg viewBox="0 0 100 140" class="h-24 w-24 mx-auto text-pink-500" fill="currentColor">
            <rect x="10" y="20" width="80" height="100" rx="10"/>
        </svg>`,
        'heart': `<svg viewBox="0 0 100 100" class="h-24 w-24 mx-auto text-pink-500" fill="currentColor">
            <path d="M50,20 C60,5 90,5 90,35 C90,65 50,90 50,90 C50,90 10,65 10,35 C10,5 40,5 50,20 Z"/>
        </svg>`,
        'diamond': `<svg viewBox="0 0 100 100" class="h-24 w-24 mx-auto text-pink-500" fill="currentColor">
            <polygon points="50,10 90,50 50,90 10,50"/>
        </svg>`,
        'triangle': `<svg viewBox="0 0 100 100" class="h-24 w-24 mx-auto text-pink-500" fill="currentColor">
            <polygon points="50,10 90,90 10,90"/>
        </svg>`
    };
    
    return shapes[faceShape.toLowerCase()] || shapes['oval'];
}

function showFlashMessage(message, type = 'success') {
    const flashContainer = document.getElementById('flashMessages');
    if (!flashContainer) return;
    
    const messageElement = document.createElement('div');
    messageElement.className = `flash-message ${type === 'error' ? 'bg-red-100 border-red-400 text-red-700' : 'bg-green-100 border-green-400 text-green-700'} px-4 py-3 rounded relative mb-2`;
    messageElement.innerHTML = `
        <span class="block sm:inline">${message}</span>
        <span class="absolute top-0 bottom-0 right-0 px-4 py-3">
            <svg class="fill-current h-6 w-6" role="button" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                <title>Close</title>
                <path d="M14.348 14.849a1.2 1.2 0 0 1-1.697 0L10 11.819l-2.651 3.029a1.2 1.2 0 1 1-1.697-1.697l2.758-3.15-2.759-3.152a1.2 1.2 0 1 1 1.697-1.697L10 8.183l2.651-3.031a1.2 1.2 0 1 1 1.697 1.697l-2.758 3.152 2.758 3.15a1.2 1.2 0 0 1 0 1.698z"/>
            </svg>
        </span>
    `;
    
    flashContainer.appendChild(messageElement);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        messageElement.style.opacity = '0';
        messageElement.style.transition = 'opacity 300ms';
        setTimeout(() => {
            messageElement.remove();
        }, 300);
    }, 5000);
    
    // Close button
    const closeButton = messageElement.querySelector('svg');
    if (closeButton) {
        closeButton.addEventListener('click', () => {
            messageElement.style.opacity = '0';
            messageElement.style.transition = 'opacity 300ms';
            setTimeout(() => {
                messageElement.remove();
            }, 300);
        });
    }
}