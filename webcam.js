/**
 * Webcam handling for FashionSta
 * Manages webcam access, capture, and image processing
 */

// Global variables
let webcamElement = null;
let canvasElement = null;
let webcamStream = null;
let capturedImage = null;

// Initialize webcam functionality
function initWebcam(webcamId, canvasId) {
    webcamElement = document.getElementById(webcamId);
    canvasElement = document.getElementById(canvasId);
    
    if (!webcamElement || !canvasElement) {
        console.error('Webcam or canvas element not found');
        return false;
    }
    
    // Check if browser supports getUserMedia
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showWebcamError("Your browser doesn't support webcam access. Please try a different browser or upload an image instead.");
        return false;
    }
    
    return true;
}

// Start webcam stream
function startWebcam() {
    if (!webcamElement) return false;
    
    // Stop any existing stream
    stopWebcam();
    
    // Request camera access with preferred settings
    const constraints = {
        video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: "user" // Front camera for selfies
        }
    };
    
    // Start the webcam
    navigator.mediaDevices.getUserMedia(constraints)
        .then(function(stream) {
            webcamStream = stream;
            webcamElement.srcObject = stream;
            webcamElement.play();
            
            // Show webcam container and hide any error messages
            const webcamContainer = document.querySelector('.webcam-container');
            if (webcamContainer) {
                webcamContainer.style.display = 'block';
            }
            
            hideWebcamError();
            
            return true;
        })
        .catch(function(err) {
            console.error("Error accessing webcam:", err);
            showWebcamError("Could not access your camera. Please check your camera permissions or try uploading an image instead.");
            return false;
        });
}

// Stop webcam stream
function stopWebcam() {
    if (webcamStream) {
        webcamStream.getTracks().forEach(function(track) {
            track.stop();
        });
        webcamStream = null;
        webcamElement.srcObject = null;
    }
}

// Capture image from webcam
function captureImage() {
    if (!webcamElement || !canvasElement) {
        console.error('Webcam or canvas element not found');
        return null;
    }
    
    // Check if webcam is active
    if (!webcamStream || webcamStream.getVideoTracks().length === 0 || !webcamStream.getVideoTracks()[0].enabled) {
        showWebcamError("Webcam is not active. Please allow camera access and try again.");
        return null;
    }
    
    // Set canvas dimensions to match webcam
    canvasElement.width = webcamElement.videoWidth;
    canvasElement.height = webcamElement.videoHeight;
    
    // Draw current webcam frame to canvas
    const context = canvasElement.getContext('2d');
    context.drawImage(webcamElement, 0, 0, canvasElement.width, canvasElement.height);
    
    // Get image data as base64 string
    try {
        capturedImage = canvasElement.toDataURL('image/jpeg');
        return capturedImage;
    } catch (e) {
        console.error('Error capturing image:', e);
        showWebcamError("Error capturing image. Please try again or upload an image instead.");
        return null;
    }
}

// Get the last captured image
function getLastCapturedImage() {
    return capturedImage;
}

// Display webcam error message
function showWebcamError(message) {
    const errorElement = document.getElementById('webcam-error');
    if (errorElement) {
        errorElement.textContent = message;
        errorElement.style.display = 'block';
    }
    
    // Hide webcam container
    const webcamContainer = document.querySelector('.webcam-container');
    if (webcamContainer) {
        webcamContainer.style.display = 'none';
    }
}

// Hide webcam error message
function hideWebcamError() {
    const errorElement = document.getElementById('webcam-error');
    if (errorElement) {
        errorElement.style.display = 'none';
    }
}

// Clean up resources when page is unloaded
window.addEventListener('beforeunload', function() {
    stopWebcam();
});

// Export functions
window.WebcamHandler = {
    init: initWebcam,
    start: startWebcam,
    stop: stopWebcam,
    capture: captureImage,
    getImage: getLastCapturedImage
};