// Elements
const fetchBtn = document.getElementById('fetchBtn');
const refreshBtn = document.getElementById('refreshBtn');
const langSelect = document.getElementById('language');
const statusEl = document.getElementById('status');
const result = document.getElementById('result');
const repoName = document.getElementById('repoName');
const repoDesc = document.getElementById('repoDesc');
const stars = document.getElementById('stars');
const forks = document.getElementById('forks');
const issues = document.getElementById('issues');
const tokenInput = document.getElementById('token');

let lastLanguage = null;

// Button ripple position
function setRipple(e) {
    const btn = e.currentTarget;
    const rect = btn.getBoundingClientRect();
    btn.style.setProperty('--x', `${e.clientX - rect.left}px`);
    btn.style.setProperty('--y', `${e.clientY - rect.top}px`);
}
fetchBtn.addEventListener('pointerdown', setRipple);
refreshBtn.addEventListener('pointerdown', setRipple);

// Status helpers
function showToast(type, text, withSpinner = false) {
    statusEl.innerHTML = '';
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    if (withSpinner) {
        const spinner = document.createElement('div');
        spinner.className = 'loader';
        toast.appendChild(spinner);
    }
    const span = document.createElement('span');
    span.textContent = text;
    toast.appendChild(span);
    statusEl.appendChild(toast);
}

function setLoading(msg) {
    showToast('warn', msg, true);
    result.classList.add('hidden');
    result.classList.remove('show');
    refreshBtn.classList.add('hidden');
}

function setError(msg) {
    showToast('error', msg);
    result.classList.add('hidden');
    result.classList.remove('show');
    refreshBtn.classList.add('hidden');
    // Shake effect
    statusEl.animate(
        [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }],
        { duration: 300, iterations: 1, easing: 'ease-out' }
    );
}

function setEmpty(msg) {
    showToast('warn', msg);
    result.classList.add('hidden');
    result.classList.remove('show');
    refreshBtn.classList.add('hidden');
}

function animateCount(el, to) {
    const from = parseInt(el.textContent || '0', 10) || 0;
    const target = Number(to) || 0;
    const duration = 600;
    const start = performance.now();
    function tick(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // easeInOut
        const val = Math.round(from + (target - from) * eased);
        el.textContent = val.toLocaleString();
        if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

function showRepo(repo) {
    statusEl.innerHTML = '';
    const url = repo.html_url || '#';
    const name = repo.full_name || repo.name || 'Unknown';
    const desc = repo.description || 'No description';

    repoName.innerHTML = `<a href="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(name)} ↗</a>`;
    repoDesc.textContent = desc;

    // Animate counts
    animateCount(stars, repo.stargazers_count ?? 0);
    animateCount(forks, repo.forks_count ?? 0);
    animateCount(issues, repo.open_issues_count ?? 0);

    result.classList.remove('hidden');
    // Trigger entrance animation after next frame
    requestAnimationFrame(() => result.classList.add('show'));
    refreshBtn.classList.remove('hidden');
}

function escapeHtml(s) {
    return String(s)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function buildHeaders() {
    const headers = { 'Accept': 'application/vnd.github+json' };
    const token = tokenInput.value.trim();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
}

async function fetchJson(url) {
    const res = await fetch(url, { headers: buildHeaders() });
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`GitHub API error ${res.status}: ${text || res.statusText}`);
    }
    return res.json();
}

// Random selection from GitHub Search API within its pagination window
async function getRandomRepoByLanguage(language) {
    const apiBase = 'https://api.github.com/search/repositories';
    const qualifier = `language:${encodeURIComponent(language)}`;
    const q = qualifier;
    const perPage = 30;

    // Get total count
    const urlCount = `${apiBase}?q=${q}&per_page=1&page=1`;
    const meta = await fetchJson(urlCount);
    const total = Math.min(meta.total_count || 0, 1000);
    if (total === 0) return null;

    // Random page and item
    const totalPages = Math.ceil(total / perPage);
    const randomPage = Math.floor(Math.random() * totalPages) + 1;
    const urlPage = `${apiBase}?q=${q}&per_page=${perPage}&page=${randomPage}`;
    const pageData = await fetchJson(urlPage);
    const items = pageData.items || [];
    if (items.length === 0) return null;

    const randomIndex = Math.floor(Math.random() * items.length);
    return items[randomIndex];
}

async function handleFetch(initial = true) {
    const lang = initial ? langSelect.value : lastLanguage || langSelect.value;
    lastLanguage = lang;
    setLoading(`Finding a cool ${lang} repository...`);
    try {
        const repo = await getRandomRepoByLanguage(lang);
        if (!repo) {
            setEmpty(`No repositories found for "${lang}". Try another language or add more qualifiers.`);
            return;
        }
        showRepo(repo);
    } catch (e) {
        if (String(e.message || '').includes('403')) {
            setError(`Rate limited or forbidden. Add a GitHub token and try again. (${e.message})`);
        } else {
            setError(`Failed to fetch repository. ${e.message}`);
        }
    }
}

fetchBtn.addEventListener('click', () => handleFetch(true));
refreshBtn.addEventListener('click', () => handleFetch(false));

// Keyboard accessibility: Enter triggers fetch on select focus
langSelect.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleFetch(true);
});

// Optional: Start with a random pick to delight
// handleFetch(true);
