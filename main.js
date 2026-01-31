// main.js for Fashionsta application
// Contains global functionality used across the application

document.addEventListener('DOMContentLoaded', function() {
    // Initialize Feather icons
    if (window.feather) {
        feather.replace();
    }
    
    // Flash messages management
    initializeFlashMessages();
    
    // Mobile menu toggle
    initializeMobileMenu();
    
    // Initialize outfit analyzer if on home page
    // We'll defer this to improve initial page load speed
    setTimeout(() => {
        initializeOutfitAnalyzer();
    }, 100);
});

function initializeFlashMessages() {
    const flashMessages = document.querySelectorAll('.flash-message');
    flashMessages.forEach(message => {
        setTimeout(() => {
            fadeOut(message);
        }, 5000);
        const closeButton = message.querySelector('svg');
        if (closeButton) {
            closeButton.addEventListener('click', () => {
                fadeOut(message);
            });
        }
    });
}

function showFlashMessage(message, type = 'success') {
    const flashContainer = document.getElementById('flashMessages');
    if (!flashContainer) return;
    const messageElement = document.createElement('div');
    messageElement.className = `flash-message ${type === 'error' ? 'bg-red-100 border-red-400 text-red-700' : 'bg-green-100 border-green-400 text-green-700'} px-4 py-3 rounded relative mb-2 shadow-md`;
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
    setTimeout(() => {
        fadeOut(messageElement);
    }, 5000);
    const closeButton = messageElement.querySelector('svg');
    if (closeButton) {
        closeButton.addEventListener('click', () => {
            fadeOut(messageElement);
        });
    }
}

function fadeOut(element) {
    element.style.opacity = '1';
    element.style.transition = 'opacity 300ms';
    element.style.opacity = '0';
    setTimeout(() => {
        element.remove();
    }, 300);
}

function initializeMobileMenu() {
    const mobileMenuButton = document.getElementById('mobileMenuButton');
    const mobileMenu = document.getElementById('mobileMenu');
    const menuOpen = document.getElementById('menuOpen');
    const menuClose = document.getElementById('menuClose');
    if (mobileMenuButton && mobileMenu && menuOpen && menuClose) {
        mobileMenuButton.addEventListener('click', function() {
            mobileMenu.classList.toggle('hidden');
            menuOpen.classList.toggle('hidden');
            menuClose.classList.toggle('hidden');
        });
    }
}

function initializeOutfitAnalyzer() {
    // Check if we're on the page with the analyzer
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
            stopWebcam();
        });
        
        webcamTab.addEventListener('click', () => {
            webcamTab.classList.add('tab-active', 'border-pink-500', 'text-pink-600');
            webcamTab.classList.remove('text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300');
            uploadTab.classList.remove('tab-active', 'border-pink-500', 'text-pink-600');
            uploadTab.classList.add('text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300');
            webcamSection.classList.remove('hidden');
            uploadSection.classList.add('hidden');
            resetFileUpload();
        });
    }
    
    // File upload handling
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('fileInput');
    const selectFileBtn = document.getElementById('selectFileBtn');
    const imagePreview = document.getElementById('imagePreview');
    const preview = document.getElementById('preview');
    const analyzeImageBtn = document.getElementById('analyzeImageBtn');
    const cancelImageBtn = document.getElementById('cancelImageBtn');
    
    if (dropzone && fileInput && selectFileBtn) {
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
        
        // Cancel button
        if (cancelImageBtn) {
            cancelImageBtn.addEventListener('click', resetFileUpload);
        }
        
        // Analyze button
        if (analyzeImageBtn) {
            analyzeImageBtn.addEventListener('click', () => {
                if (fileInput.files.length) {
                    analyzeUploadedImage(fileInput.files[0]);
                }
            });
        }
    }
    
    // Webcam handling
    const startWebcamBtn = document.getElementById('startWebcamBtn');
    const captureBtn = document.getElementById('captureBtn');
    const retakeBtn = document.getElementById('retakeBtn');
    const analyzeWebcamBtn = document.getElementById('analyzeWebcamBtn');
    const webcamVideo = document.getElementById('webcam');
    const canvas = document.getElementById('canvas');
    
    if (startWebcamBtn && webcamVideo && canvas) {
        startWebcamBtn.addEventListener('click', startWebcam);
        
        if (captureBtn) {
            captureBtn.addEventListener('click', capturePhoto);
        }
        
        if (retakeBtn) {
            retakeBtn.addEventListener('click', retakePhoto);
        }
        
        if (analyzeWebcamBtn) {
            analyzeWebcamBtn.addEventListener('click', analyzeWebcamPhoto);
        }
    }
    
    // Options section
    const optionsSection = document.getElementById('optionsSection');
    const occasionSelect = document.getElementById('occasionSelect');
    const scentSelect = document.getElementById('scentSelect');
    
    // Results section
    const resultsSection = document.getElementById('resultsSection');
    
    // Save recommendation functionality
    document.addEventListener('click', function(e) {
        if (e.target && e.target.classList.contains('save-recommendation-btn')) {
            const recommendationData = JSON.parse(e.target.dataset.recommendation);
            saveRecommendation(recommendationData);
        }
    });
    
    // Try Another button
    const tryAnotherBtn = document.getElementById('tryAnotherBtn');
    if (tryAnotherBtn) {
        tryAnotherBtn.addEventListener('click', () => {
            resetFileUpload();
            stopWebcam();
        });
    }
}

