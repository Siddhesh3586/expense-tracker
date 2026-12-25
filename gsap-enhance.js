/* UNIQUE ANIMATION: Khata Notebook — entries written into the ledger,
   sliding in from the red margin line, left to right, row by row.
   Safe: no-op without GSAP / reduced-motion, never hides content in CSS,
   transform/opacity only, idempotent. */
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  if (window.__uniqueAnimDone) return;
  window.__uniqueAnimDone = true;

  var gsap = window.gsap;
  if (!gsap) return; // CDN failed: page stays exactly as it was.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var hasST = typeof window.ScrollTrigger !== "undefined";
  if (hasST) gsap.registerPlugin(window.ScrollTrigger);

  /* Ledger personality: pure x-offset rows, no bounce, no rotation —
     a hand writing each line in from the margin. */
  var CFG = { x: -34, dur: 0.55, stagger: 0.08, ease: "power2.out" };

  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function slideIn(els, delay) {
    gsap.from(els, {
      x: CFG.x, autoAlpha: 0, duration: CFG.dur, stagger: CFG.stagger,
      ease: CFG.ease, delay: delay || 0,
      clearProps: "transform,opacity,visibility"
    });
  }

  function run() {
    /* Cover strip slides in like the book being opened. */
    var header = document.querySelector(".topbar");
    if (header && visible(header)) slideIn([header], 0);

    /* Balance cover: label, total, then the three hand-totalled sums. */
    var cover = document.querySelector(".balance-card");
    if (cover) {
      var bits = [].slice.call(
        cover.querySelectorAll(".label, h1, .balance-row > div")
      ).filter(visible);
      if (bits.length) slideIn(bits, 0.1);
    }

    /* Ledger pages slide in from the margin as they enter view. */
    var pages = [].slice.call(document.querySelectorAll(".card, footer"))
      .filter(function (el) {
        return visible(el) && !el.closest("[hidden], .modal, dialog");
      });
    if (hasST && pages.length) {
      gsap.set(pages, { x: CFG.x, autoAlpha: 0 });
      window.ScrollTrigger.batch(pages, {
        start: "top 94%",
        once: true,
        onEnter: function (batch) {
          gsap.to(batch, {
            x: 0, autoAlpha: 1, duration: CFG.dur, stagger: CFG.stagger,
            ease: CFG.ease, overwrite: true,
            clearProps: "transform,opacity,visibility"
          });
        }
      });
      /* Safety net: nothing may stay invisible. */
      setTimeout(function () {
        pages.forEach(function (el) {
          if (gsap.getProperty(el, "opacity") === 0) {
            gsap.set(el, { clearProps: "transform,opacity,visibility" });
          }
        });
      }, 3500);
    } else if (pages.length) {
      slideIn(pages, 0.2);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
