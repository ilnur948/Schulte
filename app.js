(function () {
  'use strict';

  const LETTERS = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯ'.split('');

  const gridEl     = document.getElementById('grid');
  const nextLabel  = document.getElementById('nextLabel');
  const foundLabel = document.getElementById('foundLabel');
  const errLabel   = document.getElementById('errLabel');
  const timeLabel  = document.getElementById('timeLabel');
  const messageEl  = document.getElementById('message');
  const sizeSel    = document.getElementById('sizeSel');
  const typeSel    = document.getElementById('typeSel');
  const modeSel    = document.getElementById('modeSel');
  const startBtn   = document.getElementById('startBtn');
  const menuBtn    = document.getElementById('menuBtn');
  const menuOverlay = document.getElementById('menuOverlay');
  const closeMenuBtn = document.getElementById('closeMenuBtn');
  const checkUpdateBtn = document.getElementById('checkUpdateBtn');
  const updateMsg  = document.getElementById('updateMsg');
  const versionLabel = document.getElementById('versionLabel');

  let total = 0, nextIndex = 0, errors = 0;
  let startTime = null, timerId = null, running = false;
  let cells = [];

  const STORAGE_KEY = 'schulte_settings_v1';

  // ---------- Настройки ----------
  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s.size) sizeSel.value = s.size;
      if (s.mode) modeSel.value = s.mode;
      if (s.type) typeSel.value = s.type;
    } catch (e) { /* ignore */ }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        size: sizeSel.value,
        mode: modeSel.value,
        type: typeSel.value
      }));
    } catch (e) { /* ignore */ }
  }

  // ---------- Утилиты ----------
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function buzz(ms) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (e) { /* ignore */ }
    }
  }

  function expectedValue() {
    return typeSel.value === 'letters' ? LETTERS[nextIndex] : nextIndex + 1;
  }

  // ---------- Построение сетки ----------
  function buildValues() {
    const values = [];
    if (typeSel.value === 'letters') {
      values.push(...shuffle(LETTERS.slice(0, total)));
    } else {
      for (let i = 1; i <= total; i++) values.push(i);
      shuffle(values);
    }
    return values;
  }

  function cellSize() {
    const size = parseInt(sizeSel.value, 10);
    const side = Math.min(420, Math.max(280, Math.floor(window.innerWidth * 0.92)));
    return Math.floor((side - (size - 1) * 5) / size);
  }

  function buildGrid() {
    const values = buildValues();
    const size = parseInt(sizeSel.value, 10);
    const cs = cellSize();
    gridEl.style.gridTemplateColumns = `repeat(${size}, ${cs}px)`;
    gridEl.innerHTML = '';
    cells = [];
    values.forEach((v) => {
      const el = document.createElement('div');
      el.className = 'cell';
      el.style.width = el.style.height = cs + 'px';
      if (cs < 44) el.style.fontSize = Math.max(13, Math.floor(cs * 0.45)) + 'px';
      el.textContent = v;
      gridEl.appendChild(el);
      cells.push({ el, value: v });
    });
  }

  function cellAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return cells.find(c => c.el === el) || null;
  }

  // ---------- Игровая логика ----------
  function updateNext() {
    nextLabel.textContent = nextIndex < total ? expectedValue() : '—';
    cells.forEach(c => c.el.classList.remove('next'));
    if (nextIndex < total) {
      const c = cells.find(x => x.value === expectedValue());
      if (c) c.el.classList.add('next');
    }
  }

  function blinkCell(el) {
    el.classList.remove('blink');
    void el.offsetWidth; // перезапуск анимации
    el.classList.add('blink');
    setTimeout(() => el.classList.remove('blink'), 300);
  }

  function markError(el) {
    errors++;
    errLabel.textContent = errors;
    buzz(60);
    if (el) {
      el.classList.remove('error');
      void el.offsetWidth;
      el.classList.add('error');
      setTimeout(() => el.classList.remove('error'), 350);
    }
  }

  function win() {
    running = false;
    clearInterval(timerId);
    const t = ((Date.now() - startTime) / 1000).toFixed(1);
    timeLabel.textContent = t + ' с';
    messageEl.className = '';
    messageEl.textContent = `Готово за ${t} с! Ошибок: ${errors}.`;
    buzz([30, 50, 30]);
  }

  function tryHit(cell) {
    if (!running || !cell) return;
    // В режиме "anywhere" ищем клетку с ожидаемым значением по всей доске
    if (modeSel.value === 'anywhere') {
      const target = cells.find(c => c.value === expectedValue());
      if (!target) return;
      blinkCell(target.el);
      buzz(10);
      nextIndex++;
      foundLabel.textContent = nextIndex;
      if (nextIndex >= total) { win(); return; }
      updateNext();
      return;
    }

    // Обычный и shuffle-режимы: нажатие на конкретную клетку
    if (cell.value !== expectedValue()) {
      markError(cell.el);
      return;
    }
    blinkCell(cell.el);
    buzz(10);
    nextIndex++;
    foundLabel.textContent = nextIndex;

    if (modeSel.value === 'shuffle') shuffleRemaining();
    if (nextIndex >= total) { win(); return; }
    updateNext();
  }

  function shuffleRemaining() {
    const remaining = cells.filter(c => c.value !== undefined && !c.done);
    // Исключаем уже найденные (у них value = null)
    const active = cells.filter(c => c.value !== null);
    const values = shuffle(active.map(c => c.value));
    active.forEach((c, i) => {
      c.value = values[i];
      c.el.textContent = c.value;
    });
    updateNext();
  }

  function start() {
    clearInterval(timerId);
    messageEl.textContent = '';
    total = parseInt(sizeSel.value, 10) ** 2;
    nextIndex = 0;
    errors = 0;
    foundLabel.textContent = '0';
    errLabel.textContent = '0';
    timeLabel.textContent = '0.0 с';
    buildGrid();
    updateNext();
    startTime = Date.now();
    running = true;
    timerId = setInterval(() => {
      if (running) timeLabel.textContent = ((Date.now() - startTime) / 1000).toFixed(1) + ' с';
    }, 100);
  }

  // ---------- Ввод ----------
  gridEl.addEventListener('click', (e) => {
    if (modeSel.value === 'anywhere') {
      // В этом режиме достаточно любого тапа по доске
      if (!running) return;
      const target = cells.find(c => c.value === expectedValue());
      if (target) tryHit(target);
      return;
    }
    tryHit(cellAt(e.clientX, e.clientY));
  });

  // ---------- Меню ----------
  function openMenu() {
    menuOverlay.classList.remove('hidden');
    menuOverlay.setAttribute('aria-hidden', 'false');
  }
  function closeMenu() {
    menuOverlay.classList.add('hidden');
    menuOverlay.setAttribute('aria-hidden', 'true');
  }

  menuBtn.addEventListener('click', openMenu);
  closeMenuBtn.addEventListener('click', closeMenu);
  menuOverlay.addEventListener('click', (e) => {
    if (e.target === menuOverlay) closeMenu();
  });

  [sizeSel, modeSel, typeSel].forEach(el => {
    el.addEventListener('change', () => {
      saveSettings();
      start();
    });
  });

  startBtn.addEventListener('click', start);

  // ---------- Версия и проверка обновлений ----------
  function showVersion() {
    const v = window.APP_VERSION || '—';
    versionLabel.textContent = v;
  }

  async function checkUpdates() {
    if (!('serviceWorker' in navigator)) {
      updateMsg.textContent = 'Service Worker не поддерживается.';
      return;
    }
    updateMsg.textContent = 'Проверка...';
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        updateMsg.textContent = 'SW не зарегистрирован.';
        return;
      }
      await reg.update();
      if (reg.waiting) {
        updateMsg.textContent = 'Доступно обновление. Нажмите «Обновить», чтобы применить.';
        // Показываем кнопку применения
        const applyBtn = document.createElement('button');
        applyBtn.className = 'btn';
        applyBtn.textContent = 'Обновить';
        applyBtn.onclick = () => {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        };
        updateMsg.appendChild(document.createElement('br'));
        updateMsg.appendChild(applyBtn);
      } else {
        updateMsg.textContent = `У вас актуальная версия (${window.APP_VERSION || '—'}).`;
      }
    } catch (e) {
      updateMsg.textContent = 'Ошибка проверки: ' + e.message;
    }
  }

  checkUpdateBtn.addEventListener('click', checkUpdates);

  // Применение обновления после SKIP_WAITING
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    });
  }

  // ---------- Инициализация ----------
  loadSettings();
  showVersion();
  start();

  // Регистрация SW
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { scope: './' })
        .then(reg => {
          // Проверка обновлений при запуске (но без автообновления)
          reg.update();
        })
        .catch(() => { /* офлайн-режим или ошибка — игнорируем */ });
    });
  }
})();
