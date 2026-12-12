// 1. Configuration
const STORAGE_KEYS = {
	library: 'forma-library-templates-v1',
	appearance: 'forma-library-appearance-v1',
	profile: 'forma-library-profile-v1'
};

const DEFAULT_APPEARANCE = {
	mode: 'dark',
	start: '#a8ed72',
	end: '#f18472'
};

const STORAGE_LIMIT = 20;
const CATEGORY_COLORS = ['dot-coral', 'dot-blue', 'dot-green', 'dot-yellow'];
const DEFAULT_PROFILE = {
	displayName: 'Alex Morgan',
	username: 'alexmorgan',
	about: '',
	interests: [],
	privacy: 'private',
	avatarImage: '',
	headerImage: ''
};

// 2. DOM elements
const DOM = {
	grid: document.querySelector('#template-grid'),
	overviewView: document.querySelector('#overview-view'),
	catalogSection: document.querySelector('#catalog'),
	viewLinks: [...document.querySelectorAll('[data-page-view]')],
	searchInput: document.querySelector('#search-input'),
	sortSelect: document.querySelector('#sort-select'),
	toast: document.querySelector('#toast'),
	storagePercent: document.querySelector('#storage-percent'),
	storageTrackFill: document.querySelector('#storage-track-fill'),
	storageSummary: document.querySelector('#storage-summary')
};
const { grid, overviewView, catalogSection, viewLinks, searchInput, sortSelect } = DOM;

// 3. Shared state
let activeFilter = 'all';
let toastTimer;
let catalogLoaded = false;
let activeTemplateCard = null;
let currentAppearance;
let currentProfile = DEFAULT_PROFILE;

// 4. Static catalog data
const visualAssetFiles = [
	'Blue_Mist.webp', 'Blue_Quiet.webp', 'Candy_Sweet.webp', 'Cappucino_Cream.webp', 'Cozy_Pastel.webp',
	'DeepSleep.webp', 'Desert_Ember.webp', 'Do_Green_Ever.webp', 'Frostline_Dare.webp', 'Green_Valor.webp',
	'Greenary_Fields.webp', 'Lime_White.webp', 'Midnight_Ruins.webp', 'Mint_Frost.webp', 'Mint_Horizon.webp',
	'Ocean_Drift.webp', 'Orange_Dark_Red.webp', 'Pink_Yellow.webp', 'Pixel_Valor.webp', 'River_Shine.webp',
	'Sakura_Breeze.webp', 'Sand_Natural.webp', 'Soft_Lilac.webp'
];
const visualAssets = visualAssetFiles.map((filename, index) => {
	const baseName = filename.replace(/\.webp$/i, '');
	return {
		id: `visual-${baseName}`,
		filename,
		name: baseName.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'),
		category: '',
		date: String(-index)
	};
});
function readAppearance() {
	try {
		const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.appearance) || '{}');
		return {
			mode: saved.mode === 'light' ? 'light' : 'dark',
			start: /^#[0-9a-f]{6}$/i.test(saved.start) ? saved.start : DEFAULT_APPEARANCE.start,
			end: /^#[0-9a-f]{6}$/i.test(saved.end) ? saved.end : DEFAULT_APPEARANCE.end
		};
	} catch { return { ...DEFAULT_APPEARANCE }; }
}

function applyAppearance(appearance) {
	document.body.dataset.theme = appearance.mode;
	document.documentElement.style.setProperty('--theme-start', appearance.start);
	document.documentElement.style.setProperty('--theme-end', appearance.end);
}

currentAppearance = readAppearance();
applyAppearance(currentAppearance);

function readProfile() {
	try {
		const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.profile) || '{}');
		return {
			...DEFAULT_PROFILE,
			...saved,
			interests: Array.isArray(saved.interests) ? saved.interests : [],
			privacy: saved.privacy === 'public' ? 'public' : 'private'
		};
	} catch { return { ...DEFAULT_PROFILE }; }
}

function applyProfile(profile) {
	const initial = (profile.displayName || 'A').trim().charAt(0).toUpperCase();
	const sideName = document.querySelector('#sidebar-display-name');
	const sideUsername = document.querySelector('#sidebar-username');
	const topAvatar = document.querySelector('#top-avatar');
	const topAvatarLabel = document.querySelector('#top-avatar-label');
	const sidebarAvatar = document.querySelector('#sidebar-avatar');
	sideName.textContent = profile.displayName;
	sideUsername.textContent = `@${profile.username}`;
	topAvatar.setAttribute('aria-label', `Open ${profile.displayName} profile`);
	topAvatarLabel.textContent = initial;
	sidebarAvatar.textContent = initial;
	[topAvatar, sidebarAvatar].forEach((element) => {
		element.style.backgroundImage = profile.avatarImage ? `url("${profile.avatarImage}")` : '';
		element.style.backgroundSize = 'cover';
		element.style.backgroundPosition = 'center';
	});
	topAvatarLabel.hidden = Boolean(profile.avatarImage);
	sidebarAvatar.textContent = profile.avatarImage ? '' : initial;
}