// File handling functions
function handleFileSelect(file) {
    if (!file) return;
    
    const fileInput = document.getElementById('fileInput');
    const dropzone = document.getElementById('dropzone');
    const imagePreview = document.getElementById('imagePreview');
    const preview = document.getElementById('preview');
    const optionsSection = document.getElementById('optionsSection');
    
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
        optionsSection.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
}

function resetFileUpload() {
    const fileInput = document.getElementById('fileInput');
    const dropzone = document.getElementById('dropzone');
    const imagePreview = document.getElementById('imagePreview');
    const optionsSection = document.getElementById('optionsSection');
    const resultsSection = document.getElementById('resultsSection');
    const loadingState = document.getElementById('loadingState');
    
    // Reset form elements
    if (fileInput) fileInput.value = '';
    
    // Reset select elements
    const occasionSelect = document.getElementById('occasionSelect');
    const scentSelect = document.getElementById('scentSelect');
    if (occasionSelect) occasionSelect.selectedIndex = 0;
    if (scentSelect) scentSelect.selectedIndex = 0;
    
    // Show/hide appropriate sections
    if (dropzone) dropzone.classList.remove('hidden');
    if (imagePreview) imagePreview.classList.add('hidden');
    if (optionsSection) optionsSection.classList.add('hidden');
    if (resultsSection) resultsSection.classList.add('hidden');
    if (loadingState) loadingState.classList.add('hidden');
    
    // Scroll back to the analyzer section
    const analyzerSection = document.getElementById('analyzer');
    if (analyzerSection) {
        setTimeout(() => {
            analyzerSection.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    }
}

// Webcam functions
let stream = null;

function startWebcam() {
    const webcamVideo = document.getElementById('webcam');
    const startWebcamBtn = document.getElementById('startWebcamBtn');
    const captureBtn = document.getElementById('captureBtn');
    
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ video: true })
            .then(function(mediaStream) {
                stream = mediaStream;
                webcamVideo.srcObject = mediaStream;
                webcamVideo.onloadedmetadata = function(e) {
                    webcamVideo.play();
                    webcamVideo.classList.remove('hidden');
                    startWebcamBtn.classList.add('hidden');
                    captureBtn.classList.remove('hidden');
                };
            })
            .catch(function(err) {
                console.log(err);
                showFlashMessage('Unable to access webcam. Please check permissions.', 'error');
            });
    } else {
        showFlashMessage('Your browser does not support webcam access.', 'error');
    }
}

function stopWebcam() {
    if (stream) {
        stream.getTracks().forEach(track => {
            track.stop();
        });
        stream = null;
    }
    
    const webcamVideo = document.getElementById('webcam');
    const canvas = document.getElementById('canvas');
    const startWebcamBtn = document.getElementById('startWebcamBtn');
    const captureBtn = document.getElementById('captureBtn');
    const retakeBtn = document.getElementById('retakeBtn');
    const analyzeWebcamBtn = document.getElementById('analyzeWebcamBtn');
    
    if (webcamVideo) webcamVideo.classList.add('hidden');
    if (canvas) canvas.classList.add('hidden');
    if (startWebcamBtn) startWebcamBtn.classList.remove('hidden');
    if (captureBtn) captureBtn.classList.add('hidden');
    if (retakeBtn) retakeBtn.classList.add('hidden');
    if (analyzeWebcamBtn) analyzeWebcamBtn.classList.add('hidden');
}

