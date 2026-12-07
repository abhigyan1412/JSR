/* ==========================================================================
   JSR NetSol v5 — Theme Toggle, Mega-Menu, Hero, Partner Filter & Forms
   ========================================================================== */

// Contact form backend on JSR's Oracle Cloud server (see backend/DEPLOY.md).
const INQUIRY_ENDPOINT = "https://api.jsrnetsol.com/inquiry";
const THEME_STORAGE_KEY = "jsr-theme";

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();
  initStickyHeader();
  initMegaMenus();
  initMobileNavigation();
  initActiveNavHighlight();
  initEditorialHero();
  initPartnerDirectoryDrawer();
  initPartnerTabs();
  initContactFormValidation();
  initInterestPreselect();
});

/**
 * Light / Dark Theme Toggle (Light Mode Default, Persisted in localStorage, Synced Across Tabs)
 */
function applyTheme(theme) {
  const resolved = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', resolved);
  const isDark = resolved === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  });
}

function initThemeToggle() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current);

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-theme-toggle]');
    if (!btn) return;
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch (_) {}
  });

  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
      applyTheme(e.newValue);
    }
  });
}

/**
 * Sticky Header Scroll State
 */
function initStickyHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  const handleScroll = () => {
    header.classList.toggle('scrolled', window.scrollY > 36);
  };

  handleScroll();
  window.addEventListener('scroll', handleScroll, { passive: true });
}

/**
 * Desktop Mega-Menu (Hover, Click, Escape & Outside-Click Support)
 */
function initMegaMenus() {
  const header = document.querySelector('.site-header');
  const items = Array.from(document.querySelectorAll('.nav-item.has-mega'));
  if (!header || !items.length) return;

  let closeTimer = null;
  let hoverOpenedItem = null;

  function closeAll() {
    hoverOpenedItem = null;
    items.forEach((item) => {
      item.classList.remove('is-open');
      const btn = item.querySelector('.nav-trigger');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
    header.classList.remove('mega-open');
  }

  function openItem(target, viaHover = false) {
    clearTimeout(closeTimer);
    hoverOpenedItem = viaHover ? target : null;
    items.forEach((item) => {
      const open = item === target;
      item.classList.toggle('is-open', open);
      const btn = item.querySelector('.nav-trigger');
      if (btn) btn.setAttribute('aria-expanded', String(open));
    });
    header.classList.add('mega-open');
  }

  items.forEach((item) => {
    const trigger = item.querySelector('.nav-trigger');
    if (!trigger) return;

    item.addEventListener('mouseenter', () => {
      if (window.innerWidth >= 1024) openItem(item, true);
    });

    item.addEventListener('mouseleave', () => {
      if (window.innerWidth >= 1024) {
        closeTimer = setTimeout(closeAll, 160);
      }
    });

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      if (item.classList.contains('is-open') && hoverOpenedItem !== item) {
        closeAll();
      } else {
        openItem(item, false);
      }
    });

    item.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAll();
        trigger.focus();
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (!header.contains(e.target)) closeAll();
  });
}

/**
 * Mobile Navigation Drawer (Built dynamically from desktop nav — zero duplicate DOM links)
 */