function fillProfileForm(profile) {
	document.querySelector('#profile-display-name').value = profile.displayName;
	document.querySelector('#profile-username').value = profile.username;
	document.querySelector('#profile-about').value = profile.about;
	document.querySelector('#profile-avatar-label').textContent = (profile.displayName || 'A').charAt(0).toUpperCase();
	document.querySelector('#profile-avatar-preview').style.backgroundImage = profile.avatarImage ? `url("${profile.avatarImage}")` : '';
	document.querySelector('#profile-avatar-label').hidden = Boolean(profile.avatarImage);
	document.querySelector('#profile-header-preview').style.backgroundImage = profile.headerImage ? `url("${profile.headerImage}")` : '';
	document.querySelectorAll('#interest-options input').forEach((input) => {
		input.checked = profile.interests.includes(input.value);
	});
	document.querySelector(`input[name="privacy"][value="${profile.privacy}"]`).checked = true;
	document.querySelector('#privacy-badge').textContent = profile.privacy === 'public' ? 'Public' : 'Only me';
	renderSelectedInterests();
}

function renderSelectedInterests() {
	const selected = [...document.querySelectorAll('#interest-options input:checked')].map((input) => input.value);
	const container = document.querySelector('#profile-preferences');
	container.replaceChildren();
	selected.forEach((interest) => {
		const tag = document.createElement('span');
		tag.textContent = interest;
		container.append(tag);
	});
}

function resizeImage(file, maxWidth, callback) {
	const reader = new FileReader();
	reader.onload = () => {
		const image = new Image();
		image.onload = () => {
			const scale = Math.min(1, maxWidth / image.width);
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(image.width * scale);
			canvas.height = Math.round(image.height * scale);
			canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
			callback(canvas.toDataURL('image/jpeg', 0.82));
		};
		image.src = reader.result;
	};
	reader.readAsDataURL(file);
}

function encodeSharePayload(payload) {
	const bytes = new TextEncoder().encode(JSON.stringify(payload));
	let binary = '';
	bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeSharePayload(encoded) {
	const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
	const padded = base64 + '='.repeat((4 - base64.length % 4) % 4);
	const binary = atob(padded);
	const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
	return JSON.parse(new TextDecoder().decode(bytes));
}

function createPublicSharePayload(profileOverride = currentProfile) {
	writeLibrary();
	const library = readLibrary();
	const favoriteAssetIds = Object.entries(library.favorites || {})
		.filter(([, favorite]) => Boolean(favorite))
		.map(([id]) => id);
	return {
		format: 'forma-library-public-profile',
		version: 1,
		profile: {
			displayName: profileOverride.displayName,
			username: profileOverride.username,
			about: profileOverride.about,
			interests: profileOverride.interests,
			privacy: profileOverride.privacy
		},
		designs: {
			templates: (library.templates || []).map((template) => ({
				id: template.id,
				name: template.name,
				format: template.format,
				category: (library.categories || []).find((category) => category.id === template.category)?.name || 'Uncategorized'
			})),
			favoriteAssetIds,
			categories: library.categories || []
		}
	};
}

function createProfileShareLink() {
	const form = document.querySelector('#profile-form');
	const draftProfile = {
		...currentProfile,
		displayName: form.querySelector('[name="displayName"]').value.trim(),
		username: form.querySelector('[name="username"]').value.trim().replace(/^@/, ''),
		about: form.querySelector('[name="about"]').value.trim(),
		interests: [...form.querySelectorAll('[name="interests"]:checked')].map((input) => input.value),
		privacy: form.querySelector('[name="privacy"]:checked')?.value || 'private'
	};
	if (draftProfile.privacy !== 'public') {
		showToast('Set profile privacy to Public before sharing');
		return null;
	}
	if (!draftProfile.displayName || !draftProfile.username) {
		showToast('Display name and username are required');
		return null;
	}
	const payload = createPublicSharePayload(draftProfile);
	const encoded = encodeSharePayload(payload);
	const link = `${location.href.split('#')[0]}#share=${encoded}`;
	if (link.length > 12000) {
		showToast('Public profile is too large for a link');
		return null;
	}
	return link;
}

async function copyProfileShareLink() {
	const link = createProfileShareLink();
	if (!link) return;
	try {
		await navigator.clipboard.writeText(link);
		showToast('Public profile link copied');
	} catch {
		showToast(link);
	}
}

function openSharedProfile(payload) {
	if (!payload || payload.format !== 'forma-library-public-profile' || payload.profile?.privacy !== 'public') {
		showToast('This shared profile is private or invalid');
		return;
	}
	const profile = payload.profile;
	document.querySelector('#shared-profile-name').textContent = profile.displayName;
	document.querySelector('#shared-profile-username').textContent = `@${profile.username}`;
	document.querySelector('#shared-profile-about').textContent = profile.about || 'No About added yet.';
	document.querySelector('#shared-profile-avatar').textContent = (profile.displayName || 'A').charAt(0).toUpperCase();
	const interests = document.querySelector('#shared-profile-interests');
	interests.replaceChildren();
	(profile.interests || []).forEach((interest) => {
		const tag = document.createElement('span');
		tag.textContent = interest;
		interests.append(tag);
	});
	const designs = payload.designs || {};
	const templateItems = (designs.templates || []).map((template) => ({
		name: template.name,
		meta: `${template.format || 'Template'}${template.category ? ` · ${template.category}` : ''}`
	}));
	const favoriteItems = (designs.favoriteAssetIds || [])
		.map((id) => visualAssets.find((asset) => asset.id === id))
		.filter(Boolean)
		.map((asset) => ({ name: asset.name, meta: 'Favorite artwork · WebP' }));
	const allDesigns = [...templateItems, ...favoriteItems];
	document.querySelector('#shared-design-count').textContent = `${allDesigns.length} item${allDesigns.length === 1 ? '' : 's'}`;
	const designList = document.querySelector('#shared-design-list');
	designList.replaceChildren();
	allDesigns.forEach((design) => {
		const item = document.createElement('article');
		item.className = 'shared-design-item';
		item.innerHTML = '<span>▦</span><div><strong></strong><small></small></div>';
		item.querySelector('strong').textContent = design.name;
		item.querySelector('small').textContent = design.meta;
		designList.append(item);
	});
	document.querySelector('#shared-profile-dialog').showModal();
}

currentProfile = readProfile();
applyProfile(currentProfile);

// Keep the date labels current instead of baking a date into the HTML.
document.querySelector('.welcome-row .eyebrow').innerHTML = `<span class="eyebrow-line"></span>${new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()).toUpperCase()}`;
document.querySelector('.page-footer span:last-child').innerHTML = `FORMA LIBRARY <i>✳</i> ${new Date().getFullYear()}`;

// 2. Local library storage: additions, favorites, and links stay on this browser.
function readLibrary() {
	try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.library) || '{"templates":[],"favorites":{}}'); }
	catch { return { templates: [], favorites: {} }; }
}