function capturePhoto() {
    const webcamVideo = document.getElementById('webcam');
    const canvas = document.getElementById('canvas');
    const captureBtn = document.getElementById('captureBtn');
    const retakeBtn = document.getElementById('retakeBtn');
    const analyzeWebcamBtn = document.getElementById('analyzeWebcamBtn');
    const optionsSection = document.getElementById('optionsSection');
    
    // Draw the video frame to the canvas
    const context = canvas.getContext('2d');
    canvas.width = webcamVideo.videoWidth;
    canvas.height = webcamVideo.videoHeight;
    context.drawImage(webcamVideo, 0, 0, canvas.width, canvas.height);
    
    // Show the canvas with the captured image
    webcamVideo.classList.add('hidden');
    canvas.classList.remove('hidden');
    captureBtn.classList.add('hidden');
    retakeBtn.classList.remove('hidden');
    analyzeWebcamBtn.classList.remove('hidden');
    optionsSection.classList.remove('hidden');
    
    console.log('Image captured successfully');
}

function retakePhoto() {
    const webcamVideo = document.getElementById('webcam');
    const canvas = document.getElementById('canvas');
    const captureBtn = document.getElementById('captureBtn');
    const retakeBtn = document.getElementById('retakeBtn');
    const analyzeWebcamBtn = document.getElementById('analyzeWebcamBtn');
    const optionsSection = document.getElementById('optionsSection');
    
    // Show the video stream again
    canvas.classList.add('hidden');
    webcamVideo.classList.remove('hidden');
    retakeBtn.classList.add('hidden');
    analyzeWebcamBtn.classList.add('hidden');
    captureBtn.classList.remove('hidden');
    optionsSection.classList.add('hidden');
}

// Analysis functions
function analyzeUploadedImage(file) {
    if (!file) {
        showFlashMessage('Please select an image first.', 'error');
        return;
    }
    
    const loadingState = document.getElementById('loadingState');
    const resultsSection = document.getElementById('resultsSection');
    const occasionSelect = document.getElementById('occasionSelect');
    const scentSelect = document.getElementById('scentSelect');
    
    // Show loading state
    if (loadingState) loadingState.classList.remove('hidden');
    if (resultsSection) resultsSection.classList.add('hidden');
    
    // Create form data for the API request
    const formData = new FormData();
    formData.append('image', file);
    
    // Add optional parameters
    if (occasionSelect && occasionSelect.value) {
        formData.append('occasion', occasionSelect.value);
        console.log(`Added occasion: ${occasionSelect.value}`);
    }
    
    if (scentSelect && scentSelect.value) {
        formData.append('scent', scentSelect.value);
        console.log(`Added scent preference: ${scentSelect.value}`);
    }
    
    // Send the request to the backend with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout
    
    console.log('Sending analysis request to server...');
    
    fetch('/analyze', {
        method: 'POST',
        body: formData,
        signal: controller.signal
    })
    .then(response => {
        clearTimeout(timeoutId);
        console.log('Server response status:', response.status);
        if (!response.ok && response.status !== 200) {
            throw new Error(`Server returned ${response.status}: ${response.statusText}`);
        }
        return response.json();
    })
    .then(data => {
        loadingState.classList.add('hidden');
        console.log('Response received:', data);
        
        if (!data || !data.success || data.error) {
            // Handle error response from server
            const errorMsg = data && data.error ? data.error : 'Error: Unable to process image. Please try again.';
            showFlashMessage(errorMsg, 'error');
            console.error('Server error:', data && data.technical_details ? data.technical_details : 'No technical details provided');
            return;
        }
        
        // Validate that we have the required data
        if (!data.analysis || !data.recommendations) {
            console.error('Invalid response format:', data);
            showFlashMessage('Error: The server returned incomplete data. Please try again.', 'error');
            return;
        }
        
        // Display the results
        try {
            console.log('Displaying results with data:', data);
            displayResults(data);
            showFlashMessage('Processing completed successfully!', 'success');
        } catch (error) {
            console.error('Error displaying results:', error);
            showFlashMessage('Error: Unable to display results. Please try again.', 'error');
        }
    })
    .catch(error => {
        clearTimeout(timeoutId);
        loadingState.classList.add('hidden');
        
        if (error.name === 'AbortError') {
            showFlashMessage('Error: The request took too long to complete. Please try again.', 'error');
        } else {
            showFlashMessage('Error: Unable to process image. Please try again.', 'error');
        }
        console.error('Network or parsing error:', error);
    });
}

