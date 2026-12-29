(() => {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const CENTER = 250;
  const OUTER_NODE_RADIUS = 225;

  // Direction vectors: 0=N, 1=E, 2=S, 3=W
  const DIR_VECTORS = [
    { dx: 0, dy: -1 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 }
  ];

  let currentLevelIndex = 0;
  let unlockedLevelIndex = 0;
  let rotations = 0;
  let ringStates = [];
  let playerRingIndex = 0;
  let playerDir = 0;
  let playerGroup = null;
  let cellStates = [];
  let blockStates = [];
  let selectedBlockIndex = null;
  let elapsedSeconds = 0;
  let timerInterval = null;
  let audioCtx = null;
  let audioEnabled = true;
  let ambientOsc = null;

  // DOM elements
  const mainMenu = document.getElementById("main-menu");
  const levelSelectScreen = document.getElementById("level-select-screen");
  const levelCardsGrid = document.getElementById("level-cards-grid");
  const gameScreen = document.getElementById("game-screen");
  const instructionsModal = document.getElementById("instructions-modal");
  const completeModal = document.getElementById("level-complete-modal");

  const svg = document.getElementById("astrolabe-svg");
  const ringControls = document.getElementById("ring-controls");

  const hudLevelNum = document.getElementById("hud-level-num");
  const hudLevelName = document.getElementById("hud-level-name");
  const hudScore = document.getElementById("hud-score");
  const hudTime = document.getElementById("hud-time");
  const hudMoves = document.getElementById("hud-moves");
  const hudBlock = document.getElementById("hud-block");
  const hudBridges = document.getElementById("hud-bridges");
  const hudCells = document.getElementById("hud-cells");
  const hudNodes = document.getElementById("hud-nodes");

  const completeKicker = document.getElementById("complete-kicker");
  const completeTitle = document.getElementById("complete-title");
  const completeStars = document.getElementById("complete-stars");
  const completeScore = document.getElementById("complete-score");
  const completeStats = document.getElementById("complete-stats");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnAudio = document.getElementById("btn-audio");

  function initAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    if (audioCtx && audioEnabled && !ambientOsc) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = 110;
      gain.gain.value = 0.025;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      ambientOsc = { osc, gain };
    }
  }

  function playTone(freq, duration = 0.1, type = "sine", vol = 0.08) {
    if (!audioEnabled || !audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  btnAudio.addEventListener("click", () => {
    audioEnabled = !audioEnabled;
    btnAudio.textContent = audioEnabled ? "🔊 AUDIO" : "🔇 MUTED";
    if (ambientOsc) {
      ambientOsc.gain.gain.value = audioEnabled ? 0.025 : 0;
    }
  });

  const levelPills = document.querySelectorAll(".level-pill");

  // Navigation
  document.getElementById("btn-play").addEventListener("click", () => {
    startLevel(currentLevelIndex);
  });

  document.getElementById("btn-level-select").addEventListener("click", showLevelSelect);
  document.getElementById("btn-back-menu").addEventListener("click", showMainMenu);

  document.getElementById("btn-instructions").addEventListener("click", () => {
    instructionsModal.classList.remove("hidden");
  });

  document.getElementById("btn-close-instructions").addEventListener("click", () => {
    instructionsModal.classList.add("hidden");
  });

  document.getElementById("btn-menu").addEventListener("click", showMainMenu);
  document.getElementById("btn-replay-menu").addEventListener("click", () => {
    completeModal.classList.add("hidden");
    showMainMenu();
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    startLevel(currentLevelIndex);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !instructionsModal.classList.contains("hidden")) {
      instructionsModal.classList.add("hidden");
      return;
    }
    if (!gameScreen.classList.contains("active") || !completeModal.classList.contains("hidden")) {
      return;
    }
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
      e.preventDefault();
      if (selectedBlockIndex !== null) moveSelectedBlock(1, 0);
      else movePlayerRing(1);
    } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
      e.preventDefault();
      if (selectedBlockIndex !== null) moveSelectedBlock(-1, 0);
      else movePlayerRing(-1);
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      e.preventDefault();
      if (selectedBlockIndex !== null) moveSelectedBlock(0, 1);
      else {
        playerDir = (playerDir + 1) % 4;
        updatePlayerPosition();
      }
    } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      e.preventDefault();
      if (selectedBlockIndex !== null) moveSelectedBlock(0, 3);
      else {
        playerDir = (playerDir + 3) % 4;
        updatePlayerPosition();
      }
    } else if (e.key === " " || e.key === "Enter" || e.key === "e" || e.key === "E") {
      e.preventDefault();
      rotateRing(playerRingIndex, 1);
    } else if (e.key === "q" || e.key === "Q") {
      e.preventDefault();
      rotateRing(playerRingIndex, 3);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      startLevel(currentLevelIndex);
    } else if (e.key === "Escape") {
      e.preventDefault();
      showMainMenu();
    }
  });

  btnNextLevel.addEventListener("click", () => {
    completeModal.classList.add("hidden");
    if (currentLevelIndex < LEVELS.length - 1) {
      startLevel(currentLevelIndex + 1);
    } else {
      startLevel(0);
    }
  });

  levelPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const idx = Number(pill.dataset.level);
      if (idx <= unlockedLevelIndex) {
        startLevel(idx);
      }
    });
  });

  function showMainMenu() {
    clearInterval(timerInterval);
    gameScreen.classList.remove("active");
    levelSelectScreen.classList.remove("active");
    mainMenu.classList.add("active");
  }

  function showLevelSelect() {
    mainMenu.classList.remove("active");
    gameScreen.classList.remove("active");
    levelSelectScreen.classList.add("active");
    renderLevelCards();
  }

  function renderLevelCards() {
    levelCardsGrid.innerHTML = "";
    LEVELS.forEach((level, idx) => {
      const isUnlocked = idx <= unlockedLevelIndex;
      const card = document.createElement("button");
      card.className = `level-card ${isUnlocked ? "unlocked" : "locked"}`;
      card.disabled = !isUnlocked;
      card.innerHTML = `
        <div class="level-card-num">LEVEL ${level.id}</div>
        <div class="level-card-name">${level.name}</div>
        <div class="level-card-status">${isUnlocked ? "UNLOCKED · PLAY" : "🔒 LOCKED"}</div>
      `;
      if (isUnlocked) {
        card.addEventListener("click", () => startLevel(idx));
      }
      levelCardsGrid.appendChild(card);
    });
  }

  function startLevel(index) {
    initAudio();
    currentLevelIndex = index;
    const level = LEVELS[index];
    rotations = 0;
    playerRingIndex = 0;
    playerDir = 0;
    selectedBlockIndex = null;
    cellStates = (level.cells || []).map((c) => ({ ...c, collected: false }));
    blockStates = (level.polarityBlocks || []).map((b) => ({ ...b }));
    ringStates = level.rings.map((r) => ({
      radius: r.radius,
      ports: [...r.ports],
      rotation: r.rotation
    }));

    mainMenu.classList.remove("active");
    levelSelectScreen.classList.remove("active");
    gameScreen.classList.add("active");
    completeModal.classList.add("hidden");

    hudLevelNum.textContent = `LEVEL ${level.id} / ${LEVELS.length}`;
    hudLevelName.textContent = level.name;
    hudMoves.textContent = "0";
    hudScore.textContent = "1000";
    hudBlock.textContent = "NONE";
    hudCells.textContent = `0 / ${cellStates.length}`;

    clearInterval(timerInterval);
    elapsedSeconds = 0;
    hudTime.textContent = "00:00";
    timerInterval = setInterval(() => {
      elapsedSeconds += 1;
      const m = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
      const s = String(elapsedSeconds % 60).padStart(2, "0");
      hudTime.textContent = `${m}:${s}`;
    }, 1000);

    renderBoard();
    evaluateConduits();
  }

  function rotateRing(ringIndex, step = 1) {
    playTone(392, 0.08, "sine");
    playerRingIndex = ringIndex;
    updatePlayerPosition();
    ringStates[ringIndex].rotation = (ringStates[ringIndex].rotation + step) % 4;
    rotations += 1;
    hudMoves.textContent = String(rotations);

    const group = svg.querySelector(`[data-ring-index="${ringIndex}"]`);
    if (group) {
      group.style.transform = `rotate(${ringStates[ringIndex].rotation * 90}deg)`;
    }

    evaluateConduits();
  }

  function getActivePorts(ring) {
    return ring.ports.map((p) => (p + ring.rotation) % 4);
  }

  function evaluateConduits() {
    const level = LEVELS[currentLevelIndex];
    const litDirs = [];

    level.targets.forEach((dir) => {
      const connected = ringStates.every((ring) => getActivePorts(ring).includes(dir));
      const nodeEl = svg.querySelector(`[data-target-dir="${dir}"]`);
      const beamEl = svg.querySelector(`[data-beam-dir="${dir}"]`);

      if (connected) {
        litDirs.push(dir);
        nodeEl?.classList.add("lit");
        beamEl?.setAttribute("stroke", "#1dd1a1");
        beamEl?.setAttribute("stroke-opacity", "0.95");
      } else {
        nodeEl?.classList.remove("lit");
        beamEl?.setAttribute("stroke", "#48dbfb");
        beamEl?.setAttribute("stroke-opacity", "0.12");
      }
    });

    updateTriangulation(litDirs);
    hudNodes.textContent = `${litDirs.length} / ${level.targets.length}`;

    const activeBridges = Number(hudBridges.textContent) || 0;
    const collectedCells = cellStates.filter((c) => c.collected).length;
    const liveScore = Math.max(100, 1000 + collectedCells * 150 + activeBridges * 100 - rotations * 25);
    hudScore.textContent = String(liveScore);
    const bridgesMet = !level.requiredBridges || activeBridges >= level.requiredBridges;

    if (litDirs.length === level.targets.length && bridgesMet) {
      if (currentLevelIndex + 1 > unlockedLevelIndex && currentLevelIndex + 1 < LEVELS.length) {
        unlockedLevelIndex = currentLevelIndex + 1;
      }
      setTimeout(showLevelComplete, 380);
    }
  }

  function updateTriangulation(litDirs) {
    svg.querySelectorAll(".triangulation-line").forEach((el) => el.remove());
    if (litDirs.length < 2) return;

    for (let i = 0; i < litDirs.length; i++) {
      const d1 = litDirs[i];
      const d2 = litDirs[(i + 1) % litDirs.length];
      if (litDirs.length === 2 && i === 1) break;

      const v1 = DIR_VECTORS[d1];
      const v2 = DIR_VECTORS[d2];
      const line = createSvgEl("line", {
        class: "triangulation-line",
        x1: CENTER + v1.dx * OUTER_NODE_RADIUS,
        y1: CENTER + v1.dy * OUTER_NODE_RADIUS,
        x2: CENTER + v2.dx * OUTER_NODE_RADIUS,
        y2: CENTER + v2.dy * OUTER_NODE_RADIUS,
        stroke: "#feca57",
        "stroke-width": 2.5,
        "stroke-dasharray": "5 5",
        "stroke-opacity": 0.85,
        style: "filter: drop-shadow(0 0 6px #feca57);"
      });
      svg.insertBefore(line, playerGroup);
    }
  }

  function showLevelComplete() {
    clearInterval(timerInterval);
    playTone(523.25, 0.12, "sine");
    setTimeout(() => playTone(659.25, 0.12, "sine"), 100);
    setTimeout(() => playTone(783.99, 0.22, "sine"), 200);
    const isFinal = currentLevelIndex === LEVELS.length - 1;
    const collectedCells = cellStates.filter((c) => c.collected).length;
    const activeBridges = Number(hudBridges.textContent) || 0;
    const score = Math.max(100, 1000 + collectedCells * 150 + activeBridges * 100 - rotations * 25);

    let stars = 1;
    if (rotations <= ringStates.length * 3 && collectedCells >= 2) stars = 3;
    else if (rotations <= ringStates.length * 5 || collectedCells >= 1) stars = 2;

    completeKicker.textContent = isFinal ? "ALL SECTORS ALIGNED" : "SECTOR ALIGNED";
    completeTitle.textContent = isFinal ? "ASTROLABE MASTERED" : "LEVEL COMPLETE";
    completeStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    completeScore.textContent = `SCORE: ${score}`;
    completeStats.textContent = `Completed in ${rotations} rotation${rotations === 1 ? "" : "s"} (${hudTime.textContent}) · ${collectedCells}/${cellStates.length} cells collected.`;
    btnNextLevel.textContent = isFinal ? "PLAY AGAIN" : "NEXT LEVEL";
    completeModal.classList.remove("hidden");
  }

  function movePlayerRing(delta) {
    const next = Math.max(0, Math.min(ringStates.length - 1, playerRingIndex + delta));
    if (next !== playerRingIndex) {
      playerRingIndex = next;
      updatePlayerPosition();
    }
  }

  function updatePlayerPosition() {
    if (!playerGroup || !ringStates[playerRingIndex]) return;
    const radius = ringStates[playerRingIndex].radius;
    const vec = DIR_VECTORS[playerDir];
    const x = CENTER + vec.dx * radius;
    const y = CENTER + vec.dy * radius;
    playerGroup.style.transform = `translate(${x}px, ${y}px)`;
    checkCellCollection();
  }

  function checkCellCollection() {
    let collectedCount = 0;
    cellStates.forEach((cell, idx) => {
      if (!cell.collected && cell.ring === playerRingIndex && cell.dir === playerDir) {
        cell.collected = true;
        playTone(659.25, 0.14, "triangle");
        const cellEl = svg.querySelector(`[data-cell-index="${idx}"]`);
        if (cellEl) {
          cellEl.style.opacity = "0";
          cellEl.style.transform = "scale(1.5)";
        }
      }
      if (cell.collected) collectedCount += 1;
    });
    hudCells.textContent = `${collectedCount} / ${cellStates.length}`;
  }

  function selectPolarityBlock(idx, label) {
    selectedBlockIndex = selectedBlockIndex === idx ? null : idx;
    svg.querySelectorAll(".polarity-block").forEach((el) => {
      el.classList.toggle("selected", Number(el.dataset.blockIndex) === selectedBlockIndex);
    });
    hudBlock.textContent = selectedBlockIndex === null ? "NONE" : label;
  }

  function moveSelectedBlock(ringDelta, dirDelta) {
    const block = blockStates[selectedBlockIndex];
    if (!block) return;

    const nextRing = block.ring + ringDelta;
    const nextDir = (block.dir + dirDelta) % 4;

    // Boundary check
    if (nextRing < 0 || nextRing >= ringStates.length) return;

    // Collision check against other polarity blocks or substation obstacles
    const level = LEVELS[currentLevelIndex];
    const hitObstacle = (level.obstacles || []).some(
      (o) => o.ring === nextRing && o.dir === nextDir
    );
    if (hitObstacle) return;

    const occupied = blockStates.some(
      (b, idx) => idx !== selectedBlockIndex && b.ring === nextRing && b.dir === nextDir
    );
    if (occupied) return;

    block.ring = nextRing;
    block.dir = nextDir;

    const el = svg.querySelector(`[data-block-index="${selectedBlockIndex}"]`);
    if (el) {
      const r = ringStates[block.ring].radius;
      const vec = DIR_VECTORS[block.dir];
      el.setAttribute("transform", `translate(${CENTER + vec.dx * r}, ${CENTER + vec.dy * r})`);
    }
    updatePolarityBridges();
    evaluateConduits();
  }

  function isPositivePolarity(type) {
    return type === "pos-s1" || type === "pos-s2";
  }

  function areOppositePolarities(b1, b2) {
    return isPositivePolarity(b1.type) !== isPositivePolarity(b2.type);
  }

  function areAdjacentBlocks(b1, b2) {
    const sameDirAdjacentRing = b1.dir === b2.dir && Math.abs(b1.ring - b2.ring) === 1;
    const diffDir = (b1.dir - b2.dir + 4) % 4;
    const sameRingAdjacentDir = b1.ring === b2.ring && (diffDir === 1 || diffDir === 3);
    return sameDirAdjacentRing || sameRingAdjacentDir;
  }

  function updatePolarityBridges() {
    svg.querySelectorAll(".polarity-bridge").forEach((el) => el.remove());
    svg.querySelectorAll(".polarity-block").forEach((el) => el.classList.remove("relay-active"));

    let bridgeCount = 0;
    for (let i = 0; i < blockStates.length; i++) {
      for (let j = i + 1; j < blockStates.length; j++) {
        const b1 = blockStates[i];
        const b2 = blockStates[j];
        if (areOppositePolarities(b1, b2) && areAdjacentBlocks(b1, b2)) {
          bridgeCount += 1;
          svg.querySelector(`[data-block-index="${i}"]`)?.classList.add("relay-active");
          svg.querySelector(`[data-block-index="${j}"]`)?.classList.add("relay-active");

          const r1 = ringStates[b1.ring].radius;
          const v1 = DIR_VECTORS[b1.dir];
          const r2 = ringStates[b2.ring].radius;
          const v2 = DIR_VECTORS[b2.dir];

          const bridge = createSvgEl("line", {
            class: "polarity-bridge",
            x1: CENTER + v1.dx * r1,
            y1: CENTER + v1.dy * r1,
            x2: CENTER + v2.dx * r2,
            y2: CENTER + v2.dy * r2,
            stroke: "#1dd1a1",
            "stroke-width": 4,
            "stroke-dasharray": "6 4",
            "stroke-linecap": "round",
            style: "filter: drop-shadow(0 0 8px #1dd1a1);"
          });
          svg.insertBefore(bridge, playerGroup);
        }
      }
    }
    hudBridges.textContent = String(bridgeCount);
    return bridgeCount;
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  }

  function renderBoard() {
    svg.innerHTML = "";
    ringControls.innerHTML = "";
    const level = LEVELS[currentLevelIndex];

    // Background guide beams for target directions
    level.targets.forEach((dir) => {
      const vec = DIR_VECTORS[dir];
      const beam = createSvgEl("line", {
        x1: CENTER,
        y1: CENTER,
        x2: CENTER + vec.dx * OUTER_NODE_RADIUS,
        y2: CENTER + vec.dy * OUTER_NODE_RADIUS,
        stroke: "#48dbfb",
        "stroke-width": 4,
        "stroke-opacity": 0.12,
        "stroke-linecap": "round",
        "data-beam-dir": dir
      });
      svg.appendChild(beam);
    });

    // Render concentric rings from outer to inner so inner rings are clickable on top
    for (let i = ringStates.length - 1; i >= 0; i--) {
      const ring = ringStates[i];
      const prevRadius = i === 0 ? 22 : ringStates[i - 1].radius;

      const group = createSvgEl("g", {
        class: "ring-group",
        "data-ring-index": i
      });
      group.style.transform = `rotate(${ring.rotation * 90}deg)`;
      group.addEventListener("click", () => rotateRing(i));

      // Ring circle
      group.appendChild(
        createSvgEl("circle", {
          cx: CENTER,
          cy: CENTER,
          r: ring.radius,
          fill: "rgba(72, 219, 251, 0.03)",
          stroke: "rgba(72, 219, 251, 0.45)",
          "stroke-width": 2.5
        })
      );

      // Altitude ring label
      const altLabel = createSvgEl("text", {
        x: CENTER + ring.radius * 0.707,
        y: CENTER - ring.radius * 0.707 - 4,
        "font-size": "8",
        "font-weight": "700",
        fill: "rgba(72, 219, 251, 0.65)"
      });
      altLabel.textContent = `ALT-${i + 1}`;
      group.appendChild(altLabel);

      // Conduit segments on this ring
      ring.ports.forEach((dir) => {
        const vec = DIR_VECTORS[dir];
        group.appendChild(
          createSvgEl("line", {
            x1: CENTER + vec.dx * prevRadius,
            y1: CENTER + vec.dy * prevRadius,
            x2: CENTER + vec.dx * ring.radius,
            y2: CENTER + vec.dy * ring.radius,
            stroke: "#feca57",
            "stroke-width": 6,
            "stroke-linecap": "round"
          })
        );
      });

      svg.appendChild(group);

      // Accessible button control for each ring
      const btn = document.createElement("button");
      btn.className = "btn btn-secondary";
      btn.textContent = `ROTATE RING ${i + 1}`;
      btn.addEventListener("click", () => rotateRing(i));
      ringControls.appendChild(btn);
    }

    // Central Star Core
    svg.appendChild(
      createSvgEl("circle", {
        cx: CENTER,
        cy: CENTER,
        r: 20,
        fill: "#feca57",
        stroke: "#ffffff",
        "stroke-width": 3
      })
    );

    // Outer Astral Target Nodes
    level.targets.forEach((dir) => {
      const vec = DIR_VECTORS[dir];
      const nx = CENTER + vec.dx * OUTER_NODE_RADIUS;
      const ny = CENTER + vec.dy * OUTER_NODE_RADIUS;
      const node = createSvgEl("circle", {
        cx: nx,
        cy: ny,
        r: 14,
        fill: "#0e1a3a",
        stroke: "#48dbfb",
        "stroke-width": 3,
        "data-target-dir": dir
      });
      svg.appendChild(node);
    });

    // Substation Obstacles (Level 3+)
    (level.obstacles || []).forEach((obs) => {
      const r = ringStates[obs.ring].radius;
      const vec = DIR_VECTORS[obs.dir];
      const ox = CENTER + vec.dx * r;
      const oy = CENTER + vec.dy * r;
      const obsEl = createSvgEl("polygon", {
        points: `${ox},${oy - 11} ${ox + 11},${oy} ${ox},${oy + 11} ${ox - 11},${oy}`,
        fill: "rgba(255, 71, 87, 0.25)",
        stroke: "#ff4757",
        "stroke-width": 2,
        style: "filter: drop-shadow(0 0 8px #ff4757);"
      });
      svg.appendChild(obsEl);
    });

    // Polarity Blocks (Positive S1, Positive S2, Negative S1)
    const POLARITY_STYLES = {
      "pos-s1": { fill: "#1dd1a1", stroke: "#ffffff", label: "+S1" },
      "pos-s2": { fill: "#feca57", stroke: "#ffffff", label: "+S2" },
      "neg-s1": { fill: "#ff4757", stroke: "#ffffff", label: "-S1" }
    };
    blockStates.forEach((block, idx) => {
      const r = ringStates[block.ring].radius;
      const vec = DIR_VECTORS[block.dir];
      const bx = CENTER + vec.dx * r;
      const by = CENTER + vec.dy * r;
      const style = POLARITY_STYLES[block.type];

      const g = createSvgEl("g", {
        class: "polarity-block",
        "data-block-index": idx,
        transform: `translate(${bx}, ${by})`,
        style: `filter: drop-shadow(0 0 8px ${style.fill});`
      });
      g.addEventListener("click", (e) => {
        e.stopPropagation();
        selectPolarityBlock(idx, style.label);
      });
      g.appendChild(
        createSvgEl("rect", {
          x: -11,
          y: -11,
          width: 22,
          height: 22,
          rx: block.type === "neg-s1" ? 2 : 6,
          fill: style.fill,
          stroke: style.stroke,
          "stroke-width": 1.8
        })
      );
      const txt = createSvgEl("text", {
        x: 0,
        y: 3.5,
        "text-anchor": "middle",
        "font-size": "8.5",
        "font-weight": "800",
        fill: "#060417"
      });
      txt.textContent = style.label;
      g.appendChild(txt);
      svg.appendChild(g);
    });

    // Collectible Glowing Charge Cells
    cellStates.forEach((cell, idx) => {
      const r = ringStates[cell.ring].radius;
      const vec = DIR_VECTORS[cell.dir];
      const cx = CENTER + vec.dx * r;
      const cy = CENTER + vec.dy * r;
      const cellEl = createSvgEl("circle", {
        cx,
        cy,
        r: 8,
        fill: "#a259ff",
        stroke: "#ffffff",
        "stroke-width": 2,
        "data-cell-index": idx,
        style: "transition: opacity 0.25s ease, transform 0.25s ease; transform-origin: center; filter: drop-shadow(0 0 8px #a259ff);"
      });
      svg.appendChild(cellEl);
    });

    // Consistent Player Character (Astral Explorer)
    playerGroup = createSvgEl("g", { class: "player-avatar" });
    playerGroup.appendChild(
      createSvgEl("circle", {
        cx: 0,
        cy: 0,
        r: 13,
        fill: "rgba(72, 219, 251, 0.25)",
        class: "player-pulse"
      })
    );
    playerGroup.appendChild(
      createSvgEl("polygon", {
        points: "0,-9 8,6 0,3 -8,6",
        fill: "#ffffff",
        stroke: "#48dbfb",
        "stroke-width": 2
      })
    );
    svg.appendChild(playerGroup);
    updatePlayerPosition();
    updatePolarityBridges();
    evaluateConduits();
  }

  renderLevelCards();
})();
