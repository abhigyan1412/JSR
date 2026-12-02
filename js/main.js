/* Main Interactions & Enhancements for JSR NetSol Website */

// Contact form backend. Set to "https://api.jsrnetsol.com/inquiry" once the
// Oracle Cloud server is live (see backend/DEPLOY.md). Empty = use Web3Forms.
const INQUIRY_ENDPOINT = "";

document.addEventListener('DOMContentLoaded', () => {
  // Initialize standard features
  initStickyHeader();
  initMobileNavigation();
  initActiveNavHighlight();
  initContactFormValidation();
  initInterestPreselect();
});

/**
 * Sticky Header Scroll State
 */
function initStickyHeader() {
  const header = document.querySelector('.site-header');
  if (!header) return;

  const handleScroll = () => {
    if (window.scrollY > 40) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  };

  // Run on load and scroll
  handleScroll();
  window.addEventListener('scroll', handleScroll);
}

/**
 * Mobile Navigation Toggle Overlay
 */
function initMobileNavigation() {
  const toggleBtn = document.querySelector('.mobile-nav-toggle');
  const mobileMenu = document.querySelector('.mobile-menu');
  const body = document.body;

  if (!toggleBtn || !mobileMenu) return;

  // The mobile drawer ships empty in the HTML so crawlers see one set of
  // header links; build it from the main navigation at runtime.
  if (!mobileMenu.querySelector('a')) {
    const mainList = document.querySelector('.nav-menu .nav-list');
    if (mainList) {
      const clone = mainList.cloneNode(true);
      clone.querySelectorAll('.btn-sm').forEach(btn => btn.classList.remove('btn-sm'));
      mobileMenu.appendChild(clone);
    }
  }
  setMenuA11y(false);

  const toggleMenu = () => {
    const isOpen = toggleBtn.classList.toggle('open');
    mobileMenu.classList.toggle('open', isOpen);
    setMenuA11y(isOpen);
    
    // Prevent background scrolling when menu is open
    if (isOpen) {
      body.style.overflow = 'hidden';
    } else {
      body.style.overflow = '';
    }
  };

  function setMenuA11y(isOpen) {
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    mobileMenu.setAttribute('aria-hidden', String(!isOpen));
    mobileMenu.inert = !isOpen;
  }

  toggleBtn.addEventListener('click', toggleMenu);

  // Close menu when clicking link in mobile view
  const mobileLinks = mobileMenu.querySelectorAll('a');
  mobileLinks.forEach(link => {
    link.addEventListener('click', () => {
      toggleBtn.classList.remove('open');
      mobileMenu.classList.remove('open');
      setMenuA11y(false);
      body.style.overflow = '';
    });
  });
}

/**
 * Active Navigation Highlight based on path matching
 */
function initActiveNavHighlight() {
  const currentPath = window.location.pathname;
  const navLinks = document.querySelectorAll('.nav-link');

  navLinks.forEach(link => {
    const href = link.getAttribute('href');
    if (!href) return;

    // Check if the current path matches the link href
    // Works for local testing and web servers
    const isHome = href === 'index.html' || href === './' || href === '/';
    const pathEndsWithHref = currentPath.endsWith(href);
    const pathIsRoot = currentPath === '/' || currentPath === '/index.html' || currentPath.endsWith('JSR%20Web%202/') || currentPath.endsWith('JSR Web 2/');

    if ((isHome && pathIsRoot) || (!isHome && href !== '#' && pathEndsWithHref)) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
}

/**
 * Form validation and Success feedback state
 */
function initContactFormValidation() {
  const form = document.getElementById('contactLeadForm');
  const successState = document.getElementById('formSuccessState');
  
  if (!form || !successState) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // Reset previous errors
    let isValid = true;
    const inputs = form.querySelectorAll('.form-control, input[type="checkbox"]');
    inputs.forEach(input => {
      input.classList.remove('error');
      const errorMsg = input.parentNode.querySelector('.error-message');
      if (errorMsg) errorMsg.remove();
    });

    // Validate inputs
    const requiredInputs = form.querySelectorAll('[required]');
    requiredInputs.forEach(input => {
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

      // 1. Show loading state on the button
      submitBtn.disabled = true;
      submitBtn.innerHTML = 'Sending...';

      // 2. Send to our own backend once INQUIRY_ENDPOINT is set; until then, Web3Forms.
      const formData = new FormData(form);
      let request;
      if (INQUIRY_ENDPOINT) {
        request = fetch(INQUIRY_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.fromEntries(formData))
        });
      } else {
        formData.append("access_key", "d821bd03-3b06-4828-b18b-5adcfe8849d7");
        formData.append("subject", "New Consultation Request - JSR NetSol");
        formData.append("from_name", "JSR NetSol Website");
        request = fetch("https://api.web3forms.com/submit", { method: "POST", body: formData });
      }

      // 3. Handle the response
      request
      .then(async (response) => {
        const result = await response.json();
        if (response.ok && result.success !== false && result.ok !== false) {
          // Hide form and show success state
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
          alert(result.message || "Something went wrong. Please try again, or call +91-9810078410.");
        }
      })
      .catch(error => {
        console.error("Submission error:", error);
        alert("Failed to submit request. Please check your network connection.");
      })
      .finally(() => {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;
      });
    }
  });

  function setError(input, message) {
    input.classList.add('error');
    const parent = input.parentNode;
    const errorEl = document.createElement('div');
    errorEl.className = 'error-message';
    errorEl.innerText = message;
    parent.appendChild(errorEl);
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
  const option = Array.from(select.options).find(o => o.value === slug);
  if (option) select.value = slug;
}

/* ==========================================================================
   Hero Carousel — dependency-free. Autoplay timing is driven by the active
   dot's CSS progress animation, so pausing the animation pauses the timer.
   ========================================================================== */
(function () {
  const root = document.querySelector('.hero-carousel');
  if (!root) return;

  const slides = Array.from(root.querySelectorAll('.hero-slide'));
  const dots = Array.from(root.querySelectorAll('.hero-dot'));
  const live = root.querySelector('.hero-slides');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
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
    dots.forEach((dot, n) => {
      dot.classList.toggle('is-active', n === index);
      if (n === index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    // Announce only user-driven changes; autoplay stays silent.
    live.setAttribute('aria-live', fromUser ? 'polite' : 'off');
  }

  function updatePlayState() {
    const autoplay = !reduceMotion.matches;
    root.classList.toggle('is-playing', autoplay);
    root.classList.toggle('is-paused', autoplay && (hovered || focused));
  }

  root.addEventListener('animationend', (e) => {
    if (e.animationName === 'hero-progress') show(index + 1, false);
  });

  root.querySelector('.hero-prev').addEventListener('click', () => show(index - 1, true));
  root.querySelector('.hero-next').addEventListener('click', () => show(index + 1, true));
  dots.forEach((dot, n) => dot.addEventListener('click', () => show(n, true)));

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

  // Touch swipe
  let startX = 0, startY = 0, tracking = false;
  live.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX; startY = e.touches[0].clientY; tracking = true;
  }, { passive: true });
  live.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1), true);
  }, { passive: true });

  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', updatePlayState);

  show(0, false);
  updatePlayState();
})();

/* ==========================================================================
   Partner Tabs — WAI-ARIA tabs pattern (automatic activation).
   Without JS, the tablist stays hidden and every panel is shown with a title.
   ========================================================================== */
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
