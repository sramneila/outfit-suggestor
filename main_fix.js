// Fix for the displayResults function to properly handle the backend response

function displayResults(data) {
    const resultsSection = document.getElementById('resultsSection');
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
        showFlashMessage("Incomplete analysis data received", "error");
        return;
    }
    
    if (!data.recommendations) {
        console.error("Missing recommendations data in response");
        showFlashMessage("Incomplete recommendations data received", "error");
        return;
    }
    
    // Log the data structure for debugging
    console.log("Analysis data:", data.analysis);
    console.log("Recommendations data:", data.recommendations);
    
    // Display face analysis results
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
        
        if (!Array.isArray(data.recommendations.outfits) || data.recommendations.outfits.length === 0) {
            outfitRecommendations.innerHTML = '<p class="text-gray-500 text-center">No outfit recommendations available</p>';
        } else {
            data.recommendations.outfits.forEach(outfit => {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-lg shadow-md overflow-hidden recommendation-card';
                
                // Create a JSON string of the recommendation data for saving
                const recommendationData = {
                    type: 'outfit',
                    outfit_link: outfit.outfit_link || '',
                    occasion: outfit.occasion || '',
                    confidence_score: outfit.confidence_boost || 0.5
                };
                
                card.innerHTML = `
                    <div class="p-4">
                        <h4 class="text-lg font-medium text-gray-900 mb-2">Outfit for ${capitalizeFirstLetter(outfit.occasion || 'Any occasion')}</h4>
                        <p class="text-sm text-gray-600 mb-2">
                            ${outfit.description || ''}
                        </p>
                        <div class="flex justify-between items-center mb-2">
                            <span class="text-sm text-gray-500">Confidence:</span>
                            <div class="flex items-center">
                                <div class="w-24 bg-gray-200 rounded-full h-2.5">
                                    <div class="bg-pink-600 h-2.5 rounded-full" style="width: ${Math.round((outfit.confidence_boost || 0.5) * 100)}%"></div>
                                </div>
                                <span class="ml-2 text-sm font-medium text-gray-700">${Math.round((outfit.confidence_boost || 0.5) * 100)}%</span>
                            </div>
                        </div>
                        <div class="mt-3 flex justify-between">
                            <a href="${outfit.outfit_link || '#'}" target="_blank" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-white bg-gradient-to-r from-pink-500 to-orange-500 hover:opacity-90">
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
        
        if (!Array.isArray(data.recommendations.accessories) || data.recommendations.accessories.length === 0) {
            accessoryRecommendations.innerHTML = '<p class="text-gray-500 text-center">No accessory recommendations available</p>';
        } else {
            data.recommendations.accessories.forEach(accessory => {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-lg shadow-md overflow-hidden recommendation-card';
                
                // Create a JSON string of the recommendation data for saving
                const recommendationData = {
                    type: 'accessory',
                    accessory_link: accessory.accessory_link || '',
                    accessory_type: accessory.accessory_type || 'Accessory'
                };
                
                card.innerHTML = `
                    <div class="p-4">
                        <h4 class="text-lg font-medium text-gray-900 mb-2">${capitalizeFirstLetter(accessory.accessory_type || 'Accessory')}</h4>
                        <p class="text-sm text-gray-600 mb-2">
                            ${accessory.recommendation || 'Complements your style'}
                        </p>
                        <div class="mt-3 flex justify-between">
                            <a href="${accessory.accessory_link || '#'}" target="_blank" class="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md text-white bg-gradient-to-r from-pink-500 to-orange-500 hover:opacity-90">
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
    if (fragranceRecommendations && data.recommendations.fragrances) {
        console.log("Rendering fragrance recommendations:", data.recommendations.fragrances);
        fragranceRecommendations.innerHTML = '';
        
        if (!Array.isArray(data.recommendations.fragrances) || data.recommendations.fragrances.length === 0) {
            fragranceRecommendations.innerHTML = '<p class="text-gray-500 text-center">No fragrance recommendations available</p>';
        } else {
            data.recommendations.fragrances.forEach(fragrance => {
                const card = document.createElement('div');
                card.className = 'bg-white rounded-lg shadow-md overflow-hidden recommendation-card';
                
                // Create a JSON string of the recommendation data for saving
                const recommendationData = {
                    type: 'fragrance',
                    fragrance: fragrance.name || '',
                    scent: fragrance.scent || '',
                    occasion: fragrance.occasion || ''
                };
                
                card.innerHTML = `
                    <div class="p-4">
                        <h4 class="text-lg font-medium text-gray-900 mb-2">${fragrance.name || 'Fragrance'}</h4>
                        <p class="text-sm text-gray-600 mb-2">
                            ${fragrance.scent ? `Scent: ${fragrance.scent}` : ''}
                        </p>
                        <p class="text-sm text-gray-600 mb-2">
                            ${fragrance.occasion ? `Perfect for ${fragrance.occasion}` : ''}
                        </p>
                        <div class="mt-3 flex justify-end">
                            <button class="save-recommendation-btn inline-flex items-center px-3 py-1.5 border border-gray-300 text-xs font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50" data-recommendation='${JSON.stringify(recommendationData)}'>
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
    
    // Scroll to results
    resultsSection.scrollIntoView({ behavior: 'smooth' });
}