/* AI Trainer – toàn bộ logic game chạy thuần trên trình duyệt. */
(function () {
  "use strict";

  const levels = window.AI_TRAINER_LEVELS;
  const STORAGE_KEY = "ai-trainer-players-v2";
  const LEGACY_STORAGE_KEY = "ai-trainer-progress-v1";
  const createInitialState = (playerName = "", playerKey = "") => ({ playerName, playerKey, score: 0, xp: 0, completed: {}, sound: true, tutorials: {} });
  let database = loadDatabase();
  let state = loadActiveProfile();
  let currentLevel = null;
  let levelRuntime = {};
  let modalDismissible = true;
  let toastTimer;
  let audioContext;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const screens = $$(".screen");
  const trainingArea = $("#training-area");
  const predictionArea = $("#prediction-area");
  const robotActions = $("#robot-actions");
  const robot = $("#game-robot");
  const robotStation = $(".robot-station");

  function loadDatabase() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved?.profiles) return { activePlayerKey: "", sound: true, ...saved, profiles: saved.profiles || {} };

      // Giữ lại kết quả từ phiên bản một người chơi trước đây.
      const legacy = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY));
      if (legacy) {
        const key = "nguoi-choi-cu";
        return {
          activePlayerKey: key,
          sound: legacy.sound !== false,
          profiles: {
            [key]: {
              ...createInitialState("Người chơi cũ", key),
              ...legacy,
              playerName: "Người chơi cũ",
              playerKey: key,
              completed: legacy.completed || {},
              tutorials: legacy.tutorials || {},
              migratedAt: new Date().toISOString()
            }
          }
        };
      }
      return { activePlayerKey: "", sound: true, profiles: {} };
    } catch (error) {
      return { activePlayerKey: "", sound: true, profiles: {} };
    }
  }

  function loadActiveProfile() {
    const profile = database.profiles[database.activePlayerKey];
    return profile
      ? { ...createInitialState(profile.playerName, database.activePlayerKey), ...profile, completed: profile.completed || {}, tutorials: profile.tutorials || {}, sound: database.sound }
      : { ...createInitialState(), sound: database.sound };
  }

  function saveState() {
    database.sound = state.sound;
    if (state.playerKey) {
      const { sound, ...profile } = state;
      database.activePlayerKey = state.playerKey;
      database.profiles[state.playerKey] = { ...profile, lastPlayed: new Date().toISOString() };
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(database));
    updateGlobalUI();
  }

  function normalizePlayerKey(name) {
    return `player:${name.trim().replace(/\s+/g, " ").normalize("NFKC").toLocaleLowerCase("vi-VN")}`;
  }

  function selectPlayer(name) {
    const cleanName = name.trim().replace(/\s+/g, " ");
    if (cleanName.length < 2) {
      $("#player-form-error").textContent = "Tên cần có ít nhất 2 ký tự.";
      return;
    }
    const key = normalizePlayerKey(cleanName);
    const existing = database.profiles[key];
    state = existing
      ? { ...createInitialState(existing.playerName, key), ...existing, completed: existing.completed || {}, tutorials: existing.tutorials || {}, sound: database.sound }
      : { ...createInitialState(cleanName, key), sound: database.sound };
    database.activePlayerKey = key;
    saveState();
    $("#modal-backdrop").hidden = true;
    openMap();
    showToast(existing ? `Chào mừng trở lại, ${state.playerName}!` : `Hồ sơ của ${state.playerName} đã được tạo!`);
    beep("start");
  }

  function showScreen(id) {
    screens.forEach(screen => screen.classList.toggle("active", screen.id === id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function getCompletedCount() { return Object.keys(state.completed).length; }
  function getTotalStars() { return Object.values(state.completed).reduce((sum, item) => sum + (item.stars || 0), 0); }
  function getAverageAccuracy() {
    const records = Object.values(state.completed);
    return records.length ? Math.round(records.reduce((sum, item) => sum + (item.accuracy || 100), 0) / records.length) : 0;
  }
  function getRank(xp = state.xp) {
    if (xp >= 1600) return "Responsible AI Master";
    if (xp >= 1200) return "AI Engineer";
    if (xp >= 700) return "AI Detective";
    if (xp >= 300) return "Data Trainer";
    return "Data Rookie";
  }

  function updateGlobalUI() {
    const stars = getTotalStars();
    const playerName = state.playerName || "Trainer";
    $("#map-player").textContent = playerName;
    $("#game-player").textContent = playerName;
    $("#map-score").textContent = state.score;
    $("#map-stars").textContent = stars;
    $("#map-rank").textContent = getRank();
    $("#game-score").textContent = state.score;
    $("#game-stars").textContent = stars;
    $("#game-xp").textContent = state.xp;
    $("#continue-button").style.display = Object.keys(database.profiles).length ? "inline-flex" : "none";
    $("#sound-toggle").textContent = state.sound ? "🔊" : "🔇";
    $("#sound-toggle").setAttribute("aria-label", state.sound ? "Tắt âm thanh" : "Bật âm thanh");
    $("#sound-toggle").setAttribute("aria-pressed", String(state.sound));
  }

  function renderMap() {
    const path = $("#level-path");
    path.innerHTML = levels.map(level => {
      const record = state.completed[level.id];
      const statusClass = record ? "completed" : "";
      const starText = record ? "★".repeat(record.stars) + "☆".repeat(3 - record.stars) : "☆☆☆";
      return `<button class="level-node ${statusClass}" data-level="${level.id}">
        <span class="level-number">${level.icon}</span>
        <span class="level-info"><small>NHIỆM VỤ ${level.id}</small><h3>${level.mapTitle}</h3><p>${level.summary}</p></span>
        <span class="level-result"><span class="stars">${starText}</span><small>${record ? `${record.accuracy}% accuracy` : "Sẵn sàng"}</small></span>
      </button>`;
    }).join("");
    $$(".level-node", path).forEach(button => button.addEventListener("click", () => startLevel(Number(button.dataset.level))));
    const complete = getCompletedCount();
    $("#map-progress-text").textContent = `${complete}/5 nhiệm vụ`;
    $("#map-progress-bar").style.width = `${complete / levels.length * 100}%`;
    updateGlobalUI();
  }

  function openMap() {
    if (!state.playerKey) { openPlayerModal(false); return; }
    renderMap(); showScreen("map-screen");
  }

  function startLevel(id) {
    currentLevel = levels.find(item => item.id === id);
    if (!currentLevel || !state.playerKey) return;
    levelRuntime = { attempts: 0, finished: false };
    $("#level-kicker").textContent = `NHIỆM VỤ ${id} / ${levels.length}`;
    $("#level-title").textContent = currentLevel.title;
    $("#header-progress-bar").style.width = `${(id - 1) / levels.length * 100}%`;
    setRobot("idle", "Cho mình dữ liệu để bắt đầu nhé!", "CHỜ DỮ LIỆU");
    const tip = $("#tutorial-tip");
    $("#tutorial-text").textContent = currentLevel.tutorial;
    tip.classList.toggle("hidden", Boolean(state.tutorials[id]));
    showScreen("game-screen");
    renderCurrentLevel();
    beep("start");
  }

  function renderCurrentLevel() {
    trainingArea.innerHTML = "";
    predictionArea.innerHTML = "";
    robotActions.innerHTML = "";
    if (currentLevel.id === 1) renderLevelOne();
    if (currentLevel.id === 2) renderLevelTwo();
    if (currentLevel.id === 3) renderLevelThree();
    if (currentLevel.id === 4) renderLevelFour();
    if (currentLevel.id === 5) renderLevelFive();
  }

  function setRobot(mood, speech, status) {
    robot.className = `robot robot-game ${mood}`;
    robotStation.classList.toggle("training", mood === "thinking");
    $("#robot-speech").innerHTML = speech;
    $("#ai-status-text").textContent = status;
    $(".ai-status").classList.toggle("active", mood !== "idle" && mood !== "error");
    $("#live-region").textContent = speech.replace(/<[^>]*>/g, "");
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function openModal(html, dismissible = true) {
    modalDismissible = dismissible;
    $("#modal-content").innerHTML = html;
    $("#modal-close").style.display = dismissible ? "block" : "none";
    $("#modal-backdrop").hidden = false;
    setTimeout(() => $("#modal button:not(.modal-close)")?.focus(), 30);
  }

  function closeModal() { if (modalDismissible) $("#modal-backdrop").hidden = true; }

  function profileStarCount(profile) {
    return Object.values(profile.completed || {}).reduce((sum, item) => sum + (item.stars || 0), 0);
  }

  function openPlayerModal(useLastPlayer) {
    const profiles = Object.entries(database.profiles).sort(([,a],[,b]) => String(b.lastPlayed || "").localeCompare(String(a.lastPlayed || "")));
    const active = database.profiles[database.activePlayerKey];
    const suggestedName = useLastPlayer && active ? active.playerName : "";
    const savedPlayers = profiles.length
      ? `<div class="saved-player-title"><span>HỒ SƠ ĐÃ LƯU</span><span>${profiles.length} người chơi</span></div><div class="saved-player-list">${profiles.map(([key, profile]) => `<button class="saved-player ${key === database.activePlayerKey ? "active" : ""}" data-player-key="${escapeHTML(key)}" type="button"><span><b>${escapeHTML(profile.playerName)}</b><small>${Object.keys(profile.completed || {}).length}/5 nhiệm vụ · ${profile.xp || 0} XP</small></span><span>⭐ ${profileStarCount(profile)}/15</span></button>`).join("")}</div>`
      : `<div class="concept-note">Chưa có hồ sơ nào. Kết quả của bạn sẽ được lưu trên thiết bị này.</div>`;

    openModal(`<div class="modal-icon">👤</div><span class="eyebrow">PLAYER PROFILE</span><h2 id="modal-title">Tên Trainer của bạn là gì?</h2><p>Mỗi người chơi sẽ có điểm, XP, sao và kết quả riêng.</p><form class="player-form" id="player-form"><label for="player-name-input">Tên người chơi</label><input class="player-name-input" id="player-name-input" name="playerName" value="${escapeHTML(suggestedName)}" placeholder="Ví dụ: Minh Anh" maxlength="24" autocomplete="name" required><p class="player-form-error" id="player-form-error" aria-live="polite"></p><button class="button button-primary" type="submit">VÀO PHÒNG LAB →</button></form>${savedPlayers}`, true);

    $("#player-form").addEventListener("submit", event => {
      event.preventDefault();
      selectPlayer($("#player-name-input").value);
    });
    $$(".saved-player").forEach(button => button.addEventListener("click", () => {
      const profile = database.profiles[button.dataset.playerKey];
      if (profile) selectPlayer(profile.playerName);
    }));
    setTimeout(() => $("#player-name-input")?.focus(), 40);
  }

  function openRestartModal() {
    if (!state.playerKey) return;
    openModal(`<div class="modal-icon">↻</div><span class="eyebrow">RESTART GAME</span><h2 id="modal-title">Chơi lại từ đầu?</h2><p>Chỉ kết quả của <strong>${escapeHTML(state.playerName)}</strong> sẽ về 0. Hồ sơ của những người chơi khác vẫn được giữ nguyên.</p><div style="display:flex;gap:9px"><button class="button button-secondary" id="cancel-reset" style="flex:1">HỦY</button><button class="button button-danger" id="confirm-reset" style="flex:1">RESTART</button></div>`, true);
    $("#cancel-reset").addEventListener("click", closeModal);
    $("#confirm-reset").addEventListener("click", () => {
      const playerName = state.playerName;
      const playerKey = state.playerKey;
      const sound = state.sound;
      state = { ...createInitialState(playerName, playerKey), sound };
      currentLevel = null;
      saveState();
      $("#modal-backdrop").hidden = true;
      openMap();
      showToast(`Đã restart game của ${playerName}`);
    });
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"]/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[char]));
  }

  // LEVEL 1 — gắn nhãn với drag/drop và click/tap.
  function renderLevelOne() {
    levelRuntime.placements = {};
    levelRuntime.selected = null;
    trainingArea.innerHTML = `<h4 class="section-title">Dữ liệu chưa có nhãn</h4><p class="section-help">Chọn từng vật rồi gắn vào một trong hai nhóm.</p><div class="object-grid" id="object-pool"></div>`;
    predictionArea.innerHTML = `<h4 class="section-title">Nhóm có nhãn</h4><p class="section-help">Label = tên nhóm mà con người gắn cho dữ liệu.</p>
      <div class="category-zone" data-group="fruit" tabindex="0" role="button" aria-label="Đặt vào nhóm Trái cây"><h4>🍓 TRÁI CÂY <span id="fruit-count">0</span></h4><div class="zone-items"></div></div>
      <div class="category-zone" data-group="other" tabindex="0" role="button" aria-label="Đặt vào nhóm Không phải trái cây"><h4>🧩 KHÔNG PHẢI TRÁI CÂY <span id="other-count">0</span></h4><div class="zone-items"></div></div>`;
    robotActions.innerHTML = `<button class="button button-primary" id="check-labels" disabled>KIỂM TRA LABEL</button>`;
    $("#check-labels").addEventListener("click", checkLevelOne);
    renderLevelOneObjects();
    $$(".category-zone").forEach(zone => {
      zone.addEventListener("click", () => { if (levelRuntime.selected) moveObject(levelRuntime.selected, zone.dataset.group); });
      zone.addEventListener("keydown", event => { if ((event.key === "Enter" || event.key === " ") && levelRuntime.selected) moveObject(levelRuntime.selected, zone.dataset.group); });
      zone.addEventListener("dragover", event => { event.preventDefault(); zone.classList.add("drag-over"); });
      zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
      zone.addEventListener("drop", event => { event.preventDefault(); zone.classList.remove("drag-over"); moveObject(event.dataTransfer.getData("text/plain"), zone.dataset.group); });
    });
  }

  function objectCard(object) {
    const selected = levelRuntime.selected === object.id;
    return `<button class="object-card ${selected ? "selected" : ""}" data-object="${object.id}" type="button" aria-label="${object.name}" aria-pressed="${selected}"><span class="emoji">${object.emoji}</span><small>${object.name}</small></button>`;
  }

  function toggleSelectedObject(id) {
    levelRuntime.selected = levelRuntime.selected === id ? null : id;
    renderLevelOneObjects();
    $$(".category-zone").forEach(zone => zone.classList.toggle("targetable", Boolean(levelRuntime.selected)));
  }

  // Pointer Events hoạt động ổn định với chuột, bút và màn hình cảm ứng.
  function enablePointerDrag(card) {
    card.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      const drag = {
        pointerId: event.pointerId,
        id: card.dataset.object,
        card,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
        ghost: null,
        activeZone: null
      };
      levelRuntime.pointerDrag = drag;
      card.focus({ preventScroll: true });
      card.setPointerCapture?.(event.pointerId);

      const zoneAt = pointerEvent => document.elementFromPoint(pointerEvent.clientX, pointerEvent.clientY)?.closest(".category-zone");
      const updateGhost = pointerEvent => {
        drag.ghost.style.left = `${pointerEvent.clientX}px`;
        drag.ghost.style.top = `${pointerEvent.clientY}px`;
      };
      const clearZone = () => {
        drag.activeZone?.classList.remove("drag-over");
        drag.activeZone = null;
      };
      const cleanup = () => {
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onEnd);
        document.removeEventListener("pointercancel", onEnd);
        clearZone();
        drag.ghost?.remove();
        drag.card.classList.remove("dragging");
        document.body.classList.remove("dragging-object");
        try { drag.card.releasePointerCapture?.(drag.pointerId); } catch (error) { /* Card có thể đã được render lại. */ }
        levelRuntime.pointerDrag = null;
      };
      const onMove = pointerEvent => {
        if (pointerEvent.pointerId !== drag.pointerId) return;
        const distance = Math.hypot(pointerEvent.clientX - drag.startX, pointerEvent.clientY - drag.startY);
        if (!drag.moved && distance > 7) {
          drag.moved = true;
          drag.card.classList.add("dragging");
          document.body.classList.add("dragging-object");
          drag.ghost = drag.card.cloneNode(true);
          drag.ghost.className = "object-card drag-ghost";
          drag.ghost.removeAttribute("aria-pressed");
          drag.ghost.setAttribute("aria-hidden", "true");
          document.body.appendChild(drag.ghost);
        }
        if (!drag.moved) return;
        pointerEvent.preventDefault();
        updateGhost(pointerEvent);
        const nextZone = zoneAt(pointerEvent);
        if (nextZone !== drag.activeZone) {
          clearZone();
          drag.activeZone = nextZone;
          drag.activeZone?.classList.add("drag-over");
        }
      };
      const onEnd = pointerEvent => {
        if (pointerEvent.pointerId !== drag.pointerId) return;
        const targetZone = drag.moved && pointerEvent.type !== "pointercancel" ? zoneAt(pointerEvent) : null;
        const wasMoved = drag.moved;
        cleanup();
        levelRuntime.ignoreClickUntil = Date.now() + 350;
        if (wasMoved && targetZone) moveObject(drag.id, targetZone.dataset.group);
        else if (!wasMoved) toggleSelectedObject(drag.id);
      };

      document.addEventListener("pointermove", onMove, { passive: false });
      document.addEventListener("pointerup", onEnd);
      document.addEventListener("pointercancel", onEnd);
      event.preventDefault();
    });
  }

  function renderLevelOneObjects() {
    const unplaced = currentLevel.objects.filter(item => !levelRuntime.placements[item.id]);
    $("#object-pool").innerHTML = unplaced.map(objectCard).join("") || `<div class="concept-note" style="grid-column:1/-1">Tất cả dữ liệu đã có label. Hãy kiểm tra kết quả!</div>`;
    ["fruit", "other"].forEach(group => {
      const zone = $(`.category-zone[data-group="${group}"] .zone-items`);
      zone.innerHTML = currentLevel.objects.filter(item => levelRuntime.placements[item.id] === group).map(objectCard).join("");
      $(`#${group}-count`).textContent = currentLevel.objects.filter(item => levelRuntime.placements[item.id] === group).length;
    });
    $$(".object-card").forEach(card => {
      card.addEventListener("click", event => {
        event.stopPropagation();
        if (Date.now() < (levelRuntime.ignoreClickUntil || 0)) return;
        toggleSelectedObject(card.dataset.object);
      });
      enablePointerDrag(card);
    });
    $("#check-labels").disabled = Object.keys(levelRuntime.placements).length !== currentLevel.objects.length;
  }

  function moveObject(id, group) {
    if (!id) return;
    levelRuntime.placements[id] = group;
    levelRuntime.selected = null;
    renderLevelOneObjects();
    beep("tap");
  }

  function checkLevelOne() {
    levelRuntime.attempts++;
    const wrong = currentLevel.objects.filter(item => levelRuntime.placements[item.id] !== item.group);
    if (wrong.length) {
      setRobot("confused", `Hmm... có <strong>${wrong.length} label</strong> chưa đúng. Thử xem lại nhé!`, "CẦN KIỂM TRA");
      wrong.forEach(item => {
        const card = $(`[data-object="${item.id}"]`);
        if (card) { card.classList.add("wrong"); card.animate([{ transform:"translateX(-4px)" },{ transform:"translateX(4px)" },{ transform:"none" }], { duration:280 }); }
      });
      showToast("Label chưa chính xác – bạn sửa lại nhé!"); beep("wrong");
      return;
    }
    setRobot("happy", "À! Đây chính là <strong>dữ liệu có nhãn</strong>. Bạn vừa dạy mình bằng các ví dụ!", "LABEL HOÀN TẤT");
    predictionArea.insertAdjacentHTML("beforeend", `<div class="concept-note" style="margin-top:12px"><strong>Label</strong> = nhãn mà con người gắn cho dữ liệu để AI biết dữ liệu thuộc nhóm nào.</div>`);
    beep("correct");
    promptKnowledge({ accuracy: 100, performance: levelRuntime.attempts <= 1 });
  }

  // LEVEL 2 — mô phỏng nearest-neighbor bằng so khớp feature.
  function renderLevelTwo() {
    levelRuntime.selected = new Set();
    trainingArea.innerHTML = `<h4 class="section-title">Chọn training data</h4><p class="section-help">Dataset tốt cần có cả hai nhóm và nhiều đặc điểm.</p><div class="training-grid">${currentLevel.animals.map(animalCard).join("")}</div><div class="selection-count"><span>Đã chọn</span><b id="selected-count">0 / 12</b></div>`;
    predictionArea.innerHTML = `<div class="empty-state"><div><span class="big-icon">📡</span><b>Chưa có prediction</b><p>Chọn 8–12 mẫu rồi train robot.</p></div></div>`;
    $$(".animal-card", trainingArea).forEach(card => card.addEventListener("click", () => toggleTrainingSample(card.dataset.id)));
    robotActions.innerHTML = `<button class="button button-primary" id="train-ai" disabled>TRAIN AI</button><button class="text-button" id="auto-select" type="button">Chọn dataset cân bằng</button>`;
    $("#train-ai").addEventListener("click", trainLevelTwo);
    $("#auto-select").addEventListener("click", () => {
      levelRuntime.selected = new Set(["c1","c2","c3","c4","d1","d2","d3","d4"]);
      refreshTrainingSelection(); beep("tap");
    });
  }

  function animalCard(item) {
    return `<button class="animal-card" data-id="${item.id}" type="button" aria-pressed="false"><span class="animal-emoji">${item.emoji}</span><b>${item.name} · ${item.label === "cat" ? "MÈO" : "CHÓ"}</b><span class="features"><span>Tai ${item.ears}</span><span>${item.size}</span><span>Lông ${item.fur}</span></span></button>`;
  }

  function toggleTrainingSample(id) {
    if (levelRuntime.selected.has(id)) levelRuntime.selected.delete(id);
    else if (levelRuntime.selected.size < 12) levelRuntime.selected.add(id);
    else showToast("Chọn tối đa 12 mẫu nhé!");
    refreshTrainingSelection(); beep("tap");
  }

  function refreshTrainingSelection() {
    $$(".animal-card", trainingArea).forEach(card => {
      const selected = levelRuntime.selected.has(card.dataset.id);
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });
    $("#selected-count").textContent = `${levelRuntime.selected.size} / 12`;
    $("#train-ai").disabled = levelRuntime.selected.size < 8;
  }

  function classifyAnimal(test, training) {
    const weights = { ears: 3, size: 2, fur: 1 };
    const scores = training.map(sample => {
      let score = 0;
      Object.keys(weights).forEach(feature => { if (sample[feature] === test[feature]) score += weights[feature]; });
      return { label: sample.label, score };
    }).sort((a,b) => b.score - a.score);
    const top = scores.slice(0, Math.min(5, scores.length));
    const totals = top.reduce((sum, item) => { sum[item.label] += item.score || .5; return sum; }, { cat:0, dog:0 });
    const predicted = totals.cat >= totals.dog ? "cat" : "dog";
    const confidence = Math.round(50 + Math.abs(totals.cat - totals.dog) / Math.max(1, totals.cat + totals.dog) * 45);
    const contributions = [
      { feature:`Tai ${test.ears}`, points: training.filter(x => x.label === predicted && x.ears === test.ears).length * 10 },
      { feature:`Kích thước ${test.size}`, points: training.filter(x => x.label === predicted && x.size === test.size).length * 6 },
      { feature:`Lông ${test.fur}`, points: training.filter(x => x.label === predicted && x.fur === test.fur).length * 3 }
    ];
    return { predicted, confidence: Math.min(96, confidence), totals, contributions };
  }

  async function trainLevelTwo() {
    const training = currentLevel.animals.filter(item => levelRuntime.selected.has(item.id));
    const labels = new Set(training.map(item => item.label));
    levelRuntime.attempts++;
    if (labels.size < 2) {
      setRobot("confused", "Mình chỉ thấy <strong>một nhóm</strong>. Hãy cho mình cả mèo lẫn chó!", "DATA CHƯA CÂN BẰNG");
      showToast("Dataset cần có cả MÈO và CHÓ"); beep("wrong"); return;
    }
    $("#train-ai").disabled = true; $("#auto-select").disabled = true;
    setRobot("thinking", "Đang tìm <strong>pattern</strong> trong dữ liệu...", "TRAINING");
    predictionArea.innerHTML = `<h4 class="section-title">Training pipeline</h4><div class="train-steps"><div class="train-step">1. Scanning data...</div><div class="train-step">2. Finding patterns...</div><div class="train-step">3. Training AI...</div><div class="train-step">4. Ready!</div></div>`;
    const steps = $$(".train-step");
    for (let index = 0; index < steps.length; index++) {
      if (index) steps[index - 1].classList.replace("active", "done");
      steps[index].classList.add("active");
      await wait(430);
    }
    steps[steps.length - 1].classList.replace("active", "done");
    const results = currentLevel.tests.map(test => ({ test, result: classifyAnimal(test, training) }));
    const correct = results.filter(item => item.test.label === item.result.predicted).length;
    const accuracy = Math.round(correct / results.length * 100);
    levelRuntime.results = results; levelRuntime.accuracy = accuracy;
    renderAnimalPredictions(results, accuracy);
    setRobot(accuracy >= 80 ? "happy" : "confused", accuracy >= 80 ? "Yes! Mình đã tìm thấy pattern! Hãy mở <strong>WHY?</strong> để xem nhé." : "Mình còn đoán sai. Dataset đa dạng hơn có thể giúp mình!", accuracy >= 80 ? "MODEL READY" : "CẦN THÊM DATA");
    robotActions.innerHTML = `<button class="button button-primary" id="finish-level-two">HOÀN THÀNH</button><button class="button button-secondary" id="retrain-ai">CHỌN LẠI DATA</button>`;
    $("#finish-level-two").addEventListener("click", () => promptKnowledge({ accuracy, performance: accuracy >= 80 }));
    $("#retrain-ai").addEventListener("click", renderLevelTwo);
    beep(accuracy >= 80 ? "correct" : "wrong");
  }

  function renderAnimalPredictions(results, accuracy) {
    predictionArea.innerHTML = `<h4 class="section-title">5 mẫu AI chưa từng thấy</h4><div class="prediction-list">${results.map((item,index) => {
      const correct = item.test.label === item.result.predicted;
      return `<div class="prediction-card ${correct ? "correct" : "wrong"}" style="animation-delay:${index * 60}ms"><div class="prediction-top"><span class="animal-emoji">${item.test.emoji}</span><span><b>${item.test.name}</b><small>${correct ? "✓ Đúng" : "✕ Sai"}</small></span><span class="result"><b>${item.result.predicted.toUpperCase()} — ${item.result.confidence}%</b>Đúng: ${item.test.label.toUpperCase()}</span></div><button class="why-button" data-why="${index}" type="button">WHY? Vì sao?</button><div class="why-detail" id="why-${index}">Mình nghiêng về <strong>${item.result.predicted.toUpperCase()}</strong> vì:<br>${item.result.contributions.map(c => `${c.feature}: +${c.points}`).join("<br>")}<br>AI so sánh với các pattern đã học.</div></div>`;
    }).join("")}</div><div class="accuracy-card"><span>ACCURACY</span><strong>${accuracy}%</strong>${results.filter(x => x.test.label === x.result.predicted).length}/5 dự đoán đúng</div>`;
    $$(".why-button", predictionArea).forEach(button => button.addEventListener("click", () => {
      $(`#why-${button.dataset.why}`).classList.toggle("open"); beep("tap");
    }));
  }

  // LEVEL 3 — quan sát feature và cây quyết định.
  function renderLevelThree() {
    levelRuntime.detectiveTries = 0;
    trainingArea.innerHTML = `<h4 class="section-title">Dataset điều tra</h4><p class="section-help">Feature nào phân biệt CAT và DOG rõ nhất?</p><div class="dataset-list">${currentLevel.dataset.map(item => `<div class="dataset-row"><span class="animal-emoji">${item.emoji}</span><span><b>${item.name}</b><small>Tai: ${item.ears} · ${item.size}<br>Lông: ${item.fur} · Màu: ${item.color}</small></span><span class="dataset-label">→ ${item.label}</span></div>`).join("")}</div>`;
    predictionArea.innerHTML = `<h4 class="section-title">AI đang nhìn vào...</h4><p class="section-help">Chọn đặc điểm AI có thể dùng nhiều nhất.</p><div class="answer-grid">${currentLevel.detectiveOptions.map((option,index) => `<button class="answer-option" data-answer="${index}" type="button">${["👂","🎨","📏","✂️"][index]} ${option}</button>`).join("")}</div><div id="tree-wrap"></div>`;
    $$(".answer-option").forEach(button => button.addEventListener("click", () => chooseDetective(Number(button.dataset.answer), button)));
    robotActions.innerHTML = `<button class="button button-secondary" id="detective-hint">GỢI Ý</button>`;
    $("#detective-hint").addEventListener("click", () => { setRobot("thinking", "So sánh feature nào <strong>ổn định nhất</strong> giữa các label nhé!", "ĐANG PHÂN TÍCH"); beep("tap"); });
    setRobot("thinking", "Bạn thấy mình đang chú ý đặc điểm nào?", "DETECTIVE MODE");
  }

  async function chooseDetective(index, button) {
    levelRuntime.detectiveTries++;
    $$(".answer-option").forEach(item => item.disabled = true);
    if (index !== currentLevel.correctDetective) {
      button.classList.add("wrong");
      setRobot("confused", "Feature đó thay đổi ở cả hai nhóm. Hãy nhìn lại <strong>đôi tai</strong>!", "MANH MỐI CHƯA ĐÚNG"); beep("wrong");
      await wait(700); $$(".answer-option").forEach(item => item.disabled = false); return;
    }
    button.classList.add("correct");
    setRobot("happy", "Chính xác! <strong>Tai</strong> là feature giúp phân biệt rõ nhất trong dataset này.", "PATTERN FOUND"); beep("correct");
    $("#tree-wrap").innerHTML = `<div class="decision-tree"><div class="tree-node" id="root-node">Tai nhọn?</div><div class="tree-branches"><div class="tree-leaf" id="cat-node"><small>CÓ</small>🐱 CAT</div><div><div class="tree-node" id="size-node">Kích thước lớn?</div><div class="tree-branches"><div class="tree-leaf"><small>CÓ</small>🐶 DOG</div><div class="tree-leaf"><small>KHÔNG</small>🐱 CAT</div></div></div></div></div><div class="concept-note"><strong>Decision tree:</strong> AI đi qua các câu hỏi về feature để đến prediction.</div>`;
    await animateTree();
    robotActions.innerHTML = `<button class="button button-primary" id="finish-detective">HOÀN THÀNH</button>`;
    $("#finish-detective").addEventListener("click", () => promptKnowledge({ accuracy: 100, performance: levelRuntime.detectiveTries === 1 }));
  }

  async function animateTree() {
    for (const selector of ["#root-node", "#cat-node"]) {
      $(selector)?.classList.add("active"); await wait(650); $(selector)?.classList.remove("active");
    }
  }

  // LEVEL 4 — lộ và sửa hai dạng bias trong dữ liệu.
  function renderLevelFour() {
    levelRuntime.stage = 0;
    trainingArea.innerHTML = `<h4 class="section-title">Training data: APPLE</h4><p class="section-help">Robot chỉ được học từ các mẫu dưới đây.</p><div class="bias-training" id="apple-training">${"<span class=\"bias-sample\">🍎</span>".repeat(5)}</div><div class="bias-rule">RULE AI ĐÃ HỌC: RED = APPLE</div><div class="concept-note">Dataset hiện tại có 5 quả táo, nhưng tất cả đều giống nhau về màu sắc.</div>`;
    predictionArea.innerHTML = `<div class="empty-state"><div><span class="big-icon">🎯</span><b>Tìm input khiến AI sai</b><p>Robot tin rằng chỉ vật màu đỏ mới là táo.</p></div></div>`;
    robotActions.innerHTML = `<button class="button button-danger" id="hack-ai">⚡ HACK THE AI</button>`;
    $("#hack-ai").addEventListener("click", hackApple);
    setRobot("happy", "Mình biết rồi: <strong>đỏ = táo!</strong>", "MODEL READY");
  }

  function hackApple() {
    levelRuntime.stage = 1;
    predictionArea.innerHTML = `<h4 class="section-title">Dữ liệu thử thách</h4><div class="challenge-card"><span class="challenge-emoji">🍏</span><b>Đây có phải APPLE?</b><div class="wrong-banner">AI: NOT APPLE ❌</div><p class="section-help">Sự thật: Đây vẫn là quả táo!</p></div><div class="data-matters">🎉 AI HACKED!</div>`;
    setRobot("error", "Ơ... mình chưa từng thấy quả táo màu xanh!", "WRONG PREDICTION");
    robotActions.innerHTML = `<button class="button button-primary" id="add-green">+ THÊM 🍏 VÀO DATA</button>`;
    $("#add-green").addEventListener("click", addGreenApple);
    beep("hack");
  }

  async function addGreenApple() {
    levelRuntime.stage = 2;
    $("#apple-training").insertAdjacentHTML("beforeend", `<span class="bias-sample">🍏</span><span class="bias-sample">🍏</span>`);
    $(".bias-rule").textContent = "RULE TỐT HƠN: HÌNH DẠNG QUẢ TÁO = APPLE";
    setRobot("thinking", "Scanning data... <strong>Training lại!</strong>", "RETRAINING");
    robotActions.innerHTML = `<button class="button button-primary" disabled>TRAINING...</button>`;
    await wait(1300);
    predictionArea.innerHTML = `<h4 class="section-title">Test sau khi sửa data</h4><div class="bias-training"><span class="bias-sample">🍎</span><span class="bias-sample">🍏</span><span class="bias-sample">🍎</span><span class="bias-sample">🍏</span></div><div class="success-banner">✓ 4/4 APPLE — Accuracy 100%</div><div class="data-matters">DATA MATTERS!</div><div class="concept-note"><strong>Data bias:</strong> Khi training data không đa dạng, AI có thể học một quy luật sai.</div>`;
    setRobot("happy", "Yes! Táo có thể <strong>đỏ hoặc xanh</strong>. Data đa dạng giúp mình tốt hơn!", "ACCURACY 100%");
    robotActions.innerHTML = `<button class="button button-danger" id="bird-challenge">⚡ MINI HACK: CHIM</button>`;
    $("#bird-challenge").addEventListener("click", renderBirdChallenge); beep("correct");
  }

  function renderBirdChallenge() {
    levelRuntime.stage = 3;
    trainingArea.innerHTML = `<h4 class="section-title">Training data: BIRD</h4><p class="section-help">Lần này robot chỉ thấy các loài chim nhỏ.</p><div class="bias-training" id="bird-training"><span class="bias-sample">🐦</span><span class="bias-sample">🐤</span><span class="bias-sample">🐦</span><span class="bias-sample">🐥</span></div><div class="bias-rule">RULE SAI: SMALL = BIRD</div>`;
    predictionArea.innerHTML = `<div class="challenge-card"><span class="challenge-emoji">🦅</span><b>Đại bàng có phải BIRD?</b><div class="wrong-banner">AI: NOT BIRD ❌</div><p class="section-help">Đại bàng lớn hơn mọi mẫu AI đã thấy.</p></div>`;
    setRobot("confused", "Con chim này lớn quá... mình không nhận ra!", "BIAS DETECTED");
    robotActions.innerHTML = `<button class="button button-primary" id="add-large-bird">+ THÊM CHIM LỚN</button>`;
    $("#add-large-bird").addEventListener("click", finishBirdChallenge); beep("hack");
  }

  async function finishBirdChallenge() {
    $("#bird-training").insertAdjacentHTML("beforeend", `<span class="bias-sample">🦅</span><span class="bias-sample">🦉</span>`);
    $(".bias-rule").textContent = "RULE TỐT HƠN: MỎ + CÁNH + LÔNG VŨ = BIRD";
    setRobot("thinking", "Mình đang bỏ quy luật cũ và học lại...", "RETRAINING");
    await wait(1200);
    predictionArea.innerHTML = `<div class="challenge-card"><span class="challenge-emoji">🦅</span><div class="success-banner">AI: BIRD ✓</div><p>Accuracy đã tăng nhờ dữ liệu đa dạng hơn.</p></div><div class="data-matters">DATA MATTERS!</div>`;
    setRobot("happy", "Đã hiểu! Chim có <strong>nhiều kích thước</strong> khác nhau.", "HACK FIXED");
    robotActions.innerHTML = `<button class="button button-primary" id="finish-hack">HOÀN THÀNH</button>`;
    $("#finish-hack").addEventListener("click", () => promptKnowledge({ accuracy: 100, performance: true })); beep("correct");
  }

  // LEVEL 5 — tình huống trách nhiệm AI.
  function renderLevelFive() {
    levelRuntime.scenario = 0;
    levelRuntime.thoughtful = 0;
    levelRuntime.answers = [];
    renderScenario();
    setRobot("idle", "AI nên tự quyết định hay chỉ hỗ trợ? Cùng cân nhắc nhé!", "RESPONSIBLE AI");
  }

  function renderScenario() {
    const item = currentLevel.scenarios[levelRuntime.scenario];
    const count = levelRuntime.scenario + 1;
    trainingArea.innerHTML = `<div class="scenario-card"><span class="scenario-number">TÌNH HUỐNG ${count} / ${currentLevel.scenarios.length}</span><span class="scenario-icon">${item.icon}</span><h4>${item.title}</h4><p>${item.text}</p><small>Mức ảnh hưởng</small><div class="responsibility-meter">${[1,2,3].map(n => `<i class="${n <= item.risk ? "on" : ""}"></i>`).join("")}</div></div><div class="concept-note">Quyết định càng ảnh hưởng lớn đến con người, càng cần được kiểm tra kỹ.</div>`;
    predictionArea.innerHTML = `<h4 class="section-title">Ai nên quyết định?</h4><p class="section-help">Không phải lúc nào cũng chỉ có một đáp án tuyệt đối.</p><div class="scenario-options">
      <button class="scenario-option" data-choice="ai" type="button"><span>🤖</span> AI quyết định</button>
      <button class="scenario-option" data-choice="support" type="button"><span>🤝</span> AI hỗ trợ con người</button>
      <button class="scenario-option" data-choice="human" type="button"><span>🧑</span> Con người quyết định</button>
    </div><div id="scenario-feedback"></div>`;
    $$(".scenario-option").forEach(button => button.addEventListener("click", () => chooseScenario(button.dataset.choice)));
    robotActions.innerHTML = `<div class="concept-note">Hãy hỏi: AI sai thì hậu quả là gì? Ai có đủ bối cảnh để kiểm tra?</div>`;
  }

  function chooseScenario(choice) {
    const item = currentLevel.scenarios[levelRuntime.scenario];
    const matched = choice === item.best;
    if (matched) levelRuntime.thoughtful++;
    levelRuntime.answers.push(choice);
    $$(".scenario-option").forEach(button => { button.disabled = true; if (button.dataset.choice === choice) button.classList.add(matched ? "correct" : "wrong"); });
    $("#scenario-feedback").innerHTML = `<div class="explanation-box" style="margin-top:12px"><strong>${matched ? "Lựa chọn hợp lý!" : "Một góc nhìn khác:"}</strong><br>${item.explanation}</div>`;
    setRobot(matched ? "happy" : "thinking", matched ? "Bạn đã cân nhắc đúng mức độ <strong>ảnh hưởng và trách nhiệm</strong>." : "Không sao! Điều quan trọng là hiểu <strong>rủi ro và trách nhiệm</strong>.", "HUMAN IN CONTROL");
    robotActions.innerHTML = `<button class="button button-primary" id="next-scenario">${levelRuntime.scenario === currentLevel.scenarios.length - 1 ? "XEM KẾT QUẢ" : "TÌNH HUỐNG TIẾP →"}</button>`;
    $("#next-scenario").addEventListener("click", () => {
      if (levelRuntime.scenario < currentLevel.scenarios.length - 1) { levelRuntime.scenario++; renderScenario(); }
      else { const accuracy = Math.round(levelRuntime.thoughtful / currentLevel.scenarios.length * 100); promptKnowledge({ accuracy, performance: levelRuntime.thoughtful >= 4 }); }
    });
    beep(matched ? "correct" : "tap");
  }

  function promptKnowledge(metrics) {
    if (levelRuntime.finished) return;
    levelRuntime.finished = true;
    const quiz = currentLevel.quiz;
    openModal(`<span class="eyebrow">CÂU HỎI KIẾN THỨC</span><h2 id="modal-title">${quiz.question}</h2><p>Trả lời để nhận ngôi sao thứ ba.</p><div class="quiz-options">${quiz.options.map((option,index) => `<button data-quiz="${index}" type="button">${escapeHTML(option)}</button>`).join("")}</div><div id="quiz-feedback"></div>`, false);
    $$("[data-quiz]").forEach(button => button.addEventListener("click", () => answerKnowledge(Number(button.dataset.quiz), metrics)));
  }

  function answerKnowledge(answer, metrics) {
    const quiz = currentLevel.quiz;
    const correct = answer === quiz.correct;
    $$("[data-quiz]").forEach(button => { button.disabled = true; button.classList.toggle("correct", Number(button.dataset.quiz) === quiz.correct); });
    const selected = $(`[data-quiz="${answer}"]`);
    if (!correct) selected.classList.add("wrong");
    $("#quiz-feedback").innerHTML = `<div class="concept-note"><strong>${correct ? "Chính xác!" : "Ghi nhớ nhé:"}</strong> ${quiz.explanation}</div><button class="button button-primary" id="show-reward" style="width:100%;margin-top:14px">NHẬN KẾT QUẢ</button>`;
    $("#show-reward").addEventListener("click", () => completeLevel({ ...metrics, knowledge: correct }));
    beep(correct ? "correct" : "wrong");
  }

  function completeLevel(metrics) {
    const stars = 1 + (metrics.performance ? 1 : 0) + (metrics.knowledge ? 1 : 0);
    const previous = state.completed[currentLevel.id];
    const isFirst = !previous;
    const bestStars = Math.max(stars, previous?.stars || 0);
    const bestAccuracy = Math.max(metrics.accuracy || 0, previous?.accuracy || 0);
    const points = 700 + stars * 100 + Math.round((metrics.accuracy || 0) * 2);
    if (isFirst) {
      state.xp += currentLevel.xp;
      state.score += points;
    } else if (bestStars > (previous.stars || 0)) {
      state.score += (bestStars - previous.stars) * 100;
    }
    state.completed[currentLevel.id] = { stars: bestStars, accuracy: bestAccuracy, score: Math.max(points, previous?.score || 0), completedAt: new Date().toISOString() };
    saveState();
    $("#header-progress-bar").style.width = `${currentLevel.id / levels.length * 100}%`;
    modalDismissible = false;
    const starText = "★".repeat(stars) + "☆".repeat(3-stars);
    $("#modal-content").innerHTML = `<div class="modal-icon">${currentLevel.id === 4 ? "⚡" : "🎉"}</div><span class="eyebrow">LEVEL COMPLETE</span><h2 id="modal-title">${currentLevel.title}</h2><div class="completion-stars" aria-label="${stars} trên 3 sao">${starText}</div><div class="reward-row"><div><b>${metrics.accuracy}%</b><small>Accuracy</small></div><div><b>+${isFirst ? currentLevel.xp : 0}</b><small>XP</small></div><div><b>+${isFirst ? points : 0}</b><small>Điểm</small></div></div><p>${currentLevel.id === 1 ? "Bạn đã tạo training data có nhãn đầu tiên!" : currentLevel.id === 4 ? "Bạn đã tìm và sửa được bias trong dữ liệu!" : "Robot đã học thêm một bài quan trọng nhờ bạn!"}</p><button class="button button-primary" id="next-level-button" style="width:100%">${currentLevel.id === levels.length ? "NHẬN DANH HIỆU 🏆" : "NHIỆM VỤ TIẾP THEO →"}</button><button class="text-button" id="reward-map-button" style="width:100%;margin-top:7px">Về bản đồ</button>`;
    $("#next-level-button").addEventListener("click", () => {
      $("#modal-backdrop").hidden = true;
      if (currentLevel.id === levels.length) showFinale(); else startLevel(currentLevel.id + 1);
    });
    $("#reward-map-button").addEventListener("click", () => { $("#modal-backdrop").hidden = true; openMap(); });
    confetti(); beep("complete");
  }

  function showFinale() {
    const totalScore = Object.values(state.completed).reduce((sum,item) => sum + (item.score || 0), 0);
    $("#final-stats").innerHTML = `<div><b>${totalScore}</b><small>Score</small></div><div><b>${state.xp}</b><small>XP</small></div><div><b>${getTotalStars()}/15</b><small>Stars</small></div><div><b>${getAverageAccuracy()}%</b><small>Accuracy</small></div>`;
    showScreen("finale-screen"); confetti(70);
  }

  function confetti(amount = 42) {
    const layer = $("#confetti-layer");
    layer.innerHTML = "";
    const colors = ["#42e8ff", "#9b6dff", "#ff6fc8", "#59eea8", "#ffd85e"];
    for (let i = 0; i < amount; i++) {
      const piece = document.createElement("i");
      piece.className = `confetti ${i % 3 === 0 ? "circle" : i % 4 === 0 ? "triangle" : ""}`;
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty("--duration", `${1.8 + Math.random() * 1.8}s`);
      piece.style.setProperty("--drift", `${-120 + Math.random() * 240}px`);
      piece.style.animationDelay = `${Math.random() * .5}s`;
      layer.appendChild(piece);
    }
    setTimeout(() => layer.innerHTML = "", 4000);
  }

  function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

  function beep(type) {
    if (!state.sound) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      const now = audioContext.currentTime;
      const notes = type === "wrong" ? [170,140] : type === "complete" ? [440,554,659,880] : type === "hack" ? [210,510,240] : type === "correct" ? [480,690] : [330];
      notes.forEach((frequency,index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = type === "wrong" ? "sawtooth" : "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.045, now + index * .09);
        gain.gain.exponentialRampToValueAtTime(.001, now + index * .09 + .12);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(now + index * .09); oscillator.stop(now + index * .09 + .13);
      });
    } catch (error) { /* Âm thanh là tăng cường tùy chọn. */ }
  }

  // Điều hướng và modal chung.
  $("#start-button").addEventListener("click", () => openPlayerModal(false));
  $("#continue-button").addEventListener("click", () => openPlayerModal(true));
  $$(".back-home").forEach(button => button.addEventListener("click", () => showScreen("home-screen")));
  $("#back-map-button").addEventListener("click", openMap);
  $("#final-map-button").addEventListener("click", openMap);
  $("#replay-hack-button").addEventListener("click", () => startLevel(4));
  $("#sound-toggle").addEventListener("click", () => { state.sound = !state.sound; saveState(); if (state.sound) beep("tap"); });
  $("#tutorial-tip button").addEventListener("click", () => {
    $("#tutorial-tip").classList.add("hidden");
    if (currentLevel) { state.tutorials[currentLevel.id] = true; saveState(); }
  });
  $("#modal-close").addEventListener("click", closeModal);
  $("#modal-backdrop").addEventListener("click", event => { if (event.target === event.currentTarget) closeModal(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeModal(); });

  $("#about-button").addEventListener("click", () => openModal(`<div class="modal-icon">🤖</div><span class="eyebrow">AI LÀ GÌ?</span><h2 id="modal-title">AI học từ các ví dụ</h2><p><strong>Trí tuệ nhân tạo (AI)</strong> là hệ thống tìm pattern trong dữ liệu để tạo prediction — dự đoán.</p><p>AI không suy nghĩ hay hiểu thế giới giống con người. Chất lượng dự đoán phụ thuộc vào dữ liệu và con người vẫn cần kiểm tra kết quả.</p><button class="button button-primary" id="about-start" style="width:100%">VÀO PHÒNG LAB</button>`));
  $("#modal-content").addEventListener("click", event => { if (event.target.id === "about-start") { $("#modal-backdrop").hidden = true; openMap(); } });

  $("#reset-button").addEventListener("click", openRestartModal);
  $("#restart-game-button").addEventListener("click", openRestartModal);

  updateGlobalUI();
})();
