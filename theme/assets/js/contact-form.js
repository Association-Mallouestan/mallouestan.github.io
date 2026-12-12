/**
 * ============================================================================
 * CONFIGURATION DU GRAPHE ONTOLOGIQUE — FORMULAIRE DE CONTACT (LE MALLOUESTAN)
 * Modifiez librement les nœuds, les liens et les textes ci-dessous.
 * ============================================================================
 */
const CONTACT_ONTOLOGY_CONFIG = {
  colors: {
    ink: "#1d2922",
    charcoal: "#464a43",
    paper: "#f5f4ef",
    surface: "#fffefa",
    muted: "#737a71",
    line: "#dedfd6",
    moss: "#4a6b53",
    olive: "#53663e",
    accent: "#d7ed75",
    accentDeep: "#b6d84e",
    plum: "#8e3b63",
    ochre: "#c87d55",
    edge: "rgba(29, 41, 34, 0.18)",
    edgeActive: "rgba(142, 59, 99, 0.65)",
    edgeMoss: "rgba(74, 107, 83, 0.62)",
  },

  messages: {
    defaultInspector: "Remplissez les champs ou survolez les nœuds pour ancrer le message",
    hubInspector: "Message · En attente d'ancrage matériel dans la maisonnée",
    hubAnchoredInspector: "Message · Conditions matérielles réunies, prêt à rejoindre le collectif",
    nodeHoverFormat: (node) => `${node.label} — ${node.note}`,
    nodeClickFormat: (node) => `${node.label} : « ${node.note} »`,
    toastDurationMs: 4800,
    invalidSubmitToast:
      "Conditions matérielles incomplètes : un message sans nom, canal ni parole reste hors-sol.",
    anchoredToast:
      "Intrication réussie : le message est relié à la maisonnée.",
    fieldAnchoredToasts: {
      name: "Identité matérielle ancrée : vous n'êtes plus un individu atomisé.",
      email: "Canal de réciprocité établi : la réponse pourra circuler.",
      message: "Parole située formulée : prête pour la délibération collective.",
    },
    validationErrors: {
      name: "Indiquez un nom ou prénom pour sortir de l'anonymat hors-sol.",
      email: "Renseignez une adresse email valide pour permettre l'échange.",
      message: "Écrivez quelques mots afin que le message ait une consistance matérielle.",
    },
  },

  // Hub du message visiteur (côté gauche, isolé tant que les 3 champs ne sont pas valides)
  messageHub: {
    id: "visitor_message",
    label: "Message",
    sublabelIdle: "hors-sol",
    sublabelReady: "ancré",
    captionIdle: "En attente de matérialité",
    captionReady: "Relié à la maisonnée",
    nx: 0.21,
    ny: 0.48,
    compactNx: 0.23,
    compactNy: 0.30,
    r: 31,
    bubbleR: 86,
  },

  // Les 3 nœuds-ponts correspondant aux 3 champs du formulaire
  fieldBridges: [
    {
      fieldName: "name",
      id: "bridge_name",
      defaultLabel: "Qui ?",
      targetNodeId: "humain",
      sentient: true,
      angle: -1.15,
      distRatio: 0.86,
      r: 21,
      note: "Identité incarnée de la personne qui écrit",
    },
    {
      fieldName: "email",
      id: "bridge_email",
      defaultLabel: "Canal",
      targetNodeId: "maison",
      sentient: false,
      angle: 0.0,
      distRatio: 0.90,
      r: 21,
      note: "Lien concret de correspondance et de réciprocité",
    },
    {
      fieldName: "message",
      id: "bridge_message",
      defaultLabel: "Parole",
      targetNodeId: "four",
      sentient: false,
      angle: 1.15,
      distRatio: 0.86,
      r: 21,
      note: "Contenu partagé soumis à la discussion collective",
    },
  ],

  // Nœuds existants du collectif et du milieu vivant (côté droit)
  existingNodes: [
    { id: "maison",   label: "Maisonnée",     nx: 0.56, ny: 0.44, r: 29, sentient: false, note: "Lieu de vie, d'accueil et de soin partagé" },
    { id: "humain",   label: "Humain·e",      nx: 0.52, ny: 0.21, r: 25, sentient: true,  note: "Membres du collectif et voisin·es" },
    { id: "four",     label: "Four banal",    nx: 0.54, ny: 0.72, r: 24, sentient: false, note: "Espace de rencontre et de faire ensemble" },
    { id: "ruisseau", label: "Ruisseau",      nx: 0.78, ny: 0.25, r: 24, sentient: false, note: "Hydrologie et communs du territoire" },
    { id: "sol",      label: "Sol",           nx: 0.86, ny: 0.48, r: 25, sentient: false, note: "Socle vivant de la subsistance" },
    { id: "chouette", label: "Chouette",      nx: 0.76, ny: 0.75, r: 24, sentient: true,  note: "Voisinage non-humain du bocage" },
    { id: "mycelium", label: "Mycélium",      nx: 0.91, ny: 0.22, r: 22, sentient: false, note: "Réseau souterrain d'entraide" },
  ],

  // Liens permanents du graphe du Mallouestan
  edges: [
    ["maison", "humain"],
    ["maison", "four"],
    ["maison", "ruisseau"],
    ["maison", "sol"],
    ["maison", "chouette"],
    ["humain", "ruisseau"],
    ["ruisseau", "mycelium"],
    ["ruisseau", "sol"],
    ["sol", "mycelium"],
    ["sol", "chouette"],
    ["four", "chouette"],
  ],

  // Nœuds périphériques en pointillés (fenêtrage ouvert)
  peripheralHints: [
    { fromId: "mycelium", dx: 36, dy: -22, r: 13 },
    { fromId: "sol",      dx: 42, dy: 24,  r: 14 },
    { fromId: "chouette", dx: 34, dy: 34,  r: 13 },
    { fromId: "humain",   dx: 28, dy: -34, r: 13 },
  ],

  animation: {
    sapParticleCount: 22,
    submitCeremonyDurationMs: 1250,
  },
};