function initMobileNavigation() {
  const toggleBtn = document.querySelector('.mobile-nav-toggle');
  const mobileMenu = document.querySelector('.mobile-menu');
  const body = document.body;

  if (!toggleBtn || !mobileMenu) return;

  if (!mobileMenu.querySelector('a')) {
    const navList = document.querySelector('.nav-menu .nav-list');
    const ul = document.createElement('ul');
    ul.className = 'mobile-nav-list';

    if (navList) {
      Array.from(navList.children).forEach((li) => {
        const mobileLi = document.createElement('li');
        mobileLi.className = 'mobile-nav-item';

        const directLink = li.querySelector(':scope > a.nav-link');
        const trigger = li.querySelector(':scope > button.nav-trigger');

        if (directLink) {
          const a = document.createElement('a');
          a.href = directLink.getAttribute('href');
          a.textContent = directLink.textContent.trim();
          a.className = 'mobile-nav-link';
          mobileLi.appendChild(a);
        } else if (trigger) {
          const heading = document.createElement('div');
          heading.className = 'mobile-nav-link';
          heading.textContent = trigger.textContent.trim();
          mobileLi.appendChild(heading);

          const subWrap = document.createElement('div');
          subWrap.className = 'mobile-sublinks';
          li.querySelectorAll('.mega-link').forEach((ml) => {
            const subA = document.createElement('a');
            subA.href = ml.getAttribute('href');
            const titleEl = ml.querySelector('.mega-link-title');
            subA.textContent = titleEl ? titleEl.textContent.trim() : ml.textContent.trim();
            subA.className = 'mobile-sublink';
            subWrap.appendChild(subA);
          });
          mobileLi.appendChild(subWrap);
        }
        ul.appendChild(mobileLi);
      });
    }

    mobileMenu.appendChild(ul);

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'mobile-menu-actions';
    const profileLink = document.querySelector('.header-profile-link');
    if (profileLink) {
      const pClone = document.createElement('a');
      pClone.href = profileLink.getAttribute('href');
      if (profileLink.hasAttribute('download')) pClone.setAttribute('download', profileLink.getAttribute('download'));
      pClone.className = 'btn btn-outline w-full';
      pClone.style.color = '#FFFFFF';
      pClone.style.borderColor = 'rgba(255,255,255,0.24)';
      pClone.textContent = 'Download Profile';
      actionsWrap.appendChild(pClone);
    }
    const contactLink = document.querySelector('.header-actions .btn');
    if (contactLink) {
      const cClone = document.createElement('a');
      cClone.href = contactLink.getAttribute('href');
      cClone.className = 'btn btn-primary w-full';
      cClone.textContent = 'Contact Us';
      actionsWrap.appendChild(cClone);
    }
    mobileMenu.appendChild(actionsWrap);

    // Theme toggle row inside mobile drawer
    const desktopToggle = document.querySelector('.header-actions [data-theme-toggle]');
    if (desktopToggle) {
      const themeRow = document.createElement('div');
      themeRow.className = 'mobile-theme-row';
      const labelSpan = document.createElement('span');
      labelSpan.textContent = 'Appearance';
      const toggleClone = desktopToggle.cloneNode(true);
      toggleClone.style.width = '44px';
      toggleClone.style.height = '44px';
      toggleClone.style.color = '#FFFFFF';
      toggleClone.style.borderColor = 'rgba(255,255,255,0.24)';
      themeRow.appendChild(labelSpan);
      themeRow.appendChild(toggleClone);
      mobileMenu.appendChild(themeRow);
      applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
    }
  }

  function setMenuState(isOpen) {
    toggleBtn.classList.toggle('open', isOpen);
    mobileMenu.classList.toggle('open', isOpen);
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    mobileMenu.setAttribute('aria-hidden', String(!isOpen));
    mobileMenu.inert = !isOpen;
    body.style.overflow = isOpen ? 'hidden' : '';
  }

  setMenuState(false);

  toggleBtn.addEventListener('click', () => {
    setMenuState(!mobileMenu.classList.contains('open'));
  });

  mobileMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setMenuState(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileMenu.classList.contains('open')) {
      setMenuState(false);
      toggleBtn.focus();
    }
  });
}

/**
 * Active Navigation Highlight
 */
function initActiveNavHighlight() {
  const currentPath = window.location.pathname;
  const navLinks = document.querySelectorAll('.nav-menu .nav-link');

  navLinks.forEach((link) => {
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#')) return;
    const cleanHref = href.replace(/^\.\.\//, '');
    const isMatch = currentPath.endsWith('/' + cleanHref) || currentPath === cleanHref;
    link.classList.toggle('active', isMatch);
  });
}

/**
 * Full-Bleed Editorial Hero (3 Slides + Minimal Progress Bar)
 */
function initEditorialHero() {
  const root = document.querySelector('.editorial-hero');
  if (!root) return;

  const slides = Array.from(root.querySelectorAll('.editorial-slide'));
  const tracks = Array.from(root.querySelectorAll('.hero-progress-btn'));
  const slidesWrap = root.querySelector('.editorial-hero-slides');
  const prevBtn = root.querySelector('.hero-prev');
  const nextBtn = root.querySelector('.hero-next');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!slides.length) return;

  let index = 0;
  let hovered = false;
  let focused = false;

  function show(i, fromUser) {
    index = (i + slides.length) % slides.length;
    slides.forEach((slide, n) => {
      const active = n === index;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', String(!active));
      slide.inert = !active;
    });
    tracks.forEach((btn, n) => {
      const active = n === index;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });
    if (slidesWrap) {
      slidesWrap.setAttribute('aria-live', fromUser ? 'polite' : 'off');
    }
  }

  function updatePlayState() {
    const autoplay = !reduceMotion.matches;
    root.classList.toggle('is-playing', autoplay);
    root.classList.toggle('is-paused', autoplay && (hovered || focused));
  }

  root.addEventListener('animationend', (e) => {
    if (e.animationName === 'hero-progress') show(index + 1, false);
  });

  if (prevBtn) prevBtn.addEventListener('click', () => show(index - 1, true));
  if (nextBtn) nextBtn.addEventListener('click', () => show(index + 1, true));
  tracks.forEach((btn, n) => btn.addEventListener('click', () => show(n, true)));

  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1, true); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1, true); }
  });

  root.addEventListener('mouseenter', () => { hovered = true; updatePlayState(); });
  root.addEventListener('mouseleave', () => { hovered = false; updatePlayState(); });
  root.addEventListener('focusin', () => { focused = true; updatePlayState(); });
  root.addEventListener('focusout', (e) => {
    if (!root.contains(e.relatedTarget)) { focused = false; updatePlayState(); }
  });

  if (slidesWrap) {
    let startX = 0, startY = 0, tracking = false;
    slidesWrap.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });
    slidesWrap.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        show(index + (dx < 0 ? 1 : -1), true);
      }
    }, { passive: true });
  }

  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', updatePlayState);

  show(0, false);
  updatePlayState();
}

