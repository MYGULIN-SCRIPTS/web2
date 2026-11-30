// ==========================================
// KONFIGURACE PROJEKTU (UPRAV PODLE SEBE)
// ==========================================
const DISCORD_CLIENT_ID = "1575502354172739664";
const DISCORD_REDIRECT_URI = "https://lssdequinityrp.vercel.app/admin.html";
const SUPER_ADMIN_IDS = ["947135911907450931"];
const LANYARD_USER_ID = "947135911907450931";

const firebaseConfig = {
    apiKey: "AIzaSyBEfCd3z8E2AxHrZzXuR0xQHQPGPFNheDU",
    authDomain: "titan-military.firebaseapp.com",
    databaseURL: "https://titan-military-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "titan-military",
    storageBucket: "titan-military.firebasestorage.app",
    messagingSenderId: "389999558785",
    appId: "1:389999558785:web:956adf2a93f2191d068d80"
};

const NUDGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
let db = null;
let currentDiscordUser = null;
let activeUserWlId = null;
let activeUserNaborId = null;
let activeAdminChatPath = null;
let activeAdminChatId = null;
let isWlOpen = true;
let isNaborOpen = true;
let dynamicAdminIds = [...SUPER_ADMIN_IDS];
let currentRuleCat = 'all';

if (typeof firebase !== 'undefined') {
    try {
        if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
        db = firebase.database();
    } catch (e) { console.error("Firebase init error:", e); }
}

// === POMOCNÉ FUNKCE ===
function showNotification(msg, type = 'info') {
    const container = document.getElementById('notification-container');
    if (!container) return;
    const notif = document.createElement('div');
    const styleClass = type === 'error'
        ? 'bg-red-500/15 border border-red-500/40 text-red-300'
        : 'bg-white/10 border border-white/25 text-white';
    notif.className = `flex items-center gap-3 px-5 py-3.5 rounded-2xl backdrop-blur-md shadow-2xl transition-all duration-300 transform translate-x-10 opacity-0 pointer-events-auto ${styleClass}`;
    notif.innerHTML = `<i data-lucide="${type === 'error' ? 'alert-triangle' : 'check-circle'}" class="w-4 h-4 shrink-0"></i><span class="text-xs font-semibold">${msg}</span>`;
    container.appendChild(notif);
    if (typeof lucide !== 'undefined') lucide.createIcons();
    setTimeout(() => notif.classList.remove('translate-x-10', 'opacity-0'), 10);
    setTimeout(() => { notif.classList.add('opacity-0', 'translate-x-full'); setTimeout(() => notif.remove(), 400); }, 4000);
}

function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function getDiscordAvatar(user) {
    return (!user || !user.avatar)
        ? 'https://cdn.discordapp.com/embed/avatars/0.png'
        : `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`;
}

function getStatusBadge(status) {
    if (status === 'interview') return '<span class="px-3 py-1 rounded-full text-[10px] font-mono-tech font-bold uppercase tracking-wider bg-white/15 text-white border border-white/30">Pozván na pohovor</span>';
    if (status === 'approved') return '<span class="px-3 py-1 rounded-full text-[10px] font-mono-tech font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">Schváleno</span>';
    if (status === 'rejected') return '<span class="px-3 py-1 rounded-full text-[10px] font-mono-tech font-bold uppercase tracking-wider bg-red-500/15 text-red-400 border border-red-500/30">Zamítnuto</span>';
    return '<span class="px-3 py-1 rounded-full text-[10px] font-mono-tech font-bold uppercase tracking-wider bg-zinc-800 text-zinc-300 border border-zinc-700">Čeká na posouzení</span>';
}

function copyDiscordId(id) {
    const cleanId = String(id || '').trim();
    if (!cleanId || cleanId === '?') return showNotification("Discord ID není k dispozici.", "error");
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(cleanId).then(() => showNotification(`Zkopírováno Discord ID: ${cleanId}`, "success")).catch(() => fallbackCopyText(cleanId));
    } else fallbackCopyText(cleanId);
}

function fallbackCopyText(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showNotification(`Zkopírováno Discord ID: ${text}`, "success"); }
    catch (e) { showNotification("Nepodařilo se zkopírovat ID.", "error"); }
    ta.remove();
}

function renderCopyIdButton(discordId) {
    if (!discordId || discordId === '?') return '';
    const safeId = escapeHtml(discordId);
    return `<button type="button" onclick="copyDiscordId('${safeId}')" title="Kopírovat Discord ID" class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-900 hover:bg-white text-zinc-300 hover:text-black border border-white/10 font-mono-tech text-[10px] transition-colors cursor-pointer"><i data-lucide="copy" class="w-3 h-3"></i> ID: ${safeId}</button>`;
}

// === LANYARD LIVE DISCORD STATUS ===
async function fetchLanyardStatus() {
    const dot = document.getElementById('lanyard-dot');
    const activityText = document.getElementById('lanyard-activity');
    const pfp = document.getElementById('lanyard-pfp');
    if (!dot && !activityText) return;

    try {
        const res = await fetch(`https://api.lanyard.rest/v1/users/${LANYARD_USER_ID}`);
        const json = await res.json();
        if (!json.success) return;
        const { discord_status, activities, discord_user } = json.data;

        if (dot) dot.className = `absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#0a0a0a] ${discord_status}`;
        if (activityText) {
            if (activities && activities.length > 0) {
                const act = activities.find(a => a.type === 0) || activities[0];
                activityText.innerText = `Právě dělá: ${act.name}`;
            } else {
                activityText.innerText = discord_status === 'offline' ? 'Aktuálně offline' : 'Online • K dispozici';
            }
        }
        if (pfp && discord_user && discord_user.avatar) {
            pfp.src = `https://cdn.discordapp.com/avatars/${LANYARD_USER_ID}/${discord_user.avatar}.png?size=128`;
        }
    } catch (e) { console.error("Lanyard error:", e); }
}

// === HORNÍ NAVIGACE + MOBILNÍ MENU ===
const NAV_LINKS = [
    { href: 'index.html', label: 'Domů' },
    { href: 'pravidla.html', label: 'Pravidla' },
    { href: 'tym.html', label: 'Tým' },
    { href: 'whitelist.html', label: 'Whitelist' },
    { href: 'nabor.html', label: 'Nábor' }
];