/**
 * ============================================================================
 * INITIALISATION PAR INSTANCE DE COMPOSANT BENCHPRESS
 * ============================================================================
 */
function initContactOntology(sectionEl) {
  if (!sectionEl || sectionEl.dataset.ontologyInitialized === "true") return;
  sectionEl.dataset.ontologyInitialized = "true";

  const canvas = sectionEl.querySelector("[data-ontology-canvas]");
  const form = sectionEl.querySelector("form.contact-form");
  if (!canvas || !form) return;

  const ctx = canvas.getContext("2d");
  const statusToast = sectionEl.querySelector("[data-ontology-toast]");
  const statusText = sectionEl.querySelector("[data-ontology-toast-text]");
  const statusDot = sectionEl.querySelector("[data-ontology-toast-dot]");
  const inspectorLabel = sectionEl.querySelector("[data-ontology-inspector]");
  const inspectorDot = sectionEl.querySelector("[data-ontology-inspector-dot]");
  const stageBadge = sectionEl.querySelector("[data-ontology-badge]");
  const submitBtn = form.querySelector('button[type="submit"]');
  const submitLabel = submitBtn ? submitBtn.querySelector("[data-submit-label]") : null;

  const { colors: COLORS, messages: MESSAGES } = CONTACT_ONTOLOGY_CONFIG;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Liaison des champs du formulaire
  const inputs = {
    name: form.querySelector('[name="name"]'),
    email: form.querySelector('[name="email"]'),
    message: form.querySelector('[name="message"]'),
  };

  const errorEls = {
    name: sectionEl.querySelector('[data-field-error="name"]'),
    email: sectionEl.querySelector('[data-field-error="email"]'),
    message: sectionEl.querySelector('[data-field-error="message"]'),
  };

  let toastTimer = null;
  let isSubmittingCeremony = false;
  let ceremonyProgress = 0;

  function showToast(text, accentColor = COLORS.plum) {
    if (!statusToast || !statusText || !text) return;
    statusText.textContent = text;
    if (statusDot) statusDot.style.backgroundColor = accentColor;
    statusToast.classList.remove("is-hidden");
    statusToast.classList.add("is-visible");

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      statusToast.classList.remove("is-visible");
      statusToast.classList.add("is-hidden");
    }, MESSAGES.toastDurationMs || 4800);
  }

  // Validation matérielle de chaque champ
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function evaluateField(fieldName) {
    const input = inputs[fieldName];
    if (!input) return { valid: false, progress: 0, raw: "" };
    const raw = input.value.trim();

    if (fieldName === "name") {
      const valid = raw.length >= 2;
      const progress = Math.min(1, raw.length / 2);
      return { valid, progress, raw };
    }
    if (fieldName === "email") {
      const valid = emailRegex.test(raw);
      const progress = valid ? 1 : Math.min(0.85, raw.length / 10);
      return { valid, progress, raw };
    }
    if (fieldName === "message") {
      const valid = raw.length >= 10;
      const progress = Math.min(1, raw.length / 10);
      return { valid, progress, raw };
    }
    return { valid: raw.length > 0, progress: raw.length > 0 ? 1 : 0, raw };
  }

  function setFieldError(fieldName, hasError) {
    const input = inputs[fieldName];
    const errEl = errorEls[fieldName];
    if (input) {
      input.classList.toggle("is-invalid", hasError);
      input.setAttribute("aria-invalid", hasError ? "true" : "false");
    }
    if (errEl) {
      if (hasError) {
        errEl.textContent = MESSAGES.validationErrors[fieldName] || "";
        errEl.hidden = false;
      } else {
        errEl.textContent = "";
        errEl.hidden = true;
      }
    }
  }

  // Hydratation des nœuds existants
  const nodes = CONTACT_ONTOLOGY_CONFIG.existingNodes.map((n, idx) => ({
    ...n,
    x: 0,
    y: 0,
    anchorX: 0,
    anchorY: 0,
    vx: 0,
    vy: 0,
    phase: idx * 0.85,
    wobbleSeed: (idx % 5) * 1.23,
    highlight: 0,
  }));

  const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));

  const edges = CONTACT_ONTOLOGY_CONFIG.edges
    .filter(([a, b]) => nodeMap[a] && nodeMap[b])
    .map(([a, b]) => ({
      source: nodeMap[a],
      target: nodeMap[b],
    }));

  const fenetrageHints = (CONTACT_ONTOLOGY_CONFIG.peripheralHints || [])
    .filter((h) => nodeMap[h.fromId])
    .map((h) => ({ ...h, from: nodeMap[h.fromId] }));

  // Hydratation du hub Message + des 3 ponts
  const hubCfg = CONTACT_ONTOLOGY_CONFIG.messageHub;
  const hub = {
    ...hubCfg,
    x: 0,
    y: 0,
    anchorX: 0,
    anchorY: 0,
    vx: 0,
    vy: 0,
    shake: 0,
    anchoredRatio: 0,
  };

  const bridges = CONTACT_ONTOLOGY_CONFIG.fieldBridges.map((b, idx) => ({
    ...b,
    label: b.defaultLabel,
    targetNode: nodeMap[b.targetNodeId] || nodes[0],
    valid: false,
    wasValid: false,
    progress: 0,
    tetherProgress: 0,
    shake: 0,
    x: 0,
    y: 0,
    phase: idx * 1.4,
  }));

  const sapParticles = edges.length
    ? Array.from({ length: CONTACT_ONTOLOGY_CONFIG.animation.sapParticleCount || 22 }, (_, i) => ({
        edgeIndex: i % edges.length,
        t: Math.random(),
        speed: 0.0022 + Math.random() * 0.0026,
        size: 1.7 + Math.random() * 1.3,
        boosted: false,
      }))
    : [];

  const sparks = [];
  const failedTendrils = [];
  let hoveredNode = null;
  let width = 640;
  let height = 270;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function spawnSparks(originX, originY, count = 12, color = COLORS.ochre) {
    if (reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 1.0 + Math.random() * 2.4;
      sparks.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.022 + Math.random() * 0.018,
        size: 1.8 + Math.random() * 2.1,
        color,
      });
    }
  }

  function syncFormWithGraph(announceNewlyValid = false) {
    let validCount = 0;

    bridges.forEach((b) => {
      const state = evaluateField(b.fieldName);
      b.valid = state.valid;
      b.progress = state.progress;

      if (b.valid) {
        validCount++;
        setFieldError(b.fieldName, false);
        if (b.targetNode) b.targetNode.highlight = Math.max(b.targetNode.highlight, 0.55);

        if (b.fieldName === "name" && state.raw) {
          const firstName = state.raw.split(/\s+/)[0].slice(0, 12);
          b.label = firstName;
        } else {
          b.label = b.defaultLabel;
        }

        if (!b.wasValid && announceNewlyValid) {
          spawnSparks(b.x || hub.x, b.y || hub.y, 10, b.sentient ? COLORS.plum : COLORS.moss);
          if (b.targetNode) {
            b.targetNode.vx += 1.4;
            b.targetNode.highlight = 1;
          }
          showToast(
            MESSAGES.fieldAnchoredToasts[b.fieldName],
            b.sentient ? COLORS.plum : COLORS.moss
          );
        }
      } else {
        b.label = b.defaultLabel;
      }

      b.wasValid = b.valid;
    });

    hub.anchoredRatio = validCount / bridges.length;

    if (stageBadge) {
      if (validCount === bridges.length) {
        stageBadge.textContent = "3 / 3 · Intrication prête";
        stageBadge.classList.add("is-ready");
      } else {
        stageBadge.textContent = `${validCount} / 3 ancrages matériels`;
        stageBadge.classList.remove("is-ready");
      }
    }

    return validCount === bridges.length;
  }

  function triggerRejectionAnimation(invalidBridges) {
    hub.shake = 12;
    invalidBridges.forEach((b) => {
      b.shake = 14;
      if (b.targetNode) {
        failedTendrils.push({
          bridge: b,
          target: b.targetNode,
          progress: 0,
          life: 1,
          snapped: false,
        });
      }
      spawnSparks(b.x || hub.x, b.y || hub.y, 9, COLORS.ochre);
    });
    showToast(MESSAGES.invalidSubmitToast, COLORS.plum);
  }

  // Écouteurs temps réel sur les inputs
  Object.entries(inputs).forEach(([fieldName, input]) => {
    if (!input) return;

    input.addEventListener("input", () => {
      syncFormWithGraph(true);
    });

    input.addEventListener("focus", () => {
      const bridge = bridges.find((b) => b.fieldName === fieldName);
      if (bridge && bridge.targetNode) {
        bridge.targetNode.highlight = 0.85;
      }
    });

    input.addEventListener("blur", () => {
      const state = evaluateField(fieldName);
      if (input.value.trim().length > 0 && !state.valid) {
        setFieldError(fieldName, true);
      }
    });
  });

  // Interception de la soumission pour la pré-validation animée
  form.addEventListener("submit", (e) => {
    if (isSubmittingCeremony) return;

    const allValid = syncFormWithGraph(false);
    const invalidBridges = bridges.filter((b) => !b.valid);

    if (!allValid) {
      e.preventDefault();
      invalidBridges.forEach((b) => setFieldError(b.fieldName, true));
      triggerRejectionAnimation(invalidBridges);

      const firstInvalidInput = inputs[invalidBridges[0]?.fieldName];
      if (firstInvalidInput) firstInvalidInput.focus();
      return;
    }

    // Toutes les conditions matérielles sont réunies : lancer l'intrication avant l'envoi
    e.preventDefault();
    isSubmittingCeremony = true;
    ceremonyProgress = 0;

    if (submitBtn) submitBtn.disabled = true;
    if (submitLabel) submitLabel.textContent = "Intrication en cours…";

    nodes.forEach((n) => {
      n.highlight = 1;
      n.vx += (Math.random() - 0.5) * 2.2;
      n.vy += (Math.random() - 0.5) * 2.2;
    });
    sapParticles.forEach((p) => {
      p.boosted = true;
      p.speed *= 2.4;
    });
    spawnSparks(hub.x, hub.y, 24, COLORS.moss);
    showToast(MESSAGES.anchoredToast, COLORS.moss);

    const delay = reducedMotion ? 150 : CONTACT_ONTOLOGY_CONFIG.animation.submitCeremonyDurationMs || 1250;
    setTimeout(() => {
      const action = form.getAttribute("action");
      if (action && action.trim() !== "") {
        form.submit();
      } else {
        // Mode démonstration locale sans URL d'action configurée
        isSubmittingCeremony = false;
        if (submitBtn) submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = "Message transmis ✓";
        const successBanner = sectionEl.querySelector("[data-ontology-success]");
        if (successBanner) successBanner.hidden = false;
      }
    }, delay);
  });

  // Dimensionnement responsive du canvas
  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(280, rect.width);
    height = Math.max(220, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isCompact = width < 540;
    const scale = isCompact ? 0.78 : width < 720 ? 0.9 : 1;

    nodes.forEach((n) => {
      n.anchorX = width * (isCompact ? 0.12 + n.nx * 0.84 : n.nx);
      n.anchorY = height * (isCompact ? 0.14 + n.ny * 0.76 : n.ny);
      n.scaledR = (n.r || 24) * scale;
      if (n.x === 0 && n.y === 0) {
        n.x = n.anchorX;
        n.y = n.anchorY;
      }
    });

    hub.anchorX = width * (isCompact ? hub.compactNx : hub.nx);
    hub.anchorY = height * (isCompact ? hub.compactNy : hub.ny);
    hub.scaledR = hub.r * scale;
    hub.scaledBubbleR = hub.bubbleR * (isCompact ? 0.74 : 1);

    if (hub.x === 0 && hub.y === 0) {
      hub.x = hub.anchorX;
      hub.y = hub.anchorY;
    }

    bridges.forEach((b) => {
      b.scaledR = b.r * scale;
    });
  }

  // Survol & clic sur les nœuds
  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function findNodeAt(x, y) {
    if (Math.hypot(x - hub.x, y - hub.y) <= hub.scaledR + 10) return hub;
    for (const b of bridges) {
      if (Math.hypot(x - b.x, y - b.y) <= (b.scaledR || b.r) + 8) return b;
    }
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (Math.hypot(x - n.x, y - n.y) <= (n.scaledR || n.r) + 6) return n;
    }
    return null;
  }

  function updateInspector(hit) {
    if (!inspectorLabel) return;
    if (!hit) {
      inspectorLabel.textContent = MESSAGES.defaultInspector;
      if (inspectorDot) inspectorDot.style.backgroundColor = COLORS.moss;
      return;
    }
    if (hit === hub) {
      inspectorLabel.textContent =
        hub.anchoredRatio === 1 ? MESSAGES.hubAnchoredInspector : MESSAGES.hubInspector;
      if (inspectorDot)
        inspectorDot.style.backgroundColor = hub.anchoredRatio === 1 ? COLORS.moss : COLORS.ochre;
      return;
    }
    inspectorLabel.textContent = MESSAGES.nodeHoverFormat(hit);
    if (inspectorDot) {
      inspectorDot.style.backgroundColor = hit.sentient ? COLORS.plum : COLORS.moss;
    }
  }

  canvas.addEventListener("mousemove", (e) => {
    const pos = getPointerPos(e);
    const hit = findNodeAt(pos.x, pos.y);
    hoveredNode = hit;
    canvas.style.cursor = hit ? "pointer" : "default";
    updateInspector(hit);
  });

  canvas.addEventListener("mouseleave", () => {
    hoveredNode = null;
    canvas.style.cursor = "default";
    updateInspector(null);
  });

  canvas.addEventListener("click", (e) => {
    const pos = getPointerPos(e);
    const hit = findNodeAt(pos.x, pos.y);
    if (!hit) return;

    if (hit.fieldName && inputs[hit.fieldName]) {
      inputs[hit.fieldName].focus();
      showToast(MESSAGES.nodeClickFormat(hit), hit.sentient ? COLORS.plum : COLORS.moss);
    } else if (hit !== hub) {
      hit.highlight = 1;
      showToast(MESSAGES.nodeClickFormat(hit), hit.sentient ? COLORS.plum : COLORS.moss);
    }
  });

  // Dessin d'un cercle organique façon carnet dessiné à la main
  function drawHandCircle(x, y, r, fillStyle, strokeStyle, lineWidth, isDashed = false, wobblePhase = 0) {
    ctx.save();
    ctx.beginPath();
    if (isDashed) ctx.setLineDash([5, 5]);

    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * Math.PI * 2;
      const jitter = reducedMotion
        ? 0
        : Math.sin(theta * 3 + wobblePhase) * 0.85 + Math.cos(theta * 2 - wobblePhase) * 0.65;
      const rad = r + jitter;
      const px = x + Math.cos(theta) * rad;
      const py = y + Math.sin(theta) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    ctx.restore();
  }

  let time = 0;

  function animate() {
    time += 0.016;
    ctx.clearRect(0, 0, width, height);

    if (isSubmittingCeremony) {
      ceremonyProgress = Math.min(1, ceremonyProgress + 0.024);
    }

    // 1. Physique des nœuds existants
    nodes.forEach((n) => {
      const breathX = reducedMotion ? 0 : Math.sin(time * 1.1 + n.phase) * 2.6;
      const breathY = reducedMotion ? 0 : Math.cos(time * 0.9 + n.phase * 1.2) * 2.6;
      n.vx += (n.anchorX + breathX - n.x) * 0.08;
      n.vy += (n.anchorY + breathY - n.y) * 0.08;
      n.vx *= 0.82;
      n.vy *= 0.82;
      n.x += n.vx;
      n.y += n.vy;

      const isHovered = hoveredNode === n;
      n.highlight = isHovered
        ? Math.min(1, n.highlight + 0.12)
        : Math.max(0, n.highlight - 0.03);
    });

    // 2. Physique du hub Message (glisse vers la maisonnée à mesure que les champs s'ancrent)
    const pullTowardMesh = hub.anchoredRatio * 0.18 + ceremonyProgress * 0.34;
    const maisonNode = nodeMap["maison"] || nodes[0];
    const targetHubX = hub.anchorX + (maisonNode ? (maisonNode.anchorX - hub.anchorX) * pullTowardMesh : 0);
    const targetHubY = hub.anchorY + (maisonNode ? (maisonNode.anchorY - hub.anchorY) * pullTowardMesh : 0);
    const floatX = reducedMotion ? 0 : Math.sin(time * 1.45) * 4.2 * (1 - hub.anchoredRatio * 0.5);
    const floatY = reducedMotion ? 0 : Math.cos(time * 1.15) * 4.8 * (1 - hub.anchoredRatio * 0.5);

    hub.vx += (targetHubX + floatX - hub.x) * 0.07;
    hub.vy += (targetHubY + floatY - hub.y) * 0.07;
    hub.vx *= 0.8;
    hub.vy *= 0.8;
    hub.x += hub.vx;
    hub.y += hub.vy;

    hub.shake = hub.shake > 0.1 ? hub.shake * 0.86 : 0;
    const hx = hub.x + (hub.shake ? (Math.random() - 0.5) * hub.shake : 0);
    const hy = hub.y + (hub.shake ? (Math.random() - 0.5) * hub.shake : 0);

    // 3. Indices périphériques (fenêtrage)
    ctx.save();
    ctx.strokeStyle = "rgba(29, 41, 34, 0.12)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    fenetrageHints.forEach((h) => {
      const fx = h.from.x + h.dx;
      const fy = h.from.y + h.dy;
      ctx.beginPath();
      ctx.moveTo(h.from.x, h.from.y);
      ctx.lineTo(fx, fy);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(fx, fy, h.r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();

    // 4. Arêtes permanentes du graphe matériel
    edges.forEach((edge) => {
      const active =
        hoveredNode && (edge.source === hoveredNode || edge.target === hoveredNode);
      const sentientLink = edge.source.sentient || edge.target.sentient;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(edge.source.x, edge.source.y);
      ctx.lineTo(edge.target.x, edge.target.y);
      if (active || ceremonyProgress > 0.2) {
        ctx.strokeStyle = sentientLink ? COLORS.edgeActive : COLORS.edgeMoss;
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = COLORS.edge;
        ctx.lineWidth = 1.15;
      }
      ctx.stroke();
      ctx.restore();
    });

    // 5. Particules de sève / circulation matérielle
    sapParticles.forEach((p) => {
      p.t += reducedMotion ? 0 : p.speed;
      if (p.t >= 1) {
        p.t = 0;
        p.edgeIndex = Math.floor(Math.random() * edges.length);
      }
      const e = edges[p.edgeIndex];
      const px = e.source.x + (e.target.x - e.source.x) * p.t;
      const py = e.source.y + (e.target.y - e.source.y) * p.t;

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, p.boosted ? p.size * 1.35 : p.size, 0, Math.PI * 2);
      ctx.fillStyle =
        e.source.sentient || e.target.sentient
          ? "rgba(142, 59, 99, 0.45)"
          : "rgba(74, 107, 83, 0.48)";
      ctx.fill();
      ctx.restore();
    });

    // 6. Bulle de quarantaine du hub Message (s'estompe quand les 3 champs sont valides)
    const bubbleAlpha = Math.max(0, 1 - hub.anchoredRatio * 0.75 - ceremonyProgress);
    if (bubbleAlpha > 0.04) {
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([6, 6]);
      ctx.arc(hx, hy, hub.scaledBubbleR, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245, 244, 239, ${0.55 * bubbleAlpha})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(200, 125, 85, ${0.75 * bubbleAlpha})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Mise à jour et dessin des 3 nœuds-ponts (Qui ?, Canal, Parole)
    bridges.forEach((b) => {
      b.shake = b.shake > 0.1 ? b.shake * 0.86 : 0;
      const bxShake = b.shake ? (Math.random() - 0.5) * b.shake : 0;
      const byShake = b.shake ? (Math.random() - 0.5) * b.shake : 0;

      const orbitR = hub.scaledBubbleR * b.distRatio;
      const driftAngle = b.angle + (reducedMotion ? 0 : Math.sin(time * 0.9 + b.phase) * 0.06);
      b.x = hx + Math.cos(driftAngle) * orbitR + bxShake;
      b.y = hy + Math.sin(driftAngle) * orbitR + byShake;

      // Lien entre le hub Message et son nœud-pont
      ctx.save();
      ctx.beginPath();
      if (!b.valid) ctx.setLineDash([4, 4]);
      ctx.moveTo(hx, hy);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = b.valid
        ? b.sentient
          ? COLORS.plum
          : COLORS.moss
        : "rgba(115, 122, 113, 0.45)";
      ctx.lineWidth = b.valid ? 1.8 : 1.2;
      ctx.stroke();
      ctx.restore();

      // Lien d'intrication vers la maisonnée lorsque le champ est validé
      const targetTether = b.valid ? 1 : 0;
      b.tetherProgress += (targetTether - b.tetherProgress) * 0.1;

      if (b.tetherProgress > 0.03 && b.targetNode) {
        const tx = b.x + (b.targetNode.x - b.x) * b.tetherProgress;
        const ty = b.y + (b.targetNode.y - b.y) * b.tetherProgress;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = b.sentient ? COLORS.edgeActive : COLORS.edgeMoss;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Impulsion lumineuse circulant sur le lien ancré
        if (b.valid && !reducedMotion) {
          const pulseT = (time * 0.75 + b.phase) % 1;
          const px = b.x + (b.targetNode.x - b.x) * pulseT;
          const py = b.y + (b.targetNode.y - b.y) * pulseT;
          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = b.sentient ? COLORS.plum : COLORS.accentDeep;
          ctx.fill();
        }
        ctx.restore();
      }

      // Cercle du nœud-pont + arc de progression de saisie
      const br = b.scaledR || b.r;
      if (b.progress > 0 && !b.valid) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, br + 3.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.progress);
        ctx.strokeStyle = COLORS.accentDeep;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      const bFill = b.valid ? (b.sentient ? "#fbf7f8" : "#f4f8e8") : COLORS.surface;
      const bStroke = b.valid
        ? b.sentient
          ? COLORS.plum
          : COLORS.moss
        : b.shake > 0.5
          ? COLORS.ochre
          : "rgba(115, 122, 113, 0.75)";

      drawHandCircle(b.x, b.y, br, bFill, bStroke, b.valid ? 2 : 1.35, !b.valid, time + b.phase);

      ctx.save();
      const bFont = width < 540 ? 11.5 : 13;
      ctx.font = `600 ${bFont}px "Noto Sans", sans-serif`;
      ctx.fillStyle = b.valid ? (b.sentient ? COLORS.plum : COLORS.ink) : COLORS.muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.label, b.x, b.y);
      ctx.restore();
    });

    // 8. Tendrils avortés lors d'une tentative d'envoi incomplète
    for (let i = failedTendrils.length - 1; i >= 0; i--) {
      const ft = failedTendrils[i];
      if (!ft.snapped) {
        ft.progress += 0.065;
        if (ft.progress >= 0.72) {
          ft.snapped = true;
          spawnSparks(
            ft.bridge.x + (ft.target.x - ft.bridge.x) * 0.7,
            ft.bridge.y + (ft.target.y - ft.bridge.y) * 0.7,
            6,
            COLORS.plum
          );
        }
      } else {
        ft.life -= 0.04;
      }

      if (ft.life <= 0) {
        failedTendrils.splice(i, 1);
        continue;
      }

      const ex = ft.bridge.x + (ft.target.x - ft.bridge.x) * Math.min(ft.progress, 0.72);
      const ey = ft.bridge.y + (ft.target.y - ft.bridge.y) * Math.min(ft.progress, 0.72);

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(ft.bridge.x, ft.bridge.y);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = `rgba(200, 125, 85, ${ft.life * 0.9})`;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      if (ft.snapped) {
        ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(142, 59, 99, ${ft.life})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ex - 4, ey - 4);
        ctx.lineTo(ex + 4, ey + 4);
        ctx.moveTo(ex + 4, ey - 4);
        ctx.lineTo(ex - 4, ey + 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 9. Dessin du hub central "Message"
    const isHubReady = hub.anchoredRatio === 1;
    drawHandCircle(
      hx,
      hy,
      hub.scaledR,
      isHubReady ? "#f3f9e2" : COLORS.surface,
      isHubReady ? COLORS.moss : COLORS.plum,
      2.1,
      !isHubReady,
      time * 1.2
    );

    ctx.save();
    ctx.font = `700 ${width < 540 ? 13 : 15}px "Noto Sans", sans-serif`;
    ctx.fillStyle = isHubReady ? COLORS.ink : COLORS.plum;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hub.label, hx, hy - 6);

    ctx.font = `500 ${width < 540 ? 10.5 : 11.5}px "Noto Sans", sans-serif`;
    ctx.fillStyle = isHubReady ? COLORS.olive : COLORS.muted;
    ctx.fillText(isHubReady ? hub.sublabelReady : hub.sublabelIdle, hx, hy + 9);

    ctx.font = `600 10.5px "Noto Sans", sans-serif`;
    ctx.fillStyle = isHubReady ? COLORS.olive : COLORS.plum;
    ctx.fillText(
      isHubReady ? hub.captionReady : hub.captionIdle,
      hx,
      hy + hub.scaledBubbleR + 13
    );
    ctx.restore();

    // 10. Dessin des nœuds existants du collectif
    nodes.forEach((n) => {
      const r = (n.scaledR || n.r) + n.highlight * 2.5;
      const isSentient = n.sentient;

      if (isSentient || n.highlight > 0.05) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(n.x, n.y, r + 4, 0, Math.PI * 2);
        ctx.fillStyle = isSentient
          ? `rgba(142, 59, 99, ${0.08 + n.highlight * 0.14})`
          : `rgba(74, 107, 83, ${0.14 * n.highlight})`;
        ctx.fill();
        ctx.restore();
      }

      drawHandCircle(
        n.x,
        n.y,
        r,
        isSentient ? "#fbf7f8" : COLORS.paper,
        isSentient ? COLORS.plum : n.highlight > 0.2 ? COLORS.moss : "rgba(29, 41, 34, 0.68)",
        isSentient ? 2 : 1.35 + n.highlight * 0.6,
        false,
        n.wobbleSeed
      );

      ctx.save();
      const fontSize = width < 540 ? 11.5 : 13;
      ctx.font = `600 ${fontSize}px "Noto Sans", sans-serif`;
      ctx.fillStyle = isSentient ? COLORS.plum : COLORS.ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const words = n.label.split(" ");
      if (words.length > 1) {
        ctx.fillText(words[0], n.x, n.y - fontSize * 0.45);
        ctx.fillText(words.slice(1).join(" "), n.x, n.y + fontSize * 0.52);
      } else {
        ctx.fillText(n.label, n.x, n.y);
      }
      ctx.restore();
    });

    // 11. Étincelles
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.94;
      s.vy *= 0.94;
      s.life -= s.decay;

      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = s.life;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.restore();
    }

    requestAnimationFrame(animate);
  }

  resizeCanvas();
  syncFormWithGraph(false);
  window.addEventListener("resize", resizeCanvas);
  animate();
}

// Auto-initialisation sur toutes les sections de contact présentes dans le DOM
function bootContactOntologies() {
  document.querySelectorAll("[data-contact-ontology]").forEach(initContactOntology);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootContactOntologies);
} else {
  bootContactOntologies();
}