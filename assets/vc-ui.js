/* ============================================================================
   VOLTECHARGED — site behaviour (assets/vc-ui.js)
   Shared: header state, mobile nav, reveals, cart-count mirror, hero selector,
   product page gallery + options, UGC autoplay, sticky mobile buy bar.
   Depends on assets/vc-shop.js (window.VC).
   ========================================================================== */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  /* ---------- header ---------------------------------------------------- */
  var head = $('.site-head');
  function onScroll() {
    if (!head) return;
    head.classList.toggle('stuck', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var bagBtn = $('#bagBtn');
  if (bagBtn) bagBtn.addEventListener('click', function () { if (window.VC) VC.openCart(); });

  var menuBtn = $('.menu-btn'), mobileNav = $('.mobile-nav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', function () {
      var open = mobileNav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('a', mobileNav).forEach(function (a) {
      a.addEventListener('click', function () {
        mobileNav.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- reveal ------------------------------------------------------
     html.js is set inline in <head>, so the CSS hidden state only exists when
     this script can actually run. Three guarantees:
       1. anything already in view on load reveals immediately (no blank fold);
       2. IntersectionObserver handles the rest on scroll;
       3. a failsafe reveals every remaining node after load, so content can
          never be stranded at opacity:0 (full-page capture, print, odd
          ancestors, observer never firing, JS partially blocked).            */
  var revealEls = $$('[data-reveal]');
  function show(el) { el.classList.add('in'); }
  function inView(el, factor) {
    var r = el.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    return r.bottom > 0 && r.top < vh * (factor || 1);
  }

  // 1 — above-the-fold nodes paint without waiting on the observer callback.
  revealEls.forEach(function (el) { if (inView(el, 1)) show(el); });

  // 2 — scroll reveals.
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    revealEls.forEach(function (el) { if (!el.classList.contains('in')) io.observe(el); });
  } else {
    revealEls.forEach(show);
  }

  // 3 — failsafe. Anything still hidden gets revealed; nothing may stay at 0.
  function sweep() {
    var left = $$('[data-reveal]:not(.in)');
    if (!left.length) return;
    left.forEach(function (el) { if (inView(el, 1.5)) show(el); });
    left = $$('[data-reveal]:not(.in)');
    if (left.length) setTimeout(function () { $$('[data-reveal]:not(.in)').forEach(show); }, 900);
  }
  if (document.readyState === 'complete') { setTimeout(sweep, 60); }
  else { window.addEventListener('load', function () { setTimeout(sweep, 60); }); }

  /* ---------- money ----------------------------------------------------- */
  function money(n) { return '$' + Number(n).toFixed(2); }

  /* ---------- hero product selector ------------------------------------- */
  var heroRoot = $('#hero');
  if (heroRoot && window.VC) {
    var order = ['blender', 'softServe', 'coffeeMaker'];
    var state = { p: 0, c: 0 };
    var tabsEl = $('#heroTabs'), stageEl = $('#heroStage'), swEl = $('#heroSwatches'),
        nameEl = $('#heroName'), lineEl = $('#heroLine'), priceEl = $('#heroPrice'),
        wasEl = $('#heroWas'), ctaEl = $('#heroCta'), tagEl = $('#heroTag'),
        swNameEl = $('#heroSwatchName');
    var imgEls = {};

    function product() { return VC.PRODUCTS[order[state.p]]; }
    function colour() { var p = product(); return p.colorways[state.c]; }

    function buildStage() {
      var p = product();
      stageEl.style.setProperty('--stage', p.tint);
      stageEl.innerHTML = '';
      imgEls = {};
      p.colorways.forEach(function (c, i) {
        var img = document.createElement('img');
        img.className = 'stage-img' + (i === state.c ? ' on' : '');
        img.src = c.img;
        img.alt = p.title + ' — ' + c.name;
        img.decoding = 'async';
        if (i > 0) img.loading = 'lazy';
        stageEl.appendChild(img);
        imgEls[c.key] = img;
      });
      var tag = document.createElement('span');
      tag.className = 'stage-tag';
      tag.textContent = p.stageTag || 'In stock';
      stageEl.appendChild(tag);
      tagEl = tag;
    }

    function buildSwatches() {
      var p = product();
      swEl.innerHTML = '';
      p.colorways.forEach(function (c, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch';
        b.innerHTML = '<span class="sw-dot" style="background:' + c.hex + '"></span>';
        b.setAttribute('aria-label', c.name);
        b.setAttribute('aria-pressed', i === state.c ? 'true' : 'false');
        b.addEventListener('click', function () { state.c = i; paint(); });
        swEl.appendChild(b);
      });
    }

    function paint() {
      var p = product(), c = colour();
      $$('.stage-img', stageEl).forEach(function (img) {
        img.classList.toggle('on', img.getAttribute('src') === c.img);
      });
      $$('.swatch', swEl).forEach(function (s, i) {
        s.setAttribute('aria-pressed', i === state.c ? 'true' : 'false');
      });
      $$('.hero-tab', tabsEl).forEach(function (t, i) {
        t.setAttribute('aria-pressed', i === state.p ? 'true' : 'false');
      });
      // hero copy slots are optional — the approved hero keeps its own h1/lede,
      // so every write is guarded (an unguarded write threw here and aborted
      // the rest of paint(), leaving price/CTA/swatch name stale on switch).
      if (nameEl) nameEl.textContent = p.title;
      if (lineEl) lineEl.textContent = p.intro;
      if (priceEl) priceEl.textContent = money(p.price);
      if (wasEl) {
        if (p.compareAt && p.compareAt > p.price) { wasEl.textContent = money(p.compareAt); wasEl.hidden = false; }
        else { wasEl.hidden = true; }
      }
      if (ctaEl) {
        ctaEl.href = p.page;
        ctaEl.innerHTML = 'Shop the ' + p.short.toLowerCase() +
          ' <svg class="arw" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        ctaEl.setAttribute('aria-label', 'Shop the ' + p.title);
      }
      if (tagEl) tagEl.textContent = p.stageTag || 'In stock';
      if (swNameEl) swNameEl.textContent = c.name;
      history.replaceState(null, '', '#hero');
    }

    function buildTabs() {
      order.forEach(function (id, i) {
        var p = VC.PRODUCTS[id];
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'hero-tab';
        b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
        b.innerHTML = '<span class="ic" style="--i:url(brand/' + p.icon + ')"></span>' +
                      '<span>' + p.short + '</span>';
        b.addEventListener('click', function () { state.p = i; state.c = 0; buildStage(); buildSwatches(); paint(); });
        tabsEl.appendChild(b);
      });
    }

    buildTabs(); buildStage(); buildSwatches(); paint();

    $$('.stage-nav [data-step]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = product();
        state.c = (state.c + parseInt(b.dataset.step, 10) + p.colorways.length) % p.colorways.length;
        paint();
      });
    });
  }

  /* ---------- product page ---------------------------------------------- */
  var pdp = $('#pdp');
  if (pdp && window.VC && window.PDP_INFO) {
    var info = window.PDP_INFO;
    var prod = VC.PRODUCTS[info.product];
    var ci = 0, si = 0, qty = 1;
    var mainImg = $('#galMain'), thumbsEl = $('#galThumbs'),
        swWrap = $('#pdpSwatches'), swName = $('#pdpSwatchName'),
        sizeWrap = $('#pdpSizes'), sizeName = $('#pdpSizeName'),
        qtyVal = $('#qtyVal'), buyBtn = $('#pdpBuy'), barBtn = $('#mbarBuy'),
        barName = $('#mbarName'), barPrice = $('#mbarPrice'), bar = $('#mbar'),
        priceNow = $('#pdpPriceNow'), priceWas = $('#pdpPriceWas'), priceSave = $('#pdpSave');

    function cw() { return prod.colorways[ci]; }
    function size() { return prod.sizes[si].id; }

    function setMain(src, alt, isShot) {
      if (isShot) {
        var shot = document.createElement('img');
        shot.className = 'shot on';
        shot.src = src; shot.alt = alt;
        mainImg.appendChild(shot);
        $$('.shot', mainImg).forEach(function (o) { if (o !== shot) o.classList.remove('on'); });
        setTimeout(function () { $$('.shot', mainImg).forEach(function (o) { if (o !== shot) o.remove(); }); }, 500);
      } else {
        $$('.shot', mainImg).forEach(function (o) { o.remove(); });
        mainImg.style.background = prod.tint;
        var cur = $('#galProduct');
        if (cur && cur.getAttribute('src') !== src) {
          cur.style.opacity = 0;
          var pre = new Image();
          pre.onload = function () { cur.src = src; cur.style.opacity = 1; };
          pre.src = src;
        } else if (cur) { cur.src = src; cur.style.opacity = 1; }
        cur.alt = alt;
      }
    }

    function buildThumbs() {
      var views = [{ src: cw().img, alt: prod.title + ' — ' + cw().name, shot: false }]
        .concat(info.gallery.map(function (g) { return { src: g, alt: prod.title, shot: true }; }));
      thumbsEl.innerHTML = '';
      views.forEach(function (v, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'gal-thumb';
        b.setAttribute('aria-current', i === 0 ? 'true' : 'false');
        b.innerHTML = '<img src="' + v.src + '" alt="" loading="lazy">';
        b.setAttribute('aria-label', v.alt);
        b.addEventListener('click', function () {
          setMain(v.src, v.alt, v.shot);
          $$('.gal-thumb', thumbsEl).forEach(function (t, ti) { t.setAttribute('aria-current', ti === i ? 'true' : 'false'); });
        });
        thumbsEl.appendChild(b);
      });
    }

    function buildSwatches() {
      swWrap.innerHTML = '';
      prod.colorways.forEach(function (c, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'opt-pill';
        b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
        b.innerHTML = '<span class="dot" style="background:' + c.hex + '"></span><span>' + c.name + '</span>';
        b.addEventListener('click', function () {
          ci = i; swName.textContent = c.name;
          $$('.opt-pill', swWrap).forEach(function (p, pi) { p.setAttribute('aria-pressed', pi === i ? 'true' : 'false'); });
          mainImg.style.background = prod.tint;
          setMain(c.img, prod.title + ' — ' + c.name, false);
          buildThumbs();
          updateBar();
        });
        swWrap.appendChild(b);
      });
    }

    if (sizeWrap) {
      $$('.opt-pill', sizeWrap).forEach(function (b, i) {
        b.addEventListener('click', function () {
          si = i;
          $$('.opt-pill', sizeWrap).forEach(function (x, xi) { x.setAttribute('aria-pressed', xi === i ? 'true' : 'false'); });
          if (sizeName) sizeName.textContent = prod.sizes[i].label;
        });
      });
    }

    $('#qtyMinus').addEventListener('click', function () { qty = Math.max(1, qty - 1); qtyVal.textContent = qty; });
    $('#qtyPlus').addEventListener('click', function () { qty = Math.min(9, qty + 1); qtyVal.textContent = qty; });

    function add() {
      if (VC.addToCart(cw().key, size(), qty)) {
        if (buyBtn) buyBtn.textContent = 'Added to bag';
        setTimeout(function () { if (buyBtn) buyBtn.textContent = info.cta || 'Add to bag'; }, 1800);
      }
    }
    if (buyBtn) buyBtn.addEventListener('click', add);
    if (barBtn) barBtn.addEventListener('click', add);

    function updateBar() {
      if (barName) barName.textContent = prod.title + ' — ' + cw().name;
      if (barPrice) barPrice.textContent = money(prod.price);
    }

    if (priceNow) {
      priceNow.textContent = money(prod.price);
      if (prod.compareAt && prod.compareAt > prod.price) {
        if (priceWas) { priceWas.textContent = money(prod.compareAt); priceWas.hidden = false; }
        if (priceSave) {
          priceSave.textContent = 'Save ' + money(prod.compareAt - prod.price);
          priceSave.hidden = false;
        }
      }
    }

    mainImg.style.background = prod.tint;
    buildSwatches(); buildThumbs();
    setMain(cw().img, prod.title + ' — ' + cw().name, false);
    if (swName) swName.textContent = cw().name;
    if (sizeName) sizeName.textContent = prod.sizes[0].label;
    updateBar();

    if (bar && buyBtn && 'IntersectionObserver' in window) {
      var bio = new IntersectionObserver(function (es) {
        es.forEach(function (e) { bar.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0); });
      }, { threshold: 0 });
      bio.observe(buyBtn);
    }
  }

  /* ---------- UGC: play only in view ------------------------------------ */
  var vids = $$('.ugc-card video');
  if (vids.length && 'IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          if (!reduce) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        } else { v.pause(); }
      });
    }, { threshold: 0.3 });
    vids.forEach(function (v) { vio.observe(v); });
  }

  /* ---------- year ------------------------------------------------------ */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
