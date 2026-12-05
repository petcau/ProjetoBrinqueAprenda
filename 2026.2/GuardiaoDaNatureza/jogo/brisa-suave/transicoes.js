"use strict";
(() => {
  const base = new URL("../trilhas-vivas/", document.currentScript.src),
    cover = 650,
    reveal = 850,
    key = "guardiao.passagem.v2";
  let el,
    busy = false,
    arriving = false,
    count = 0,
    epoch = 0,
    queued = null,
    arrival = Promise.resolve();
  const reduced = () =>
    BrisaArte.reduced() || Raizes.prefs().screenTransitions === false;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  // ---- Portal da floresta: círculo de mata que fecha a partir do toque, com folhas em espiral ----
  const TIPS = [
    "Cada cuidado fortalece a Árvore Guardiã.",
    "Segure o botão de água perto das chamas.",
    "Converse com os moradores antes de começar.",
  ];
  const CSS = `#gn{position:fixed;inset:0;z-index:2147483000;pointer-events:none;visibility:hidden;overflow:hidden;contain:strict;--ox:50%;--oy:50%}
#gn.is-covering,#gn.is-leaving{visibility:visible;pointer-events:auto}
#gn.grove-arriving,#gn.grove-arriving *{transition:none!important}
#gn .gn-disc{position:absolute;left:var(--ox);top:var(--oy);width:300vmax;height:300vmax;margin:-150vmax 0 0 -150vmax;border-radius:50%;transform:scale(0);transition:transform .65s cubic-bezier(.7,0,.2,1);background:radial-gradient(circle closest-side,#1b4630 0 87%,#3d7f45 90%,#f4d675 93%,#fff2b8 94.6%,#f4d67555 97%,transparent 100%)}
#gn.grove-closed .gn-disc{transform:scale(1)}
#gn.is-leaving .gn-disc{transform:scale(0);transition:transform .85s cubic-bezier(.5,0,.2,1)}
#gn .gn-glow{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#3f8a4c99,transparent 62%);opacity:0;transition:opacity .4s .2s}
#gn.grove-closed .gn-glow{opacity:1}#gn.is-leaving .gn-glow{opacity:0;transition-delay:0s}
#gn .gn-leaf{position:absolute;left:var(--ox);top:var(--oy);width:calc(var(--s)*1vmax);margin:calc(var(--s)*-.5vmax) 0 0 calc(var(--s)*-.5vmax);opacity:0;transform:translate3d(0,0,0) rotate(0) scale(.2);transition:transform .72s cubic-bezier(.2,.75,.2,1) var(--t),opacity .3s var(--t);filter:drop-shadow(0 .4vmax .6vmax #0007)}
#gn.grove-closed .gn-leaf{opacity:1;transform:translate3d(var(--dx),var(--dy),0) rotate(var(--r)) scale(1)}
#gn.is-leaving .gn-leaf{opacity:0;transform:translate3d(calc(var(--dx)*1.7),calc(var(--dy)*1.7),0) rotate(calc(var(--r)*1.8)) scale(1.15);transition:transform .8s cubic-bezier(.3,0,.5,1),opacity .5s .1s}
#gn .gn-shine{position:absolute;inset:-10%;background:linear-gradient(105deg,transparent 40%,#fff6c455 50%,transparent 60%);transform:translateX(-110%)}
#gn.is-leaving .gn-shine{transform:translateX(110%);transition:transform .85s .05s ease-in-out}
#gn .gn-core{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.6vmin;color:#fff2cb;font:400 clamp(20px,3.4vmin,32px) Lilita,system-ui,sans-serif;text-shadow:0 2px 0 #12291f;opacity:0;transform:translateY(12px) scale(.94);transition:opacity .3s .3s,transform .4s .3s cubic-bezier(.2,.9,.3,1.2)}
#gn.grove-closed .gn-core{opacity:1;transform:none}
#gn.is-leaving .gn-core{opacity:0;transform:scale(1.06);transition:opacity .25s,transform .25s}
#gn .gn-ring{width:clamp(64px,13vmin,110px);height:auto;overflow:visible}
#gn .gn-ring .ring{fill:none;stroke:#ffe08a;stroke-width:5;stroke-linecap:round;stroke-dasharray:70 190;transform-origin:50px 50px;animation:gn-spin 1.1s linear infinite}
#gn .gn-ring .track{fill:none;stroke:#ffffff26;stroke-width:5}
#gn .gn-tip{font:600 clamp(13px,2.2vmin,18px) system-ui,sans-serif;opacity:.85;max-width:70vw;text-align:center;text-shadow:none}
#gn:is(.is-covering,.is-leaving) :is(.gn-disc,.gn-leaf){will-change:transform,opacity}
#gn .gn-ring .ring{animation-play-state:paused}
#gn:is(.is-covering,.is-leaving) .gn-ring .ring{animation-play-state:running}
@keyframes gn-spin{to{transform:rotate(360deg)}}
body[data-transition=fechando] dialog[open]{opacity:0!important}
body[data-transition=abrindo] dialog[open]{animation:gn-dlg .5s .45s both}
@keyframes gn-dlg{from{opacity:0}}`;
  let tipIndex = 0;
  function ensure() {
    if (el) return;
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.append(style);
    el = document.createElement("div");
    el.id = "gn";
    el.setAttribute("aria-hidden", "true");
    const leaves = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + (i % 2 ? 0.25 : -0.1),
        d = 26 + ((i * 29) % 30),
        s = 6 + ((i * 7) % 5);
      return `<img class="gn-leaf" src="${new URL("../../assets/jogo/trilhas-vivas/folha-" + (i % 3) + ".webp", base)}" alt="" style="--dx:${(Math.cos(a) * d).toFixed(1)}vw;--dy:${(Math.sin(a) * d * 0.9).toFixed(1)}vh;--r:${(i * 83) % 360}deg;--s:${s};--t:${((i % 8) * 0.04).toFixed(2)}s">`;
    }).join("");
    el.innerHTML =
      '<div class="gn-disc"></div><div class="gn-glow"></div>' +
      leaves +
      '<div class="gn-shine"></div><div class="gn-core"><svg class="gn-ring" viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="40"/><circle class="ring" cx="50" cy="50" r="40"/><path d="M68 30C46 30 32 42 32 62c0 2 0 3 .3 3C46 64 68 52 68 30z" fill="#9bd86a"/><path d="M36 62C46 52 56 44 64 34" stroke="#1b4630" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>' +
      '<span>Preparando a trilha</span><span class="gn-tip"></span></div>';
    document.body.append(el);
  }
  // A transição nasce de onde o jogador tocou; sem toque recente (teclado), do centro.
  let pointer = null;
  addEventListener(
    "pointerdown",
    (e) => (pointer = { x: e.clientX, y: e.clientY, t: performance.now() }),
    true,
  );
  addEventListener(
    "keydown",
    () => {
      pointer = null;
    },
    true,
  );
  function placeOrigin() {
    const fresh = pointer && performance.now() - pointer.t < 1500;
    el.style.setProperty("--ox", fresh ? pointer.x + "px" : "50%");
    el.style.setProperty("--oy", fresh ? pointer.y + "px" : "50%");
    const tip = el.querySelector(".gn-tip");
    if (tip) tip.textContent = TIPS[tipIndex++ % TIPS.length];
  }
  // Guarda origem e dica para a página seguinte continuar exatamente a mesma cena.
  const portalState = () => ({
    ox: el.style.getPropertyValue("--ox"),
    oy: el.style.getPropertyValue("--oy"),
    tip: el.querySelector(".gn-tip")?.textContent || "",
  });
  function restorePortal(h) {
    if (!h?.ox) return;
    el.style.setProperty("--ox", h.ox);
    el.style.setProperty("--oy", h.oy);
    const tip = el.querySelector(".gn-tip");
    if (tip) tip.textContent = h.tip || "";
  }
  async function limited(promise, ms = 8000) {
    let timer;
    try {
      await Promise.race([
        Promise.resolve(promise).catch(() => {}),
        new Promise((r) => {
          timer = setTimeout(r, ms);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
  async function viewReady() {
    if (location.hash === "#mapa") await limited(window.BosqueMapa?.ready?.());
  }
  async function open(ticket) {
    if (ticket !== epoch) return;
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    if (ticket !== epoch) return;
    document.body.dataset.transition = "abrindo";
    el.classList.remove("grove-arriving", "grove-closed", "grove-waiting");
    el.classList.add("is-leaving");
    await delay(reveal);
    if (ticket !== epoch) return;
    el.className = "";
    busy = arriving = false;
    document.body.dataset.transition = "pronta";
  }
  async function run(change, options = {}) {
    if (busy) {
      if (arriving) {
        queued = { change, options };
        await arrival;
        const next = queued;
        queued = null;
        if (next) return run(next.change, next.options);
      }
      return false;
    }
    if (reduced()) {
      change?.();
      return true;
    }
    ensure();
    placeOrigin();
    busy = true;
    count++;
    const ticket = ++epoch;
    document.body.dataset.transition = "fechando";
    el.className = "is-covering";
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    el.classList.add("grove-closed");
    await delay(cover);
    if (ticket !== epoch) return false;
    if (options.navigation) {
      try {
        sessionStorage.setItem(
          key,
          JSON.stringify({
            url: options.navigation,
            at: Date.now(),
            ...portalState(),
          }),
        );
      } catch {}
      el.classList.add("grove-waiting");
      change?.();
      // A página de saída permanece coberta. A chegada é aberta pelo documento novo.
      return true;
    }
    try {
      await change?.();
      await delay(0);
      await viewReady();
    } finally {
      await open(ticket);
    }
    return true;
  }
  window.VivaTransicao = {
    run,
    flash: () => run(),
    state: () => ({
      busy,
      count,
      cover,
      reveal,
      duration: cover + reveal,
      arriving,
      renderer: "brisa-suave",
    }),
  };
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      epoch++;
      busy = arriving = false;
      queued = null;
      if (el) el.className = "";
      document.body.dataset.transition = "pronta";
    }
  });
  document.addEventListener("DOMContentLoaded", () => {
    ensure();
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (
        !a ||
        e.defaultPrevented ||
        e.button > 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        a.target ||
        a.hasAttribute("download")
      )
        return;
      const u = new URL(a.href);
      if (
        u.origin !== location.origin ||
        a.getAttribute("aria-disabled") === "true"
      )
        return;
      const same =
        u.pathname === location.pathname && u.search === location.search;
      if (same && u.hash === location.hash) return;
      e.preventDefault();
      if (!same) {
        document.dispatchEvent(new CustomEvent("guardiao:neutralizar"));
        a.closest("dialog[open]")?.close();
      }
      run(
        () => (same ? (location.hash = u.hash) : location.assign(u.href)),
        same ? {} : { navigation: u.href },
      );
    });
    let handoff;
    try {
      handoff = JSON.parse(sessionStorage.getItem(key) || "null");
      sessionStorage.removeItem(key);
    } catch {}
    const destination = handoff?.url ? new URL(handoff.url) : null;
    const handed =
      destination &&
      Date.now() - handoff.at < 30000 &&
      destination.pathname === location.pathname &&
      destination.search === location.search;
    if (reduced() || !handed) {
      document.body.dataset.transition = "pronta";
      return;
    }
    busy = arriving = true;
    const ticket = ++epoch;
    document.body.dataset.transition = "fechando";
    restorePortal(handoff);
    el.className = "is-covering grove-closed grove-arriving grove-waiting";
    arrival = (async () => {
      if (
        document.body.dataset.gameReady !== "true" &&
        document.body.dataset.uiReady !== "true" &&
        !document.body.dataset.loadingState
      )
        await limited(
          new Promise((resolve) => {
            const observer = new MutationObserver(() => {
              if (
                document.body.dataset.gameReady === "true" ||
                document.body.dataset.uiReady === "true" ||
                document.querySelector("#loading a") ||
                document.body.dataset.loadingState === "loading" ||
                document.body.dataset.loadingState === "error"
              ) {
                observer.disconnect();
                resolve();
              }
            });
            observer.observe(document.body, {
              attributes: true,
              attributeFilter: [
                "data-game-ready",
                "data-ui-ready",
                "data-loading-state",
              ],
              childList: true,
              subtree: true,
            });
            setTimeout(() => {
              observer.disconnect();
              resolve();
            }, 8000);
          }),
        );
      await viewReady();
      await open(ticket);
    })();
  });
})();
