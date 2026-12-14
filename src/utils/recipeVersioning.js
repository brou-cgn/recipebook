/**
 * Recipe Versioning Utilities
 * Handles recipe version management and relationships
 */

/**
 * Check if a recipe has versions
 * @param {Array} allRecipes - All recipes
 * @param {string} recipeId - Recipe ID to check
 * @returns {boolean}
 */
export const hasVersions = (allRecipes, recipeId) => {
  return allRecipes.some(r => r.parentRecipeId === recipeId);
};

/**
 * Get all versions of a recipe
 * @param {Array} allRecipes - All recipes
 * @param {string} recipeId - Parent recipe ID
 * @returns {Array} Array of version recipes
 */
export const getRecipeVersions = (allRecipes, recipeId) => {
  return allRecipes.filter(r => r.parentRecipeId === recipeId);
};

/**
 * Get the parent recipe
 * @param {Array} allRecipes - All recipes
 * @param {Object} recipe - Recipe object
 * @returns {Object|null} Parent recipe or null
 */
export const getParentRecipe = (allRecipes, recipe) => {
  if (!recipe.parentRecipeId) return null;
  return allRecipes.find(r => r.id === recipe.parentRecipeId) || null;
};

/**
 * Check if a recipe is a version (has a parent)
 * @param {Object} recipe - Recipe object
 * @returns {boolean}
 */
export const isRecipeVersion = (recipe) => {
  return !!recipe.parentRecipeId;
};

/**
 * Create a new version from an existing recipe
 * @param {Object} recipe - Original recipe
 * @param {string} newAuthorId - ID of user creating the version
 * @returns {Object} New recipe version (without ID - will be added when saved)
 */
export const createRecipeVersion = (recipe, newAuthorId) => {
  const version = {
    ...recipe,
    // Set parent relationship
    parentRecipeId: recipe.id,
    // Set new author
    authorId: newAuthorId,
    // Clear favorite status for new version
    isFavorite: false,
    // Add version metadata
    createdAt: new Date().toISOString(),
    versionCreatedFrom: recipe.title
  };
  
  // Remove the ID - will be generated on save
  delete version.id;
  
  return version;
};

/**
 * Get version number for a recipe
 * @param {Array} allRecipes - All recipes
 * @param {Object} recipe - Recipe object
 * @returns {number} Version number (0 for original, 1+ for versions)
 */
// Order of versions for numbering: by creation date, oldest first
const byCreatedAt = (a, b) => {
  const dateA = new Date(a.createdAt || 0);
  const dateB = new Date(b.createdAt || 0);
  return dateA - dateB;
};

export const getVersionNumber = (allRecipes, recipe) => {
  if (!recipe.parentRecipeId) return 0;
  
  const versions = getRecipeVersions(allRecipes, recipe.parentRecipeId);
  const sortedVersions = versions.sort(byCreatedAt);
  
  const index = sortedVersions.findIndex(v => v.id === recipe.id);
  return index >= 0 ? index + 1 : 0;
};

/**
 * Version numbers of all recipes that the recipe view shows with a version caption, in one pass
 * (for lists such as the recipe picker of the menu form, where getVersionNumber per row would scan
 * all recipes again and again).
 * Same rule as RecipeDetail: a group counts only if its original is among allRecipes and it has
 * at least one version. The original gets 0 ("Original"), versions 1, 2, … exactly like
 * getVersionNumber. Recipes without such a group are missing from the map.
 * @param {Array} allRecipes - All recipes
 * @returns {Map<string, number>} recipe id -> version number
 */
export const getVersionNumbers = (allRecipes) => {
  const numbers = new Map();
  if (!Array.isArray(allRecipes)) return numbers;

  const ids = new Set(allRecipes.map((r) => r?.id));
  const versionsByParent = new Map();
  allRecipes.forEach((r) => {
    if (!r?.parentRecipeId) return;
    if (!versionsByParent.has(r.parentRecipeId)) versionsByParent.set(r.parentRecipeId, []);
    versionsByParent.get(r.parentRecipeId).push(r);
  });

  versionsByParent.forEach((versions, parentId) => {
    if (!ids.has(parentId)) return;
    numbers.set(parentId, 0);
    versions.sort(byCreatedAt).forEach((version, index) => numbers.set(version.id, index + 1));
  });
  return numbers;
};

