// AssetHub AI — Main Application Controller

// Application State
const state = {
  activeTab: 'discover',
  searchResults: [],
  allFetchedResults: [], // Holds un-filtered results for fast client filtering
  projects: [],
  activeProject: null,
  activeProjectAssets: [],
  previewAsset: null,
  user: null
};

// DOM Elements & Event Listeners on load
document.addEventListener('DOMContentLoaded', async () => {
  console.log("App: DOM fully loaded. Initializing application.");
  
  // Initialize Auth
  await authService.init();
  state.user = await authService.getCurrentUser();
  updateUserInterfaceBadge();

  // Initial loads
  await loadProjects();
  loadInitialCuratedShowcase();
  
  // Load Recent Searches
  loadRecentSearches();
  
  // Set up settings inputs with cached localStorage if any
  loadConfigSettings();
});

// Update Header User Profile details
function updateUserInterfaceBadge() {
  const container = document.getElementById('user-profile-section');
  if (!container) return;

  const planClass = state.user.plan === 'pro' ? 'plan-pro' : 'plan-free';
  const planLabel = state.user.plan === 'pro' ? 'Pro Plan (Unlimited)' : 'Free Tier (30 Searches/mo)';
  
  container.innerHTML = `
    <span class="user-badge ${planClass}" style="cursor:pointer;" onclick="togglePlanUpgrade()">
      ${planLabel}
    </span>
  `;
}

// Simulate Upgrade for Demo
async function togglePlanUpgrade() {
  state.user = await authService.togglePlan();
  updateUserInterfaceBadge();
  alert(`Account switched to ${state.user.plan.toUpperCase()} plan.`);
}

// Navigation Tabs Router
function switchTab(tabId) {
  state.activeTab = tabId;
  
  // Update Tab Buttons UI
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.remove('active');
  });
  const activeBtn = document.getElementById(`tab-${tabId}`);
  if (activeBtn) activeBtn.classList.add('active');

  // Update Sections UI
  document.querySelectorAll('.tab-view').forEach(view => {
    view.classList.remove('active');
  });
  const activeView = document.getElementById(`view-${tabId}`);
  if (activeView) activeView.classList.add('active');

  if (tabId === 'workspaces') {
    loadProjects();
  } else if (tabId === 'settings') {
    updateSystemStatusPanel();
  }
}

// --- SEARCH & FILTER ENGINE ---

// Load Initial Featured/Curated Assets on startup
async function loadInitialCuratedShowcase() {
  const loader = document.getElementById('results-loader');
  const grid = document.getElementById('results-grid');
  
  if (loader) loader.classList.remove('hidden');
  if (grid) grid.innerHTML = '';

  try {
    // Call search with empty query just to fetch seed assets
    const response = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: "chair table lamp rug sofa bookshelf", filters: {} })
    });
    
    const data = await response.json();
    state.allFetchedResults = data.results || [];
    state.searchResults = [...state.allFetchedResults];
    
    renderSearchResults("Curated Showcase");
  } catch (err) {
    console.error("Failed to load initial curated showcase", err);
    // Hardcoded fallback seed assets rendering if server unavailable
    renderHardcodedFallback();
  } finally {
    if (loader) loader.classList.add('hidden');
  }
}

// Quick Style tags query execution
function quickSearch(styleQuery) {
  document.getElementById('search-input').value = styleQuery;
  executeSearch(styleQuery);
}

// Handle Form submit
function handleSearchSubmit(e) {
  e.preventDefault();
  const query = document.getElementById('search-input').value.trim();
  if (query) {
    executeSearch(query);
  }
}

// Primary Search execution
async function executeSearch(query) {
  const loader = document.getElementById('results-loader');
  const grid = document.getElementById('results-grid');
  const emptyState = document.getElementById('empty-state');
  const intentIndicator = document.getElementById('ai-intent-indicator');
  
  if (loader) loader.classList.remove('hidden');
  if (grid) grid.innerHTML = '';
  if (emptyState) emptyState.classList.add('hidden');
  if (intentIndicator) intentIndicator.classList.add('hidden');

  // Track search limits
  state.user = await authService.incrementSearchCount();
  updateUserInterfaceBadge();

  // Load client filter values to pass to query search
  const filters = getFilterValues();

  try {
    const response = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, filters })
    });
    
    const data = await response.json();
    state.allFetchedResults = data.results || [];
    state.searchResults = [...state.allFetchedResults];

    // Save recent search query
    saveRecentSearch(query);

    // Show AIparsed intent chips
    if (data.intent) {
      renderIntentChips(data.intent);
    }
    
    renderSearchResults(`Search Results for "${query}"`);
    
  } catch (err) {
    console.error("Search failed", err);
    grid.innerHTML = `<div class="empty-state-mini">Search request failed. Please check if Express server is running.</div>`;
  } finally {
    if (loader) loader.classList.add('hidden');
  }
}

