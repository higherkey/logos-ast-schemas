let catalogData = [];
let selectedSchemaId = null;
let currentSchemaJson = null;

document.addEventListener('DOMContentLoaded', async () => {
  await loadCatalog();
  setupEventListeners();
  handleUrlRouting();
});

async function loadCatalog() {
  try {
    const res = await fetch('schemas/index.json');
    if (!res.ok) throw new Error('Failed to load catalog');
    const data = await res.json();
    catalogData = data.schemas || [];
    renderSidebarList(catalogData);
  } catch (err) {
    console.error('Error loading catalog:', err);
    document.getElementById('sidebar-list').innerHTML = `
      <div class="empty-state-msg">
        Unable to load schemas.
      </div>
    `;
  }
}

const SAFE_SCHEMA_FILE_RE = /^schemas\/[a-z0-9_.-]+\.json$/i;

function isSafeSchemaFile(file) {
  return typeof file === 'string' && SAFE_SCHEMA_FILE_RE.test(file) && !file.includes('..');
}

function renderSidebarList(schemas) {
  const container = document.getElementById('sidebar-list');
  if (!schemas || schemas.length === 0) {
    container.innerHTML = `
      <div class="empty-state-msg-sm">
        No systems match search.
      </div>
    `;
    return;
  }

  container.innerHTML = schemas.map(s => `
    <button type="button"
            class="sidebar-item ${s.id === selectedSchemaId ? 'active' : ''}"
            data-schema-id="${escapeHtml(s.id)}"
            role="option"
            aria-selected="${s.id === selectedSchemaId}">
      <span class="item-name">${escapeHtml(s.name)}</span>
      <div class="item-meta">${escapeHtml(s.license_type || '')} • ${escapeHtml(s.version || '')}${s.moves_count ? ` • ${escapeHtml(String(s.moves_count))} moves` : ''}</div>
    </button>
  `).join('');
}

