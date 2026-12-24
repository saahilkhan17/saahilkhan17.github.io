/* Redesign interactions: magnetic 3D portrait, tilt cards, sticky-stack scaling,
   scroll-driven marquee feel, character-reveal about, reveal-on-scroll. */
(function () {
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("year").textContent = new Date().getFullYear();

  /* ---------- Light / dark mode toggle ---------- */
  var themeBtn = document.getElementById("themeToggle");
  function syncThemeBtn() {
    var light = document.body.classList.contains("light");
    if (themeBtn) {
      themeBtn.innerHTML = '<i class="fas ' + (light ? "fa-moon" : "fa-sun") + '"></i>';
      themeBtn.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
    }
  }
  syncThemeBtn();
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var light = document.body.classList.toggle("light");
      try { localStorage.setItem("theme", light ? "light" : "dark"); } catch (e) {}
      history.replaceState(null, "", location.pathname + (light ? "?theme=light" : ""));
      syncThemeBtn();
    });
  }

  /* ---------- Marquee content (two rows, duplicated for seamless loop) ---------- */
  var row1 = ["FastAPI", "PostgreSQL", "LangGraph", "AI Agents", "REST APIs", "Pytest"];
  var row2 = ["Docker", "Redis", "SQLAlchemy", "JWT · OAuth 2.0", "CI/CD", "Log Analysis"];
  function fill(id, words) {
    var el = document.getElementById(id);
    if (!el) return;
    var html = "";
    for (var r = 0; r < 4; r++)
      words.forEach(function (w, i) {
        html += '<span class="mq-item' + (i % 2 ? " solid" : "") + '">' + w + "</span>";
      });
    el.innerHTML = html;
  }
  fill("mq1", row1);
  fill("mq2", row2);

  /* ---------- Magnetic 3D portrait ---------- */
  var stage = document.getElementById("stage");
  var magnet = document.getElementById("magnet");
  var chips = magnet ? magnet.querySelectorAll(".chip") : [];
  if (stage && magnet && !reduced && window.matchMedia("(pointer: fine)").matches) {
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
    function loop() {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      magnet.style.transform = "rotateY(" + cx.toFixed(2) + "deg) rotateX(" + (-cy).toFixed(2) + "deg)";
      chips.forEach(function (c) {
        var d = parseFloat(c.getAttribute("data-depth") || 60);
        c.style.translate = (cx * d / 14).toFixed(1) + "px " + (-cy * d / 14).toFixed(1) + "px";
      });
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) raf = requestAnimationFrame(loop);
      else raf = null;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }
    stage.addEventListener("mousemove", function (e) {
      var r = stage.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 22;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 22;
      kick();
    });
    stage.addEventListener("mouseleave", function () { tx = 0; ty = 0; kick(); });
  }

  /* ---------- 3D tilt on "more work" cards ---------- */
  if (!reduced && window.matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll(".tilt").forEach(function (card) {
      card.addEventListener("mousemove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = "perspective(800px) rotateY(" + (px * 7).toFixed(2) + "deg) rotateX(" + (-py * 7).toFixed(2) + "deg) translateY(-2px)";
      });
      card.addEventListener("mouseleave", function () { card.style.transform = ""; });
    });
  }

  /* ---------- Sticky-stack scaling: earlier cards shrink as next arrives ---------- */
  var slots = Array.prototype.slice.call(document.querySelectorAll(".pcard-slot"));
  var cards = slots.map(function (s) { return s.querySelector(".pcard"); }).filter(Boolean);
  if (cards.length && !reduced) {
    function scaleCards() {
      var vh = window.innerHeight;
      cards.forEach(function (card, i) {
        var slot = slots[i];
        var r = slot.getBoundingClientRect();
        /* progress: 0 when slot top hits bottom of screen -> 1 when slot top reaches sticky point */
        var start = vh * 0.9, end = 140 + i * 14;
        var p = (start - r.top) / Math.max(1, start - end);
        p = Math.max(0, Math.min(1, p));
        var target = 1 - Math.max(0, cards.length - 1 - i) * 0.035;
        var cur = cards[i] === card ? 1 - (1 - target) * p : 1;
        /* only scale cards that have been passed by the next slot */
        var nextTop = i + 1 < slots.length ? slots[i + 1].getBoundingClientRect().top : vh;
        var np = Math.max(0, Math.min(1, (vh * 0.85 - nextTop) / (vh * 0.85 - (140 + (i + 1) * 14))));
        card.style.transform = "scale(" + (1 - (1 - target) * np).toFixed(4) + ")";
        void cur;
      });
    }
    var ticking = false;
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(function () { scaleCards(); ticking = false; }); }
    }, { passive: true });
    scaleCards();
  }

  /* ---------- About: character-by-character scroll reveal ---------- */
  var aboutP = document.getElementById("aboutText");
  if (aboutP) {
    var text = aboutP.textContent;
    function esc(c) { return c.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    aboutP.innerHTML = text.split(" ").map(function (word) {
      var chars = word.split("").map(function (c) { return '<span class="ch">' + esc(c) + "</span>"; }).join("");
      return '<span class="w">' + chars + "</span>";
    }).join(" ");
    var chars = aboutP.querySelectorAll(".ch");
    if (reduced) {
      chars.forEach(function (c) { c.classList.add("lit"); });
    } else {
      var ticking2 = false;
      function reveal() {
        var r = aboutP.getBoundingClientRect();
        var vh = window.innerHeight;
        var p = (vh * 0.85 - r.top) / (r.height + vh * 0.35);
        p = Math.max(0, Math.min(1, p));
        var lit = Math.floor(p * chars.length);
        chars.forEach(function (c, i) { c.classList.toggle("lit", i < lit); });
      }
      window.addEventListener("scroll", function () {
        if (!ticking2) { ticking2 = true; requestAnimationFrame(function () { reveal(); ticking2 = false; }); }
      }, { passive: true });
      reveal();
    }
  }

  /* ---------- Reveal on scroll ---------- */
  var rvEls = document.querySelectorAll(".rv");
  if (reduced || !("IntersectionObserver" in window)) {
    rvEls.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    rvEls.forEach(function (el) { io.observe(el); });
  }
})();