function writeLibrary() {
	try {
		const existingLibrary = readLibrary();
		let templates;
		let favorites;
		let links;
		let assignments;
		if (catalogLoaded) {
			templates = [...grid.querySelectorAll('.new-template-card')].map((card) => ({
				id: card.dataset.id,
				name: card.dataset.name,
				category: card.dataset.category,
				format: card.dataset.format,
				url: card.dataset.url || '',
				date: card.dataset.date,
				favorite: card.dataset.favorite === 'true'
			}));
			const builtInCards = [...grid.querySelectorAll('.template-card:not(.new-template-card)')];
			favorites = Object.fromEntries(builtInCards.map((card) => [card.dataset.id, card.dataset.favorite === 'true']));
			links = Object.fromEntries(builtInCards.filter((card) => card.dataset.url).map((card) => [card.dataset.id, card.dataset.url]));
			assignments = Object.fromEntries(builtInCards.filter((card) => card.dataset.category).map((card) => [card.dataset.id, card.dataset.category]));
		} else {
			templates = existingLibrary.templates || [];
			favorites = existingLibrary.favorites || {};
			links = existingLibrary.links || {};
			assignments = existingLibrary.assignments || {};
		}
		localStorage.setItem(STORAGE_KEYS.library, JSON.stringify({ templates, favorites, links, assignments, categories: customCategories }));
		return true;
	} catch { showToast('Browser storage is unavailable for this page.'); return false; }
}

const savedLibrary = readLibrary();
const customCategories = Array.isArray(savedLibrary.categories) ? savedLibrary.categories : [];

function categoryLabel(categoryId) {
	return customCategories.find((category) => category.id === categoryId)?.name || 'Uncategorized';
}

