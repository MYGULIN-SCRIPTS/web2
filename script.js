const DISCORD_CLIENT_ID = "1577322417045377086";
const DISCORD_REDIRECT_URI = "https://nyxroleplay.vercel.app/admin.html";
const SUPER_ADMIN_IDS = ["947135911907450931"];
const LANYARD_USER_ID = "947135911907450931";

const WL_RULES_PICK = 8;
const WL_SITUATIONS_PICK = 1;

const WL_RULES_POOL = [
    { id: 'ooc', type: 'text', q: 'Co je to OOC?' },
    { id: 'ic', type: 'text', q: 'Co je to IC?' },
    { id: 'dome', type: 'text', q: 'Jaký je rozdíl mezi /do a /me?' },
    {
        id: 'pk',
        type: 'choice',
        q: 'Co je to PK?',
        options: [
            { text: 'Stav, kdy jste v Dead screenu, objeví se odpočet do respawnu. Postava si vše pamatuje dokud není v Dead screenu.', correct: false },
            { text: 'Stav, kdy jste v Dead screenu, objeví se odpočet do respawnu. Postava si nepamatuje nic, když je v Dead screenu.', correct: true }
        ]
    },
    { id: 'ck', type: 'text', q: 'Jaké jsou druhy CK? (Uveďte 3 možnosti)' },
    { id: 'mg', type: 'text', q: 'Co je to Metagaming? Uveďte příklad.' },
    { id: 'pg', type: 'text', q: 'Co je to Powergaming? Uveďte příklad.' },
    {
        id: 'nonrpdriving',
        type: 'choice',
        q: 'Co je to NonRPDriving?',
        options: [
            { text: 'Reálné řízení vozidla v terénu', correct: false },
            { text: 'Nereálné řízení vozidla v terénu', correct: true }
        ]
    },
    { id: 'fearrp', type: 'text', q: 'Co je to FearRP?' },
    { id: 'nvl', type: 'text', q: 'Co je to NVL (Not Valuing Life)?' },
    {
        id: 'mixing',
        type: 'choice',
        q: 'Co je to Mixing?',
        options: [
            { text: 'Míchání OOC do IC', correct: true },
            { text: 'Míchání IC do OOC', correct: false }
        ]
    },
    {
        id: 'kos',
        type: 'choice',
        q: 'Co je to KOS?',
        options: [
            { text: 'Zabití na první pohled bez předešlé RP akce', correct: true },
            { text: 'Zabití na první pohled s předešlou RP akcí', correct: false }
        ]
    },
    { id: 'passiverp', type: 'text', q: 'Co je to PassiveRP?' },
    { id: 'grossrp', type: 'text', q: 'Co je to GrossRP a co k tomu patří?' },
    { id: 'failrp', type: 'text', q: 'Co je to FailRP? Uveďte 3 příklady.' }
];

const WL_SITUATIONS_POOL = [
    {
        id: 'sit_atm_gunfear',
        q: 'Stojíš u bankomatu ve městě a týpek na tebe namíří zbraň. Ty máš u sebe pistoli, ale on tě na vteřinu přehlédne. Kdy už ji podle pravidel smíš vytáhnout a kdy je to ještě blbost?'
    },
    {
        id: 'sit_robbery_fear',
        q: 'Vykradete s partou obchod, všechno dopadne, ale místo abyste zmizeli, zůstanete tam ještě postávat a čekat na další akci. Co je na tom špatně?'
    },
    {
        id: 'sit_passive_day',
        q: 'Je bílý den na rušný ulici, nikde okolo nevidíš žádnýho hráče ani NPC, ale ty chceš někoho sbalit a unést nebo tam začít střílet. Proč to nejde?'
    },
    {
        id: 'sit_passive_night',
        q: 'Jsi v noci v tmavý uličce nebo mimo město. Jak se tam liší Passive RP oproti hlavnímu tahu přes den?'
    }
];

let currentWlQuestions = [];
let customTeamCategories = [];
let cachedTeamMembers = [];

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
let userWlStatus = null;
let hasDiscordWlRole = false;
let activeUserWlId = null;
let activeUserNaborId = null;
let activeAdminChatPath = null;
let activeAdminChatId = null;
let currentAdminTab = null;
let isWlOpen = true;
let isNaborOpen = true;
let dynamicAdminsMap = {};
let revealObserver = null;

if (typeof firebase !== 'undefined') {
    try {
        if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
        db = firebase.database();
    } catch (e) { console.error("Firebase init error:", e); }
}

function toList(val) {
    if (!val) return [];
    return Array.isArray(val) ? val : Object.values(val);
}

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function renderRandomWlQuestions() {
    const rulesBox = document.getElementById('wl-dynamic-rules');
    const sitBox = document.getElementById('wl-dynamic-situations');
    if (!rulesBox || !sitBox) return;

    const pickedRules = shuffleArray(WL_RULES_POOL).slice(0, WL_RULES_PICK);
    const pickedSits = shuffleArray(WL_SITUATIONS_POOL).slice(0, WL_SITUATIONS_PICK);

    currentWlQuestions = [];

    rulesBox.innerHTML = pickedRules.map((item, idx) => {
        if (item.type === 'choice') {
            const shuffledOpts = shuffleArray(item.options);
            const qObj = { ...item, shuffledOpts, section: 'Pravidla' };
            currentWlQuestions.push(qObj);
            const labels = ['A', 'B', 'C', 'D'];
            return `
                <div class="bg-black/60 border border-white/10 rounded-xl p-5 space-y-3">
                    <label class="block text-xs font-bold text-white">${idx + 1}. ${escapeHtml(item.q)} *</label>
                    <div class="space-y-2.5">
                        ${shuffledOpts.map((opt, oIdx) => `
                            <label class="block relative cursor-pointer group">
                                <input type="radio" name="wl_dyn_${item.id}" value="${oIdx}" required class="peer sr-only">
                                <div class="flex items-start gap-3.5 p-3.5 rounded-xl bg-white/[0.03] border border-white/10 text-zinc-300 transition-all duration-200 group-hover:bg-white/[0.07] group-hover:border-white/25 peer-checked:bg-white/[0.12] peer-checked:border-white peer-checked:text-white peer-checked:shadow-[0_0_22px_-8px_rgba(255,255,255,0.45)]">
                                    <span class="mt-0.5 w-5 h-5 rounded-md bg-white/[0.06] border border-white/15 flex items-center justify-center font-mono-tech text-[10px] font-bold text-zinc-400 shrink-0 transition-all group-hover:border-white/30">
                                        ${labels[oIdx]}
                                    </span>
                                    <span class="text-xs leading-relaxed">${escapeHtml(opt.text)}</span>
                                </div>
                            </label>
                        `).join('')}
                    </div>
                </div>`;
        } else {
            currentWlQuestions.push({ ...item, section: 'Pravidla' });
            return `
                <div>
                    <label class="block text-[11px] font-bold text-zinc-300 mb-2">${idx + 1}. ${escapeHtml(item.q)} *</label>
                    <textarea id="wl_dyn_${item.id}" rows="2" required placeholder="Odpověz vlastními slovy..." class="obs-input"></textarea>
                </div>`;
        }
    }).join('');

    sitBox.innerHTML = pickedSits.map((item) => {
        currentWlQuestions.push({ ...item, type: 'text', section: 'Situace' });
        return `
            <div class="bg-black/60 border border-white/10 rounded-xl p-5 space-y-3">
                <p class="text-xs text-zinc-200 leading-relaxed whitespace-pre-line">${escapeHtml(item.q)}</p>
                <textarea id="wl_dyn_${item.id}" rows="4" required placeholder="Rozepiš svou reakci a vysvětli pravidla..." class="obs-input"></textarea>
            </div>`;
    }).join('');
}

function isUserStaff(id) {
    if (!id) return false;
    return SUPER_ADMIN_IDS.includes(id) || !!dynamicAdminsMap[id];
}

function hasPerm(perm) {
    if (!currentDiscordUser) return false;
    if (SUPER_ADMIN_IDS.includes(currentDiscordUser.id)) return true;
    const entry = dynamicAdminsMap[currentDiscordUser.id];
    if (!entry) return false;
    if (!entry.perms) return true;
    return !!entry.perms[perm];
}

function selectNaborRole(roleName) {
    const sel = document.getElementById('nabor-role');
    if (sel) {
        sel.value = roleName;
        sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        showNotification(`Vybrána pozice: ${roleName}`, "success");
    }
}

// === SCROLL REVEAL, PROGRESS BAR & PARALLAX ===
function registerRevealElements(root = document) {
    if (!revealObserver) return;
    if (document.getElementById('admin-dashboard-view')) return;
    const selectors = [
        '.bento-card:not(.hidden):not([data-no-reveal="true"])',
        '.reveal-block',
        'footer .grid > div'
    ];
    const targets = root.querySelectorAll(selectors.join(','));
    targets.forEach(el => {
        if (el.dataset.revealBound) return;
        el.dataset.revealBound = '1';
        el.classList.add('reveal-item');
        revealObserver.observe(el);
    });
}

function initScrollExperience() {
    const progressBar = document.createElement('div');
    progressBar.id = 'scroll-progress-bar';
    document.body.prepend(progressBar);

    const header = document.querySelector('header');
    const heroBgImg = document.getElementById('hero-parallax-img');
    let ticking = false;

    const onScroll = () => {
        if (!ticking) {
            window.requestAnimationFrame(() => {
                const scrollTop = window.scrollY || document.documentElement.scrollTop;
                const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
                const progress = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
                progressBar.style.width = `${progress}%`;

                if (header) header.classList.toggle('is-scrolled', scrollTop > 20);
                if (heroBgImg && scrollTop < 900) {
                    heroBgImg.style.transform = `translateY(${scrollTop * 0.14}px) scale(1.05)`;
                }
                ticking = false;
            });
            ticking = true;
        }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (document.getElementById('admin-dashboard-view')) return;

    revealObserver = new IntersectionObserver((entries) => {
        let batchIndex = 0;
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const el = entry.target;
                const delay = Math.min(batchIndex * 80, 360);
                el.style.transitionDelay = `${delay}ms`;
                el.classList.add('is-visible');
                batchIndex++;
                setTimeout(() => { el.style.transitionDelay = '0ms'; }, 800 + delay);
                revealObserver.unobserve(el);
            }
        });
    }, { threshold: 0.05, rootMargin: '0px 0px -30px 0px' });

    registerRevealElements(document);

    const mutationObserver = new MutationObserver((mutations) => {
        mutations.forEach(m => {
            m.addedNodes.forEach(node => {
                if (node.nodeType === 1) {
                    if (node.matches && (node.matches('.bento-card') || node.matches('.reveal-block'))) {
                        registerRevealElements(node.parentElement || document);
                    } else if (node.querySelectorAll) {
                        registerRevealElements(node);
                    }
                }
            });
        });
    });

    mutationObserver.observe(document.body, { childList: true, subtree: true });
}