function analyzeWebcamPhoto() {
    const canvas = document.getElementById('canvas');
    const loadingState = document.getElementById('loadingState');
    const resultsSection = document.getElementById('resultsSection');
    const occasionSelect = document.getElementById('occasionSelect');
    const scentSelect = document.getElementById('scentSelect');
    
    // Show loading state
    if (loadingState) loadingState.classList.remove('hidden');
    if (resultsSection) resultsSection.classList.add('hidden');
    
    // Get the image data from the canvas
    const imageData = canvas.toDataURL('image/jpeg');
    
    // Create form data for the API request
    const formData = new FormData();
    formData.append('imageData', imageData);
    
    // Add optional parameters
    if (occasionSelect && occasionSelect.value) {
        formData.append('occasion', occasionSelect.value);
        console.log(`Added occasion: ${occasionSelect.value}`);
    }
    
    if (scentSelect && scentSelect.value) {
        formData.append('scent', scentSelect.value);
        console.log(`Added scent preference: ${scentSelect.value}`);
    }
    
    // Send the request to the backend with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout
    
    console.log('Sending webcam image for analysis...');
    
    fetch('/analyze', {
        method: 'POST',
        body: formData,
        signal: controller.signal
    })
    .then(response => {
        clearTimeout(timeoutId);
        console.log('Server response status:', response.status);
        if (!response.ok && response.status !== 200) {
            throw new Error(`Server returned ${response.status}: ${response.statusText}`);
        }
        return response.json();
    })
    .then(data => {
        loadingState.classList.add('hidden');
        console.log('Response received:', data);
        
        if (!data || !data.success || data.error) {
            // Handle error response from server
            const errorMsg = data && data.error ? data.error : 'Error: Unable to process image. Please try again.';
            showFlashMessage(errorMsg, 'error');
            console.error('Server error:', data && data.technical_details ? data.technical_details : 'No technical details provided');
            return;
        }
        
        // Validate that we have the required data
        if (!data.analysis || !data.recommendations) {
            console.error('Invalid response format:', data);
            showFlashMessage('Error: The server returned incomplete data. Please try again.', 'error');
            return;
        }
        
        // Display the results
        try {
            console.log('Displaying results with data:', data);
            displayResults(data);
            showFlashMessage('Processing completed successfully!', 'success');
        } catch (error) {
            console.error('Error displaying results:', error);
            showFlashMessage('Error: Unable to display results. Please try again.', 'error');
        }
    })
    .catch(error => {
        clearTimeout(timeoutId);
        loadingState.classList.add('hidden');
        
        if (error.name === 'AbortError') {
            showFlashMessage('Error: The request took too long to complete. Please try again.', 'error');
        } else {
            showFlashMessage('Error: Unable to process image. Please try again.', 'error');
        }
        console.error('Network or parsing error:', error);
    });
}