// Build the same card structure for every template added through the form.
function createTemplateCard(template) {
	const safeName = template.name.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
	const typeClass = { Notion: 'type-notion', Canva: 'type-canva', Figma: 'type-figma', PDF: 'type-pdf' }[template.format] || 'type-pdf';
	const card = document.createElement('article');
	card.className = 'template-card new-template-card';
	card.dataset.id = template.id;
	card.dataset.category = template.category;
	card.dataset.name = template.name;
	card.dataset.format = template.format;
	card.dataset.url = template.url || '';
	card.dataset.date = String(template.date);
	card.dataset.favorite = String(Boolean(template.favorite));
	card.innerHTML = `<button class="favorite-button${template.favorite ? ' is-favorite' : ''}" aria-label="${template.favorite ? 'Remove' : 'Add'} ${safeName} ${template.favorite ? 'from' : 'to'} favorites" aria-pressed="${Boolean(template.favorite)}">${template.favorite ? '♥' : '♡'}</button><button class="preview-button new-preview" aria-label="Preview ${safeName}"><span class="new-preview-label">NEW IN YOUR<br>LIBRARY<span>✳</span></span></button><div class="template-meta"><div><span class="template-category"></span><h3></h3></div><button class="more-button" aria-label="More options for ${safeName}">···</button></div><div class="template-footer"><span class="file-type"><i class="type-dot ${typeClass}"></i>${template.format}</span><span>Added to library</span></div>`;
	card.querySelector('h3').textContent = template.name;
	card.querySelector('.template-category').textContent = categoryLabel(template.category).toUpperCase();
	return card;
}

// Local artwork cards use the source image as their preview and load lazily.
function createVisualAssetCard(asset) {
	const card = document.createElement('article');
	card.className = 'template-card asset-template-card';
	card.dataset.id = asset.id;
	card.dataset.category = asset.category || '';
	card.dataset.name = asset.name;
	card.dataset.date = asset.date;
	card.dataset.favorite = String(Boolean(savedLibrary.favorites && savedLibrary.favorites[asset.id]));
	const favoriteButton = document.createElement('button');
	favoriteButton.className = `favorite-button${card.dataset.favorite === 'true' ? ' is-favorite' : ''}`;
	favoriteButton.textContent = card.dataset.favorite === 'true' ? '♥' : '♡';
	favoriteButton.setAttribute('aria-pressed', card.dataset.favorite);
	favoriteButton.setAttribute('aria-label', `${card.dataset.favorite === 'true' ? 'Remove' : 'Add'} ${asset.name} ${card.dataset.favorite === 'true' ? 'from' : 'to'} favorites`);
	const previewButton = document.createElement('button');
	previewButton.className = 'preview-button';
	previewButton.setAttribute('aria-label', `Preview ${asset.name}`);
	const preview = document.createElement('div');
	preview.className = 'preview preview-asset';
	const image = document.createElement('img');
	image.src = `assets/${encodeURIComponent(asset.filename)}`;
	image.alt = `${asset.name} artwork`;
	image.loading = 'lazy';
	image.decoding = 'async';
	preview.append(image);
	previewButton.append(preview);
	const meta = document.createElement('div');
	meta.className = 'template-meta';
	meta.innerHTML = '<div><span class="template-category"></span><h3></h3></div><button class="more-button" type="button" aria-label="More options">···</button>';
	meta.querySelector('h3').textContent = asset.name;
	meta.querySelector('.template-category').textContent = categoryLabel(asset.category).toUpperCase();
	meta.querySelector('.more-button').setAttribute('aria-label', `More options for ${asset.name}`);
	const footer = document.createElement('div');
	footer.className = 'template-footer';
	footer.innerHTML = '<span class="file-type"><i class="type-dot type-pdf"></i>WebP</span><span>Carvenhub asset</span>';
	card.append(favoriteButton, previewButton, meta, footer);
	return card;
}

// Build the catalog only when a visitor opens All Templates or Favorites.
function loadCatalog() {
	if (catalogLoaded) return;
	(savedLibrary.templates || []).forEach((template) => grid.append(createTemplateCard(template)));
	visualAssets.forEach((asset) => grid.append(createVisualAssetCard(asset)));
	Object.entries(savedLibrary.favorites || {}).forEach(([id, favorite]) => {
		const card = grid.querySelector(`[data-id="${CSS.escape(id)}"]`);
		if (!card) return;
		card.dataset.favorite = String(Boolean(favorite));
		const button = card.querySelector('.favorite-button');
		button.classList.toggle('is-favorite', Boolean(favorite));
		button.textContent = favorite ? '♥' : '♡';
		button.setAttribute('aria-pressed', String(Boolean(favorite)));
		button.setAttribute('aria-label', `${favorite ? 'Remove' : 'Add'} ${card.dataset.name} ${favorite ? 'from' : 'to'} favorites`);
	});
	Object.entries(savedLibrary.links || {}).forEach(([id, url]) => {
		const card = grid.querySelector(`[data-id="${CSS.escape(id)}"]`);
		if (card) card.dataset.url = url;
	});
	Object.entries(savedLibrary.assignments || {}).forEach(([id, categoryId]) => {
		const card = grid.querySelector(`[data-id="${CSS.escape(id)}"]`);
		if (card) {
			card.dataset.category = categoryId;
			card.querySelector('.template-category').textContent = categoryLabel(categoryId).toUpperCase();
		}
	});
	catalogLoaded = true;
	updateCounts();
}