/**
 * Sort recipe versions according to priority:
 * 1. Favorited version (if exists)
 * 2. Own version (authored by current user, if exists and no favorite)
 * 3. Ascending version number (all others)
 * 
 * @param {Array} versions - Array of recipe versions to sort
 * @param {string} currentUserId - ID of current user
 * @param {Function} isFavoriteFunc - Function to check if recipe is favorite: (userId, recipeId) => boolean
 * @param {Array} allRecipes - All recipes (needed for version number calculation)
 * @returns {Array} Sorted array of recipe versions
 */
export const sortRecipeVersions = (versions, currentUserId, isFavoriteFunc, allRecipes) => {
  if (!versions || versions.length === 0) return [];
  
  // Create a copy to avoid mutating the original array
  const sortedVersions = [...versions];
  
  sortedVersions.sort((a, b) => {
    // Check if either is favorited
    const aIsFavorite = currentUserId && isFavoriteFunc ? isFavoriteFunc(currentUserId, a.id) : false;
    const bIsFavorite = currentUserId && isFavoriteFunc ? isFavoriteFunc(currentUserId, b.id) : false;
    
    // Priority 1: Favorited version comes first
    if (aIsFavorite && !bIsFavorite) return -1;
    if (!aIsFavorite && bIsFavorite) return 1;
    
    // Priority 2: Own version (if no favorite)
    if (!aIsFavorite && !bIsFavorite && currentUserId) {
      const aIsOwn = a.authorId === currentUserId;
      const bIsOwn = b.authorId === currentUserId;
      
      if (aIsOwn && !bIsOwn) return -1;
      if (!aIsOwn && bIsOwn) return 1;
    }
    
    // Priority 3: Sort by version number (ascending)
    if (allRecipes) {
      const aVersion = getVersionNumber(allRecipes, a);
      const bVersion = getVersionNumber(allRecipes, b);
      return aVersion - bVersion;
    }
    
    // Fallback: maintain original order
    return 0;
  });
  
  return sortedVersions;
};

/**
 * Group recipes by parent recipe (combines original and all versions into groups)
 * @param {Array} allRecipes - All recipes
 * @returns {Array} Array of recipe groups, each containing the primary recipe and all versions
 */
export const groupRecipesByParent = (allRecipes) => {
  const groups = [];
  const processedIds = new Set();
  
  allRecipes.forEach(recipe => {
    // Skip if already processed
    if (processedIds.has(recipe.id)) {
      return;
    }
    
    // If this is a version, find its parent
    if (recipe.parentRecipeId) {
      const parent = allRecipes.find(r => r.id === recipe.parentRecipeId);
      
      // If parent exists and not processed yet, create group with parent
      if (parent && !processedIds.has(parent.id)) {
        const versions = getRecipeVersions(allRecipes, parent.id);
        const allInGroup = [parent, ...versions];
        
        groups.push({
          primaryRecipe: parent,
          allRecipes: allInGroup,
          versionCount: versions.length + 1 // +1 for the original
        });
        
        // Mark all as processed
        allInGroup.forEach(r => processedIds.add(r.id));
      } else if (!parent) {
        // Parent is not in the filtered list (e.g. filtered out by cuisine type).
        // Show this version as a standalone group so it isn't silently dropped.
        groups.push({
          primaryRecipe: recipe,
          allRecipes: [recipe],
          versionCount: 1
        });
        processedIds.add(recipe.id);
      }
      // If parent already processed, this version was already included in that group
    } else {
      // This is an original recipe
      const versions = getRecipeVersions(allRecipes, recipe.id);
      const allInGroup = [recipe, ...versions];
      
      groups.push({
        primaryRecipe: recipe,
        allRecipes: allInGroup,
        versionCount: allInGroup.length
      });
      
      // Mark all as processed
      allInGroup.forEach(r => processedIds.add(r.id));
    }
  });
  
  return groups;
};