/**
 * Expandable OEM Partner Directory Drawer & Category Filter
 */
function initPartnerDirectoryDrawer() {
  const toggle = document.getElementById('partnerDrawerToggle');
  const drawer = document.getElementById('partnerDirectoryDrawer');
  if (!toggle || !drawer) return;

  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!expanded));
    drawer.hidden = expanded;
  });

  const filterBtns = Array.from(drawer.querySelectorAll('.partner-filter-btn'));
  const items = Array.from(drawer.querySelectorAll('.partner-directory-item'));

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.category;
      filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      items.forEach((item) => {
        item.hidden = cat !== 'all' && item.dataset.category !== cat;
      });
    });
  });
}

/**
 * WAI-ARIA Partner Tabs (Used on Sunhillo Product Portfolio)
 */
function initPartnerTabs() {
  document.querySelectorAll('[data-partner-tabs]').forEach((root) => {
    const tablist = root.querySelector('[role="tablist"]');
    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
    if (!tablist || !tabs.length || panels.some((p) => !p)) return;

    function select(i, moveFocus) {
      tabs.forEach((tab, n) => {
        const active = n === i;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[n].hidden = !active;
      });
      if (moveFocus) tabs[i].focus();
    }

    tabs.forEach((tab, n) => tab.addEventListener('click', () => select(n, false)));

    tablist.addEventListener('keydown', (e) => {
      const current = tabs.indexOf(document.activeElement);
      if (current === -1) return;
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (current - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      e.preventDefault();
      select(next, true);
    });

    tablist.hidden = false;
    root.classList.add('is-enhanced');
    const initial = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    select(initial === -1 ? 0 : initial, false);
  });
}

/**
 * Contact & Embedded Homepage Consultation Form Validation + Submission
 */
function initContactFormValidation() {
  const form = document.getElementById('contactLeadForm');
  const successState = document.getElementById('formSuccessState');

  if (!form || !successState) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    let isValid = true;
    const inputs = form.querySelectorAll('.form-control, input[type="checkbox"]');
    inputs.forEach((input) => {
      input.classList.remove('error');
      const errorMsg = input.parentNode.querySelector('.error-message');
      if (errorMsg) errorMsg.remove();
    });

    const requiredInputs = form.querySelectorAll('[required]');
    requiredInputs.forEach((input) => {
      if (input.type === 'checkbox') {
        if (!input.checked) {
          setError(input, 'Please accept the Privacy Policy to continue.');
          isValid = false;
        }
      } else if (!input.value.trim()) {
        setError(input, 'This field is required.');
        isValid = false;
      } else if (input.type === 'email') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(input.value.trim())) {
          setError(input, 'Please enter a valid email address.');
          isValid = false;
        }
      } else if (input.type === 'tel') {
        const phoneRegex = /^\+?[0-9\s\-()]{10,20}$/;
        if (!phoneRegex.test(input.value.trim())) {
          setError(input, 'Please enter a valid phone number (min 10 digits).');
          isValid = false;
        }
      }
    });

    if (isValid) {
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalBtnText = submitBtn.innerHTML;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';

      const payload = Object.fromEntries(new FormData(form));
      const notes = [];
      if (payload.org_size) notes.push(`Organization size: ${payload.org_size}`);
      if (payload.interest === 'company-profile') {
        notes.push('Request type: Company Profile Request');
        payload.interest = 'managed-services';
      } else if (payload.interest === 'sunhillo-distribution') {
        notes.push('Practice: Sunhillo / Authorized Distribution');
        payload.interest = 'networking';
      }
      if (notes.length) {
        payload.message = [notes.join(' | '), payload.message || ''].filter(Boolean).join('\n');
      }

      const request = fetch(INQUIRY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      request
        .then(async (response) => {
          const result = await response.json();
          if (response.ok && result.ok !== false) {
            form.style.display = 'none';
            successState.style.display = 'block';
            successState.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } else {
            if (result.errors) {
              Object.entries(result.errors).forEach(([name, msg]) => {
                const field = form.querySelector(`[name="${name}"]`);
                if (field) setError(field, msg);
              });
            }
            alert(result.message || 'Something went wrong. Please try again, or call +91-9810078410.');
          }
        })
        .catch(() => {
          alert('Failed to submit request. Please check your network connection.');
        })
        .finally(() => {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnText;
        });
    }
  });

  function setError(input, message) {
    input.classList.add('error');
    const errorEl = document.createElement('div');
    errorEl.className = 'error-message';
    errorEl.innerText = message;
    input.parentNode.appendChild(errorEl);
  }
}

/**
 * Pre-select the contact form Interest Area from ?interest=<slug>
 */
function initInterestPreselect() {
  const select = document.getElementById('contactInterest');
  if (!select) return;
  const slug = new URLSearchParams(window.location.search).get('interest');
  if (!slug) return;
  const option = Array.from(select.options).find((o) => o.value === slug);
  if (option) select.value = slug;
}