// 3. Catalog display: small shared helpers used by the filter and card handlers.
function showToast(message) {
	const toast = document.querySelector('#toast');
	toast.textContent = message;
	toast.classList.add('visible');
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => toast.classList.remove('visible'), 2400);
}

function updateCounts() {
	const cards = catalogLoaded ? [...grid.querySelectorAll('.template-card')] : [];
	const savedTemplates = catalogLoaded ? [] : savedLibrary.templates || [];
	const count = catalogLoaded ? cards.length : visualAssets.length + savedTemplates.length;
	const favorites = catalogLoaded
		? cards.filter((card) => card.dataset.favorite === 'true').length
		: visualAssets.filter((asset) => savedLibrary.favorites && savedLibrary.favorites[asset.id] === true).length + savedTemplates.filter((template) => template.favorite).length;
	document.querySelector('#sidebar-count').textContent = String(count).padStart(2, '0');
	document.querySelector('#total-stat').textContent = String(count).padStart(2, '0');
	document.querySelector('#favorite-stat').textContent = String(favorites).padStart(2, '0');
	document.querySelector('#category-stat').textContent = String(customCategories.length).padStart(2, '0');
	document.querySelector('#catalog-count').textContent = `(${String(count).padStart(2, '0')})`;
	const storagePercent = Math.min(100, Math.round((count / STORAGE_LIMIT) * 100));
	DOM.storagePercent.textContent = `${storagePercent}%`;
	DOM.storageTrackFill.style.width = `${storagePercent}%`;
	DOM.storageSummary.textContent = `${count} of ${STORAGE_LIMIT} templates saved`;
	document.querySelectorAll('.filter-chip').forEach((button) => {
		const category = button.dataset.filter;
		if (category === 'all') button.querySelector('span').textContent = String(count).padStart(2, '0');
		else if (category === 'favorites') button.textContent = `♡ Favorites ${favorites ? `(${favorites})` : ''}`;
		else {
			const categoryCount = catalogLoaded
				? cards.filter((card) => card.dataset.category === category).length
				: visualAssets.filter((asset) => (savedLibrary.assignments || {})[asset.id] === category).length + savedTemplates.filter((template) => template.category === category).length;
			button.querySelector('span').textContent = String(categoryCount).padStart(2, '0');
		}
	});
}

function updateCategorySelects() {
	document.querySelectorAll('#template-category, #asset-category-select').forEach((select) => {
		const selectedCategory = select.value;
		select.replaceChildren(new Option('Uncategorized', ''));
		customCategories.forEach((category) => select.add(new Option(category.name, category.id)));
		select.value = customCategories.some((category) => category.id === selectedCategory) ? selectedCategory : '';
	});
}

function renderCategoryControls() {
	const collectionNav = document.querySelector('.collection-nav');
	const filterRow = document.querySelector('.filter-row');
	const favoritesFilter = filterRow.querySelector('[data-filter="favorites"]');
	collectionNav.replaceChildren();
	filterRow.querySelectorAll('.category-filter').forEach((button) => button.remove());
	customCategories.forEach((category, index) => {
		const link = document.createElement('a');
		link.className = 'nav-item';
		link.href = '#catalog';
		link.dataset.filter = category.id;
		const dot = document.createElement('span');
		dot.className = `collection-dot ${CATEGORY_COLORS[index % CATEGORY_COLORS.length]}`;
		link.append(dot, document.createTextNode(category.name));
		collectionNav.append(link);

		const chip = document.createElement('button');
		chip.className = 'filter-chip category-filter';
		chip.type = 'button';
		chip.dataset.filter = category.id;
		chip.append(document.createTextNode(category.name));
		const count = document.createElement('span');
		count.textContent = '00';
		chip.append(count);
		filterRow.insertBefore(chip, favoritesFilter);
	});
	updateCategorySelects();
	updateCounts();
}

function updateFilterSelection() {
	document.querySelectorAll('.filter-chip').forEach((button) => {
		button.classList.toggle('selected', button.dataset.filter === activeFilter);
	});
}

// Apply sort order, selected category, and search text to the existing cards.
function renderCards() {
	const query = searchInput.value.trim().toLowerCase();
	const allCards = [...grid.querySelectorAll('.template-card')];
	allCards.sort((a, b) => {
		if (sortSelect.value === 'az') return a.dataset.name.localeCompare(b.dataset.name);
		if (sortSelect.value === 'favorites') return Number(b.dataset.favorite === 'true') - Number(a.dataset.favorite === 'true');
		return Number(b.dataset.date) - Number(a.dataset.date);
	}).forEach((card) => grid.append(card));
	let visibleCount = 0;
	allCards.forEach((card) => {
		const categoryMatch = activeFilter === 'all' || (activeFilter === 'favorites' ? card.dataset.favorite === 'true' : card.dataset.category === activeFilter);
		const searchMatch = `${card.dataset.name} ${card.dataset.category} ${card.textContent}`.toLowerCase().includes(query);
		card.hidden = !(categoryMatch && searchMatch);
		if (!card.hidden) visibleCount++;
	});
	document.querySelector('#empty-state').hidden = visibleCount > 0;
}