function syncTopNavigation() {
    const header = document.querySelector('header');
    if (!header) return;
    const currentPage = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const nav = header.querySelector('nav');

    if (nav) {
        nav.innerHTML = NAV_LINKS.map(item =>
            `<a href="${item.href}" class="${item.href === currentPage ? 'text-white' : 'hover:text-white transition'}">${item.label}</a>`
        ).join('\n                ');
    }

    const rightBox = header.querySelector('div > div:last-child');
    if (rightBox && !document.getElementById('obs-mobile-toggle') && nav) {
        const btn = document.createElement('button');
        btn.id = 'obs-mobile-toggle'; btn.type = 'button';
        btn.className = 'lg:hidden p-2.5 rounded-xl bg-[#0a0a0a] border border-white/10 text-zinc-300 hover:text-white';
        btn.innerHTML = '<i data-lucide="menu" class="w-4 h-4"></i>';
        rightBox.appendChild(btn);

        const drawer = document.createElement('div');
        drawer.id = 'obs-mobile-drawer';
        drawer.className = 'hidden lg:hidden bg-[#0a0a0a] border-t border-white/10 px-6 py-4 grid grid-cols-2 gap-3 text-xs font-bold uppercase tracking-widest text-zinc-400';
        drawer.innerHTML = NAV_LINKS.map(item =>
            `<a href="${item.href}" class="py-1.5 ${item.href === currentPage ? 'text-white' : 'hover:text-white'}">${item.label}</a>`
        ).join('\n        ');
        header.appendChild(drawer);
        btn.addEventListener('click', () => drawer.classList.toggle('hidden'));
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

// === PRAVIDLA: VYHLEDÁVÁNÍ & KATEGORIE ===
function setRuleCategory(cat, btnEl) {
    currentRuleCat = cat;
    document.querySelectorAll('.rule-cat-btn').forEach(b => {
        b.className = 'rule-cat-btn px-5 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-widest bg-[#0a0a0a] text-zinc-400 border border-white/10 hover:text-white transition';
    });
    if (btnEl) {
        btnEl.className = 'rule-cat-btn px-5 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-widest bg-white text-black transition';
    }
    filterRules();
}

function filterRules() {
    const q = (document.getElementById('rules-search')?.value || '').toLowerCase();
    document.querySelectorAll('.rule-item').forEach(card => {
        const catMatch = currentRuleCat === 'all' || card.dataset.cat === currentRuleCat;
        const textMatch = card.innerText.toLowerCase().includes(q);
        card.style.display = (catMatch && textMatch) ? '' : 'none';
    });
}

// === GLOBÁLNÍ NASTAVENÍ (WHITELIST & NÁBOR OPEN/CLOSED) ===
function listenGlobalSettings() {
    if (!db) return;
    db.ref('obsidian_settings/wl_open').on('value', snap => {
        isWlOpen = snap.exists() ? snap.val() : true;
        updateSettingsUI();
    });
    db.ref('obsidian_settings/nabor_open').on('value', snap => {
        isNaborOpen = snap.exists() ? snap.val() : true;
        updateSettingsUI();
    });
}

function updateSettingsUI() {
    const wlStat = document.getElementById('global-wl-stat');
    if (wlStat) wlStat.innerText = isWlOpen ? 'OPEN' : 'CLOSED';

    const wlPageBadge = document.getElementById('wl-page-status-badge');
    if (wlPageBadge) {
        wlPageBadge.innerHTML = isWlOpen
            ? '<span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span> Whitelist otevřen'
            : '<span class="w-1.5 h-1.5 rounded-full bg-red-500"></span> Whitelist uzavřen';
    }

    const naborPageBadge = document.getElementById('nabor-page-status-badge');
    if (naborPageBadge) {
        naborPageBadge.innerHTML = isNaborOpen
            ? '<span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span> Nábor do A-Teamu otevřen'
            : '<span class="w-1.5 h-1.5 rounded-full bg-red-500"></span> Nábor uzavřen';
    }

    // Closed boxes na whitelist.html / nabor.html
    const isWlPage = !!document.getElementById('form-whitelist');
    const isNaborPage = !!document.getElementById('form-nabor');
    const closedBox = document.getElementById(isWlPage ? 'wl-closed-box' : 'nabor-closed-box');
    const formContent = document.getElementById('discord-form-content');
    const formGate = document.getElementById('discord-form-gate');

    if (closedBox && (isWlPage || isNaborPage)) {
        const openFlag = isWlPage ? isWlOpen : isNaborOpen;
        if (!openFlag) {
            closedBox.classList.remove('hidden');
            formContent?.classList.add('hidden');
            formGate?.classList.add('hidden');
        } else {
            closedBox.classList.add('hidden');
        }
    }

    // Staff Panel přepínače
    const wlBtn = document.getElementById('admin-toggle-wl-btn'), wlTxt = document.getElementById('admin-wl-status-text');
    if (wlBtn && wlTxt) {
        wlTxt.innerHTML = isWlOpen ? '<strong class="text-white">OTEVŘENÝ</strong>' : '<strong class="text-red-400">UZAVŘENÝ</strong>';
        wlBtn.innerText = isWlOpen ? 'Uzavřít Whitelist' : 'Otevřít Whitelist';
    }
    const nbBtn = document.getElementById('admin-toggle-nabor-btn'), nbTxt = document.getElementById('admin-nabor-status-text');
    if (nbBtn && nbTxt) {
        nbTxt.innerHTML = isNaborOpen ? '<strong class="text-white">OTEVŘENÝ</strong>' : '<strong class="text-red-400">UZAVŘENÝ</strong>';
        nbBtn.innerText = isNaborOpen ? 'Uzavřít nábor' : 'Otevřít nábor';
    }
}

function toggleWlStatus() {
    if (db) db.ref('obsidian_settings/wl_open').set(!isWlOpen).then(() => showNotification(!isWlOpen ? "Whitelist OTEVŘEN." : "Whitelist UZAVŘEN.", "success"));
}

function toggleNaborStatus() {
    if (db) db.ref('obsidian_settings/nabor_open').set(!isNaborOpen).then(() => showNotification(!isNaborOpen ? "Nábor OTEVŘEN." : "Nábor UZAVŘEN.", "success"));
}

// === DISCORD OAUTH2 PŘIHLÁŠENÍ ===
function loginWithDiscord(returnPage = 'ucet.html') {
    sessionStorage.setItem('obsidian_return_url', returnPage);
    window.location.href = `https://discord.com/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&response_type=token&redirect_uri=${encodeURIComponent(DISCORD_REDIRECT_URI)}&scope=identify`;
}

function adminLogout() {
    localStorage.removeItem('obsidian_discord_token');
    localStorage.removeItem('obsidian_discord_user');
    localStorage.removeItem('obsidian_admin_ids_cache');
    sessionStorage.removeItem('obsidian_return_url');
    window.location.reload();
}

function renderAuthViews() {
    // 1. Staff panel
    const loginView = document.getElementById('admin-login-view'), deniedView = document.getElementById('admin-denied-view'), dashView = document.getElementById('admin-dashboard-view');
    if (loginView && dashView) {
        if (!currentDiscordUser) { dashView.classList.add('hidden'); deniedView?.classList.add('hidden'); loginView.classList.remove('hidden'); }
        else if (!dynamicAdminIds.includes(currentDiscordUser.id)) { loginView.classList.add('hidden'); dashView.classList.add('hidden'); deniedView?.classList.remove('hidden'); }
        else {
            loginView.classList.add('hidden'); deniedView?.classList.add('hidden');
            document.getElementById('logged-admin-name').innerText = currentDiscordUser.global_name || currentDiscordUser.username;
            document.getElementById('logged-admin-avatar').src = getDiscordAvatar(currentDiscordUser);
            dashView.classList.remove('hidden');
            loadAdminData();
        }
        return;
    }

    // 2. Hráčský účet (ucet.html)
    const ucetContent = document.getElementById('ucet-content'), formGate = document.getElementById('discord-form-gate');
    if (ucetContent && formGate) {
        if (currentDiscordUser) {
            formGate.classList.add('hidden'); ucetContent.classList.remove('hidden');
            document.getElementById('ucet-user-name').innerText = currentDiscordUser.global_name || currentDiscordUser.username;
            document.getElementById('ucet-user-avatar').src = getDiscordAvatar(currentDiscordUser);
            const idBox = document.getElementById('ucet-user-id-box');
            if (idBox) idBox.innerHTML = renderCopyIdButton(currentDiscordUser.id);
            loadUserPortal();
        } else { ucetContent.classList.add('hidden'); formGate.classList.remove('hidden'); }
        return;
    }

    // 3. Whitelist nebo Nábor formulář
    const formContent = document.getElementById('discord-form-content');
    if (formGate && formContent) {
        const isWlPage = !!document.getElementById('form-whitelist');
        const openFlag = isWlPage ? isWlOpen : isNaborOpen;
        if (!openFlag) { formGate.classList.add('hidden'); formContent.classList.add('hidden'); return; }

        if (currentDiscordUser) {
            formGate.classList.add('hidden');
            const uName = document.getElementById('form-user-name'), uId = document.getElementById('form-user-id'), uAva = document.getElementById('form-user-avatar');
            if (uName) uName.innerText = currentDiscordUser.global_name || currentDiscordUser.username;
            if (uId) uId.innerText = `ID: ${currentDiscordUser.id}`;
            if (uAva) uAva.src = getDiscordAvatar(currentDiscordUser);

            const dbPath = isWlPage ? 'obsidian_whitelist' : 'obsidian_nabor';
            const activeBox = document.getElementById(isWlPage ? 'wl-has-active-app' : 'nabor-has-active-app');
            if (activeBox && db) {
                db.ref(dbPath).orderByChild('discordId').equalTo(currentDiscordUser.id).once('value', snap => {
                    let hasActive = false;
                    snap.forEach(c => { if (c.val().status === 'pending' || c.val().status === 'interview') hasActive = true; });
                    if (hasActive) { activeBox.classList.remove('hidden'); formContent.classList.add('hidden'); }
                    else { activeBox.classList.add('hidden'); formContent.classList.remove('hidden'); }
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                });
            } else {
                formContent.classList.remove('hidden');
            }
        } else {
            formGate.classList.remove('hidden');
            formContent.classList.add('hidden');
        }
    }
}

async function initDiscordAuth() {
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    let token = hashParams.get('access_token');
    if (token) {
        localStorage.setItem('obsidian_discord_token', token);
        window.history.replaceState({}, document.title, window.location.pathname);
        const returnUrl = sessionStorage.getItem('obsidian_return_url');
        if (returnUrl && returnUrl !== 'admin.html' && !window.location.pathname.endsWith(returnUrl)) {
            sessionStorage.removeItem('obsidian_return_url'); window.location.href = returnUrl; return;
        }
    } else token = localStorage.getItem('obsidian_discord_token');

    const cachedUserStr = localStorage.getItem('obsidian_discord_user'), cachedAdminsStr = localStorage.getItem('obsidian_admin_ids_cache');
    if (cachedAdminsStr) { try { dynamicAdminIds = JSON.parse(cachedAdminsStr); } catch (e) {} }
    if (token && cachedUserStr) { try { currentDiscordUser = JSON.parse(cachedUserStr); renderAuthViews(); } catch (e) {} }

    if (token) {
        try {
            const res = await fetch('https://discord.com/api/users/@me', { headers: { authorization: `Bearer ${token}` } });
            if (!res.ok) throw new Error('Invalid token');
            currentDiscordUser = await res.json();
            localStorage.setItem('obsidian_discord_user', JSON.stringify(currentDiscordUser));
        } catch (e) { localStorage.removeItem('obsidian_discord_token'); localStorage.removeItem('obsidian_discord_user'); currentDiscordUser = null; }
    } else currentDiscordUser = null;

    if (db) {
        const adminsSnap = await db.ref('obsidian_admins').once('value');
        dynamicAdminIds = [...SUPER_ADMIN_IDS];
        adminsSnap.forEach(c => { if (!dynamicAdminIds.includes(c.key)) dynamicAdminIds.push(c.key); });
        localStorage.setItem('obsidian_admin_ids_cache', JSON.stringify(dynamicAdminIds));
    }
    renderAuthViews();
}

// === HRÁČSKÝ PORTÁL (ucet.html) ===
function switchUcetTab(tab) {
    ['wl', 'nabor', 'archiv'].forEach(t => {
        document.getElementById('ucet-tab-' + t)?.classList.toggle('hidden', t !== tab);
        const btn = document.getElementById('btn-ucet-tab-' + t);
        if (btn) {
            btn.className = t === tab
                ? 'flex-1 min-w-[130px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold uppercase tracking-widest bg-white text-black transition'
                : 'flex-1 min-w-[130px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white hover:bg-white/5 transition';
        }
    });
}

function renderTimeline(containerId, status) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const stepIdx = status === 'pending' ? 2 : (status === 'interview' ? 3 : 4);
    el.innerHTML = [{ num: '01', label: 'Podáno' }, { num: '02', label: 'Posuzování' }, { num: '03', label: 'Pohovor' }, { num: '04', label: 'Rozhodnutí' }].map((s, idx) => {
        const active = (idx + 1) <= stepIdx;
        return `<div class="border ${active ? 'bg-white/10 border-white/35 text-white' : 'bg-black border-white/5 text-zinc-600'} rounded-2xl p-3.5 flex items-center gap-2.5"><span class="font-mono-tech font-bold text-sm ${active ? 'text-white' : 'text-zinc-700'}">${s.num}</span><span class="text-[11px] font-bold uppercase tracking-wider">${s.label}</span></div>`;
    }).join('');
}

function renderChatMessages(containerId, messagesObj, isAdminView) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = '';
    if (!messagesObj) { box.innerHTML = '<p class="text-zinc-600 text-xs italic text-center py-8">Zatím žádné zprávy. Můžeš napsat zprávu.</p>'; return; }
    Object.values(messagesObj).forEach(m => {
        const timeStr = m.timestamp ? new Date(m.timestamp).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' }) : '';
        const div = document.createElement('div');
        if (m.senderType === 'system') {
            div.className = 'flex justify-center my-2';
            div.innerHTML = `<div class="bg-white/10 border border-white/20 text-zinc-200 px-4 py-2 rounded-2xl text-[11px] font-semibold text-center">${escapeHtml(m.text)}</div>`;
        } else {
            const isMine = isAdminView ? (m.senderType === 'admin') : (m.senderType === 'user');
            div.className = `flex flex-col ${isMine ? 'items-end' : 'items-start'} mb-3`;
            div.innerHTML = `<div class="${isMine ? 'bg-white text-black font-semibold rounded-br-none' : 'bg-zinc-900 border border-white/10 text-zinc-200 rounded-bl-none'} px-4 py-2.5 rounded-2xl text-xs sm:text-sm max-w-[85%]">${escapeHtml(m.text)}</div><span class="text-[9px] text-zinc-500 font-mono-tech uppercase mt-1">${timeStr} • ${isMine ? 'Ty' : escapeHtml(m.senderName)}</span>`;
        }
        box.appendChild(div);
    });
    setTimeout(() => { box.scrollTop = box.scrollHeight; }, 50);
}