// Render AI Intent Chip preview
function renderIntentChips(intent) {
  const indicator = document.getElementById('ai-intent-indicator');
  const chipsContainer = document.getElementById('ai-intent-chips');
  if (!indicator || !chipsContainer) return;

  chipsContainer.innerHTML = '';

  if (intent.category) {
    chipsContainer.innerHTML += `<span class="intent-chip">Category: ${intent.category}</span>`;
  }
  if (intent.style) {
    chipsContainer.innerHTML += `<span class="intent-chip">Style: ${intent.style}</span>`;
  }
  if (intent.room) {
    chipsContainer.innerHTML += `<span class="intent-chip">Layout: ${intent.room}</span>`;
  }
  
  // Keyword terms
  intent.keywords.forEach(kw => {
    chipsContainer.innerHTML += `<span class="intent-chip" style="opacity: 0.7;">"${kw}"</span>`;
  });

  // Confidence Rating
  const confText = intent.confidence === 'high' ? 'AI Match: 95%' : 'Low Confidence (Fallback)';
  chipsContainer.innerHTML += `<span class="intent-chip confidence-badge">${confText}</span>`;

  // If confidence is low, render a notice
  if (intent.confidence === 'low' && intent.clarification_prompt) {
    chipsContainer.innerHTML += `<span class="intent-chip" style="border-color: var(--red); color: var(--red);">${intent.clarification_prompt}</span>`;
  }

  indicator.classList.remove('hidden');
}

// Retrieve filter forms
function getFilterValues() {
  return {
    category: document.getElementById('filter-category').value,
    style: document.getElementById('filter-style').value,
    is_free: document.getElementById('filter-free').checked ? true : undefined,
    max_polys: document.getElementById('filter-polys').value
  };
}

// Live update slide bar poly labels
function updatePolyLabel(val) {
  const label = document.getElementById('poly-val');
  if (!label) return;
  
  if (val >= 100000) {
    label.innerText = "Any (100k)";
  } else {
    label.innerText = `${parseInt(val).toLocaleString()} max`;
  }
}

// Real-time client filters change application
function runFilterChange() {
  const filters = getFilterValues();
  const showCurated = document.getElementById('src-curated').checked;
  const showSketchfab = document.getElementById('src-sketchfab').checked;

  let temp = [...state.allFetchedResults];

  // Apply filters on client-side array
  if (filters.category) {
    temp = temp.filter(a => a.category.toLowerCase() === filters.category.toLowerCase());
  }
  if (filters.style) {
    temp = temp.filter(a => a.style.toLowerCase() === filters.style.toLowerCase());
  }
  if (filters.is_free !== undefined) {
    temp = temp.filter(a => a.is_free === filters.is_free);
  }
  if (filters.max_polys < 100000) {
    temp = temp.filter(a => (a.polygon_count || 0) <= filters.max_polys);
  }

  // Source filters
  temp = temp.filter(a => {
    if (a.source === 'Curated' && !showCurated) return false;
    if (a.source === 'Sketchfab' && !showSketchfab) return false;
    return true;
  });

  state.searchResults = temp;
  
  // Sort if needed
  sortResults();
  
  renderSearchResults("Filtered Results");
}

// Sort Result List
function sortResults() {
  const val = document.getElementById('sort-select').value;
  
  if (val === 'low-poly') {
    state.searchResults.sort((a, b) => (a.polygon_count || 999999) - (b.polygon_count || 999999));
  } else if (val === 'high-poly') {
    state.searchResults.sort((a, b) => (b.polygon_count || 0) - (a.polygon_count || 0));
  } else if (val === 'alphabetical') {
    state.searchResults.sort((a, b) => a.title.localeCompare(b.title));
  } else {
    // Relevance (Curated/Seeded first, then alphabetically)
    state.searchResults.sort((a, b) => {
      if (a.source === 'Curated' && b.source !== 'Curated') return -1;
      if (a.source !== 'Curated' && b.source === 'Curated') return 1;
      return 0;
    });
  }
  renderSearchResults("Sorted Results");
}