function setActiveView(view, category = 'all') {
	document.body.dataset.currentView = view;
	overviewView.hidden = view !== 'overview';
	catalogSection.hidden = view === 'overview';
	viewLinks.forEach((link) => {
		const isCurrent = link.dataset.pageView === view;
		link.classList.toggle('active', isCurrent);
		if (isCurrent) link.setAttribute('aria-current', 'page');
		else link.removeAttribute('aria-current');
	});
	document.querySelector('.breadcrumbs strong').textContent = view === 'overview' ? 'Overview' : view === 'favorites' ? 'Favorites' : 'All templates';
	document.querySelector('#catalog-title').textContent = view === 'favorites' ? 'Favorite templates' : 'Your templates';
	if (view === 'overview') return;
	loadCatalog();
	activeFilter = view === 'favorites' ? 'favorites' : category;
	updateFilterSelection();
	renderCards();
}

// 4. Template details: load and save the destination link for the selected card.
const destinationDialog = document.querySelector('#destination-dialog');
function openTemplateDetails(card) {
	activeTemplateCard = card;
	document.querySelector('#destination-title').innerHTML = `${card.dataset.name.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character])}<span class="title-period">.</span>`;
	updateCategorySelects();
	document.querySelector('#asset-category-select').value = card.dataset.category || '';
	const urlInput = document.querySelector('#destination-url');
	urlInput.value = card.dataset.url || '';
	const hasUrl = Boolean(card.dataset.url);
	const openLink = document.querySelector('#open-destination');
	openLink.href = card.dataset.url || '#';
	openLink.hidden = !hasUrl;
	openLink.setAttribute('aria-disabled', String(!hasUrl));
	document.querySelector('#remove-destination').hidden = !hasUrl;
	destinationDialog.showModal();
}

document.querySelector('#category-assignment-form').addEventListener('submit', (event) => {
	event.preventDefault();
	if (!activeTemplateCard) return;
	activeTemplateCard.dataset.category = new FormData(event.currentTarget).get('category') || '';
	const categoryTag = activeTemplateCard.querySelector('.template-category');
	if (categoryTag) categoryTag.textContent = categoryLabel(activeTemplateCard.dataset.category).toUpperCase();
	writeLibrary();
	updateCounts();
	renderCards();
	showToast(activeTemplateCard.dataset.category ? 'Category saved' : 'Category removed');
});

document.querySelector('#destination-form').addEventListener('submit', (event) => {
	event.preventDefault();
	if (!activeTemplateCard) return;
	activeTemplateCard.dataset.url = new FormData(event.currentTarget).get('url').trim();
	writeLibrary();
	const openLink = document.querySelector('#open-destination');
	openLink.href = activeTemplateCard.dataset.url || '#';
	openLink.hidden = !activeTemplateCard.dataset.url;
	openLink.setAttribute('aria-disabled', String(!activeTemplateCard.dataset.url));
	document.querySelector('#remove-destination').hidden = !activeTemplateCard.dataset.url;
	showToast(activeTemplateCard.dataset.url ? 'Destination link saved' : 'Destination link removed');
});

document.querySelector('#remove-destination').addEventListener('click', () => {
	if (!activeTemplateCard) return;
	activeTemplateCard.dataset.url = '';
	document.querySelector('#destination-url').value = '';
	const openLink = document.querySelector('#open-destination');
	openLink.hidden = true;
	openLink.href = '#';
	openLink.setAttribute('aria-disabled', 'true');
	document.querySelector('#remove-destination').hidden = true;
	writeLibrary();
	showToast('Destination link removed');
});

// 5. Catalog controls: keep the sidebar, filter chips, search, and sort in sync.
function handleViewNavigation(event) {
	setActiveView(event.currentTarget.dataset.pageView);
}

function handleFilterNavigation(event) {
	const button = event;
	if (button.dataset.filter === 'favorites') {
		setActiveView('favorites');
		return;
	}
	activeFilter = button.dataset.filter;
	updateFilterSelection();
	renderCards();
}

function handleCollectionNavigation(categoryId) {
	setActiveView('templates', categoryId);
}

viewLinks.forEach((link) => link.addEventListener('click', handleViewNavigation));
document.querySelector('.filter-row').addEventListener('click', (event) => {
	const button = event.target.closest('.filter-chip');
	if (button) handleFilterNavigation(button);
});
document.querySelector('.collection-nav').addEventListener('click', (event) => {
	const link = event.target.closest('[data-filter]');
	if (link) handleCollectionNavigation(link.dataset.filter);
});
searchInput.addEventListener('input', renderCards);
sortSelect.addEventListener('change', renderCards);

