/* ==========================================================================
   SONIC-ZK Interactive 4-Layer Architecture SVG Diagram & Reference Switcher
   ========================================================================== */

window.SonicZK = window.SonicZK || {};

(function () {
  "use strict";

  let selectedId = "wearable";

  function renderInspector(layerId) {
    const layers = window.SonicZK.DATA.ARCHITECTURE_LAYERS;
    const layer = layers.find(function (l) { return l.id === layerId; }) || layers[0];
    selectedId = layer.id;

    const inspector = document.getElementById("arch-inspector-body");
    if (inspector) {
      const specsHtml = layer.specs.map(function (s) {
        return '<li class="spec-item"><span class="spec-key">' + s.k + '</span><span class="spec-val">' + s.v + '</span></li>';
      }).join("");
      inspector.innerHTML =
        '<div class="badge badge-plum" style="margin-bottom:0.55rem">' + layer.num + ' · ' + layer.badge + '</div>' +
        '<h3 class="card-title" style="margin-bottom:0.45rem;font-size:1.1rem">' + layer.title + '</h3>' +
        '<p style="margin:0;font-size:0.86rem;color:var(--text-secondary);line-height:1.55">' + layer.summary + '</p>' +
        '<ul class="spec-list">' + specsHtml + '</ul>';
    }

    document.querySelectorAll(".arch-node").forEach(function (node) {
      node.classList.toggle("is-selected", node.getAttribute("data-layer") === selectedId);
    });

    document.querySelectorAll(".layer-card").forEach(function (card) {
      card.classList.toggle("is-selected", card.getAttribute("data-layer") === selectedId);
    });
  }

  function buildLayerCards() {
    const container = document.getElementById("arch-layer-cards");
    if (!container) return;
    const layers = window.SonicZK.DATA.ARCHITECTURE_LAYERS;
    container.innerHTML = layers.map(function (layer) {
      return (
        '<button type="button" class="layer-card' + (layer.id === selectedId ? ' is-selected' : '') + '" data-layer="' + layer.id + '">' +
          '<span class="layer-num">' + layer.num + '</span>' +
          '<span class="layer-name">' + layer.title + '</span>' +
          '<span class="layer-desc">' + layer.summary.slice(0, 118) + '…</span>' +
        '</button>'
      );
    }).join("");

    container.querySelectorAll(".layer-card").forEach(function (btn) {
      btn.addEventListener("click", function () {
        renderInspector(btn.getAttribute("data-layer"));
      });
    });
  }

  const ArchitectureView = {
    init: function () {
      document.querySelectorAll(".arch-node").forEach(function (node) {
        node.addEventListener("click", function () {
          renderInspector(node.getAttribute("data-layer"));
        });
        node.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            renderInspector(node.getAttribute("data-layer"));
          }
        });
      });

      document.querySelectorAll("[data-arch-view]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const target = btn.getAttribute("data-arch-view");
          document.querySelectorAll("[data-arch-view]").forEach(function (b) {
            b.setAttribute("aria-pressed", String(b.getAttribute("data-arch-view") === target));
          });
          document.querySelectorAll(".arch-view-pane").forEach(function (pane) {
            pane.classList.toggle("is-active", pane.getAttribute("data-pane") === target);
          });
        });
      });

      buildLayerCards();
      renderInspector(selectedId);
    }
  };

  window.SonicZK.ArchitectureView = ArchitectureView;
})();