function sendChatMessage(path, isAdminView) {
    const appId = isAdminView ? activeAdminChatId : (path === 'obsidian_whitelist' ? activeUserWlId : activeUserNaborId);
    const input = document.getElementById(isAdminView ? 'admin-chat-input' : (path === 'obsidian_whitelist' ? 'user-wl-chat-input' : 'user-nabor-chat-input'));
    if (!db || !appId || !input || !input.value.trim()) return;
    const text = input.value.trim(); input.value = ''; const now = Date.now();
    db.ref(`${path}/${appId}/messages`).push({
        senderType: isAdminView ? 'admin' : 'user',
        senderName: isAdminView ? `Staff (${currentDiscordUser.global_name || currentDiscordUser.username})` : (currentDiscordUser.global_name || currentDiscordUser.username),
        text: text, timestamp: now
    });
    if (isAdminView) db.ref(`${path}/${appId}`).update({ lastAdminReply: now, nudged: false });
}

function sendNudge(path) {
    const appId = path === 'obsidian_whitelist' ? activeUserWlId : activeUserNaborId;
    if (!db || !appId || !currentDiscordUser) return;
    const now = Date.now();
    db.ref(`${path}/${appId}`).update({ nudged: true, lastNudge: now });
    db.ref(`${path}/${appId}/messages`).push({ senderType: 'system', senderName: 'Systém', text: 'Žadatel zaslal pobídnutí k vyřízení žádosti (24+ hodin bez odpovědi).', timestamp: now });
    showNotification("Pobídnutí bylo odesláno Staff týmu!", "success");
}