function navigateTo(pageName) {
  const pages = ['overview', 'values', 'roadmap', 'registry'];
  pages.forEach(p => {
    const el = document.getElementById(`page-${p}`);
    if (el) el.classList.toggle('hidden', p !== pageName);
  });

  const links = document.querySelectorAll('.nav-link');
  links.forEach(l => {
    if (l.getAttribute('data-page') === pageName) {
      l.classList.add('active');
    } else {
      l.classList.remove('active');
    }
  });

  if (pageName === 'registry') {
    if (catalogData.length > 0 && !selectedSchemaId) {
      selectSchema(catalogData[0].id);
    }
    window.history.pushState(null, '', '#registry');
  } else {
    selectedSchemaId = null;
    window.history.pushState(null, '', `#${pageName}`);
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function selectSchema(schemaId) {
  selectedSchemaId = schemaId;
  renderSidebarList(getFilteredSchemas());

  const schemaMeta = catalogData.find(s => s.id === schemaId);
  if (!schemaMeta) return;

  const pages = ['overview', 'values', 'roadmap', 'registry'];
  pages.forEach(p => {
    const el = document.getElementById(`page-${p}`);
    if (el) el.classList.toggle('hidden', p !== 'registry');
  });

  const links = document.querySelectorAll('.nav-link');
  links.forEach(l => {
    if (l.getAttribute('data-page') === 'registry') {
      l.classList.add('active');
    } else {
      l.classList.remove('active');
    }
  });

  window.history.pushState(null, '', `#registry/${schemaId}`);

  document.getElementById('spec-title').textContent = `${schemaMeta.name} (${schemaMeta.version})`;
  document.getElementById('spec-meta').textContent = `Engine: ${schemaMeta.engine_family || schemaMeta.system_family} • License: ${schemaMeta.license_type} • Status: ${schemaMeta.status}${schemaMeta.moves_count ? ` • Moves: ${schemaMeta.moves_count}` : ''}`;

  const copyBtn = document.getElementById('spec-copy-btn');
  const downloadBtn = document.getElementById('spec-download-btn');
  const jsonBlock = document.getElementById('spec-json-code');
  const mechanicsBody = document.getElementById('spec-mechanics-body');

  const safeSchemaFile = isSafeSchemaFile(schemaMeta.schema_file) ? schemaMeta.schema_file : null;
  if (safeSchemaFile) {
    downloadBtn.href = safeSchemaFile;
    downloadBtn.setAttribute('download', `${schemaMeta.id}.json`);
  } else {
    downloadBtn.removeAttribute('href');
    downloadBtn.removeAttribute('download');
  }

  copyBtn.onclick = () => {
    if (!safeSchemaFile) return;
    const fullUrl = new URL(safeSchemaFile, window.location.href).href;
    navigator.clipboard.writeText(fullUrl).then(() => {
      copyBtn.textContent = '✓ Copied Endpoint URL';
      setTimeout(() => copyBtn.textContent = 'Copy Endpoint URL', 2000);
    });
  };

  jsonBlock.textContent = 'Loading AST schema execution tree...';
  switchSpecTab('json');

  try {
    if (!safeSchemaFile) throw new Error('Invalid schema file path');
    const res = await fetch(safeSchemaFile);
    currentSchemaJson = await res.json();
    jsonBlock.textContent = JSON.stringify(currentSchemaJson, null, 2);
    renderOutcomeBranches(currentSchemaJson);
    
    mechanicsBody.innerHTML = `
      This AST schema defines the deterministic execution rules for <strong>${escapeHtml(schemaMeta.name)}</strong> (${escapeHtml(schemaMeta.version)}). 
      Function Contract: <code>${escapeHtml(schemaMeta.function_contract || 'eval')}</code>.
      When a player triggers an action, the Project Logos core engine computes this exact formula tree without relying on probabilistic LLM text generation.
    `;
  } catch (err) {
    jsonBlock.textContent = `Error loading schema details: ${err.message}`;
    currentSchemaJson = null;
  }
}

function renderOutcomeBranches(json) {
  const container = document.getElementById('spec-branches-container');
  const evalObj = json?.ast_nodes?.evaluation;
  const legacyBranches = evalObj ? (evalObj.branches || evalObj.base_calculation || evalObj.degree_eval || []) : [];

  if (legacyBranches && legacyBranches.length > 0) {
    container.innerHTML = legacyBranches.map(b => `
      <div class="branch-item">
        <div class="branch-cond">IF ${escapeHtml(JSON.stringify(b.condition))}</div>
        <div class="branch-label">${escapeHtml(b.result || b.narrative || 'OUTCOME')}</div>
        <div class="branch-text">${escapeHtml(b.narrative_outcome || b.narrative || '')}</div>
      </div>
    `).join('');
    return;
  }

  const tiers = Array.isArray(json?.resolution?.tiers) ? json.resolution.tiers : [];
  if (tiers.length > 0) {
    container.innerHTML = tiers.map(t => `
      <div class="branch-item">
        <div class="branch-cond">WHEN ${escapeHtml(t.when || 'true')}</div>
        <div class="branch-label">${escapeHtml(t.id || 'TIER')}</div>
        <div class="branch-text">${escapeHtml(t.gm ? `GM move (${t.gm.style}): fallback ${t.gm.fallback}` : 'Deterministic resolution tier')}</div>
      </div>
    `).join('');
    return;
  }

  container.innerHTML = `
    <div class="branches-empty">
      No outcome branch visualizer available for this schema.
    </div>
  `;
}

function switchSpecTab(tabName) {
  const tabs = document.querySelectorAll('.tab-btn');
  tabs.forEach(t => t.classList.remove('active'));
  
  const activeTab = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
  if (activeTab) activeTab.classList.add('active');

  document.getElementById('tab-view-json').classList.toggle('hidden', tabName !== 'json');
  document.getElementById('tab-view-branches').classList.toggle('hidden', tabName !== 'branches');
  document.getElementById('tab-view-mechanics').classList.toggle('hidden', tabName !== 'mechanics');
}

function getFilteredSchemas() {
  const query = (document.getElementById('search-input')?.value || '').toLowerCase().trim();

  return catalogData.filter(s => {
    return !query || 
      String(s.name || '').toLowerCase().includes(query) ||
      String(s.description || '').toLowerCase().includes(query) ||
      String(s.engine_family || '').toLowerCase().includes(query) ||
      String(s.license_type || '').toLowerCase().includes(query);
  });
}

function setupEventListeners() {
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const filtered = getFilteredSchemas();
      renderSidebarList(filtered);
    });
  }

  document.querySelectorAll('[data-page], [data-nav]').forEach(el => {
    el.addEventListener('click', event => {
      const page = el.getAttribute('data-page') || el.getAttribute('data-nav');
      if (!page) return;
      if (el.tagName === 'A') event.preventDefault();
      navigateTo(page);
    });
  });

  document.querySelectorAll('.tab-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      switchSpecTab(btn.getAttribute('data-tab'));
    });
  });

  const sidebarList = document.getElementById('sidebar-list');
  if (sidebarList) {
    sidebarList.addEventListener('click', event => {
      const item = event.target.closest('.sidebar-item[data-schema-id]');
      if (item) selectSchema(item.getAttribute('data-schema-id'));
    });
    sidebarList.addEventListener('keydown', event => {
      const items = [...sidebarList.querySelectorAll('.sidebar-item[data-schema-id]')];
      const idx = items.indexOf(document.activeElement);
      if (idx < 0) return;
      if (event.key === 'ArrowDown' && idx + 1 < items.length) {
        event.preventDefault();
        items[idx + 1].focus();
      } else if (event.key === 'ArrowUp' && idx > 0) {
        event.preventDefault();
        items[idx - 1].focus();
      }
    });
  }

  window.addEventListener('popstate', handleUrlRouting);
}

function handleUrlRouting() {
  const hash = window.location.hash.replace('#', '');
  if (hash.startsWith('registry/')) {
    const schemaId = hash.replace('registry/', '');
    if (catalogData.some(s => s.id === schemaId)) {
      selectSchema(schemaId);
      return;
    }
  }
  
  if (hash === 'registry') {
    navigateTo('registry');
  } else if (hash === 'values') {
    navigateTo('values');
  } else if (hash === 'roadmap') {
    navigateTo('roadmap');
  } else {
    navigateTo('overview');
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, match => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[match]));
}
