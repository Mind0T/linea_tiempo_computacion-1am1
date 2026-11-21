/* ============================================================
   hub.js — capa de identidad del hub sobre la línea de tiempo.
   Post-procesa la sección de cierre ("respuesta a la pregunta guía"):
     · envuelve la tesis y la conclusión en secciones plegables <details>
     · convierte los puntos 01–05 en un carrusel animado con controles
       y autoavance cada 5 minutos (se pausa al interactuar o si la
       pestaña no está visible; respeta prefers-reduced-motion).
   No recrea nodos: reubica los <li> existentes para conservar los
   listeners de "Ver el hito" que ya enlazó main.js.
   ============================================================ */
(function () {
  "use strict";
  var AUTOPLAY = 5 * 60 * 1000;   // 5 minutos entre diapositivas
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Espera a que main.js (que carga el JSON de forma asíncrona) pinte el cierre.
  var intentos = 0;
  (function esperar() {
    var ol = document.getElementById("cierre-evidencias");
    var listo = ol && ol.querySelectorAll("li.evidencia").length > 0;
    if (listo) { montar(ol); return; }
    if (intentos++ < 120) setTimeout(esperar, 100);   // ~12 s máximo
  })();

  function plegar(nodo, titulo, abierto) {
    if (!nodo || nodo.dataset.cfold) return;
    nodo.dataset.cfold = "1";
    var det = document.createElement("details");
    det.className = "cfold";
    if (abierto) det.open = true;
    var sum = document.createElement("summary");
    sum.className = "cfold__sum";
    sum.innerHTML = '<span>' + titulo + '</span>' +
      '<svg class="cfold__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    nodo.parentNode.insertBefore(det, nodo);
    det.appendChild(sum);
    det.appendChild(nodo);
  }

  function montar(ol) {
    /* ---- 1. secciones plegables (tesis y conclusión) ---- */
    plegar(document.getElementById("cierre-tesis"), "La tesis", true);
    plegar(document.getElementById("cierre-conclusion"), "La conclusión", false);

    /* ---- 2. carrusel de evidencias 01–05 ---- */
    if (ol.dataset.cz) return;
    ol.dataset.cz = "1";
    var slides = Array.prototype.slice.call(ol.querySelectorAll("li.evidencia"));
    var n = slides.length;
    if (!n) return;

    // estructura del carrusel alrededor del <ol> existente
    var wrap = document.createElement("div");
    wrap.className = "cz";
    ol.parentNode.insertBefore(wrap, ol);

    var head = document.createElement("div");
    head.className = "cz__head";
    head.innerHTML =
      '<p class="cz__kicker mono">Evidencias del recorrido</p>' +
      '<div class="cz__ctrls">' +
        '<button type="button" class="cz__nav" data-dir="-1" aria-label="Anterior">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button>' +
        '<span class="cz__count mono" aria-live="polite">01 / 0' + n + '</span>' +
        '<button type="button" class="cz__nav" data-dir="1" aria-label="Siguiente">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>' +
      '</div>';
    wrap.appendChild(head);

    var vp = document.createElement("div");
    vp.className = "cz__vp";
    wrap.appendChild(vp);
    vp.appendChild(ol);            // el <ol id="cierre-evidencias"> se vuelve la pista
    ol.classList.add("cz__track");

    var dots = document.createElement("div");
    dots.className = "cz__dots";
    for (var i = 0; i < n; i++) {
      var d = document.createElement("button");
      d.type = "button"; d.className = "cz__dot";
      d.setAttribute("aria-label", "Ir al punto " + (i + 1));
      d.dataset.i = i;
      dots.appendChild(d);
    }
    wrap.appendChild(dots);

    var bar = document.createElement("div");
    bar.className = "cz__bar"; bar.innerHTML = '<i></i>';
    wrap.appendChild(bar);
    var fill = bar.querySelector("i");

    var cur = 0, timer = null;
    var dotEls = Array.prototype.slice.call(dots.children);
    var countEl = head.querySelector(".cz__count");

    function dos(k) { return (k < 9 ? "0" : "") + (k + 1); }
    function pintar() {
      ol.style.transform = "translateX(" + (-cur * 100) + "%)";
      slides.forEach(function (s, k) {
        s.setAttribute("aria-hidden", String(k !== cur));
        s.classList.toggle("is-cur", k === cur);
      });
      dotEls.forEach(function (d, k) { d.setAttribute("aria-current", String(k === cur)); });
      countEl.textContent = dos(cur) + " / " + dos(n - 1);
    }
    function ir(k, manual) {
      cur = (k + n) % n;
      pintar();
      if (manual) reiniciar();
    }

    function animarBarra() {
      if (!fill) return;
      fill.style.transition = "none";
      fill.style.width = "0%";
      // reflow para reiniciar la animación
      void fill.offsetWidth;
      if (still) { fill.style.width = "100%"; return; }
      fill.style.transition = "width " + AUTOPLAY + "ms linear";
      fill.style.width = "100%";
    }
    function reiniciar() {
      if (timer) clearTimeout(timer);
      animarBarra();
      if (still) return;                 // sin autoavance con reduce-motion
      timer = setTimeout(function () { ir(cur + 1); reiniciar(); }, AUTOPLAY);
    }
    function pausar() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (fill) {
        var w = getComputedStyle(fill).width;
        fill.style.transition = "none"; fill.style.width = w;
      }
    }

    // controles
    head.querySelectorAll(".cz__nav").forEach(function (b) {
      b.addEventListener("click", function () { ir(cur + (+b.dataset.dir), true); });
    });
    dotEls.forEach(function (d) {
      d.addEventListener("click", function () { ir(+d.dataset.i, true); });
    });
    // teclado dentro del carrusel
    wrap.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); ir(cur - 1, true); }
      else if (e.key === "ArrowRight") { e.preventDefault(); ir(cur + 1, true); }
    });
    // pausa al interactuar / cuando la pestaña no está visible
    wrap.addEventListener("mouseenter", pausar);
    wrap.addEventListener("mouseleave", reiniciar);
    wrap.addEventListener("focusin", pausar);
    wrap.addEventListener("focusout", reiniciar);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) pausar(); else reiniciar();
    });

    pintar();
    reiniciar();
  }
})();