function loadUserPortal() {
    if (!db || !currentDiscordUser) return;
    let archiveItems = [];

    const renderArchive = () => {
        const archCnt = document.getElementById('ucet-archive-count');
        const archList = document.getElementById('ucet-archive-list');
        const sorted = [...archiveItems].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        if (archCnt) archCnt.innerText = sorted.length;
        if (archList) {
            archList.innerHTML = sorted.length
                ? sorted.map(h => `<div class="bento-card p-5 flex flex-wrap items-center justify-between gap-3"><div><span class="text-[10px] font-mono-tech uppercase text-zinc-500">${escapeHtml(h.kind)}</span><div class="font-bold text-white text-base italic uppercase">${escapeHtml(h.title)}</div><div class="text-xs text-zinc-500">Podáno: ${new Date(h.timestamp).toLocaleDateString('cs-CZ')}</div></div>${getStatusBadge(h.status)}</div>`).join('')
                : '<div class="bento-card p-8 text-xs text-zinc-500 italic text-center">Zatím nemáš žádné uzavřené žádosti.</div>';
        }
    };

    // Whitelist listener
    db.ref('obsidian_whitelist').orderByChild('discordId').equalTo(currentDiscordUser.id).on('value', snap => {
        let active = null;
        archiveItems = archiveItems.filter(i => i.kind !== 'Whitelist');
        snap.forEach(c => {
            const val = { id: c.key, ...c.val() };
            if (val.status === 'pending' || val.status === 'interview') active = val;
            else archiveItems.push({ kind: 'Whitelist', title: val.icName, ...val });
        });
        renderArchive();

        const noEl = document.getElementById('ucet-no-wl'), actEl = document.getElementById('ucet-active-wl');
        if (active) {
            activeUserWlId = active.id; noEl.classList.add('hidden'); actEl.classList.remove('hidden');
            document.getElementById('active-wl-name').innerText = active.icName;
            document.getElementById('active-wl-date').innerText = new Date(active.timestamp).toLocaleString('cs-CZ');
            document.getElementById('active-wl-status').innerHTML = getStatusBadge(active.status);
            renderTimeline('wl-timeline', active.status);

            const intCard = document.getElementById('wl-interview-card');
            if (active.status === 'interview' && active.interviewDetails) {
                const det = active.interviewDetails; intCard.classList.remove('hidden');
                document.getElementById('wl-int-date').innerText = det.date ? new Date(det.date).toLocaleDateString('cs-CZ') : '-';
                document.getElementById('wl-int-time').innerText = det.time || '-';
                document.getElementById('wl-int-location').innerText = det.location || 'Discord';
                const noteBox = document.getElementById('wl-int-note-box');
                if (det.note) { noteBox.classList.remove('hidden'); document.getElementById('wl-int-note').innerText = det.note; } else noteBox.classList.add('hidden');
            } else intCard.classList.add('hidden');

            const elapsed = Date.now() - (active.lastAdminReply || active.lastNudge || active.timestamp);
            const nudgeBtn = document.getElementById('btn-nudge-wl'), nudgeInfo = document.getElementById('wl-nudge-info');
            if (elapsed >= NUDGE_COOLDOWN_MS) {
                nudgeBtn.disabled = false;
                nudgeBtn.className = "px-4 py-2.5 rounded-xl bg-white text-black text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 cursor-pointer shrink-0";
                nudgeInfo.innerText = "Staff neodpověděl déle než 24 hodin. Můžeš poslat pobídnutí.";
            } else {
                nudgeBtn.disabled = true;
                nudgeBtn.className = "px-4 py-2.5 rounded-xl bg-zinc-900 text-zinc-600 border border-zinc-800 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 cursor-not-allowed shrink-0";
                nudgeInfo.innerText = `Pobídnutí bude dostupné za cca ${Math.ceil((NUDGE_COOLDOWN_MS - elapsed) / 3600000)} hod.`;
            }
            renderChatMessages('user-wl-chat-messages', active.messages, false);
        } else { activeUserWlId = null; actEl.classList.add('hidden'); noEl.classList.remove('hidden'); }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });

    // Nábor listener
    db.ref('obsidian_nabor').orderByChild('discordId').equalTo(currentDiscordUser.id).on('value', snap => {
        let active = null;
        archiveItems = archiveItems.filter(i => i.kind !== 'Nábor');
        snap.forEach(c => {
            const val = { id: c.key, ...c.val() };
            if (val.status === 'pending' || val.status === 'interview') active = val;
            else archiveItems.push({ kind: 'Nábor', title: val.role, ...val });
        });
        renderArchive();

        const noEl = document.getElementById('ucet-no-nabor'), actEl = document.getElementById('ucet-active-nabor');
        if (active) {
            activeUserNaborId = active.id; noEl.classList.add('hidden'); actEl.classList.remove('hidden');
            document.getElementById('active-nabor-role').innerText = active.role;
            document.getElementById('active-nabor-date').innerText = new Date(active.timestamp).toLocaleString('cs-CZ');
            document.getElementById('active-nabor-status').innerHTML = getStatusBadge(active.status);
            renderTimeline('nabor-timeline', active.status);

            const intCard = document.getElementById('nabor-interview-card');
            if (active.status === 'interview' && active.interviewDetails) {
                const det = active.interviewDetails; intCard.classList.remove('hidden');
                document.getElementById('nabor-int-date').innerText = det.date ? new Date(det.date).toLocaleDateString('cs-CZ') : '-';
                document.getElementById('nabor-int-time').innerText = det.time || '-';
                document.getElementById('nabor-int-location').innerText = det.location || 'Discord';
                const noteBox = document.getElementById('nabor-int-note-box');
                if (det.note) { noteBox.classList.remove('hidden'); document.getElementById('nabor-int-note').innerText = det.note; } else noteBox.classList.add('hidden');
            } else intCard.classList.add('hidden');

            const elapsed = Date.now() - (active.lastAdminReply || active.lastNudge || active.timestamp);
            const nudgeBtn = document.getElementById('btn-nudge-nabor'), nudgeInfo = document.getElementById('nabor-nudge-info');
            if (elapsed >= NUDGE_COOLDOWN_MS) {
                nudgeBtn.disabled = false;
                nudgeBtn.className = "px-4 py-2.5 rounded-xl bg-white text-black text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 cursor-pointer shrink-0";
                nudgeInfo.innerText = "Vedení neodpovědělo déle než 24 hodin. Můžeš poslat pobídnutí.";
            } else {
                nudgeBtn.disabled = true;
                nudgeBtn.className = "px-4 py-2.5 rounded-xl bg-zinc-900 text-zinc-600 border border-zinc-800 text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 cursor-not-allowed shrink-0";
                nudgeInfo.innerText = `Pobídnutí bude dostupné za cca ${Math.ceil((NUDGE_COOLDOWN_MS - elapsed) / 3600000)} hod.`;
            }
            renderChatMessages('user-nabor-chat-messages', active.messages, false);
        } else { activeUserNaborId = null; actEl.classList.add('hidden'); noEl.classList.remove('hidden'); }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });
}

