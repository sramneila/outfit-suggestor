// Helper function to show flash messages
function showFlashMessage(message, type = 'success') {
    const flashContainer = document.getElementById('flashMessages');
    if (!flashContainer) return;
    
    const messageElement = document.createElement('div');
    
    // Set appropriate classes based on message type
    let classes = 'flash-message px-4 py-3 rounded relative mb-2 shadow-md';
    if (type === 'error') {
        classes += ' bg-red-100 border-red-400 text-red-700';
    } else if (type === 'warning') {
        classes += ' bg-yellow-100 border-yellow-400 text-yellow-700';
    } else {
        classes += ' bg-green-100 border-green-400 text-green-700';
    }
    
    messageElement.className = classes;
    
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
        fadeOut(messageElement);
    }, 5000);
    
    // Add click handler for close button
    const closeButton = messageElement.querySelector('svg');
    if (closeButton) {
        closeButton.addEventListener('click', () => {
            fadeOut(messageElement);
        });
    }
}

// Helper function to fade out elements
function fadeOut(element) {
    element.style.opacity = '1';
    element.style.transition = 'opacity 300ms';
    element.style.opacity = '0';
    setTimeout(() => {
        element.remove();
    }, 300);
}

// Function to handle analysis results display
function handleAnalysisResults(data) {
    // Check if these are fallback recommendations
    if (data.recommendations && data.recommendations.is_fallback) {
        console.warn('Using fallback recommendations due to analysis failure');
        showFlashMessage('Analysis partially failed. Showing generic recommendations.', 'warning');
    } else if (data.analysis && data.analysis.analysis_failed) {
        console.warn('Analysis failed');
        showFlashMessage('Analysis failed. Showing generic recommendations.', 'warning');
    } else {
        showFlashMessage('Analysis completed successfully!', 'success');
    }
}