// Card-level actions use one listener on the grid, including cards added later.
grid.addEventListener('click', (event) => {
	const favoriteButton = event.target.closest('.favorite-button');
	if (favoriteButton) {
		const card = favoriteButton.closest('.template-card');
		const favorite = card.dataset.favorite !== 'true';
		card.dataset.favorite = String(favorite);
		favoriteButton.classList.toggle('is-favorite', favorite);
		favoriteButton.textContent = favorite ? '♥' : '♡';
		favoriteButton.setAttribute('aria-pressed', String(favorite));
		favoriteButton.setAttribute('aria-label', `${favorite ? 'Remove' : 'Add'} ${card.dataset.name} ${favorite ? 'from' : 'to'} favorites`);
		writeLibrary();
		updateCounts();
		renderCards();
		return;
	}
	if (event.target.closest('.more-button')) showToast('Template options are ready for your next edit.');
	if (event.target.closest('.preview-button')) openTemplateDetails(event.target.closest('.template-card'));
});

// 6. Page actions: featured item, add form, keyboard shortcut, and first render.
const dialog = document.querySelector('#template-dialog');
document.querySelector('#add-template').addEventListener('click', () => dialog.showModal());
const categoryDialog = document.querySelector('#category-dialog');
document.querySelector('#new-collection').addEventListener('click', () => categoryDialog.showModal());
const storageDialog = document.querySelector('#storage-dialog');
const profileDialog = document.querySelector('#profile-dialog');
document.querySelector('#profile-button').addEventListener('click', () => {
	fillProfileForm(currentProfile);
	profileDialog.showModal();
});
document.querySelector('#top-avatar').addEventListener('click', () => {
	fillProfileForm(currentProfile);
	profileDialog.showModal();
});
document.querySelector('#storage-button').addEventListener('click', () => storageDialog.showModal());
const appearanceDialog = document.querySelector('#appearance-dialog');
const darkModeToggle = document.querySelector('#dark-mode-toggle');
const gradientStartInput = document.querySelector('#gradient-start');
const gradientEndInput = document.querySelector('#gradient-end');

function updateGradientPreview() {
	document.querySelector('#gradient-preview').style.background = `linear-gradient(120deg, ${gradientStartInput.value}, ${gradientEndInput.value})`;
}

