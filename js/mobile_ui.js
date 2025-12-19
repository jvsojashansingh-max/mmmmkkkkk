// Mobile-only UI/UX layer (desktop unaffected)
(function () {
    window.App = window.App || {};
    App.mobile = App.mobile || {};

    const DEFAULT_PRIMARY = ['sales', 'purchase', 'production-new', 'inventory', 'packing'];

    const TAB_META = {
        'sales': { label: 'Sales', icon: '📊' },
        'purchase': { label: 'Purchase', icon: '🛒' },
        'production-new': { label: 'Production', icon: '🏭' },
        'production-entry': { label: 'Prod Entry', icon: '🏭' },
        'inventory': { label: 'Inventory', icon: '📦' },
        'packing': { label: 'Packing', icon: '📦' },
        'dashboard': { label: 'Dashboard', icon: '🧠' },
        'reports': { label: 'Reports', icon: '📈' },
        'ledger': { label: 'Ledger', icon: '📋' },
        'size-control': { label: 'Machine Size', icon: '⚙️' },
        'masters': { label: 'Masters', icon: '🔧' },
        'users': { label: 'Users', icon: '👥' }
    };

    function isForcedDesktop() {
        try {
            const p = new URLSearchParams(window.location.search);
            return p.get('desktop') === '1';
        } catch {
            return false;
        }
    }

    function isMobileViewport() {
        return window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    }

    function uniq(arr) {
        const out = [];
        const seen = new Set();
        (arr || []).forEach(x => {
            if (!x || seen.has(x)) return;
            seen.add(x);
            out.push(x);
        });
        return out;
    }

    function getCurrentUser() {
        return (App.auth && App.auth.currentUser) ||
            (App.state && App.state.currentUser) ||
            null;
    }

    function getCurrentRoleDef() {
        const u = getCurrentUser();
        const roleId = (u && (u.roleId || u.role)) || (App.state && App.state.role) || 'Admin';
        return (App.auth && App.auth.rolesById && App.auth.rolesById[roleId]) || null;
    }

    function isTabAllowed(tabId) {
        try {
            if (typeof window.canAccessTab === 'function') return window.canAccessTab(tabId);
        } catch { }
        return true;
    }

    function getAllowedTabs() {
        const all = window.ALL_TABS || DEFAULT_PRIMARY;
        const allowed = all.filter(t => isTabAllowed(t));
        return allowed.length ? allowed : DEFAULT_PRIMARY;
    }

    function readRolePrimaryTabs() {
        const role = getCurrentRoleDef();
        const candidate = (role && role.ui && Array.isArray(role.ui.mobilePrimaryTabs) && role.ui.mobilePrimaryTabs) ||
            (role && Array.isArray(role.mobilePrimaryTabs) && role.mobilePrimaryTabs) ||
            null;
        return candidate ? uniq(candidate) : null;
    }

    function readUserPrimaryTabs() {
        const u = getCurrentUser();
        const candidate = (u && u.ui && Array.isArray(u.ui.mobilePrimaryTabs) && u.ui.mobilePrimaryTabs) || null;
        return candidate ? uniq(candidate) : null;
    }

    function computePrimaryTabs() {
        const allowed = getAllowedTabs();
        const preferred = readUserPrimaryTabs() || readRolePrimaryTabs() || DEFAULT_PRIMARY;
        const primary = uniq(preferred).filter(t => allowed.includes(t)).slice(0, 5);

        // Fill up if needed
        for (const t of DEFAULT_PRIMARY) {
            if (primary.length >= 5) break;
            if (allowed.includes(t) && !primary.includes(t)) primary.push(t);
        }
        // Still empty? pick first allowed
        if (!primary.length && allowed.length) primary.push(allowed[0]);
        return primary;
    }

    function getActiveTabId() {
        const active = document.querySelector('.tab-content.active');
        return active ? active.id : null;
    }

    function switchToTab(tabId) {
        const sidebarBtn = document.querySelector(`.sidebar .tab-button[data-tab-id="${tabId}"]`);
        if (typeof window.switchMainTab === 'function') {
            window.switchMainTab(tabId, sidebarBtn || null);
        } else if (window.App && App.ui && typeof App.ui.switchTab === 'function') {
            App.ui.switchTab(tabId, sidebarBtn || null);
        }
        if (typeof window.closeMobileMenu === 'function') window.closeMobileMenu();
    }

    function ensureShell() {
        if (document.getElementById('mobileBottomNav')) return;

        const nav = document.createElement('nav');
        nav.id = 'mobileBottomNav';
        nav.setAttribute('aria-label', 'Primary navigation');

        const overlay = document.createElement('div');
        overlay.id = 'mobileSheetOverlay';
        overlay.addEventListener('click', () => closeMore());

        const sheet = document.createElement('div');
        sheet.id = 'mobileMoreSheet';
        sheet.innerHTML = `
          <div class="mobile-sheet-header">
            <div class="title">More</div>
            <button type="button" class="close" aria-label="Close">Close</button>
          </div>
          <div class="mobile-sheet-list" id="mobileMoreList"></div>
        `;
        sheet.querySelector('button.close').addEventListener('click', () => closeMore());

        document.body.appendChild(nav);
        document.body.appendChild(overlay);
        document.body.appendChild(sheet);
    }

    function openMore() {
        const overlay = document.getElementById('mobileSheetOverlay');
        const sheet = document.getElementById('mobileMoreSheet');
        if (overlay) overlay.classList.add('active');
        if (sheet) sheet.classList.add('active');
    }

    function closeMore() {
        const overlay = document.getElementById('mobileSheetOverlay');
        const sheet = document.getElementById('mobileMoreSheet');
        if (overlay) overlay.classList.remove('active');
        if (sheet) sheet.classList.remove('active');
    }

    function render() {
        if (isForcedDesktop() || !isMobileViewport()) {
            document.body.classList.remove('mobile-nav-enabled');
            return;
        }
        // Only enable after login to avoid affecting the login overlay screen.
        if (!getCurrentUser()) {
            document.body.classList.remove('mobile-nav-enabled');
            return;
        }
        ensureShell();

        const allowed = getAllowedTabs();
        const primary = computePrimaryTabs();
        const extras = allowed.filter(t => !primary.includes(t));

        const nav = document.getElementById('mobileBottomNav');
        if (!nav) return;

        nav.innerHTML = '';

        const items = [...primary];
        // Always include a More entry (for logout + extra tabs)
        items.push('__more__');

        const activeTab = getActiveTabId();
        items.forEach(id => {
            const btn = document.createElement('button');
            btn.type = 'button';
            if (id === '__more__') {
                btn.innerHTML = `<div class="mnav-ico">⋯</div><div class="mnav-lbl">More</div>`;
                btn.addEventListener('click', openMore);
            } else {
                const meta = TAB_META[id] || { label: id, icon: '•' };
                btn.innerHTML = `<div class="mnav-ico">${meta.icon}</div><div class="mnav-lbl">${meta.label}</div>`;
                if (activeTab === id) btn.classList.add('active');
                btn.addEventListener('click', () => {
                    switchToTab(id);
                    renderActiveState();
                });
            }
            nav.appendChild(btn);
        });

        // More sheet list
        const moreList = document.getElementById('mobileMoreList');
        if (moreList) {
            moreList.innerHTML = '';
            const toShow = extras;
            toShow.forEach(id => {
                const meta = TAB_META[id] || { label: id, icon: '•' };
                const div = document.createElement('div');
                div.className = 'mobile-sheet-item';
                div.innerHTML = `<div class="ico">${meta.icon}</div><div class="txt">${meta.label}</div>`;
                div.addEventListener('click', () => {
                    closeMore();
                    switchToTab(id);
                    renderActiveState();
                });
                moreList.appendChild(div);
            });

            // Logout
            const logout = document.createElement('div');
            logout.className = 'mobile-sheet-item danger';
            logout.innerHTML = `<div class="ico">🚪</div><div class="txt">Logout</div>`;
            logout.addEventListener('click', () => {
                closeMore();
                if (App.auth && typeof App.auth.logout === 'function') App.auth.logout();
            });
            moreList.appendChild(logout);
        }

        document.body.classList.add('mobile-nav-enabled');
    }

    function renderActiveState() {
        const activeTab = getActiveTabId();
        const nav = document.getElementById('mobileBottomNav');
        if (!nav) return;
        nav.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
        // Only mark primary tab button active (not More)
        const primary = computePrimaryTabs();
        const idx = primary.indexOf(activeTab);
        if (idx >= 0 && nav.children[idx]) nav.children[idx].classList.add('active');
    }

    App.mobile.init = function () {
        if (App.mobile.__inited) return;
        App.mobile.__inited = true;
        try { window.addEventListener('resize', () => render()); } catch { }
        render();
    };

    App.mobile.refreshNav = function () {
        render();
    };

    // Auto-init when DOM is ready (safe even if logged out)
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => App.mobile.init());
    } else {
        App.mobile.init();
    }
})();