// === CENTROVANÉ NOTIFIKACE S NAČÍTACÍ ANIMACÍ ===
function showNotification(msg, type = 'info') {
    const container = document.getElementById('notification-container');
    if (!container) return;

    container.className = 'fixed inset-0 z-[200] flex items-center justify-center pointer-events-none px-4';
    container.innerHTML = '';

    const isError = type === 'error';
    const isLoading = type === 'loading';
    const borderCol = isError ? 'border-red-500/40' : 'border-white/20';
    const barCol = isError ? 'bg-red-500' : 'bg-white';
    const iconHtml = isLoading
        ? `<div class="w-7 h-7 rounded-full border-2 border-white/20 border-t-white animate-spin shrink-0"></div>`
        : `<div class="w-9 h-9 rounded-xl ${isError ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400'} flex items-center justify-center shrink-0"><i data-lucide="${isError ? 'alert-triangle' : 'check'}" class="w-5 h-5"></i></div>`;

    const notif = document.createElement('div');
    notif.className = `relative overflow-hidden bg-[#0b0b0d]/95 border ${borderCol} backdrop-blur-xl rounded-2xl px-6 py-5 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.95)] max-w-md w-full flex items-center gap-4 transition-all duration-300 scale-90 opacity-0 pointer-events-auto`;
    notif.innerHTML = `
        ${iconHtml}
        <div class="min-w-0">
            <div class="text-[10px] font-mono-tech uppercase tracking-widest ${isError ? 'text-red-400' : 'text-zinc-500'}">${isLoading ? 'Zpracovávám...' : (isError ? 'Chyba' : 'NYX RP')}</div>
            <div class="text-sm font-semibold text-white mt-0.5 leading-snug">${msg}</div>
        </div>
        ${!isLoading ? `<div class="notif-bar absolute bottom-0 left-0 h-[3px] ${barCol} w-full transition-all ease-linear" style="transition-duration: 3200ms;"></div>` : ''}
    `;

    container.appendChild(notif);
    if (typeof lucide !== 'undefined') lucide.createIcons();

    requestAnimationFrame(() => {
        notif.classList.remove('scale-90', 'opacity-0');
        notif.classList.add('scale-100', 'opacity-100');
        const bar = notif.querySelector('.notif-bar');
        if (bar) requestAnimationFrame(() => { bar.style.width = '0%'; });
    });

    if (!isLoading) {
        setTimeout(() => {
            notif.classList.remove('scale-100', 'opacity-100');
            notif.classList.add('scale-95', 'opacity-0');
            setTimeout(() => notif.remove(), 300);
        }, 3200);
    }
}

function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function escapeJsStr(str) {
    return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\r?\n/g, ' ');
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

function getWlPillHtml(status) {
    if (status === 'approved') return '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono-tech"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Whitelist aktivní</span>';
    if (status === 'interview') return '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/15 border border-white/25 text-white text-[10px] font-mono-tech"><span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span> Pozván na pohovor</span>';
    if (status === 'pending') return '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-mono-tech"><span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> Žádost se posuzuje</span>';
    return '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/10 text-zinc-400 text-[10px] font-mono-tech"><span class="w-1.5 h-1.5 rounded-full bg-zinc-500"></span> Bez whitelistu</span>';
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

// === DISCORD BOT PROFILOVKA ===
async function fetchLanyardForElement(userId, pfpEl, dotEl, actEl) {
    if (!userId || !/^\d{17,20}$/.test(userId)) return;

    try {
        const botRes = await fetch(`/api/discord?id=${userId}&t=${Date.now()}`, { cache: 'no-store' });
        if (botRes.ok) {
            const botData = await botRes.json();
            if (pfpEl && botData.avatarUrl) pfpEl.src = botData.avatarUrl;
        }
    } catch (e) {}

    if (dotEl || actEl) {
        try {
            const res = await fetch(`https://api.lanyard.rest/v1/users/${userId}`);
            const json = await res.json();
            if (!json.success) return;
            const { discord_status, activities } = json.data;
            if (dotEl) dotEl.className = `absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-[#0b0b0d] ${discord_status}`;
            if (actEl) {
                if (activities && activities.length > 0) {
                    const act = activities.find(a => a.type === 0) || activities[0];
                    actEl.innerText = `Právě dělá: ${act.name}`;
                } else {
                    actEl.innerText = discord_status === 'offline' ? 'Aktuálně offline' : 'Online • K dispozici';
                }
            }
        } catch (e) {}
    }
}

function fetchLanyardStatus() {
    const dot = document.getElementById('lanyard-dot');
    const activityText = document.getElementById('lanyard-activity');
    const pfp = document.getElementById('lanyard-pfp');
    if (dot || activityText || pfp) {
        fetchLanyardForElement(LANYARD_USER_ID, pfp, dot, activityText);
    }
}

// === SPRÁVA KATEGORIÍ A ČLENŮ TÝMU (admin.html -> tym.html) ===
function setTeamColor(hex) {
    const input = document.getElementById('team-color');
    if (input) input.value = hex;
}

function addTeamCategory(e) {
    e.preventDefault();
    if (!db || !currentDiscordUser || !SUPER_ADMIN_IDS.includes(currentDiscordUser.id)) {
        return showNotification("Kategorie může vytvářet pouze Owner.", "error");
    }
    const title = document.getElementById('cat-title').value.trim();
    const desc = document.getElementById('cat-desc').value.trim();
    const icon = document.getElementById('cat-icon').value || 'shield';
    if (!title) return;

    db.ref('nyx_team_categories').push({
        title, desc, icon, timestamp: Date.now()
    }).then(() => {
        e.target.reset();
        showNotification(`Kategorie "${title}" vytvořena!`, "success");
    });
}

function addTeamMember(e) {
    e.preventDefault();
    if (!db || !hasPerm('tym')) return showNotification("Nemáš oprávnění spravovat tým.", "error");
    const category = document.getElementById('team-category').value;
    const name = document.getElementById('team-name').value.trim();
    const role = document.getElementById('team-role').value;
    const discord = document.getElementById('team-discord').value.trim();
    const discordId = document.getElementById('team-discord-id').value.trim();
    const color = document.getElementById('team-color')?.value || '#a855f7';

    if (discordId && !/^\d{17,20}$/.test(discordId)) {
        return showNotification("Discord ID musí mít 17–20 číslic (nebo ho nech prázdné).", "error");
    }

    db.ref('nyx_team').push({
        category, name, role, discord, discordId, color, timestamp: Date.now()
    }).then(() => {
        e.target.reset();
        setTeamColor('#a855f7');
        showNotification(`Člen ${name} byl přidán na stránku Tým!`, "success");
    });
}

function renderTeamViews() {
    const items = cachedTeamMembers;
    const cats = customTeamCategories;

    const catSelect = document.getElementById('team-category');
    if (catSelect) {
        const prevVal = catSelect.value;
        catSelect.innerHTML = `<option value="management">Management / Vedení</option>` +
            cats.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title)}</option>`).join('');
        if ([...catSelect.options].some(o => o.value === prevVal)) catSelect.value = prevVal;
    }

    const catListEl = document.getElementById('admin-tym-categories-list');
    if (catListEl) {
        catListEl.innerHTML = !cats.length
            ? '<p class="text-[11px] text-zinc-500">Zatím nemáš žádné vlastní kategorie (kromě pevné Management).</p>'
            : cats.map(c => `
                <div class="bg-black border border-white/10 px-4 py-2.5 rounded-xl flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5">
                        <i data-lucide="${escapeHtml(c.icon || 'shield')}" class="w-4 h-4 text-zinc-400"></i>
                        <div>
                            <span class="text-xs font-bold text-white">${escapeHtml(c.title)}</span>
                            ${c.desc ? `<span class="text-[11px] text-zinc-500 ml-2">— ${escapeHtml(c.desc)}</span>` : ''}
                        </div>
                    </div>
                    <button onclick="deleteEntry('nyx_team_categories', '${c.id}')" class="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase transition">Smazat</button>
                </div>`).join('');
    }

    const cntEl = document.getElementById('count-tym');
    if (cntEl) cntEl.innerText = items.length;

    const admList = document.getElementById('admin-tym-list');
    if (admList) {
        const catMap = { management: 'Management' };
        cats.forEach(c => { catMap[c.id] = c.title; });

        admList.innerHTML = !items.length
            ? '<div class="bento-card p-6 text-center text-xs text-zinc-500">Zatím jsi nepřidal žádné další členy týmu (tvůj profil Ownera je na webu napevno).</div>'
            : items.map(m => {
                const col = m.color || '#a1a1aa';
                const catName = catMap[m.category] || 'Jiná sekce';
                return `
                <div class="bento-card p-4 flex flex-wrap items-center justify-between gap-3" style="border-left: 3px solid ${col};">
                    <div>
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="text-[10px] font-mono-tech uppercase px-2 py-0.5 rounded bg-white/10 text-zinc-300">${escapeHtml(catName)}</span>
                            <h4 class="text-sm font-bold text-white">${escapeHtml(m.name)}</h4>
                            <span class="text-[10px] font-mono-tech font-bold px-2 py-0.5 rounded" style="background: ${col}20; color: ${col}; border: 1px solid ${col}40;">${escapeHtml(m.role)}</span>
                        </div>
                        <div class="text-[11px] text-zinc-500 mt-1.5 flex items-center gap-2">
                            <span>${escapeHtml(m.discord)}</span>
                            ${m.discordId ? renderCopyIdButton(m.discordId) : ''}
                        </div>
                    </div>
                    <button onclick="deleteEntry('nyx_team', '${m.id}')" class="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase transition">Smazat</button>
                </div>`;
            }).join('');
    }

    const mgmtList = document.getElementById('team-management-list');
    const dynCatsContainer = document.getElementById('team-dynamic-categories');
    if (mgmtList) {
        const renderMemberCard = (m, isOwner = false) => {
            const pfpId = isOwner ? 'lanyard-pfp' : `team-pfp-${m.id}`;
            const col = m.color || (isOwner ? '#f59e0b' : '#a1a1aa');

            return `
                <div class="bento-card p-5 flex items-center gap-4 relative overflow-hidden" style="background: radial-gradient(circle at top right, ${col}1f, #0b0b0d 68%); border-color: ${col}33;">
                    <div class="shrink-0">
                        <img id="${pfpId}" src="${m.discordId ? 'https://cdn.discordapp.com/embed/avatars/0.png' : 'logo.png'}" alt="${escapeHtml(m.name)}" class="w-14 h-14 rounded-2xl object-cover bg-zinc-900 border-2" style="border-color: ${col}66; box-shadow: 0 0 18px ${col}25;">
                    </div>
                    <div class="min-w-0">
                        <h3 class="text-base font-bold text-white truncate">${escapeHtml(m.name)}</h3>
                        <span class="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-md font-mono-tech text-[9px] font-bold uppercase tracking-wider" style="background: ${col}20; color: ${col}; border: 1px solid ${col}45;">
                            ${escapeHtml(m.role)}
                        </span>
                        <p class="text-[10px] text-zinc-400 mt-1.5 truncate">${escapeHtml(m.discord)}</p>
                    </div>
                </div>`;
        };

        const ownerCardHtml = renderMemberCard({
            id: 'owner',
            name: 'Mygul1n_',
            role: 'Owner & Head Developer',
            discord: '@mygul1n_',
            discordId: LANYARD_USER_ID,
            color: '#f59e0b'
        }, true);

        const mgmtItems = items.filter(m => m.category === 'management');
        mgmtList.innerHTML = ownerCardHtml + mgmtItems.map(m => renderMemberCard(m)).join('');

        if (dynCatsContainer) {
            dynCatsContainer.innerHTML = cats.map(c => {
                const catMembers = items.filter(m => m.category === c.id);
                return `
                    <section class="space-y-5">
                        <div class="flex items-center gap-3.5">
                            <div class="w-10 h-10 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-white shrink-0">
                                <i data-lucide="${escapeHtml(c.icon || 'shield')}" class="w-5 h-5"></i>
                            </div>
                            <div>
                                <h2 class="text-lg font-bold text-white leading-tight">${escapeHtml(c.title)}</h2>
                                ${c.desc ? `<p class="text-xs text-zinc-500">${escapeHtml(c.desc)}</p>` : ''}
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            ${catMembers.length
                                ? catMembers.map(m => renderMemberCard(m)).join('')
                                : '<div class="bento-card p-5 text-xs text-zinc-500">V této kategorii zatím nikdo není.</div>'}
                        </div>
                    </section>`;
            }).join('');
        }

        fetchLanyardForElement(LANYARD_USER_ID, document.getElementById('lanyard-pfp'), null, null);
        items.forEach(m => {
            if (m.discordId) {
                fetchLanyardForElement(m.discordId, document.getElementById(`team-pfp-${m.id}`), null, null);
            }
        });
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function listenTeamMembers() {
    if (!db) return;
    db.ref('nyx_team_categories').on('value', snap => {
        customTeamCategories = [];
        snap.forEach(c => { customTeamCategories.push({ id: c.key, ...c.val() }); });
        customTeamCategories.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
        renderTeamViews();
    });
    db.ref('nyx_team').on('value', snap => {
        cachedTeamMembers = [];
        snap.forEach(c => { cachedTeamMembers.push({ id: c.key, ...c.val() }); });
        cachedTeamMembers.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
        renderTeamViews();
    });
}

// === PLOVOUCÍ NAVBAR S IKONKAMI + PROFILOVÉ MENU ===
const NAV_LINKS = [
    { href: 'index.html', label: 'Domů', icon: 'home' },
    { href: 'pravidla.html', label: 'Pravidla', icon: 'book-open' },
    { href: 'whitelist.html', label: 'Whitelist', icon: 'file-check' },
    { href: 'tym.html', label: 'Tým', icon: 'users' },
    { href: 'nabor.html', label: 'Nábor', icon: 'user-plus' }
];

function syncTopNavigation() {
    const header = document.querySelector('header');
    if (!header) return;
    const currentPage = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const nav = header.querySelector('nav');

    if (nav) {
        nav.innerHTML = NAV_LINKS.map(item => {
            const active = item.href === currentPage;
            return `<a href="${item.href}" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition ${active ? 'bg-white/10 text-white font-semibold border border-white/10' : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'}"><i data-lucide="${item.icon}" class="w-3.5 h-3.5"></i> ${item.label}</a>`;
        }).join('\n                ');
    }

    if (!document.getElementById('nyx-mobile-drawer') && nav) {
        const drawer = document.createElement('div');
        drawer.id = 'nyx-mobile-drawer';
        drawer.className = 'hidden lg:hidden max-w-6xl mx-auto mt-2 rounded-2xl bg-[#0b0b0d]/95 backdrop-blur-md border border-white/10 px-5 py-4 grid grid-cols-2 gap-2.5 text-xs font-semibold text-zinc-400';
        drawer.innerHTML = NAV_LINKS.map(item =>
            `<a href="${item.href}" class="flex items-center gap-2 py-2 px-3 rounded-xl ${item.href === currentPage ? 'bg-white/10 text-white' : 'hover:text-white'}"><i data-lucide="${item.icon}" class="w-3.5 h-3.5"></i> ${item.label}</a>`
        ).join('\n        ') + `\n        <a href="https://discord.gg/vcgffUTMFw" target="_blank" class="flex items-center gap-2 py-2 px-3 rounded-xl hover:text-white"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Discord</a>`;
        header.appendChild(drawer);
    }

    renderNavAuthArea();
}