document.querySelector('#appearance-button').addEventListener('click', () => {
	darkModeToggle.checked = currentAppearance.mode === 'dark';
	gradientStartInput.value = currentAppearance.start;
	gradientEndInput.value = currentAppearance.end;
	updateGradientPreview();
	appearanceDialog.showModal();
});
gradientStartInput.addEventListener('input', updateGradientPreview);
gradientEndInput.addEventListener('input', updateGradientPreview);
document.querySelectorAll('.gradient-preset').forEach((button) => button.addEventListener('click', () => {
	gradientStartInput.value = button.dataset.start;
	gradientEndInput.value = button.dataset.end;
	updateGradientPreview();
}));
document.querySelector('#apply-appearance').addEventListener('click', () => {
	currentAppearance = {
		mode: darkModeToggle.checked ? 'dark' : 'light',
		start: gradientStartInput.value,
		end: gradientEndInput.value
	};
	applyAppearance(currentAppearance);
	try { localStorage.setItem(STORAGE_KEYS.appearance, JSON.stringify(currentAppearance)); }
	catch { showToast('Browser storage is unavailable for this page.'); }
	appearanceDialog.close();
	showToast('Appearance saved on this device');
});
document.querySelectorAll('#interest-options input').forEach((input) => {
	input.addEventListener('change', renderSelectedInterests);
});
document.querySelectorAll('input[name="privacy"]').forEach((input) => {
	input.addEventListener('change', () => {
		document.querySelector('#privacy-badge').textContent = input.value === 'public' ? 'Public' : 'Only me';
	});
});
document.querySelector('#profile-avatar-input').addEventListener('change', (event) => {
	const file = event.target.files[0];
	if (!file) return;
	resizeImage(file, 480, (image) => {
		currentProfile.avatarImage = image;
		document.querySelector('#profile-avatar-preview').style.backgroundImage = `url("${image}")`;
		document.querySelector('#profile-avatar-label').hidden = true;
	});
});
document.querySelector('#profile-header-input').addEventListener('change', (event) => {
	const file = event.target.files[0];
	if (!file) return;
	resizeImage(file, 1200, (image) => {
		currentProfile.headerImage = image;
		document.querySelector('#profile-header-preview').style.backgroundImage = `url("${image}")`;
	});
});
document.querySelector('#profile-form').addEventListener('submit', (event) => {
	event.preventDefault();
	const form = new FormData(event.currentTarget);
	const displayName = form.get('displayName').trim();
	const username = form.get('username').trim().replace(/^@/, '');
	if (!displayName || !username) {
		showToast('Display name and username are required');
		return;
	}
	currentProfile = {
		...currentProfile,
		displayName,
		username,
		about: form.get('about').trim(),
		interests: form.getAll('interests'),
		privacy: form.get('privacy')
	};
	try {
		localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(currentProfile));
		applyProfile(currentProfile);
		profileDialog.close();
		showToast('Profile saved');
	} catch {
		showToast('Profile image is too large for browser storage');
	}
});
document.querySelector('#copy-profile-link').addEventListener('click', copyProfileShareLink);
document.querySelector('#email-profile-link').addEventListener('click', () => {
	const link = createProfileShareLink();
	if (!link) return;
	const subject = encodeURIComponent(`View ${currentProfile.displayName}'s Forma Library profile`);
	const body = encodeURIComponent(`See ${currentProfile.displayName}'s public profile and saved designs:\n\n${link}`);
	window.location.href = `mailto:?subject=${subject}&body=${body}`;
});
document.querySelector('#save-browser').addEventListener('click', () => {
	const librarySaved = writeLibrary();
	let appearanceSaved = true;
	try { localStorage.setItem(STORAGE_KEYS.appearance, JSON.stringify(currentAppearance)); }
	catch { appearanceSaved = false; }
	showToast(librarySaved && appearanceSaved ? 'Library saved on this browser' : 'Browser storage is unavailable');
});
document.querySelector('#export-backup').addEventListener('click', () => {
	writeLibrary();
	const library = readLibrary();
	const backup = {
		format: 'forma-library-backup',
		version: 1,
		exportedAt: new Date().toISOString(),
		library,
		appearance: readAppearance(),
		profile: readProfile()
	};
	const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
	const downloadUrl = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = downloadUrl;
	link.download = `forma-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
	document.body.append(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(downloadUrl);
	showToast('Backup file downloaded');
});
const backupFileInput = document.querySelector('#backup-file-input');
document.querySelector('#import-backup').addEventListener('click', () => backupFileInput.click());
backupFileInput.addEventListener('change', async () => {
	const file = backupFileInput.files[0];
	if (!file) return;
	try {
		const backup = JSON.parse(await file.text());
		const library = backup.format === 'forma-library-backup' ? backup.library : backup;
		if (!library || !Array.isArray(library.templates) || typeof library.favorites !== 'object' || library.favorites === null) {
			throw new Error('Invalid Forma Library backup');
		}
		localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(library));
		if (backup.appearance && typeof backup.appearance === 'object') {
			localStorage.setItem(STORAGE_KEYS.appearance, JSON.stringify(backup.appearance));
		}
		if (backup.profile && typeof backup.profile === 'object') {
			localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(backup.profile));
		}
		showToast('Backup restored; reloading...');
		setTimeout(() => location.reload(), 500);
	} catch {
		showToast('Could not restore this backup');
	} finally {
		backupFileInput.value = '';
	}
});
document.querySelector('#clear-filters').addEventListener('click', () => {
	searchInput.value = '';
	setActiveView('templates');
});
document.querySelector('#template-form').addEventListener('submit', (event) => {
	event.preventDefault();
	loadCatalog();
	const form = new FormData(event.currentTarget);
	const name = form.get('name').trim();
	const category = form.get('category');
	const format = form.get('format');
	const url = form.get('url').trim();
	const card = createTemplateCard({ id: `template-${Date.now()}`, name, category, format, url, date: Date.now(), favorite: false });
	grid.prepend(card);
	event.currentTarget.reset();
	dialog.close();
	writeLibrary();
	setActiveView('templates');
	showToast(`${name} added to your library`);
});
document.querySelector('#category-form').addEventListener('submit', (event) => {
	event.preventDefault();
	const name = new FormData(event.currentTarget).get('name').trim();
	if (customCategories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
		showToast('That category already exists');
		return;
	}
	customCategories.push({ id: `category-${Date.now()}`, name });
	writeLibrary();
	renderCategoryControls();
	event.currentTarget.reset();
	categoryDialog.close();
	showToast(`${name} category created`);
});
document.addEventListener('keydown', (event) => {
	if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
		event.preventDefault();
		searchInput.focus();
	}
	if (event.key === 'Escape' && dialog.open) dialog.close();
});
renderCategoryControls();
setActiveView('overview');
updateCounts();

const shareHash = location.hash.match(/^#share=(.+)$/);
if (shareHash) {
	try {
		openSharedProfile(decodeSharePayload(shareHash[1]));
	} catch {
		showToast('This shared profile link is invalid');
	}
}