// === STAFF PANEL (admin.html) ===
function switchAdminTab(tab) {
    ['whitelist', 'nabor', 'news', 'nastaveni'].forEach(t => {
        document.getElementById('tab-' + t)?.classList.toggle('hidden', t !== tab);
        const btn = document.getElementById('btn-tab-' + t);
        if (btn) {
            btn.className = t === tab
                ? 'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-white text-black transition'
                : 'w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-zinc-400 hover:text-white hover:bg-white/5 transition';
        }
    });
}

function openAdminChatModal(path, id, label) {
    activeAdminChatPath = path; activeAdminChatId = id;
    document.getElementById('admin-chat-modal-title').innerText = `Chat • ${label}`;
    document.getElementById('admin-chat-modal').classList.remove('hidden');
    db.ref(`${path}/${id}/messages`).off();
    db.ref(`${path}/${id}/messages`).on('value', snap => renderChatMessages('admin-chat-messages', snap.val(), true));
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeAdminChatModal() {
    if (db && activeAdminChatPath && activeAdminChatId) db.ref(`${activeAdminChatPath}/${activeAdminChatId}/messages`).off();
    activeAdminChatPath = null; activeAdminChatId = null;
    document.getElementById('admin-chat-modal')?.classList.add('hidden');
}

function sendAdminChatMessage() {
    if (!activeAdminChatPath || !activeAdminChatId) return;
    sendChatMessage(activeAdminChatPath, true);
}

function openInterviewModal(path, id) {
    document.getElementById('int-modal-path').value = path;
    document.getElementById('int-modal-id').value = id;
    document.getElementById('admin-interview-modal').classList.remove('hidden');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeInterviewModal() {
    document.getElementById('admin-interview-modal').classList.add('hidden');
}

function saveInterviewSchedule(e) {
    e.preventDefault();
    if (!db) return;
    const path = document.getElementById('int-modal-path').value;
    const id = document.getElementById('int-modal-id').value;
    const date = document.getElementById('int-modal-date').value;
    const time = document.getElementById('int-modal-time').value;
    const location = document.getElementById('int-modal-location').value.trim();
    const note = document.getElementById('int-modal-note').value.trim();

    db.ref(`${path}/${id}`).update({
        status: 'interview', nudged: false, lastAdminReply: Date.now(),
        interviewDetails: { date, time, location, note }
    }).then(() => {
        db.ref(`${path}/${id}/messages`).push({
            senderType: 'system', senderName: 'Systém',
            text: `Pozvánka na pohovor: ${new Date(date).toLocaleDateString('cs-CZ')} v ${time} • Místo: ${location}${note ? ' • Pokyny: ' + note : ''}`,
            timestamp: Date.now()
        });
        closeInterviewModal();
        showNotification("Pozvánka na pohovor odeslána!", "success");
    });
}

function updateAppStatus(path, id, status) {
    if (!db) return;
    db.ref(`${path}/${id}`).update({ status, nudged: false, lastAdminReply: Date.now() }).then(() => {
        const msg = status === 'approved' ? 'Gratulujeme! Tvá žádost byla SCHVÁLENA.' : 'Tvá žádost byla bohužel ZAMÍTNUTA.';
        db.ref(`${path}/${id}/messages`).push({ senderType: 'system', senderName: 'Systém', text: msg, timestamp: Date.now() });
        showNotification("Stav žádosti aktualizován.", "success");
    });
}

function addNewsArticle(e) {
    e.preventDefault();
    if (!db) return;
    db.ref('obsidian_news').push({
        title: document.getElementById('news-title').value.trim(),
        category: document.getElementById('news-category').value,
        photo: document.getElementById('news-photo').value.trim(),
        content: document.getElementById('news-content').value.trim(),
        author: currentDiscordUser ? (currentDiscordUser.global_name || currentDiscordUser.username) : 'Staff',
        timestamp: Date.now()
    }).then(() => { e.target.reset(); showNotification("Novinka publikována!", "success"); });
}

function addStaffAdmin(e) {
    e.preventDefault();
    if (!db) return;
    const id = document.getElementById('new-staff-id').value.trim();
    const label = document.getElementById('new-staff-name').value.trim();
    if (!/^\d{17,20}$/.test(id)) return showNotification("Zadej platné Discord ID (17–20 číslic).", "error");
    db.ref(`obsidian_admins/${id}`).set({
        name: label || 'Staff',
        addedBy: currentDiscordUser.global_name || currentDiscordUser.username,
        timestamp: Date.now()
    }).then(() => {
        document.getElementById('new-staff-id').value = '';
        document.getElementById('new-staff-name').value = '';
        showNotification("Člen Staff byl přidán!", "success");
    });
}

function removeStaffAdmin(id) {
    if (SUPER_ADMIN_IDS.includes(id)) return showNotification("Zakladatele nelze odebrat!", "error");
    if (db && confirm("Odebrat přístup do Staff Panelu?")) db.ref(`obsidian_admins/${id}`).remove().then(() => showNotification("Přístup odebrán.", "success"));
}

function deleteEntry(path, id) {
    if (db && confirm("Trvale smazat tento záznam?")) db.ref(`${path}/${id}`).remove().then(() => showNotification("Záznam smazán.", "success"));
}

function loadAdminData() {
    if (!db) return;

    // Whitelist list
    db.ref('obsidian_whitelist').on('value', snap => {
        const list = document.getElementById('admin-whitelist-list'), cnt = document.getElementById('count-whitelist');
        if (!list) return;
        const items = []; snap.forEach(c => items.push({ id: c.key, ...c.val() }));
        if (cnt) cnt.innerText = items.length;
        if (!items.length) { list.innerHTML = '<div class="bento-card p-10 text-center text-xs text-zinc-500 italic">Žádné Whitelist žádosti.</div>'; return; }

        items.sort((a, b) => (b.nudged ? 1 : 0) - (a.nudged ? 1 : 0) || (b.timestamp || 0) - (a.timestamp || 0));
        list.innerHTML = items.map(r => {
            const safeName = (r.icName || '').replace(/'/g, "\\'");
            const nudgeBadge = r.nudged ? '<span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono-tech font-bold uppercase bg-white text-black animate-pulse">URGENTNÍ (24h+)</span>' : '';
            const avaHtml = r.discordAvatar ? `<img src="${escapeHtml(r.discordAvatar)}" class="w-11 h-11 rounded-2xl border border-white/15 object-cover shrink-0">` : '';
            const intInfo = r.interviewDetails ? `<div class="bg-white/5 border border-white/15 px-4 py-2.5 rounded-xl text-xs text-zinc-200"><strong>Pohovor:</strong> ${escapeHtml(r.interviewDetails.date)} v ${escapeHtml(r.interviewDetails.time)} • ${escapeHtml(r.interviewDetails.location)}</div>` : '';

            return `
                <div class="bento-card p-7 space-y-5">
                    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                        <div class="flex items-center gap-3.5">
                            ${avaHtml}
                            <div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <h4 class="text-2xl font-bold italic uppercase text-white">${escapeHtml(r.icName)}</h4>
                                    ${getStatusBadge(r.status)} ${nudgeBadge}
                                </div>
                                <div class="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
                                    <span>Discord: <strong class="text-white">${escapeHtml(r.discordUsername)}</strong></span>
                                    ${renderCopyIdButton(r.discordId)}
                                    <span>• Věk: ${escapeHtml(r.age)}</span>
                                </div>
                            </div>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <button onclick="openAdminChatModal('obsidian_whitelist', '${r.id}', '${safeName}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white text-white hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Chat</button>
                            <button onclick="openInterviewModal('obsidian_whitelist', '${r.id}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white text-white hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Pohovor</button>
                            <button onclick="updateAppStatus('obsidian_whitelist', '${r.id}', 'approved')" class="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Schválit</button>
                            <button onclick="updateAppStatus('obsidian_whitelist', '${r.id}', 'rejected')" class="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase tracking-wider transition">Zamítnout</button>
                            <button onclick="deleteEntry('obsidian_whitelist', '${r.id}')" class="p-2 rounded-xl bg-zinc-900 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                        </div>
                    </div>
                    ${intInfo}
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div class="bg-black border border-white/10 p-4 rounded-2xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Zkušenosti</span><p class="text-zinc-300 leading-relaxed">${escapeHtml(r.experience)}</p></div>
                        <div class="bg-black border border-white/10 p-4 rounded-2xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Příběh postavy</span><p class="text-zinc-300 leading-relaxed">${escapeHtml(r.backstory)}</p></div>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div class="bg-black border border-white/10 p-4 rounded-2xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">1. Přepadení</span><p class="text-zinc-300">${escapeHtml(r.q1)}</p></div>
                        <div class="bg-black border border-white/10 p-4 rounded-2xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">2. Discord MG</span><p class="text-zinc-300">${escapeHtml(r.q2)}</p></div>
                        <div class="bg-black border border-white/10 p-4 rounded-2xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">3. Crash při akci</span><p class="text-zinc-300">${escapeHtml(r.q3)}</p></div>
                    </div>
                </div>`;
        }).join('');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });

    // Nábor list
    db.ref('obsidian_nabor').on('value', snap => {
        const list = document.getElementById('admin-nabor-list'), cnt = document.getElementById('count-nabor');
        if (!list) return;
        const items = []; snap.forEach(c => items.push({ id: c.key, ...c.val() }));
        if (cnt) cnt.innerText = items.length;
        if (!items.length) { list.innerHTML = '<div class="bento-card p-10 text-center text-xs text-zinc-500 italic">Žádné přihlášky do týmu.</div>'; return; }

        items.sort((a, b) => (b.nudged ? 1 : 0) - (a.nudged ? 1 : 0) || (b.timestamp || 0) - (a.timestamp || 0));
        list.innerHTML = items.map(r => {
            const safeRole = (r.role || '').replace(/'/g, "\\'");
            const nudgeBadge = r.nudged ? '<span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono-tech font-bold uppercase bg-white text-black animate-pulse">URGENTNÍ (24h+)</span>' : '';
            const avaHtml = r.discordAvatar ? `<img src="${escapeHtml(r.discordAvatar)}" class="w-11 h-11 rounded-2xl border border-white/15 object-cover shrink-0">` : '';
            const intInfo = r.interviewDetails ? `<div class="bg-white/5 border border-white/15 px-4 py-2.5 rounded-xl text-xs text-zinc-200"><strong>Pohovor:</strong> ${escapeHtml(r.interviewDetails.date)} v ${escapeHtml(r.interviewDetails.time)} • ${escapeHtml(r.interviewDetails.location)}</div>` : '';

            return `
                <div class="bento-card p-7 space-y-5">
                    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                        <div class="flex items-center gap-3.5">
                            ${avaHtml}
                            <div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <h4 class="text-2xl font-bold italic uppercase text-white">${escapeHtml(r.role)}</h4>
                                    ${getStatusBadge(r.status)} ${nudgeBadge}
                                </div>
                                <div class="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
                                    <span>Uchazeč: <strong class="text-white">${escapeHtml(r.discordUsername)}</strong></span>
                                    ${renderCopyIdButton(r.discordId)}
                                    <span>• Věk: ${escapeHtml(r.age)}</span>
                                </div>
                            </div>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <button onclick="openAdminChatModal('obsidian_nabor', '${r.id}', '${safeRole}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white text-white hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Chat</button>
                            <button onclick="openInterviewModal('obsidian_nabor', '${r.id}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white text-white hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Pohovor</button>
                            <button onclick="updateAppStatus('obsidian_nabor', '${r.id}', 'approved')" class="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Schválit</button>
                            <button onclick="updateAppStatus('obsidian_nabor', '${r.id}', 'rejected')" class="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase tracking-wider transition">Zamítnout</button>
                            <button onclick="deleteEntry('obsidian_nabor', '${r.id}')" class="p-2 rounded-xl bg-zinc-900 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                        </div>
                    </div>
                    ${intInfo}
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div class="bg-black border border-white/10 p-4 rounded-2xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Zkušenosti & ukázky práce</span><p class="text-zinc-300 leading-relaxed">${escapeHtml(r.experience)}</p></div>
                        <div class="bg-black border border-white/10 p-4 rounded-2xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Motivace & aktivita</span><p class="text-zinc-300 leading-relaxed">${escapeHtml(r.motivation)}</p></div>
                    </div>
                </div>`;
        }).join('');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });

    // Staff seznam
    db.ref('obsidian_admins').on('value', snap => {
        const list = document.getElementById('admin-staff-list');
        if (!list) return;
        list.innerHTML = '';
        SUPER_ADMIN_IDS.forEach(id => {
            list.innerHTML += `<div class="bg-black border border-white/25 p-4 rounded-2xl flex items-center justify-between gap-2"><div><span class="text-xs font-bold text-white uppercase">Founder (Super Admin)</span><div class="mt-1">${renderCopyIdButton(id)}</div></div><span class="text-[10px] font-mono-tech uppercase text-white px-2.5 py-1 bg-white/10 rounded-full">Chráněno</span></div>`;
        });
        snap.forEach(c => {
            const val = c.val();
            list.innerHTML += `<div class="bg-black border border-white/10 p-4 rounded-2xl flex items-center justify-between gap-2"><div><span class="text-xs font-bold text-white">${escapeHtml(val.name)}</span><div class="mt-1 flex items-center gap-2">${renderCopyIdButton(c.key)} <span class="text-[10px] font-mono-tech text-zinc-500">• Přidal: ${escapeHtml(val.addedBy || '?')}</span></div></div><button onclick="removeStaffAdmin('${c.key}')" class="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase transition">Odebrat</button></div>`;
        });
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });
}

// === INICIALIZACE ===
document.addEventListener('DOMContentLoaded', () => {
    syncTopNavigation();
    if (typeof lucide !== 'undefined') lucide.createIcons();
    listenGlobalSettings();
    initDiscordAuth();
    fetchLanyardStatus();
    setInterval(fetchLanyardStatus, 15000);

    document.getElementById('user-wl-chat-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') sendChatMessage('obsidian_whitelist', false); });
    document.getElementById('user-nabor-chat-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') sendChatMessage('obsidian_nabor', false); });
    document.getElementById('admin-chat-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') sendAdminChatMessage(); });

    // Odeslání Whitelistu
    document.getElementById('form-whitelist')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isWlOpen) return showNotification("Whitelist je momentálně uzavřen!", "error");
        if (!currentDiscordUser) return showNotification("Musíš být přihlášen přes Discord!", "error");
        const btn = document.getElementById('wl-submit-btn'); btn.disabled = true; btn.innerText = 'Odesílám...';
        try {
            await db.ref('obsidian_whitelist').push({
                icName: document.getElementById('wl-ic-name').value.trim(),
                age: document.getElementById('wl-age').value.trim(),
                experience: document.getElementById('wl-experience').value.trim(),
                backstory: document.getElementById('wl-backstory').value.trim(),
                q1: document.getElementById('wl-q1').value.trim(),
                q2: document.getElementById('wl-q2').value.trim(),
                q3: document.getElementById('wl-q3').value.trim(),
                discordId: currentDiscordUser.id,
                discordUsername: currentDiscordUser.global_name || currentDiscordUser.username,
                discordAvatar: getDiscordAvatar(currentDiscordUser),
                status: 'pending', nudged: false, timestamp: Date.now()
            });
            showNotification("Whitelist žádost odeslána! Přesměrovávám do účtu...", "success");
            setTimeout(() => { window.location.href = 'ucet.html'; }, 1000);
        } catch (err) { showNotification("Chyba při odesílání.", "error"); btn.disabled = false; btn.innerText = 'Odeslat Whitelist žádost'; }
    });

    // Odeslání Náboru
    document.getElementById('form-nabor')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isNaborOpen) return showNotification("Nábor je momentálně uzavřen!", "error");
        if (!currentDiscordUser) return showNotification("Musíš být přihlášen přes Discord!", "error");
        const btn = document.getElementById('nabor-submit-btn'); btn.disabled = true; btn.innerText = 'Odesílám...';
        try {
            await db.ref('obsidian_nabor').push({
                role: document.getElementById('nabor-role').value,
                age: document.getElementById('nabor-age').value.trim(),
                experience: document.getElementById('nabor-experience').value.trim(),
                motivation: document.getElementById('nabor-motivation').value.trim(),
                discordId: currentDiscordUser.id,
                discordUsername: currentDiscordUser.global_name || currentDiscordUser.username,
                discordAvatar: getDiscordAvatar(currentDiscordUser),
                status: 'pending', nudged: false, timestamp: Date.now()
            });
            showNotification("Přihláška odeslána! Přesměrovávám do účtu...", "success");
            setTimeout(() => { window.location.href = 'ucet.html'; }, 1000);
        } catch (err) { showNotification("Chyba při odesílání.", "error"); btn.disabled = false; btn.innerText = 'Odeslat přihlášku vedení'; }
    });

    // Novinky & Changelog
    if (db) {
        db.ref('obsidian_news').on('value', snap => {
            const pub = document.getElementById('public-news-list'), adm = document.getElementById('admin-news-list'), cnt = document.getElementById('count-news');
            const items = []; snap.forEach(c => items.push({ id: c.key, ...c.val() }));
            items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
            if (cnt) cnt.innerText = items.length;

            if (pub) {
                pub.innerHTML = !items.length
                    ? '<div class="col-span-full bento-card p-10 text-center text-xs text-zinc-500 italic">Zatím nebyly publikovány žádné novinky.</div>'
                    : items.slice(0, 6).map(n => `
                        <div class="bento-card flex flex-col justify-between">
                            ${n.photo ? `<div class="h-44 overflow-hidden relative border-b border-white/10"><img src="${escapeHtml(n.photo)}" class="w-full h-full object-cover opacity-80"><div class="absolute inset-0 img-overlay"></div></div>` : ''}
                            <div class="p-8 flex-grow flex flex-col justify-between">
                                <div>
                                    <div class="flex items-center justify-between mb-4">
                                        <span class="font-mono-tech text-[10px] uppercase px-2.5 py-1 rounded-full bg-white text-black font-bold">${escapeHtml(n.category)}</span>
                                        <span class="font-mono-tech text-[10px] text-zinc-500">${new Date(n.timestamp).toLocaleDateString('cs-CZ')}</span>
                                    </div>
                                    <h3 class="text-2xl font-bold italic uppercase text-white mb-2">${escapeHtml(n.title)}</h3>
                                    <p class="text-xs text-zinc-400 italic leading-relaxed">${escapeHtml(n.content)}</p>
                                </div>
                                <div class="mt-5 pt-4 border-t border-white/5 text-[10px] font-mono-tech text-zinc-500">Publikoval: ${escapeHtml(n.author)}</div>
                            </div>
                        </div>`).join('');
            }

            if (adm) {
                adm.innerHTML = !items.length ? '<p class="text-xs text-zinc-500 italic text-center py-4">Žádné novinky.</p>' : items.map(n => `
                    <div class="bento-card p-5 flex items-center justify-between gap-4">
                        <div class="flex items-center gap-3">
                            ${n.photo ? `<img src="${escapeHtml(n.photo)}" class="w-12 h-12 rounded-xl object-cover border border-white/10 shrink-0">` : ''}
                            <div>
                                <span class="font-mono-tech text-[10px] text-zinc-400 uppercase">${escapeHtml(n.category)}</span>
                                <h4 class="text-base font-bold italic uppercase text-white">${escapeHtml(n.title)}</h4>
                            </div>
                        </div>
                        <button onclick="deleteEntry('obsidian_news', '${n.id}')" class="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase transition shrink-0">Smazat</button>
                    </div>`).join('');
            }
        });
    }
});