function toggleProfileDropdown(e) {
    e.stopPropagation();
    document.getElementById('nav-profile-dropdown')?.classList.toggle('hidden');
}

document.addEventListener('click', (e) => {
    const dd = document.getElementById('nav-profile-dropdown');
    const wrapper = document.getElementById('nav-profile-wrapper');
    if (dd && wrapper && !wrapper.contains(e.target)) {
        dd.classList.add('hidden');
    }
});

function renderNavAuthArea() {
    const area = document.getElementById('nav-auth-area');
    if (!area) return;
    const currentPage = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();

    let authHtml = '';
    if (currentDiscordUser) {
        const name = escapeHtml(currentDiscordUser.global_name || currentDiscordUser.username);
        const avatar = getDiscordAvatar(currentDiscordUser);
        const isStaff = isUserStaff(currentDiscordUser.id);

        authHtml = `
            <div id="nav-profile-wrapper" class="relative">
                <button type="button" onclick="toggleProfileDropdown(event)" class="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl bg-white text-black font-bold text-xs transition hover:bg-zinc-200 cursor-pointer">
                    <img src="${avatar}" alt="${name}" class="w-6 h-6 rounded-lg object-cover">
                    <span class="max-w-[100px] truncate">${name}</span>
                    <i data-lucide="chevron-down" class="w-3.5 h-3.5"></i>
                </button>

                <div id="nav-profile-dropdown" class="hidden absolute right-0 mt-2.5 w-64 rounded-2xl bg-[#0b0b0d] border border-white/15 shadow-2xl p-3.5 space-y-3 z-50">
                    <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                        <div class="min-w-0">
                            <span class="text-[9px] font-mono-tech uppercase tracking-widest text-zinc-500 block">Přihlášený účet</span>
                            <div class="text-xs font-bold text-white truncate">${name}</div>
                        </div>
                        ${getWlPillHtml(userWlStatus)}
                    </div>

                    <div class="grid ${isStaff ? 'grid-cols-2' : 'grid-cols-1'} gap-2">
                        <a href="ucet.html" class="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-white/[0.04] hover:bg-white text-zinc-300 hover:text-black border border-white/[0.08] text-[11px] font-bold transition">
                            <i data-lucide="user" class="w-4 h-4"></i> Můj Účet
                        </a>
                        ${isStaff ? `<a href="admin.html" class="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-white/[0.04] hover:bg-white text-zinc-300 hover:text-black border border-white/[0.08] text-[11px] font-bold transition"><i data-lucide="shield" class="w-4 h-4"></i> Staff</a>` : ''}
                    </div>

                    <button type="button" onclick="adminLogout()" class="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white text-[11px] font-bold uppercase tracking-wider transition cursor-pointer">
                        <i data-lucide="log-out" class="w-3.5 h-3.5"></i> Odhlásit se
                    </button>
                </div>
            </div>`;
    } else {
        authHtml = `
            <button type="button" onclick="loginWithDiscord('${currentPage}')" class="btn-primary !py-2 !px-4 text-xs">
                <i data-lucide="log-in" class="w-3.5 h-3.5"></i> Přihlásit se
            </button>`;
    }

    const mobileBtnHtml = `
        <button type="button" onclick="document.getElementById('nyx-mobile-drawer')?.classList.toggle('hidden')" class="lg:hidden p-2 rounded-xl bg-white/[0.05] border border-white/10 text-zinc-300 hover:text-white">
            <i data-lucide="menu" class="w-4 h-4"></i>
        </button>`;

    area.innerHTML = authHtml + mobileBtnHtml;
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

// === GLOBÁLNÍ NASTAVENÍ (WHITELIST & NÁBOR OPEN/CLOSED) ===
function listenGlobalSettings() {
    if (!db) return;
    db.ref('nyx_settings/wl_open').on('value', snap => {
        isWlOpen = snap.exists() ? snap.val() : true;
        updateSettingsUI();
    });
    db.ref('nyx_settings/nabor_open').on('value', snap => {
        isNaborOpen = snap.exists() ? snap.val() : true;
        updateSettingsUI();
    });
}

function updateSettingsUI() {
    const wlStat = document.getElementById('global-wl-stat');
    if (wlStat) wlStat.innerText = isWlOpen ? 'OTEVŘENÝ' : 'UZAVŘENÝ';

    const heroPill = document.getElementById('hero-wl-pill');
    if (heroPill) heroPill.innerText = isWlOpen ? 'WHITELIST OTEVŘENÝ • JEDINEČNÝ ROLEPLAY' : 'WHITELIST UZAVŘENÝ • JEDINEČNÝ ROLEPLAY';

    const wlPageBadge = document.getElementById('wl-page-status-badge');
    if (wlPageBadge) wlPageBadge.innerText = isWlOpen ? 'WHITELIST ŽÁDOST • OTEVŘENO' : 'WHITELIST ŽÁDOST • UZAVŘENO';

    const naborPageBadge = document.getElementById('nabor-page-status-badge');
    if (naborPageBadge) naborPageBadge.innerText = isNaborOpen ? 'NÁBOR • A-TEAM (TRIAL STAFF)' : 'NÁBOR • MOMENTÁLNĚ UZAVŘENO';

    const isWlPage = !!document.getElementById('form-whitelist');
    const isNaborPage = !!document.getElementById('form-nabor');
    const closedBox = document.getElementById(isWlPage ? 'wl-closed-box' : 'nabor-closed-box');
    const formContent = document.getElementById('discord-form-content');
    const formGate = document.getElementById('discord-form-gate');

    if (closedBox && (isWlPage || isNaborPage)) {
        const openFlag = isWlPage ? isWlOpen : isNaborOpen;
        if (!openFlag) {
            closedBox.classList.remove('hidden');
            closedBox.classList.add('is-visible');
            formContent?.classList.add('hidden');
            formGate?.classList.add('hidden');
        } else {
            closedBox.classList.add('hidden');
        }
    }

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
    if (!hasPerm('settings')) return showNotification("Nemáš oprávnění měnit nastavení.", "error");
    if (db) db.ref('nyx_settings/wl_open').set(!isWlOpen).then(() => showNotification(!isWlOpen ? "Whitelist OTEVŘEN." : "Whitelist UZAVŘEN.", "success"));
}

function toggleNaborStatus() {
    if (!hasPerm('settings')) return showNotification("Nemáš oprávnění měnit nastavení.", "error");
    if (db) db.ref('nyx_settings/nabor_open').set(!isNaborOpen).then(() => showNotification(!isNaborOpen ? "Nábor OTEVŘEN." : "Nábor UZAVŘEN.", "success"));
}

// === DISCORD OAUTH2 PŘIHLÁŠENÍ ===
function loginWithDiscord(returnPage = 'ucet.html') {
    sessionStorage.setItem('nyx_return_url', returnPage);
    window.location.href = `https://discord.com/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&response_type=token&redirect_uri=${encodeURIComponent(DISCORD_REDIRECT_URI)}&scope=identify`;
}

function adminLogout() {
    localStorage.removeItem('nyx_discord_token');
    localStorage.removeItem('nyx_discord_user');
    localStorage.removeItem('nyx_admins_map_cache');
    localStorage.removeItem('nyx_has_wl_cache');
    sessionStorage.removeItem('nyx_return_url');
    window.location.reload();
}

function listenCurrentUserWlBadge() {
    if (!db || !currentDiscordUser) return;
    db.ref('nyx_whitelist').orderByChild('discordId').equalTo(currentDiscordUser.id).off();
    db.ref('nyx_whitelist').orderByChild('discordId').equalTo(currentDiscordUser.id).on('value', snap => {
        let activeApp = null;
        snap.forEach(c => {
            const val = c.val();
            if (val.status === 'pending' || val.status === 'interview') activeApp = val;
        });
        if (hasDiscordWlRole) userWlStatus = 'approved';
        else if (activeApp) userWlStatus = activeApp.status;
        else userWlStatus = null;

        renderNavAuthArea();
        const ucetBadge = document.getElementById('ucet-wl-badge');
        if (ucetBadge) ucetBadge.innerHTML = getWlPillHtml(userWlStatus);
    });
}

function showBoxAnimated(el) {
    if (!el) return;
    el.classList.remove('hidden');
    requestAnimationFrame(() => el.classList.add('is-visible'));
}

function applyAdminPermissionsUI() {
    const map = [
        { tab: 'whitelist', perm: 'wl' },
        { tab: 'nabor', perm: 'nabor' },
        { tab: 'tym', perm: 'tym' },
        { tab: 'news', perm: 'news' },
        { tab: 'nastaveni', perm: 'settings' }
    ];

    let firstAllowedTab = null;
    const allowedTabs = [];
    map.forEach(item => {
        const allowed = hasPerm(item.perm);
        const btn = document.getElementById('btn-tab-' + item.tab);
        if (btn) btn.classList.toggle('hidden', !allowed);
        if (allowed) {
            allowedTabs.push(item.tab);
            if (!firstAllowedTab) firstAllowedTab = item.tab;
        }
    });

    const auditAllowed = hasPerm('wl') || hasPerm('nabor');
    const auditBtn = document.getElementById('btn-tab-audit');
    if (auditBtn) auditBtn.classList.toggle('hidden', !auditAllowed);
    if (auditAllowed) allowedTabs.push('audit');

    const ownerCatBox = document.getElementById('owner-categories-box');
    if (ownerCatBox && currentDiscordUser) {
        ownerCatBox.classList.toggle('hidden', !SUPER_ADMIN_IDS.includes(currentDiscordUser.id));
    }

    document.getElementById('nav-group-apps')?.classList.toggle('hidden', !hasPerm('wl') && !hasPerm('nabor'));
    document.getElementById('nav-group-content')?.classList.toggle('hidden', !hasPerm('tym') && !hasPerm('news'));
    document.getElementById('nav-group-system')?.classList.toggle('hidden', !hasPerm('settings'));

    const roleEl = document.getElementById('logged-admin-role');
    if (roleEl && currentDiscordUser) {
        if (SUPER_ADMIN_IDS.includes(currentDiscordUser.id)) roleEl.innerText = 'Owner & Head Dev';
        else roleEl.innerText = dynamicAdminsMap[currentDiscordUser.id]?.name || 'Staff';
    }

    if (currentAdminTab && allowedTabs.includes(currentAdminTab)) {
        switchAdminTab(currentAdminTab);
    } else if (firstAllowedTab) {
        switchAdminTab(firstAllowedTab);
    }
}

function renderAuthViews() {
    renderNavAuthArea();

    const loginView = document.getElementById('admin-login-view'), deniedView = document.getElementById('admin-denied-view'), dashView = document.getElementById('admin-dashboard-view');
    if (loginView && dashView) {
        if (!currentDiscordUser) { dashView.classList.add('hidden'); deniedView?.classList.add('hidden'); showBoxAnimated(loginView); }
        else if (!isUserStaff(currentDiscordUser.id)) { loginView.classList.add('hidden'); dashView.classList.add('hidden'); showBoxAnimated(deniedView); }
        else {
            loginView.classList.add('hidden'); deniedView?.classList.add('hidden');
            document.getElementById('logged-admin-name').innerText = currentDiscordUser.global_name || currentDiscordUser.username;
            document.getElementById('logged-admin-avatar').src = getDiscordAvatar(currentDiscordUser);
            dashView.classList.remove('hidden');
            applyAdminPermissionsUI();
            loadAdminData();
        }
        return;
    }

    const ucetContent = document.getElementById('ucet-content'), formGate = document.getElementById('discord-form-gate');
    if (ucetContent && formGate) {
        if (currentDiscordUser) {
            formGate.classList.add('hidden'); ucetContent.classList.remove('hidden');
            document.getElementById('ucet-user-name').innerText = currentDiscordUser.global_name || currentDiscordUser.username;
            document.getElementById('ucet-user-avatar').src = getDiscordAvatar(currentDiscordUser);
            const idBox = document.getElementById('ucet-user-id-box');
            if (idBox) idBox.innerHTML = renderCopyIdButton(currentDiscordUser.id);
            registerRevealElements(ucetContent);
            loadUserPortal();
        } else { ucetContent.classList.add('hidden'); showBoxAnimated(formGate); }
        return;
    }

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

            const dbPath = isWlPage ? 'nyx_whitelist' : 'nyx_nabor';
            const activeBox = document.getElementById(isWlPage ? 'wl-has-active-app' : 'nabor-has-active-app');
            if (activeBox && db) {
                db.ref(dbPath).orderByChild('discordId').equalTo(currentDiscordUser.id).once('value', snap => {
                    let hasActive = false;
                    let lastRejectedAt = 0;
                    snap.forEach(c => {
                        const val = c.val();
                        if (val.status === 'pending' || val.status === 'interview') hasActive = true;
                        if (isWlPage && val.status === 'rejected') {
                            const t = val.resolvedAt || val.timestamp || 0;
                            if (t > lastRejectedAt) lastRejectedAt = t;
                        }
                    });

                    const cooldownLeft = (isWlPage && lastRejectedAt)
                        ? ((lastRejectedAt + 24 * 60 * 60 * 1000) - Date.now())
                        : 0;

                    if (isWlPage && hasDiscordWlRole) {
                        activeBox.innerHTML = `
                            <div class="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
                                <i data-lucide="check-circle" class="w-6 h-6 text-emerald-400"></i>
                            </div>
                            <h2 class="text-2xl font-bold uppercase mb-2 text-white">Už máš aktivní Whitelist</h2>
                            <p class="text-xs text-zinc-400 max-w-md mx-auto mb-6">Tvůj Discord účet už má roli Whitelist. Další žádost nemůžeš ani nemusíš posílat.</p>
                            <a href="ucet.html" class="btn-primary">Otevřít Můj Účet →</a>`;
                        showBoxAnimated(activeBox);
                        formContent.classList.add('hidden');
                    } else if (hasActive) {
                        showBoxAnimated(activeBox);
                        formContent.classList.add('hidden');
                    } else if (isWlPage && cooldownLeft > 0) {
                        const hrs = Math.floor(cooldownLeft / 3600000);
                        const mins = Math.ceil((cooldownLeft % 3600000) / 60000);
                        activeBox.innerHTML = `
                            <div class="w-12 h-12 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto mb-4">
                                <i data-lucide="clock" class="w-6 h-6 text-red-400"></i>
                            </div>
                            <h2 class="text-2xl font-bold uppercase mb-2 text-white">Žádost zamítnuta — Cooldown 24h</h2>
                            <p class="text-xs text-zinc-400 max-w-md mx-auto mb-6">Tvá poslední Whitelist žádost byla zamítnuta. Další žádost můžeš podat za <strong class="text-white">${hrs} hod ${mins} min</strong>.</p>
                            <a href="pravidla.html" class="btn-outline">Zopakovat si pravidla →</a>`;
                        showBoxAnimated(activeBox);
                        formContent.classList.add('hidden');
                    } else {
                        activeBox.classList.add('hidden');
                        if (isWlPage && currentWlQuestions.length === 0) renderRandomWlQuestions();
                        showBoxAnimated(formContent);
                    }
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                });
            } else {
                if (isWlPage && currentWlQuestions.length === 0) renderRandomWlQuestions();
                showBoxAnimated(formContent);
            }
        } else {
            showBoxAnimated(formGate);
            formContent.classList.add('hidden');
        }
    }
}