function displayResults(data) {
    console.log('Starting displayResults function with data:', data);
    
    const resultsSection = document.getElementById('resultsSection');
    if (!resultsSection) {
        console.error("Results section not found in the DOM");
        showFlashMessage("Error: Could not find results section on the page", "error");
        return;
    }
    
    // Get all the result elements
    const genderResult = document.getElementById('genderResult');
    const faceShapeResult = document.getElementById('faceShapeResult');
    const skinToneResult = document.getElementById('skinToneResult');
    const faceShapeIcon = document.getElementById('faceShapeIcon');
    const colorPalette = document.getElementById('colorPalette');
    const paletteDescription = document.getElementById('paletteDescription');
    const outfitRecommendations = document.getElementById('outfitRecommendations');
    const accessoryRecommendations = document.getElementById('accessoryRecommendations');
    const fragranceRecommendations = document.getElementById('fragranceRecommendations');
    
    console.log("DOM elements found:", {
        resultsSection: !!resultsSection,
        genderResult: !!genderResult,
        faceShapeResult: !!faceShapeResult,
        skinToneResult: !!skinToneResult,
        colorPalette: !!colorPalette,
        outfitRecommendations: !!outfitRecommendations
    });
    
    // Check if data has the expected structure
    if (!data.analysis) {
        console.error("Missing analysis data in response");
        showFlashMessage("Error: Incomplete data received", "error");
        return;
    }
    
    if (!data.recommendations) {
        console.error("Missing recommendations data in response");
        showFlashMessage("Error: Incomplete data received", "error");
        return;
    }
    
    // Log the data structure for debugging
    console.log("Analysis data:", data.analysis);
    console.log("Recommendations data:", data.recommendations);
    
    // Display frontend results from backend analysis
    if (genderResult && data.analysis.gender) {
        genderResult.textContent = capitalizeFirstLetter(data.analysis.gender);
    }
    
    if (faceShapeResult && data.analysis.face_shape) {
        faceShapeResult.textContent = capitalizeFirstLetter(data.analysis.face_shape);
    }
    
    if (skinToneResult && data.analysis.skin_tone) {
        skinToneResult.textContent = capitalizeFirstLetter(data.analysis.skin_tone);
    }
    
    // Set face shape icon
    if (faceShapeIcon && data.analysis.face_shape) {
        faceShapeIcon.innerHTML = getFaceShapeIcon(data.analysis.face_shape);
    }
    
    // Display color palette
    if (colorPalette && data.recommendations.color_palette) {
        console.log("Rendering color palette:", data.recommendations.color_palette);
        colorPalette.innerHTML = '';
        
        // Check if color_palette is an object with categories
        if (typeof data.recommendations.color_palette === 'object' && !Array.isArray(data.recommendations.color_palette)) {
            // Create a container for each category
            for (const category in data.recommendations.color_palette) {
                if (data.recommendations.color_palette.hasOwnProperty(category) && 
                    Array.isArray(data.recommendations.color_palette[category])) {
                    
                    // Create category label
                    const categoryLabel = document.createElement('div');
                    categoryLabel.className = 'text-sm font-medium text-gray-700 mb-1 mt-2 color-category';
                    categoryLabel.textContent = category.charAt(0).toUpperCase() + category.slice(1).replace(/_/g, ' ');
                    colorPalette.appendChild(categoryLabel);
                    
                    // Create color swatches container
                    const swatchesContainer = document.createElement('div');
                    swatchesContainer.className = 'flex flex-wrap gap-2 mb-3';
                    
                    // Add color swatches
                    data.recommendations.color_palette[category].forEach(color => {
                        const colorSwatch = document.createElement('div');
                        colorSwatch.className = 'w-8 h-8 rounded-full shadow-sm color-swatch';
                        colorSwatch.style.backgroundColor = color;
                        colorSwatch.title = color;
                        colorSwatch.setAttribute('data-color', color);
                        
                        // Add click event to copy color code
                        colorSwatch.addEventListener('click', function() {
                            navigator.clipboard.writeText(color).then(() => {
                                // Show tooltip or notification
                                const tooltip = document.createElement('div');
                                tooltip.className = 'absolute bg-gray-800 text-white text-xs rounded py-1 px-2 -mt-8 opacity-0 transition-opacity';
                                tooltip.textContent = 'Color copied!';
                                tooltip.style.left = '50%';
                                tooltip.style.transform = 'translateX(-50%)';
                                this.style.position = 'relative';
                                this.appendChild(tooltip);
                                
                                // Show and hide tooltip
                                setTimeout(() => tooltip.classList.add('opacity-100'), 10);
                                setTimeout(() => {
                                    tooltip.classList.remove('opacity-100');
                                    setTimeout(() => tooltip.remove(), 300);
                                }, 1500);
                            });
                        });
                        
                        swatchesContainer.appendChild(colorSwatch);
                    });
                    
                    colorPalette.appendChild(swatchesContainer);
                }
            }
        } 
        // Fallback for array format (backward compatibility)
        else if (Array.isArray(data.recommendations.color_palette)) {
            data.recommendations.color_palette.forEach(color => {
                const colorSwatch = document.createElement('div');
                colorSwatch.className = 'w-8 h-8 rounded-full';
                colorSwatch.style.backgroundColor = color;
                colorPalette.appendChild(colorSwatch);
            });
        }
    }
    
    // Set palette description
    if (paletteDescription && data.recommendations.palette_description) {
        console.log("Setting palette description:", data.recommendations.palette_description);
        paletteDescription.textContent = data.recommendations.palette_description;
    }
    
    // Display outfit recommendations
    if (outfitRecommendations && data.recommendations.outfits) {
        console.log("Rendering outfit recommendations:", data.recommendations.outfits);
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
                    outfit_link: outfit.link || outfit.outfit_link || 'https://example.com/outfit',
                    occasion: outfit.occasion || '',
                    confidence_score: outfit.confidence || outfit.confidence_boost || 0.5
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
                                    <div class="bg-pink-600 h-2.5 rounded-full" style="width: ${(outfit.confidence || outfit.confidence_boost || 0.5) * 100}%"></div>
                                </div>
                                <span class="ml-2 text-sm font-medium text-gray-700">${Math.round((outfit.confidence || outfit.confidence_boost || 0.5) * 100)}%</span>
                            </div>
                        </div>
                        <div class="mt-3 flex justify-between">
                            <a href="${outfit.link || outfit.outfit_link || '#'}" target="_blank" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-white bg-gradient-to-r from-pink-500 to-orange-500 hover:opacity-90">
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
        console.log("Rendering accessory recommendations:", data.recommendations.accessories);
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
                    accessory_link: accessory.link || accessory.accessory_link || 'https://example.com/accessory',
                    accessory_type: accessory.type || accessory.accessory_type || 'Accessory'
                };
                
                card.innerHTML = `
                    <div class="p-4">
                        <h4 class="text-lg font-medium text-gray-900 mb-2">${accessory.name || capitalizeFirstLetter(accessory.type || accessory.accessory_type || 'Accessory')}</h4>
                        <p class="text-sm text-gray-600 mb-2">
                            Complements your face shape and style
                        </p>
                        <div class="mt-3 flex justify-between">
                            <a href="${accessory.link || accessory.accessory_link || '#'}" target="_blank" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-white bg-gradient-to-r from-pink-500 to-orange-500 hover:opacity-90">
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
    
    // Display fragrance recommendations
    console.log("Fragrance element exists:", !!fragranceRecommendations);
    console.log("Data recommendations:", data.recommendations);
    console.log("Fragrances data:", data.recommendations.fragrances);
    
    // Add a debug link to test fragrances page
    if (fragranceRecommendations) {
        const debugLink = document.createElement('div');
        debugLink.className = 'text-xs text-gray-400 mb-2';
        debugLink.innerHTML = '<a href="/test_fragrances" target="_blank" class="underline">Debug fragrances</a>';
        fragranceRecommendations.parentNode.insertBefore(debugLink, fragranceRecommendations);
    }
    
    if (fragranceRecommendations && data.recommendations.fragrances) {
        console.log("Rendering fragrance recommendations:", data.recommendations.fragrances);
        fragranceRecommendations.innerHTML = '';
        
        if (!Array.isArray(data.recommendations.fragrances) || data.recommendations.fragrances.length === 0) {
            console.log("No fragrance recommendations available or not an array");
            fragranceRecommendations.innerHTML = '<p class="text-gray-500 text-center">No fragrance recommendations available</p>';
        } else {
            console.log("Found " + data.recommendations.fragrances.length + " fragrance recommendations");
            data.recommendations.fragrances.forEach((fragrance, index) => {
                console.log("Processing fragrance " + index + ":", fragrance);
                const card = document.createElement('div');
                card.className = 'bg-white rounded-lg shadow-md overflow-hidden recommendation-card';
                
                // Create a JSON string of the recommendation data for saving
                const recommendationData = {
                    type: 'fragrance',
                    data: {
                        fragrance: fragrance.recommended_fragrance || fragrance.name || fragrance.fragrance || 'Fragrance',
                        occasion: fragrance.occasion || 'everyday',
                        scent_profile: fragrance.scent_profile || fragrance.smell_preference || fragrance.scent || 'Not specified'
                    }
                };
                
                card.innerHTML = `
                    <div class="p-4">
                        <h4 class="text-lg font-medium text-gray-900 mb-2">${fragrance.recommended_fragrance || fragrance.name || fragrance.fragrance || 'Fragrance Recommendation'}</h4>
                        <p class="text-sm text-gray-600 mb-2">
                            ${(fragrance.scent_profile || fragrance.smell_preference || fragrance.scent) ? 
                              `Scent: ${fragrance.scent_profile || fragrance.smell_preference || fragrance.scent}` : ''}
                        </p>
                        <p class="text-sm text-gray-600 mb-2">
                            ${fragrance.occasion ? `Perfect for ${capitalizeFirstLetter(fragrance.occasion)}` : ''}
                        </p>
                        <div class="mt-3 flex justify-end">
                            <button class="save-recommendation-btn inline-flex items-center px-3 py-1.5 border border-pink-300 text-xs font-medium rounded-md text-pink-700 bg-pink-50 hover:bg-pink-100" data-recommendation='${JSON.stringify(recommendationData)}'>
                                <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"></path>
                                </svg>
                                Save
                            </button>
                        </div>
                    </div>
                `;
                fragranceRecommendations.appendChild(card);
            });
        }
    }
    
    // Show results section
    resultsSection.classList.remove('hidden');
    console.log('Results section displayed');
    
    // Scroll to results
    resultsSection.scrollIntoView({ behavior: 'smooth' });
}

function saveRecommendation(recommendationData) {
    if (!recommendationData) {
        showFlashMessage('Invalid recommendation data.', 'error');
        return;
    }
    
    fetch('/save_recommendation', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(recommendationData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showFlashMessage('Recommendation saved successfully!', 'success');
        } else {
            showFlashMessage(data.error || 'Failed to save recommendation.', 'error');
        }
    })
    .catch(error => {
        console.error('Error saving recommendation:', error);
        showFlashMessage('An error occurred while saving the recommendation.', 'error');
    });
}

// Profile page functionality
document.addEventListener('DOMContentLoaded', function() {
    initializeProfileTabs();
    initializeDeleteRecommendation();
});

function initializeProfileTabs() {
    const profileInfoTab = document.getElementById('profileInfoTab');
    const recommendationsTab = document.getElementById('recommendationsTab');
    const analysisHistoryTab = document.getElementById('analysisHistoryTab');
    
    const profileInfoSection = document.getElementById('profileInfoSection');
    const recommendationsSection = document.getElementById('recommendationsSection');
    const analysisHistorySection = document.getElementById('analysisHistorySection');
    
    if (profileInfoTab && recommendationsTab && analysisHistoryTab && 
        profileInfoSection && recommendationsSection && analysisHistorySection) {
        
        profileInfoTab.addEventListener('click', () => {
            // Update tab styles
            profileInfoTab.classList.add('tab-active');
            recommendationsTab.classList.remove('tab-active');
            analysisHistoryTab.classList.remove('tab-active');
            
            // Show/hide sections
            profileInfoSection.classList.remove('hidden');
            recommendationsSection.classList.add('hidden');
            analysisHistorySection.classList.add('hidden');
        });
        
        recommendationsTab.addEventListener('click', () => {
            // Update tab styles
            profileInfoTab.classList.remove('tab-active');
            recommendationsTab.classList.add('tab-active');
            analysisHistoryTab.classList.remove('tab-active');
            
            // Show/hide sections
            profileInfoSection.classList.add('hidden');
            recommendationsSection.classList.remove('hidden');
            analysisHistorySection.classList.add('hidden');
        });
        
        analysisHistoryTab.addEventListener('click', () => {
            // Update tab styles
            profileInfoTab.classList.remove('tab-active');
            recommendationsTab.classList.remove('tab-active');
            analysisHistoryTab.classList.add('tab-active');
            
            // Show/hide sections
            profileInfoSection.classList.add('hidden');
            recommendationsSection.classList.add('hidden');
            analysisHistorySection.classList.remove('hidden');
        });
    }
}

function initializeDeleteRecommendation() {
    document.addEventListener('click', function(e) {
        if (e.target && e.target.classList.contains('delete-recommendation-btn')) {
            const recommendationId = e.target.dataset.id;
            if (recommendationId) {
                deleteRecommendation(recommendationId, e.target);
            }
        }
    });
}

function deleteRecommendation(recommendationId, buttonElement) {
    fetch(`/delete_recommendation/${recommendationId}`, {
        method: 'POST'
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // Find the parent card and remove it
            const card = buttonElement.closest('.recommendation-card');
            if (card) {
                card.style.opacity = '0';
                card.style.transition = 'opacity 300ms';
                setTimeout(() => {
                    card.remove();
                }, 300);
            }
            showFlashMessage('Recommendation removed successfully.', 'success');
        } else {
            showFlashMessage(data.error || 'Failed to remove recommendation.', 'error');
        }
    })
    .catch(error => {
        console.error('Error removing recommendation:', error);
        showFlashMessage('An error occurred while removing the recommendation.', 'error');
    });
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