// Reset filters form
function clearFilters() {
  document.getElementById('filter-category').value = "";
  document.getElementById('filter-style').value = "";
  document.getElementById('filter-free').checked = true;
  document.getElementById('filter-polys').value = 100000;
  document.getElementById('poly-val').innerText = "Any (100k)";
  document.getElementById('src-curated').checked = true;
  document.getElementById('src-sketchfab').checked = true;

  state.searchResults = [...state.allFetchedResults];
  renderSearchResults();
}

// Render Asset Cards Grid
function renderSearchResults(headerTitle = "Search Results") {
  const grid = document.getElementById('results-grid');
  const countTitle = document.getElementById('results-count-title');
  const emptyState = document.getElementById('empty-state');
  
  if (!grid) return;

  grid.innerHTML = '';
  
  if (countTitle && state.searchResults.length > 0) {
    countTitle.innerText = `${headerTitle} (${state.searchResults.length})`;
  }

  if (state.searchResults.length === 0) {
    if (emptyState) emptyState.classList.remove('hidden');
    if (countTitle) countTitle.innerText = "No Assets Found";
    return;
  }

  if (emptyState) emptyState.classList.add('hidden');

  state.searchResults.forEach(asset => {
    const card = document.createElement('div');
    card.className = 'asset-card';
    
    // Poly count text helper
    const polyText = asset.polygon_count 
      ? `${asset.polygon_count.toLocaleString()} polys` 
      : 'Mid-Poly';

    const sourceBadgeClass = asset.source === 'Curated' ? 'source-curated' : 'source-sketchfab';
    const priceText = asset.is_free ? 'Free' : 'Premium';

    // Image/Placeholder Card Render
    let mediaHtml = '';
    if (asset.thumbnail_url) {
      mediaHtml = `<img src="${asset.thumbnail_url}" class="card-img" alt="${asset.title}" onerror="this.onerror=null; this.parentNode.innerHTML=getPlaceholderIconHtml('${asset.category}', '${asset.title}')">`;
    } else {
      mediaHtml = getPlaceholderIconHtml(asset.category, asset.title);
    }

    card.innerHTML = `
      <div class="card-media">
        <span class="source-tag ${sourceBadgeClass}">${asset.source}</span>
        <span class="price-tag">${priceText}</span>
        ${mediaHtml}
      </div>
      <div class="card-content">
        <div class="card-meta-row">
          <span>${asset.category} &middot; ${asset.style}</span>
          <span>${polyText}</span>
        </div>
        <h4>${asset.title}</h4>
        <div class="card-tags">
          ${asset.tags.slice(0, 3).map(tag => `<span class="card-tag-badge">#${tag}</span>`).join('')}
        </div>
        <div class="card-actions">
          <button class="btn-secondary" onclick="openPreviewModal('${asset.id}')">Inspect</button>
          <button class="btn-primary" onclick="quickSaveAsset('${asset.id}')">Save</button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

// Decorative placeholder generator for models without thumbnails
function getPlaceholderIconHtml(category, title) {
  let icon = '🛋️';
  let gradient = 'linear-gradient(135deg, #1e1e24, #121215)';
  
  if (category === 'Lighting') { icon = '💡'; gradient = 'linear-gradient(135deg, #2b2b1a, #121215)'; }
  else if (category === 'Rug') { icon = '🧶'; gradient = 'linear-gradient(135deg, #2a1e2b, #121215)'; }
  else if (category === 'Plant') { icon = '🌿'; gradient = 'linear-gradient(135deg, #1e2b21, #121215)'; }
  else if (category === 'Table') { icon = '🪵'; gradient = 'linear-gradient(135deg, #2b251e, #121215)'; }
  else if (category === 'Decor') { icon = '🏺'; gradient = 'linear-gradient(135deg, #271f2b, #121215)'; }
  else if (category === 'Storage') { icon = '🗄️'; gradient = 'linear-gradient(135deg, #1f252b, #121215)'; }
  
  return `
    <div class="card-media-fallback" style="background: ${gradient}">
      <span class="card-media-fallback-icon">${icon}</span>
      <span style="font-size: 0.8rem; font-weight: 500; opacity: 0.8;">3D asset model</span>
    </div>
  `;
}

// Injects hardcoded display card if the database/express fails entirely
function renderHardcodedFallback() {
  state.searchResults = [
    {
      id: "fallback-1",
      title: "Japandi Boucle Lounge Chair (Local)",
      category: "Chair",
      style: "Japandi",
      source: "Curated",
      source_url: "#",
      thumbnail_url: "/images/seed/japandi_chair.png",
      tags: ["chair", "boucle", "lounge"],
      polygon_count: 12000,
      license: "CC-BY",
      is_free: true
    }
  ];
  renderSearchResults("FallbackCurated");
}

// --- ASSET PREVIEW MODAL ---

function openPreviewModal(assetId) {
  // Find asset detail
  const asset = state.searchResults.find(a => a.id === assetId) || 
                state.allFetchedResults.find(a => a.id === assetId) ||
                state.activeProjectAssets.find(a => a.id === assetId);
                
  if (!asset) return;

  state.previewAsset = asset;
  
  // Set modal text contents
  document.getElementById('modal-title').innerText = asset.title;
  document.getElementById('modal-category').innerText = `Category: ${asset.category}`;
  document.getElementById('modal-style').innerText = `Style: ${asset.style}`;
  document.getElementById('modal-polys').innerText = asset.polygon_count ? asset.polygon_count.toLocaleString() : 'Mid-Poly';
  document.getElementById('modal-license').innerText = asset.license || 'Royalty Free';
  document.getElementById('modal-price').innerText = asset.is_free ? 'Free (Direct Download)' : 'Premium (Paid)';
  
  // Badge source styling
  const badge = document.getElementById('modal-source-badge');
  badge.innerText = asset.source;
  badge.className = 'asset-source-badge ' + (asset.source === 'Curated' ? 'source-curated' : 'source-sketchfab');
  
  // Source CTA URL link
  const cta = document.getElementById('modal-source-cta');
  cta.href = asset.source_url;
  cta.innerText = asset.source === 'Curated' ? 'Visit Curator Catalog' : 'Visit Sketchfab Source';

  // Load preview image
  const imgContainer = document.getElementById('modal-img-container');
  if (asset.thumbnail_url) {
    imgContainer.innerHTML = `<img src="${asset.thumbnail_url}" alt="${asset.title}" onerror="this.onerror=null; this.parentNode.innerHTML=getPlaceholderIconHtml('${asset.category}', '${asset.title}')">`;
  } else {
    imgContainer.innerHTML = getPlaceholderIconHtml(asset.category, asset.title);
  }

  // Populate projects dropdown select
  const select = document.getElementById('modal-project-select');
  select.innerHTML = '';
  if (state.projects.length === 0) {
    select.innerHTML = `<option value="">No Active Workspaces Found</option>`;
  } else {
    state.projects.forEach(p => {
      select.innerHTML += `<option value="${p.id}">${p.name} (${p.room_type})</option>`;
    });
  }

  // Reset notes form
  document.getElementById('modal-bookmark-notes').value = '';

  // Render Similar Assets (Phase 2)
  renderSimilarAssets(asset);

  document.getElementById('preview-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('preview-modal').classList.add('hidden');
  state.previewAsset = null;
}

// Quick Bookmark button action on main catalog view (automatically saves to active project if selected)
async function quickSaveAsset(assetId) {
  const asset = state.searchResults.find(a => a.id === assetId) || state.allFetchedResults.find(a => a.id === assetId);
  if (!asset) return;

  if (state.projects.length === 0) {
    alert("Please create a workspace project first under the 'Workspaces' tab!");
    switchTab('workspaces');
    return;
  }

  // Save to either current active project, or first project
  const project = state.activeProject || state.projects[0];
  
  try {
    const res = await fetch(`/api/projects/${project.id}/assets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ asset, notes: "Quick saved from catalog view." })
    });
    
    if (res.ok) {
      alert(`Saved "${asset.title}" to board "${project.name}"!`);
      // Update counts if in project view
      if (state.activeProject && state.activeProject.id === project.id) {
        selectProject(project.id);
      }
    }
  } catch (err) {
    console.error("Quick save failed", err);
  }
}

// Add to Project from Detailed Modal form submission
async function saveAssetToActiveProject() {
  if (!state.previewAsset) return;

  const projectId = document.getElementById('modal-project-select').value;
  const notes = document.getElementById('modal-bookmark-notes').value.trim();

  if (!projectId) {
    alert("Please create or select a Workspace Project first!");
    return;
  }

  try {
    const res = await fetch(`/api/projects/${projectId}/assets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ asset: state.previewAsset, notes })
    });

    if (res.ok) {
      closeModal();
      alert("Asset added to workspace collection successfully!");
      // If we are looking at this project, reload details
      if (state.activeProject && state.activeProject.id === projectId) {
        selectProject(projectId);
      }
    } else {
      const err = await res.json();
      alert(`Save error: ${err.error}`);
    }
  } catch (e) {
    console.error("Save asset failed", e);
  }
}

// --- PROJECT WORKSPACE ENGINE (Phase 1.5) ---

async function loadProjects() {
  try {
    const res = await fetch('/api/projects');
    state.projects = await res.json();
    
    renderProjectsSidebar();
  } catch (err) {
    console.error("Failed to load projects list", err);
  }
}

function renderProjectsSidebar() {
  const container = document.getElementById('projects-list');
  if (!container) return;

  container.innerHTML = '';
  
  if (state.projects.length === 0) {
    container.innerHTML = `<p class="muted" style="font-size: 0.9rem; padding: 0.5rem 0;">No active projects. Create one above.</p>`;
    return;
  }

  state.projects.forEach(p => {
    const btn = document.createElement('button');
    btn.className = `project-item ${state.activeProject && state.activeProject.id === p.id ? 'active' : ''}`;
    btn.onclick = () => selectProject(p.id);
    
    btn.innerHTML = `
      <span class="project-item-title">${p.name}</span>
      <span class="project-item-meta">${p.room_type}</span>
    `;
    container.appendChild(btn);
  });
}

async function selectProject(projectId) {
  const noSelect = document.getElementById('no-project-selected');
  const details = document.getElementById('project-workspace-content');
  
  if (!details || !noSelect) return;

  try {
    // 1. Set active project details
    const proj = state.projects.find(p => p.id === projectId);
    if (!proj) return;
    state.activeProject = proj;

    // Refresh active state styling in sidebar
    renderProjectsSidebar();

    // 2. Fetch bookmarks
    const res = await fetch(`/api/projects/${projectId}/assets`);
    state.activeProjectAssets = await res.json();

    // 3. Render content details
    document.getElementById('active-project-name').innerText = proj.name;
    document.getElementById('active-project-desc').innerText = proj.description || 'No description provided for this board.';
    document.getElementById('active-project-room').innerText = proj.room_type;
    document.getElementById('saved-assets-count').innerText = state.activeProjectAssets.length;

    // Bind Delete handler
    const deleteBtn = document.getElementById('btn-delete-project');
    deleteBtn.onclick = () => deleteActiveProject(proj.id);

    // Reset Gap Analysis UI panels on load
    resetGapAnalyzerUI();

    // Reset Sync banner & Enable open folder button on load
    const progressBanner = document.getElementById('sync-progress-banner');
    if (progressBanner) progressBanner.classList.add('hidden');

    const openFolderBtn = document.getElementById('btn-open-folder');
    if (openFolderBtn) openFolderBtn.removeAttribute('disabled');
    
    renderProjectAssetsGrid();

    noSelect.classList.add('hidden');
    details.classList.remove('hidden');

  } catch (err) {
    console.error("Failed loading selected project details", err);
  }
}

function renderProjectAssetsGrid() {
  const grid = document.getElementById('saved-assets-grid');
  const empty = document.getElementById('saved-assets-empty');
  
  if (!grid || !empty) return;

  grid.innerHTML = '';

  if (state.activeProjectAssets.length === 0) {
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');

  state.activeProjectAssets.forEach(asset => {
    const card = document.createElement('div');
    card.className = 'saved-asset-card';
    
    const mediaHtml = asset.thumbnail_url 
      ? `<img src="${asset.thumbnail_url}" alt="${asset.title}" onerror="this.onerror=null; this.parentNode.innerHTML=getPlaceholderIconHtml('${asset.category}', '${asset.title}')">`
      : getPlaceholderIconHtml(asset.category, asset.title);

    card.innerHTML = `
      <div class="saved-asset-media" onclick="openPreviewModal('${asset.id}')" style="cursor: pointer;">
        ${mediaHtml}
      </div>
      <div class="saved-asset-info">
        <h4 onclick="openPreviewModal('${asset.id}')" style="cursor: pointer;">${asset.title}</h4>
        <div class="saved-asset-notes">
          <span>${asset.notes || 'No design notes.'}</span>
        </div>
        <div class="saved-asset-footer">
          <span style="font-size: 0.75rem; color: var(--gold); font-weight:600;">${asset.category}</span>
          <button class="btn-mini-danger" onclick="removeAssetFromProject('${asset.id}')">Remove</button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

// Remove bookmark
async function removeAssetFromProject(assetId) {
  if (!state.activeProject) return;

  if (!confirm("Are you sure you want to remove this asset from the workspace?")) return;

  try {
    const res = await fetch(`/api/projects/${state.activeProject.id}/assets/${assetId}`, {
      method: 'DELETE'
    });
    
    if (res.ok) {
      // Reload Workspace grid
      selectProject(state.activeProject.id);
    }
  } catch (err) {
    console.error("Failed to remove bookmark asset", err);
  }
}

// Delete whole project board
async function deleteActiveProject(id) {
  if (!confirm("Are you sure you want to permanently delete this design workspace? This will clear all saved bookmarks!")) return;

  try {
    const res = await fetch(`/api/projects/${id}`, {
      method: 'DELETE'
    });
    
    if (res.ok) {
      state.activeProject = null;
      state.activeProjectAssets = [];
      
      // Hide container panel
      document.getElementById('project-workspace-content').classList.add('hidden');
      document.getElementById('no-project-selected').classList.remove('hidden');

      loadProjects();
    }
  } catch (err) {
    console.error("Failed to delete workspace board", err);
  }
}

// Create Workspace Modal Handlers
function openNewProjectModal() {
  document.getElementById('new-project-modal').classList.remove('hidden');
}

function closeNewProjectModal() {
  document.getElementById('new-project-modal').classList.add('hidden');
  document.getElementById('new-project-form').reset();
}

async function handleNewProject(e) {
  e.preventDefault();
  const name = document.getElementById('new-proj-name').value.trim();
  const room_type = document.getElementById('new-proj-room').value;
  const description = document.getElementById('new-proj-desc').value.trim();

  if (!name) return;

  try {
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, room_type, description })
    });
    
    if (res.ok) {
      const newProj = await res.json();
      closeNewProjectModal();
      await loadProjects();
      // Auto-select the newly created workspace
      selectProject(newProj.id);
    }
  } catch (err) {
    console.error("Failed creating new workspace project board", err);
  }
}

// --- AI ROOM GAP ANALYZER TRIGGER ---

function resetGapAnalyzerUI() {
  document.getElementById('gap-intro').classList.remove('hidden');
  document.getElementById('gap-results').classList.add('hidden');
  document.getElementById('gap-loader').classList.add('hidden');
  document.getElementById('gap-chips').innerHTML = '';
}

async function triggerGapAnalysis() {
  if (!state.activeProject) return;

  const intro = document.getElementById('gap-intro');
  const loader = document.getElementById('gap-loader');
  const results = document.getElementById('gap-results');
  
  if (intro) intro.classList.add('hidden');
  if (loader) loader.classList.remove('hidden');
  if (results) results.classList.add('hidden');

  try {
    // Send saved project assets details to API for style/completness check
    const response = await fetch('/api/analyze-room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assets: state.activeProjectAssets })
    });

    const data = await response.json();

    // Render results
    document.getElementById('gap-style-val').innerText = data.detected_style;
    document.getElementById('gap-room-val').innerText = data.detected_room;

    const chipsBox = document.getElementById('gap-chips');
    chipsBox.innerHTML = '';

    if (data.recommendations && data.recommendations.length > 0) {
      data.recommendations.forEach(rec => {
        const item = document.createElement('div');
        item.className = 'gap-rec-item';
        
        item.innerHTML = `
          <div class="gap-rec-cat">${rec.category} recommendation</div>
          <div class="gap-rec-reason">${rec.reason}</div>
          <button class="btn-gap-search" onclick="runGapRecommendationSearch('${rec.suggested_query}', '${rec.category}')">
            Search style: "${rec.suggested_query}"
          </button>
        `;
        chipsBox.appendChild(item);
      });
    } else {
      chipsBox.innerHTML = `<p class="muted" style="font-size:0.85rem;">Room layout looks complete! AI detected no immediate gaps.</p>`;
    }

    if (loader) loader.classList.add('hidden');
    if (results) results.classList.remove('hidden');

  } catch (err) {
    console.error("Room Gap Analysis execution failed", err);
    if (loader) loader.classList.add('hidden');
    if (intro) intro.classList.remove('hidden');
    alert("Gap analysis failed. Please verify API configuration connection.");
  }
}

// Click recommendation search redirects to catalog view
function runGapRecommendationSearch(query, category) {
  // Update UI forms on Discover panel
  document.getElementById('search-input').value = query;
  document.getElementById('filter-category').value = category;
  
  switchTab('discover');
  executeSearch(query);
}

// Download Workspace manifest list as CSV file
function exportCSV() {
  if (!state.activeProject || state.activeProjectAssets.length === 0) {
    alert("No saved assets to export!");
    return;
  }

  const headers = ["Title", "Category", "Style", "Polygon Count", "License", "Source Platform", "URL Link", "Saved Notes"];
  const rows = state.activeProjectAssets.map(a => [
    a.title.replace(/"/g, '""'),
    a.category,
    a.style,
    a.polygon_count || "Unknown",
    a.license || "Royalty Free",
    a.source,
    a.source_url,
    (a.notes || "").replace(/"/g, '""')
  ]);

  let csvContent = "data:text/csv;charset=utf-8,";
  csvContent += headers.map(h => `"${h}"`).join(",") + "\n";
  csvContent += rows.map(r => r.map(cell => `"${cell}"`).join(",")).join("\n");

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  
  const filename = `${state.activeProject.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_workspace.csv`;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  
  link.click();
  document.body.removeChild(link);
}

// --- SYSTEM CONFIG / DEVELOPER SETTINGS PANEL ---

function loadConfigSettings() {
  const cachedGeminiKey = localStorage.getItem('cfg_gemini_key') || "";
  const cachedSupabaseUrl = localStorage.getItem('cfg_supabase_url') || "";
  const cachedSupabaseKey = localStorage.getItem('cfg_supabase_key') || "";

  document.getElementById('cfg-gemini-key').value = cachedGeminiKey;
  document.getElementById('cfg-supabase-url').value = cachedSupabaseUrl;
  document.getElementById('cfg-supabase-key').value = cachedSupabaseKey;
}

function saveSettings(e) {
  e.preventDefault();
  const gemini = document.getElementById('cfg-gemini-key').value.trim();
  const supUrl = document.getElementById('cfg-supabase-url').value.trim();
  const supKey = document.getElementById('cfg-supabase-key').value.trim();

  // Save configurations in local storage
  localStorage.setItem('cfg_gemini_key', gemini);
  localStorage.setItem('cfg_supabase_url', supUrl);
  localStorage.setItem('cfg_supabase_key', supKey);

  alert("System configurations saved locally! (In a production deployment, these variables would be written to the server's secure processes).");
  updateSystemStatusPanel();
}

function updateSystemStatusPanel() {
  const geminiVal = localStorage.getItem('cfg_gemini_key');
  const supUrl = localStorage.getItem('cfg_supabase_url');

  const engineLabel = document.getElementById('info-db-mode');
  const aiLabel = document.getElementById('info-ai-status');

  if (supUrl) {
    engineLabel.innerText = "SUPABASE DATABASE CLIENT (POSTGRESQL)";
    engineLabel.style.color = "var(--blue)";
  } else {
    engineLabel.innerText = "LOCAL MOCK FILE STORAGE (data/local_db.json)";
    engineLabel.style.color = "var(--gold)";
  }

  if (geminiVal) {
    aiLabel.innerText = "GEMINI AI POWERED SEMANTIC AGENT (ACTIVE)";
    aiLabel.style.color = "#10b981"; // Green
  } else {
    aiLabel.innerText = "REGEX HEURISTIC INTENT PARSER (LOCAL FALLBACK)";
    aiLabel.style.color = "var(--text-muted)";
  }
}

// Resets/Re-seeds local file DB
async function resetLocalDB() {
  if (!confirm("Are you sure you want to restore the database to seed assets? This will erase all custom projects and bookmarks.")) return;
  
  localStorage.clear();
  loadConfigSettings();
  
  // Call initialization logic or reload app
  alert("Database caches cleared. Page will refresh to restore seeds.");
  window.location.reload();
}

// --- RECENT SEARCHES persistency (Phase 1.5) ---

function saveRecentSearch(query) {
  if (!query || query.length < 3) return;
  
  // Get existing searches
  let searches = [];
  try {
    const raw = localStorage.getItem('assethub_recent_searches');
    if (raw) searches = JSON.parse(raw);
  } catch (e) {
    searches = [];
  }
  
  // Clean and dedup query
  const cleanQ = query.trim();
  searches = searches.filter(q => q.toLowerCase() !== cleanQ.toLowerCase());
  
  // Add to start
  searches.unshift(cleanQ);
  
  // Cap at 10 items
  searches = searches.slice(0, 10);
  
  localStorage.setItem('assethub_recent_searches', JSON.stringify(searches));
  loadRecentSearches();
}

function loadRecentSearches() {
  const container = document.getElementById('recent-searches-container');
  const chipsBox = document.getElementById('recent-searches-chips');
  if (!container || !chipsBox) return;
  
  let searches = [];
  try {
    const raw = localStorage.getItem('assethub_recent_searches');
    if (raw) searches = JSON.parse(raw);
  } catch (e) {
    searches = [];
  }
  
  if (searches.length === 0) {
    container.classList.add('hidden');
    return;
  }
  
  chipsBox.innerHTML = '';
  // Show top 5 recent searches
  searches.slice(0, 5).forEach(q => {
    const chip = document.createElement('button');
    chip.className = 'style-chip';
    chip.innerText = q;
    chip.onclick = () => {
      document.getElementById('search-input').value = q;
      executeSearch(q);
    };
    chipsBox.appendChild(chip);
  });
  
  container.classList.remove('hidden');
}

// --- SIMILAR ASSETS computations (Phase 2) ---

function renderSimilarAssets(activeAsset) {
  const container = document.getElementById('modal-similar-assets');
  if (!container) return;
  
  container.innerHTML = '';
  
  // Gather potential similarities
  // Scan all loaded assets excluding the current one
  const pool = state.allFetchedResults.filter(a => a.id !== activeAsset.id);
  
  // Scoring: 3 points for matching category, 1 point for matching style
  const scored = pool.map(a => {
    let score = 0;
    if (a.category && activeAsset.category && a.category.toLowerCase() === activeAsset.category.toLowerCase()) {
      score += 3;
    }
    if (a.style && activeAsset.style && a.style.toLowerCase() === activeAsset.style.toLowerCase()) {
      score += 1;
    }
    return { asset: a, score };
  });
  
  // Sort by score descending and filter out zero scores if possible
  // If all scores are zero, just sort alphabetically or grab random items
  scored.sort((a, b) => b.score - a.score);
  
  const matches = scored.slice(0, 4).map(item => item.asset);
  
  if (matches.length === 0) {
    container.innerHTML = `<p class="muted" style="font-size: 0.85rem; padding: 0.5rem 0;">No similar assets discovered in current catalog.</p>`;
    return;
  }
  
  matches.forEach(a => {
    const card = document.createElement('div');
    card.className = 'similar-card';
    card.onclick = () => openPreviewModal(a.id);
    
    const mediaHtml = a.thumbnail_url 
      ? `<img src="${a.thumbnail_url}" alt="${a.title}" onerror="this.onerror=null; this.parentNode.innerHTML='<div class=&quot;similar-card-media-fallback&quot;>🛋️</div>'">`
      : `<div class="similar-card-media-fallback">🛋️</div>`;
      
    card.innerHTML = `
      <div class="similar-card-media">
        ${mediaHtml}
      </div>
      <div class="similar-card-info">
        <div class="similar-card-title">${a.title}</div>
        <div class="similar-card-meta">${a.category} &middot; ${a.style}</div>
      </div>
    `;
    container.appendChild(card);
  });
}

// --- LOCAL ASSET SYNC ENGINE (Phase 3/4) ---

async function syncProjectModels() {
  if (!state.activeProject) return;
  
  const projectId = state.activeProject.id;
  const banner = document.getElementById('sync-progress-banner');
  const title = document.getElementById('sync-status-title');
  const msg = document.getElementById('sync-status-msg');
  const spinner = document.getElementById('sync-status-spinner');

  if (banner) banner.classList.remove('hidden');
  if (title) title.innerText = "Synchronizing 3D Assets...";
  if (msg) msg.innerText = "Connecting to models on the web and building directories.";
  if (spinner) spinner.style.display = "block";

  try {
    const res = await fetch(`/api/projects/${projectId}/sync-downloads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });

    if (res.ok) {
      const data = await res.json();
      if (title) title.innerText = "Synchronization Complete!";
      if (msg) msg.innerHTML = `Successfully synced <strong>${data.count}</strong> model subfolders inside <span class="gold">${data.directory}</span>.`;
      if (spinner) spinner.style.display = "none";
      alert(`Successfully synchronized ${data.count} models! Click "Open Folder" to view them.`);
    } else {
      const err = await res.json();
      if (title) title.innerText = "Sync Failed";
      if (msg) msg.innerText = `Error: ${err.error || 'Failed to download files.'}`;
      if (spinner) spinner.style.display = "none";
    }
  } catch (err) {
    console.error("Local sync API call failed", err);
    if (title) title.innerText = "Sync Connection Error";
    if (msg) msg.innerText = "Could not reach local Node.js server processes.";
    if (spinner) spinner.style.display = "none";
  }
}

async function openDownloadsFolder() {
  if (!state.activeProject) return;
  
  const projectId = state.activeProject.id;
  try {
    const res = await fetch(`/api/projects/${projectId}/open-folder`, {
      method: 'POST'
    });
    const data = await res.json();
    if (!res.ok) {
      alert(`Failed to open folder: ${data.error}`);
    }
  } catch (err) {
    console.error("Failed to trigger open folder command", err);
    alert("Could not communicate with local Express server.");
  }
}