async function initDiscordAuth() {
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    let token = hashParams.get('access_token');
    if (token) {
        localStorage.setItem('nyx_discord_token', token);
        window.history.replaceState({}, document.title, window.location.pathname);
        const returnUrl = sessionStorage.getItem('nyx_return_url');
        if (returnUrl && returnUrl !== 'admin.html' && !window.location.pathname.endsWith(returnUrl)) {
            sessionStorage.removeItem('nyx_return_url');
            window.location.href = returnUrl;
            return;
        }
    } else {
        token = localStorage.getItem('nyx_discord_token');
    }

    const cachedUserStr = localStorage.getItem('nyx_discord_user');
    const cachedAdminsStr = localStorage.getItem('nyx_admins_map_cache');
    const cachedWl = localStorage.getItem('nyx_has_wl_cache');

    if (cachedAdminsStr) { try { dynamicAdminsMap = JSON.parse(cachedAdminsStr); } catch (e) {} }
    if (token && cachedUserStr) {
        try {
            currentDiscordUser = JSON.parse(cachedUserStr);
            hasDiscordWlRole = cachedWl === '1';
            userWlStatus = hasDiscordWlRole ? 'approved' : null;
            listenCurrentUserWlBadge();
            renderAuthViews();
        } catch (e) {}
    } else if (!token) {
        currentDiscordUser = null;
        hasDiscordWlRole = false;
        renderAuthViews();
        return;
    }

    const prevWl = hasDiscordWlRole;
    const prevUserId = currentDiscordUser?.id || null;
    const prevStaff = isUserStaff(prevUserId);

    const [userRes, adminsSnap, roleRes] = await Promise.all([
        fetch('https://discord.com/api/users/@me', { headers: { authorization: `Bearer ${token}` } }).catch(() => null),
        db ? db.ref('nyx_admins').once('value').catch(() => null) : Promise.resolve(null),
        prevUserId ? fetch(`/api/discord?id=${prevUserId}&t=${Date.now()}`, { cache: 'no-store' }).catch(() => null) : Promise.resolve(null)
    ]);

    if (userRes && userRes.ok) {
        currentDiscordUser = await userRes.json();
        localStorage.setItem('nyx_discord_user', JSON.stringify(currentDiscordUser));
    } else if (userRes && userRes.status === 401) {
        localStorage.removeItem('nyx_discord_token');
        localStorage.removeItem('nyx_discord_user');
        localStorage.removeItem('nyx_has_wl_cache');
        currentDiscordUser = null;
    }

    if (adminsSnap) {
        dynamicAdminsMap = {};
        adminsSnap.forEach(c => { dynamicAdminsMap[c.key] = c.val(); });
        localStorage.setItem('nyx_admins_map_cache', JSON.stringify(dynamicAdminsMap));
    }

    if (currentDiscordUser) {
        let rRes = roleRes;
        if (!rRes || prevUserId !== currentDiscordUser.id) {
            rRes = await fetch(`/api/discord?id=${currentDiscordUser.id}&t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
        }
        if (rRes && rRes.ok) {
            const roleData = await rRes.json();
            hasDiscordWlRole = !!roleData.hasWhitelist;
            localStorage.setItem('nyx_has_wl_cache', hasDiscordWlRole ? '1' : '0');
            userWlStatus = hasDiscordWlRole ? 'approved' : null;
        }
    } else {
        hasDiscordWlRole = false;
    }

    const isAdminPage = !!document.getElementById('admin-dashboard-view');
    const changed = isAdminPage || !prevUserId || prevUserId !== currentDiscordUser?.id || prevWl !== hasDiscordWlRole || prevStaff !== isUserStaff(currentDiscordUser?.id);
    if (changed) {
        listenCurrentUserWlBadge();
        renderAuthViews();
    } else {
        renderNavAuthArea();
    }
}

// === HRÁČSKÝ PORTÁL (ucet.html) ===
function switchUcetTab(tab) {
    ['wl', 'nabor', 'archiv'].forEach(t => {
        const panel = document.getElementById('ucet-tab-' + t);
        if (panel) {
            panel.classList.toggle('hidden', t !== tab);
            if (t === tab) registerRevealElements(panel);
        }
        const btn = document.getElementById('btn-ucet-tab-' + t);
        if (btn) {
            btn.className = t === tab
                ? 'flex-1 min-w-[130px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider bg-white text-black transition'
                : 'flex-1 min-w-[130px] flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider text-zinc-400 hover:text-white hover:bg-white/5 transition';
        }
    });
}

function renderTimeline(containerId, status) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const stepIdx = status === 'pending' ? 2 : (status === 'interview' ? 3 : 4);
    el.innerHTML = [{ num: '01', label: 'Podáno' }, { num: '02', label: 'Posuzování' }, { num: '03', label: 'Pohovor' }, { num: '04', label: 'Rozhodnutí' }].map((s, idx) => {
        const active = (idx + 1) <= stepIdx;
        return `<div class="border ${active ? 'bg-white/10 border-white/35 text-white' : 'bg-black border-white/5 text-zinc-600'} rounded-xl p-3.5 flex items-center gap-2.5"><span class="font-mono-tech font-bold text-sm ${active ? 'text-white' : 'text-zinc-700'}">${s.num}</span><span class="text-[11px] font-bold uppercase tracking-wider">${s.label}</span></div>`;
    }).join('');
}

function renderChatMessages(containerId, messagesObj, isAdminView) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = '';
    if (!messagesObj) { box.innerHTML = '<p class="text-zinc-600 text-xs text-center py-8">Zatím žádné zprávy. Můžeš napsat zprávu.</p>'; return; }
    Object.values(messagesObj).forEach(m => {
        const timeStr = m.timestamp ? new Date(m.timestamp).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' }) : '';
        const div = document.createElement('div');
        if (m.senderType === 'system') {
            div.className = 'flex justify-center my-2';
            div.innerHTML = `<div class="bg-white/10 border border-white/20 text-zinc-200 px-4 py-2 rounded-xl text-[11px] font-semibold text-center">${escapeHtml(m.text)}</div>`;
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
    const appId = isAdminView ? activeAdminChatId : (path === 'nyx_whitelist' ? activeUserWlId : activeUserNaborId);
    const input = document.getElementById(isAdminView ? 'admin-chat-input' : (path === 'nyx_whitelist' ? 'user-wl-chat-input' : 'user-nabor-chat-input'));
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
    const appId = path === 'nyx_whitelist' ? activeUserWlId : activeUserNaborId;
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
                ? sorted.map(h => `
                    <div class="bento-card p-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <span class="text-[10px] font-mono-tech uppercase text-zinc-500">${escapeHtml(h.kind)}</span>
                            <div class="font-bold text-white text-base uppercase">${escapeHtml(h.title)}</div>
                            <div class="text-xs text-zinc-500">Podáno: ${new Date(h.timestamp).toLocaleDateString('cs-CZ')}</div>
                            ${h.rejectReason ? `<div class="text-xs text-red-300 mt-1.5">Důvod: ${escapeHtml(h.rejectReason)}</div>` : ''}
                        </div>
                        ${getStatusBadge(h.status)}
                    </div>`).join('')
                : '<div class="bento-card p-8 text-xs text-zinc-500 text-center">Zatím nemáš žádné uzavřené žádosti.</div>';
        }
    };

    db.ref('nyx_whitelist').orderByChild('discordId').equalTo(currentDiscordUser.id).on('value', snap => {
        let active = null;
        archiveItems = archiveItems.filter(i => i.kind !== 'Whitelist');
        snap.forEach(c => {
            const val = { id: c.key, ...c.val() };
            if (val.status === 'pending' || val.status === 'interview') active = val;
            else archiveItems.push({ kind: 'Whitelist', title: val.icName || val.discordUsername || 'Whitelist žádost', ...val });
        });
        renderArchive();

        const noEl = document.getElementById('ucet-no-wl'), actEl = document.getElementById('ucet-active-wl');
        if (active) {
            activeUserWlId = active.id; noEl.classList.add('hidden'); actEl.classList.remove('hidden');
            registerRevealElements(actEl);
            document.getElementById('active-wl-name').innerText = active.icName || active.discordUsername || 'Whitelist žádost';
            document.getElementById('active-wl-date').innerText = new Date(active.timestamp).toLocaleString('cs-CZ');
            document.getElementById('active-wl-status').innerHTML = getStatusBadge(active.status);
            renderTimeline('wl-timeline', active.status);

            const intCard = document.getElementById('wl-interview-card');
            if (active.status === 'interview' && active.interviewDetails) {
                const det = active.interviewDetails; showBoxAnimated(intCard);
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
                nudgeBtn.className = "px-4 py-2.5 rounded-xl bg-white text-black text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer shrink-0";
                nudgeInfo.innerText = "Staff neodpověděl déle než 24 hodin. Můžeš poslat pobídnutí.";
            } else {
                nudgeBtn.disabled = true;
                nudgeBtn.className = "px-4 py-2.5 rounded-xl bg-zinc-900 text-zinc-600 border border-zinc-800 text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 cursor-not-allowed shrink-0";
                nudgeInfo.innerText = `Pobídnutí bude dostupné za cca ${Math.ceil((NUDGE_COOLDOWN_MS - elapsed) / 3600000)} hod.`;
            }
            renderChatMessages('user-wl-chat-messages', active.messages, false);
        } else { activeUserWlId = null; actEl.classList.add('hidden'); showBoxAnimated(noEl); }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });

    db.ref('nyx_nabor').orderByChild('discordId').equalTo(currentDiscordUser.id).on('value', snap => {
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
            registerRevealElements(actEl);
            document.getElementById('active-nabor-role').innerText = active.role;
            document.getElementById('active-nabor-date').innerText = new Date(active.timestamp).toLocaleString('cs-CZ');
            document.getElementById('active-nabor-status').innerHTML = getStatusBadge(active.status);
            renderTimeline('nabor-timeline', active.status);

            const intCard = document.getElementById('nabor-interview-card');
            if (active.status === 'interview' && active.interviewDetails) {
                const det = active.interviewDetails; showBoxAnimated(intCard);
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
                nudgeBtn.className = "px-4 py-2.5 rounded-xl bg-white text-black text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer shrink-0";
                nudgeInfo.innerText = "Vedení neodpovědělo déle než 24 hodin. Můžeš poslat pobídnutí.";
            } else {
                nudgeBtn.disabled = true;
                nudgeBtn.className = "px-4 py-2.5 rounded-xl bg-zinc-900 text-zinc-600 border border-zinc-800 text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 cursor-not-allowed shrink-0";
                nudgeInfo.innerText = `Pobídnutí bude dostupné za cca ${Math.ceil((NUDGE_COOLDOWN_MS - elapsed) / 3600000)} hod.`;
            }
            renderChatMessages('user-nabor-chat-messages', active.messages, false);
        } else { activeUserNaborId = null; actEl.classList.add('hidden'); showBoxAnimated(noEl); }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    });
}

// === STAFF PANEL (admin.html) ===
function switchAdminTab(tab) {
    currentAdminTab = tab;
    ['whitelist', 'nabor', 'audit', 'tym', 'news', 'nastaveni'].forEach(t => {
        const panel = document.getElementById('tab-' + t);
        if (panel) panel.classList.toggle('hidden', t !== tab);
        const btn = document.getElementById('btn-tab-' + t);
        if (btn && !btn.classList.contains('hidden')) {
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

function openRejectModal(path, id, discordId) {
    document.getElementById('rej-modal-path').value = path;
    document.getElementById('rej-modal-id').value = id;
    document.getElementById('rej-modal-discord').value = discordId || '';
    const reasonEl = document.getElementById('rej-modal-reason');
    if (reasonEl) reasonEl.value = '';
    document.getElementById('admin-reject-modal').classList.remove('hidden');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeRejectModal() {
    document.getElementById('admin-reject-modal').classList.add('hidden');
}

async function confirmRejectApp(e) {
    e.preventDefault();
    const path = document.getElementById('rej-modal-path').value;
    const id = document.getElementById('rej-modal-id').value;
    const discordId = document.getElementById('rej-modal-discord').value;
    const reason = document.getElementById('rej-modal-reason').value.trim();
    closeRejectModal();
    await updateAppStatus(path, id, 'rejected', discordId, reason);
}

async function saveInterviewSchedule(e) {
    e.preventDefault();
    if (!db) return;
    showNotification("Odesílám pozvánku na pohovor a DM na Discord...", "loading");
    const path = document.getElementById('int-modal-path').value;
    const id = document.getElementById('int-modal-id').value;
    const date = document.getElementById('int-modal-date').value;
    const time = document.getElementById('int-modal-time').value;
    const location = document.getElementById('int-modal-location').value.trim();
    const note = document.getElementById('int-modal-note').value.trim();

    const snap = await db.ref(`${path}/${id}`).once('value');
    const appData = snap.val() || {};

    await db.ref(`${path}/${id}`).update({
        status: 'interview', nudged: false, lastAdminReply: Date.now(),
        interviewDetails: { date, time, location, note }
    });
    await db.ref(`${path}/${id}/messages`).push({
        senderType: 'system', senderName: 'Systém',
        text: `Pozvánka na pohovor: ${new Date(date).toLocaleDateString('cs-CZ')} v ${time} • Místo: ${location}${note ? ' • Pokyny: ' + note : ''}`,
        timestamp: Date.now()
    });

    if (appData.discordId) {
        try {
            await fetch('/api/wl-role', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: appData.discordId,
                    action: 'interview',
                    type: path === 'nyx_whitelist' ? 'wl' : 'nabor',
                    details: { date, time, location, note }
                })
            });
        } catch (err) {}
    }

    closeInterviewModal();
    showNotification("Pozvánka na pohovor byla odeslána na web i do DM!", "success");
}

async function updateAppStatus(path, id, status, discordId = '', reason = '') {
    if (!db) return;
    showNotification(status === 'approved' ? 'Schvaluji žádost a posílám zprávu na Discord...' : 'Zamítám žádost a posílám DM...', 'loading');

    const adminName = currentDiscordUser ? (currentDiscordUser.global_name || currentDiscordUser.username) : 'Staff';
    const updatePayload = {
        status,
        nudged: false,
        lastAdminReply: Date.now(),
        resolvedBy: adminName,
        resolvedAt: Date.now()
    };
    if (status === 'rejected' && reason) updatePayload.rejectReason = reason;

    await db.ref(`${path}/${id}`).update(updatePayload);

    const msg = status === 'approved'
        ? 'Gratulujeme! Tvá žádost byla SCHVÁLENA.'
        : `Tvá žádost byla bohužel ZAMÍTNUTA.${reason ? ' Důvod: ' + reason : ''}`;
    await db.ref(`${path}/${id}/messages`).push({ senderType: 'system', senderName: 'Systém', text: msg, timestamp: Date.now() });

    const type = path === 'nyx_whitelist' ? 'wl' : 'nabor';
    if (discordId) {
        try {
            const res = await fetch('/api/wl-role', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: discordId, action: status, type, reason })
            });
            const data = await res.json();
            if (type === 'wl' && status === 'approved') {
                if (data.roleAdded) {
                    showNotification(`Schváleno, role nahozena${data.dmSent ? ' a DM odesláno' : ''} (přesunuto do Auditu)!`, "success");
                } else {
                    showNotification(`WL schválen, ale role selhala: ${data.error || 'Chyba bota'}`, "error");
                }
            } else {
                showNotification(`Vyřízeno${data.dmSent ? ' a DM odesláno' : ''} (přesunuto do Auditu).`, "success");
            }
        } catch (err) {
            showNotification("Žádost vyřízena, ale volání bota selhalo.", "error");
        }
    } else {
        showNotification("Žádost vyřízena a přesunuta do Auditu.", "success");
    }
}

function addNewsArticle(e) {
    e.preventDefault();
    if (!db || !hasPerm('news')) return showNotification("Nemáš oprávnění publikovat novinky.", "error");
    db.ref('nyx_news').push({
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
    if (!db || !hasPerm('settings')) return showNotification("Nemáš oprávnění upravovat Staff přístupy.", "error");
    const id = document.getElementById('new-staff-id').value.trim();
    const label = document.getElementById('new-staff-name').value.trim();
    if (!/^\d{17,20}$/.test(id)) return showNotification("Zadej platné Discord ID (17–20 číslic).", "error");

    const perms = {
        wl: !!document.getElementById('perm-wl')?.checked,
        nabor: !!document.getElementById('perm-nabor')?.checked,
        tym: !!document.getElementById('perm-tym')?.checked,
        news: !!document.getElementById('perm-news')?.checked,
        settings: !!document.getElementById('perm-settings')?.checked
    };

    if (!Object.values(perms).some(Boolean)) {
        return showNotification("Zaškrtni alespoň jedno oprávnění!", "error");
    }

    db.ref(`nyx_admins/${id}`).set({
        name: label || 'Staff',
        perms,
        addedBy: currentDiscordUser.global_name || currentDiscordUser.username,
        timestamp: Date.now()
    }).then(() => {
        document.getElementById('new-staff-id').value = '';
        document.getElementById('new-staff-name').value = '';
        showNotification("Staff přístup a oprávnění byly uloženy!", "success");
    });
}

function removeStaffAdmin(id) {
    if (SUPER_ADMIN_IDS.includes(id)) return showNotification("Zakladatele nelze odebrat!", "error");
    if (!hasPerm('settings')) return showNotification("Nemáš oprávnění.", "error");
    if (db && confirm("Odebrat přístup do Staff Panelu?")) db.ref(`nyx_admins/${id}`).remove().then(() => showNotification("Přístup odebrán.", "success"));
}

function deleteEntry(path, id) {
    if (db && confirm("Trvale smazat tento záznam?")) db.ref(`${path}/${id}`).remove().then(() => showNotification("Záznam smazán.", "success"));
}

function loadAdminData() {
    if (!db) return;

    let auditWlItems = [];
    let auditNaborItems = [];

    const renderAuditList = () => {
        const list = document.getElementById('admin-audit-list');
        const cnt = document.getElementById('count-audit');
        const all = [...auditWlItems, ...auditNaborItems].sort((a, b) => (b.resolvedAt || b.timestamp || 0) - (a.resolvedAt || a.timestamp || 0));
        if (cnt) cnt.innerText = all.length;
        if (!list) return;
        if (!all.length) {
            list.innerHTML = '<div class="bento-card p-10 text-center text-xs text-zinc-500">Audit je zatím prázdný.</div>';
            return;
        }
        list.innerHTML = all.map(r => `
            <div class="bento-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div class="flex items-center gap-3.5">
                    ${r.discordAvatar ? `<img src="${escapeHtml(r.discordAvatar)}" class="w-10 h-10 rounded-xl border border-white/15 object-cover shrink-0">` : ''}
                    <div>
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="text-[10px] font-mono-tech uppercase px-2 py-0.5 rounded bg-white/10 text-zinc-300">${r._kind}</span>
                            <h4 class="text-base font-bold uppercase text-white">${escapeHtml(r._title)}</h4>
                            ${getStatusBadge(r.status)}
                        </div>
                        <div class="text-[11px] text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
                            <span>Hráč: <strong class="text-white">${escapeHtml(r.discordUsername)}</strong></span>
                            ${renderCopyIdButton(r.discordId)}
                            <span>• Vyřídil: <strong class="text-white">${escapeHtml(r.resolvedBy || 'Staff')}</strong></span>
                            <span class="font-mono-tech text-zinc-500">(${new Date(r.resolvedAt || r.timestamp || Date.now()).toLocaleString('cs-CZ')})</span>
                        </div>
                        ${r.rejectReason ? `<div class="text-[11px] text-red-300 mt-1">Důvod: ${escapeHtml(r.rejectReason)}</div>` : ''}
                    </div>
                </div>
                <button onclick="deleteEntry('${r._path}', '${r.id}')" class="p-2 rounded-xl bg-zinc-900 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition" title="Smazat z auditu"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
            </div>`).join('');
        if (typeof lucide !== 'undefined') lucide.createIcons();
    };

    db.ref('nyx_whitelist').off();
    if (hasPerm('wl')) {
        db.ref('nyx_whitelist').on('value', snap => {
            const list = document.getElementById('admin-whitelist-list'), cnt = document.getElementById('count-whitelist');
            if (!list) return;
            const allItems = [];
            snap.forEach(c => { allItems.push({ id: c.key, ...c.val() }); });
            const items = allItems.filter(r => !r.status || r.status === 'pending' || r.status === 'interview');
            auditWlItems = allItems
                .filter(r => r.status === 'approved' || r.status === 'rejected')
                .map(r => ({ ...r, _kind: 'Whitelist', _title: r.icName || r.discordUsername || 'Whitelist', _path: 'nyx_whitelist' }));
            renderAuditList();

            if (cnt) cnt.innerText = items.length;
            if (!items.length) { list.innerHTML = '<div class="bento-card p-10 text-center text-xs text-zinc-500">Žádné aktivní Whitelist žádosti.</div>'; return; }

            items.sort((a, b) => (b.nudged ? 1 : 0) - (a.nudged ? 1 : 0) || (b.timestamp || 0) - (a.timestamp || 0));
            list.innerHTML = items.map(r => {
                const titleLabel = r.icName || r.discordUsername || 'Žadatel';
                const safeName = escapeJsStr(titleLabel);
                const safeDiscordId = escapeJsStr(r.discordId || '');
                const nudgeBadge = r.nudged ? '<span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono-tech font-bold uppercase bg-white text-black animate-pulse">URGENTNÍ (24h+)</span>' : '';
                const avaHtml = r.discordAvatar ? `<img src="${escapeHtml(r.discordAvatar)}" class="w-11 h-11 rounded-xl border border-white/15 object-cover shrink-0">` : '';
                const intInfo = r.interviewDetails ? `<div class="bg-white/5 border border-white/15 px-4 py-2.5 rounded-xl text-xs text-zinc-200"><strong>Pohovor:</strong> ${escapeHtml(r.interviewDetails.date)} v ${escapeHtml(r.interviewDetails.time)} • ${escapeHtml(r.interviewDetails.location)}</div>` : '';

                const answersList = toList(r.answers);
                let bodyHtml = '';
                if (answersList.length) {
                    const answersHtml = answersList.map((ans, idx) => {
                        let checkBadge = '';
                        if (ans.type === 'choice') {
                            checkBadge = ans.isCorrect
                                ? '<span class="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-mono-tech text-[9px] font-bold uppercase">✓ Správně</span>'
                                : '<span class="px-2 py-0.5 rounded bg-red-500/15 text-red-400 border border-red-500/30 font-mono-tech text-[9px] font-bold uppercase">✗ Špatně</span>';
                        }
                        return `
                            <div class="bg-black border border-white/10 p-4 rounded-xl space-y-1.5 ${ans.section === 'Situace' ? 'md:col-span-2' : ''}">
                                <div class="flex items-start justify-between gap-2">
                                    <span class="text-[10px] font-mono-tech uppercase text-zinc-500 whitespace-pre-line">${idx + 1}. ${escapeHtml(ans.q)}</span>
                                    ${checkBadge}
                                </div>
                                <p class="text-xs text-zinc-200 leading-relaxed whitespace-pre-line">${escapeHtml(ans.a)}</p>
                            </div>`;
                    }).join('');

                    bodyHtml = `
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                            <div class="bg-black border border-white/10 p-3.5 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">Hodiny na FiveM</span><span class="text-white font-semibold">${escapeHtml(r.hours || '-')}</span></div>
                            <div class="bg-black border border-white/10 p-3.5 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">Steam profil</span>${r.steam ? `<a href="${escapeHtml(r.steam)}" target="_blank" class="text-white underline hover:text-zinc-300 truncate block">${escapeHtml(r.steam)}</a>` : '-'}</div>
                            <div class="bg-black border border-white/10 p-3.5 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">Odkud se dozvěděl</span><span class="text-white">${escapeHtml(r.source || '-')}</span></div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div class="bg-black border border-white/10 p-4 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Zkušenosti s RP</span><p class="text-zinc-300 leading-relaxed">${escapeHtml(r.experience)}</p></div>
                            <div class="bg-black border border-white/10 p-4 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Co chce dělat / RPit</span><p class="text-zinc-300 leading-relaxed">${escapeHtml(r.plans)}</p></div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2 border-t border-white/[0.06]">
                            ${answersHtml}
                        </div>`;
                } else {
                    bodyHtml = `
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div class="bg-black border border-white/10 p-4 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Zkušenosti</span><p class="text-zinc-300 leading-relaxed">${escapeHtml(r.experience)}</p></div>
                            <div class="bg-black border border-white/10 p-4 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Příběh postavy</span><p class="text-zinc-300 leading-relaxed">${escapeHtml(r.backstory)}</p></div>
                        </div>`;
                }

                return `
                    <div class="bento-card p-7 space-y-5">
                        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                            <div class="flex items-center gap-3.5">
                                ${avaHtml}
                                <div>
                                    <div class="flex flex-wrap items-center gap-2">
                                        <h4 class="text-2xl font-bold uppercase text-white">${escapeHtml(titleLabel)}</h4>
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
                                <button onclick="openAdminChatModal('nyx_whitelist', '${r.id}', '${safeName}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white text-white hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Chat</button>
                                <button onclick="openInterviewModal('nyx_whitelist', '${r.id}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white text-white hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Pohovor</button>
                                <button onclick="updateAppStatus('nyx_whitelist', '${r.id}', 'approved', '${safeDiscordId}')" class="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Schválit + Role</button>
                                <button onclick="openRejectModal('nyx_whitelist', '${r.id}', '${safeDiscordId}')" class="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase tracking-wider transition">Zamítnout</button>
                                <button onclick="deleteEntry('nyx_whitelist', '${r.id}')" class="p-2 rounded-xl bg-zinc-900 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                            </div>
                        </div>
                        ${intInfo}
                        ${bodyHtml}
                    </div>`;
            }).join('');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });
    }

    db.ref('nyx_nabor').off();
    if (hasPerm('nabor')) {
        db.ref('nyx_nabor').on('value', snap => {
            const list = document.getElementById('admin-nabor-list'), cnt = document.getElementById('count-nabor');
            if (!list) return;
            const allItems = [];
            snap.forEach(c => { allItems.push({ id: c.key, ...c.val() }); });
            const items = allItems.filter(r => !r.status || r.status === 'pending' || r.status === 'interview');
            auditNaborItems = allItems
                .filter(r => r.status === 'approved' || r.status === 'rejected')
                .map(r => ({ ...r, _kind: 'Nábor', _title: r.role || 'Trial Staff', _path: 'nyx_nabor' }));
            renderAuditList();

            if (cnt) cnt.innerText = items.length;
            if (!items.length) { list.innerHTML = '<div class="bento-card p-10 text-center text-xs text-zinc-500">Žádné aktivní přihlášky do týmu.</div>'; return; }

            items.sort((a, b) => (b.nudged ? 1 : 0) - (a.nudged ? 1 : 0) || (b.timestamp || 0) - (a.timestamp || 0));
            list.innerHTML = items.map(r => {
                const safeRole = escapeJsStr(r.role || 'Trial Staff');
                const safeDiscordId = escapeJsStr(r.discordId || '');
                const nudgeBadge = r.nudged ? '<span class="px-2.5 py-0.5 rounded-full text-[10px] font-mono-tech font-bold uppercase bg-white text-black animate-pulse">URGENTNÍ (24h+)</span>' : '';
                const avaHtml = r.discordAvatar ? `<img src="${escapeHtml(r.discordAvatar)}" class="w-11 h-11 rounded-xl border border-white/15 object-cover shrink-0">` : '';
                const intInfo = r.interviewDetails ? `<div class="bg-white/5 border border-white/15 px-4 py-2.5 rounded-xl text-xs text-zinc-200"><strong>Pohovor:</strong> ${escapeHtml(r.interviewDetails.date)} v ${escapeHtml(r.interviewDetails.time)} • ${escapeHtml(r.interviewDetails.location)}</div>` : '';
                const knowledgeList = toList(r.knowledgeAnswers);

                return `
                    <div class="bento-card p-7 space-y-5">
                        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                            <div class="flex items-center gap-3.5">
                                ${avaHtml}
                                <div>
                                    <div class="flex flex-wrap items-center gap-2">
                                        <h4 class="text-2xl font-bold uppercase text-white">${escapeHtml(r.role || 'Trial Staff (A-Team)')}</h4>
                                        ${getStatusBadge(r.status)} ${nudgeBadge}
                                    </div>
                                    <div class="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
                                        <span>Uchazeč: <strong class="text-white">${escapeHtml(r.discordUsername)}</strong></span>
                                        ${renderCopyIdButton(r.discordId)}
                                    </div>
                                </div>
                            </div>
                            <div class="flex flex-wrap items-center gap-2">
                                <button onclick="openAdminChatModal('nyx_nabor', '${r.id}', '${safeRole}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white text-white hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Chat</button>
                                <button onclick="openInterviewModal('nyx_nabor', '${r.id}')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white text-white hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Pohovor</button>
                                <button onclick="updateAppStatus('nyx_nabor', '${r.id}', 'approved', '${safeDiscordId}')" class="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-[10px] font-bold uppercase tracking-wider transition">Schválit</button>
                                <button onclick="openRejectModal('nyx_nabor', '${r.id}', '${safeDiscordId}')" class="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase tracking-wider transition">Zamítnout</button>
                                <button onclick="deleteEntry('nyx_nabor', '${r.id}')" class="p-2 rounded-xl bg-zinc-900 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                            </div>
                        </div>
                        ${intInfo}
                        <div class="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                            <div class="bg-black border border-white/10 p-3.5 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">Věk (OOC)</span><span class="text-white font-semibold">${escapeHtml(r.age || '-')}</span></div>
                            <div class="bg-black border border-white/10 p-3.5 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">Discord</span><span class="text-white font-semibold">${escapeHtml(r.discordTag || r.discordUsername || '-')}</span></div>
                            <div class="bg-black border border-white/10 p-3.5 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">FiveM / Hodiny</span><span class="text-white font-semibold">${escapeHtml(r.hours || '-')}</span></div>
                            <div class="bg-black border border-white/10 p-3.5 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">Byl v AT</span><span class="text-white font-semibold">${escapeHtml(r.prevExp || '-')}</span></div>
                            <div class="bg-black border border-white/10 p-3.5 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">Denní aktivita</span><span class="text-white font-semibold">${escapeHtml(r.activity || '-')}</span></div>
                        </div>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div class="bg-black border border-white/10 p-4 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Zkušenosti s administrací</span><p class="text-zinc-300 leading-relaxed whitespace-pre-line">${escapeHtml(r.adminExp || r.experience || '-')}</p></div>
                            <div class="bg-black border border-white/10 p-4 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Silné a slabé stránky</span><p class="text-zinc-300 leading-relaxed whitespace-pre-line">${escapeHtml(r.strengths || '-')}</p></div>
                            <div class="bg-black border border-white/10 p-4 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Proč chce do Admin Teamu</span><p class="text-zinc-300 leading-relaxed whitespace-pre-line">${escapeHtml(r.whyAt || r.motivation || '-')}</p></div>
                            <div class="bg-black border border-white/10 p-4 rounded-xl"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Proč vybrat právě jeho</span><p class="text-zinc-300 leading-relaxed whitespace-pre-line">${escapeHtml(r.whyYou || '-')}</p></div>
                        </div>
                        ${knowledgeList.length ? `
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-2 border-t border-white/[0.06]">
                            ${knowledgeList.map((k, idx) => `
                                <div class="bg-black border border-white/10 p-4 rounded-xl space-y-1">
                                    <span class="text-[10px] font-mono-tech uppercase text-zinc-500 block">${idx + 1}. ${escapeHtml(k.q)}</span>
                                    <p class="text-zinc-200 leading-relaxed whitespace-pre-line">${escapeHtml(k.a)}</p>
                                </div>`).join('')}
                        </div>` : ''}
                        ${r.finalNote ? `<div class="bg-black border border-white/10 p-4 rounded-xl text-xs"><span class="text-[10px] font-mono-tech uppercase text-zinc-500 block mb-1">Závěrečná zpráva uchazeče</span><p class="text-zinc-300 leading-relaxed whitespace-pre-line">${escapeHtml(r.finalNote)}</p></div>` : ''}
                    </div>`;
            }).join('');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });
    }

    db.ref('nyx_admins').off();
    if (hasPerm('settings')) {
        db.ref('nyx_admins').on('value', snap => {
            const list = document.getElementById('admin-staff-list');
            if (!list) return;
            list.innerHTML = '';
            SUPER_ADMIN_IDS.forEach(id => {
                list.innerHTML += `<div class="bg-black border border-white/25 p-4 rounded-xl flex flex-wrap items-center justify-between gap-2"><div><span class="text-xs font-bold text-white uppercase">Mygul1n_ (Owner & Head Dev)</span><div class="mt-1 flex flex-wrap items-center gap-2">${renderCopyIdButton(id)} <span class="text-[9px] font-mono-tech uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">Všechna práva</span></div></div><span class="text-[10px] font-mono-tech uppercase text-white px-2.5 py-1 bg-white/10 rounded-full">Chráněno</span></div>`;
            });
            const permNames = { wl: 'WL', nabor: 'Nábor', tym: 'Tým', news: 'Novinky', settings: 'Nastavení' };
            snap.forEach(c => {
                const val = c.val();
                const perms = val.perms || { wl: true, nabor: true, tym: true, news: true, settings: true };
                const badges = Object.entries(perms)
                    .filter(([, ok]) => ok)
                    .map(([k]) => `<span class="text-[9px] font-mono-tech uppercase px-2 py-0.5 rounded bg-white/10 text-zinc-300">${permNames[k] || k}</span>`)
                    .join('');
                list.innerHTML += `
                    <div class="bg-black border border-white/10 p-4 rounded-xl flex flex-wrap items-center justify-between gap-3">
                        <div class="space-y-1.5">
                            <span class="text-xs font-bold text-white">${escapeHtml(val.name)}</span>
                            <div class="flex flex-wrap items-center gap-1.5">${renderCopyIdButton(c.key)} ${badges}</div>
                        </div>
                        <button onclick="removeStaffAdmin('${c.key}')" class="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase transition">Odebrat</button>
                    </div>`;
            });
            if (typeof lucide !== 'undefined') lucide.createIcons();
        });
    }
}

// === INICIALIZACE ===
document.addEventListener('DOMContentLoaded', () => {
    syncTopNavigation();
    initScrollExperience();
    if (typeof lucide !== 'undefined') lucide.createIcons();
    listenGlobalSettings();
    listenTeamMembers();
    initDiscordAuth();
    fetchLanyardStatus();
    setInterval(fetchLanyardStatus, 15000);

    document.getElementById('user-wl-chat-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') sendChatMessage('nyx_whitelist', false); });
    document.getElementById('user-nabor-chat-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') sendChatMessage('nyx_nabor', false); });
    document.getElementById('admin-chat-input')?.addEventListener('keydown', e => { if (e.key === 'Enter') sendAdminChatMessage(); });

    document.getElementById('form-whitelist')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isWlOpen) return showNotification("Whitelist je momentálně uzavřen!", "error");
        if (!currentDiscordUser) return showNotification("Musíš být přihlášen přes Discord!", "error");
        if (hasDiscordWlRole) return showNotification("Už máš aktivní Whitelist!", "error");

        const answers = [];
        for (const item of currentWlQuestions) {
            if (item.type === 'choice') {
                const checked = document.querySelector(`input[name="wl_dyn_${item.id}"]:checked`);
                if (!checked) return showNotification("Vyplň prosím všechny otázky!", "error");
                const chosenOpt = item.shuffledOpts[Number(checked.value)];
                answers.push({
                    section: item.section,
                    type: 'choice',
                    q: item.q,
                    a: chosenOpt.text,
                    isCorrect: !!chosenOpt.correct
                });
            } else {
                const val = document.getElementById(`wl_dyn_${item.id}`)?.value.trim() || '';
                if (!val) return showNotification("Vyplň prosím všechny otázky!", "error");
                answers.push({
                    section: item.section,
                    type: 'text',
                    q: item.q,
                    a: val
                });
            }
        }

        const btn = document.getElementById('wl-submit-btn'); btn.disabled = true; btn.innerText = 'Odesílám...';
        const ageVal = document.getElementById('wl-age').value.trim();
        const hoursVal = document.getElementById('wl-hours').value.trim();
        const usernameVal = currentDiscordUser.global_name || currentDiscordUser.username;

        try {
            await db.ref('nyx_whitelist').push({
                icName: usernameVal,
                age: ageVal,
                hours: hoursVal,
                steam: document.getElementById('wl-steam').value.trim(),
                source: document.getElementById('wl-source').value.trim(),
                experience: document.getElementById('wl-experience').value.trim(),
                plans: document.getElementById('wl-plans').value.trim(),
                answers,
                discordId: currentDiscordUser.id,
                discordUsername: usernameVal,
                discordAvatar: getDiscordAvatar(currentDiscordUser),
                status: 'pending', nudged: false, timestamp: Date.now()
            });

            fetch('/api/wl-role', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: currentDiscordUser.id,
                    action: 'new_app',
                    type: 'wl',
                    details: { username: usernameVal, age: ageVal, hours: hoursVal }
                })
            }).catch(() => {});

            showNotification("Whitelist žádost odeslána! Přesměrovávám do účtu...", "success");
            setTimeout(() => { window.location.href = 'ucet.html'; }, 1200);
        } catch (err) { showNotification("Chyba při odesílání.", "error"); btn.disabled = false; btn.innerText = 'Odeslat Whitelist žádost'; }
    });

    document.getElementById('form-nabor')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isNaborOpen) return showNotification("Nábor je momentálně uzavřen!", "error");
        if (!currentDiscordUser) return showNotification("Musíš být přihlášen přes Discord!", "error");

        if (!document.getElementById('nabor-consent')?.checked || !document.getElementById('nabor-honest')?.checked) {
            return showNotification("Zaškrtni prosím oba povinné souhlasy.", "error");
        }
        const prevExpChecked = document.querySelector('input[name="nabor-prev-exp"]:checked');
        if (!prevExpChecked) return showNotification("Vyber prosím Ano nebo Ne na straně 2.", "error");

        const btn = document.getElementById('nabor-submit-btn'); btn.disabled = true; btn.innerText = 'Odesílám...';
        const roleVal = 'Trial Staff (A-Team)';
        const ageVal = document.getElementById('nabor-age').value.trim();
        const discordTagVal = document.getElementById('nabor-discord-tag').value.trim();
        const hoursVal = document.getElementById('nabor-hours').value.trim();
        const activityVal = document.getElementById('nabor-activity').value.trim();
        const prevExpVal = prevExpChecked.value;
        const usernameVal = currentDiscordUser.global_name || currentDiscordUser.username;

        const knowledgeAnswers = [
            { q: 'Co pro tebe znamená být dobrým administrátorem?', a: document.getElementById('nabor-q-good-admin').value.trim() },
            { q: 'Jak vyřešíš hráčův ban, když není od tebe?', a: document.getElementById('nabor-q-other-ban').value.trim() },
            { q: 'Jak bys postupoval při nahlášení hráče za RDM?', a: document.getElementById('nabor-q-rdm-report').value.trim() },
            { q: 'Co znamená VDM a RDM?', a: document.getElementById('nabor-q-vdm-rdm').value.trim() },
            { q: 'Co bys udělal, kdyby tvůj kamarád porušoval pravidla?', a: document.getElementById('nabor-q-friend').value.trim() },
            { q: 'Jak bys řešil konflikt mezi dvěma hráči?', a: document.getElementById('nabor-q-conflict').value.trim() },
            { q: 'Jaký je rozdíl mezi /me a /do?', a: document.getElementById('nabor-q-me-do').value.trim() },
            { q: 'Co znamená Passive RP?', a: document.getElementById('nabor-q-passive').value.trim() }
        ];

        try {
            await db.ref('nyx_nabor').push({
                role: roleVal,
                age: ageVal,
                discordTag: discordTagVal,
                hours: hoursVal,
                activity: activityVal,
                prevExp: prevExpVal,
                adminExp: document.getElementById('nabor-admin-exp').value.trim(),
                strengths: document.getElementById('nabor-strengths').value.trim(),
                whyAt: document.getElementById('nabor-why-at').value.trim(),
                whyYou: document.getElementById('nabor-why-you').value.trim(),
                knowledgeAnswers,
                finalNote: document.getElementById('nabor-final-note').value.trim(),
                discordId: currentDiscordUser.id,
                discordUsername: usernameVal,
                discordAvatar: getDiscordAvatar(currentDiscordUser),
                status: 'pending', nudged: false, timestamp: Date.now()
            });

            fetch('/api/wl-role', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userId: currentDiscordUser.id,
                    action: 'new_app',
                    type: 'nabor',
                    details: { username: usernameVal, role: roleVal, age: ageVal }
                })
            }).catch(() => {});

            showNotification("Přihláška odeslána! Přesměrovávám do účtu...", "success");
            setTimeout(() => { window.location.href = 'ucet.html'; }, 1200);
        } catch (err) { showNotification("Chyba při odesílání.", "error"); btn.disabled = false; btn.innerText = 'Odeslat přihlášku'; }
    });

    if (db) {
        db.ref('nyx_news').on('value', snap => {
            const pub = document.getElementById('public-news-list'), adm = document.getElementById('admin-news-list'), cnt = document.getElementById('count-news');
            const items = [];
            snap.forEach(c => { items.push({ id: c.key, ...c.val() }); });
            items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
            if (cnt) cnt.innerText = items.length;

            if (pub) {
                pub.innerHTML = !items.length
                    ? '<div class="col-span-full bento-card p-10 text-center text-xs text-zinc-500">Zatím nebyly publikovány žádné novinky.</div>'
                    : items.slice(0, 6).map(n => `
                        <div class="bento-card overflow-hidden flex flex-col justify-between">
                            ${n.photo ? `<div class="h-44 overflow-hidden relative border-b border-white/[0.08]"><img src="${escapeHtml(n.photo)}" class="w-full h-full object-cover opacity-80"><div class="absolute inset-0 img-overlay"></div></div>` : ''}
                            <div class="p-7 flex-grow flex flex-col justify-between">
                                <div>
                                    <div class="flex items-center justify-between mb-4">
                                        <span class="font-mono-tech text-[10px] uppercase px-2.5 py-1 rounded-md bg-white text-black font-bold">${escapeHtml(n.category)}</span>
                                        <span class="font-mono-tech text-[10px] text-zinc-500">${new Date(n.timestamp).toLocaleDateString('cs-CZ')}</span>
                                    </div>
                                    <h3 class="text-xl font-bold uppercase text-white mb-2">${escapeHtml(n.title)}</h3>
                                    <p class="text-xs text-zinc-400 leading-relaxed">${escapeHtml(n.content)}</p>
                                </div>
                                <div class="mt-5 pt-4 border-t border-white/[0.06] text-[10px] font-mono-tech text-zinc-500">Publikoval: ${escapeHtml(n.author)}</div>
                            </div>
                        </div>`).join('');
            }

            if (adm) {
                adm.innerHTML = !items.length ? '<p class="text-xs text-zinc-500 text-center py-4">Žádné novinky.</p>' : items.map(n => `
                    <div class="bento-card p-5 flex items-center justify-between gap-4">
                        <div class="flex items-center gap-3">
                            ${n.photo ? `<img src="${escapeHtml(n.photo)}" class="w-12 h-12 rounded-xl object-cover border border-white/10 shrink-0">` : ''}
                            <div>
                                <span class="font-mono-tech text-[10px] text-zinc-400 uppercase">${escapeHtml(n.category)}</span>
                                <h4 class="text-base font-bold uppercase text-white">${escapeHtml(n.title)}</h4>
                            </div>
                        </div>
                        <button onclick="deleteEntry('nyx_news', '${n.id}')" class="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-[10px] font-bold uppercase transition shrink-0">Smazat</button>
                    </div>`).join('');
            }
        });
    }
});
