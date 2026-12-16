/* SIMKEU — interaksi klien */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ===== optimasi gambar unggahan: konversi WebP + perkecil dimensi ===== */
  const canWebp = (() => {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 1;
      return cv.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch (e) { return false; }
  })();
  /** kembalikan dataURL WebP teroptimasi, atau null bila berkas bukan gambar raster / gagal */
  function optimizeImage(file, opts) {
    const o = opts || {};
    const max = Number(o.max || 1600);
    const quality = Number(o.quality || 0.86);
    return new Promise(resolve => {
      if (!file || !/^image\//.test(file.type || '')) return resolve(null);
      if (/svg/i.test(file.type) || /gif/i.test(file.type)) return resolve(null);   // vektor / animasi dibiarkan
      const url = URL.createObjectURL(file);
      const img = new Image();
      const done = v => { try { URL.revokeObjectURL(url); } catch (e) { } resolve(v); };
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) return done(null);
          const scale = Math.min(1, max / Math.max(w, h));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(w * scale));
          cv.height = Math.max(1, Math.round(h * scale));
          const ctx = cv.getContext('2d');
          const out = canWebp
            ? (ctx.drawImage(img, 0, 0, cv.width, cv.height), cv.toDataURL('image/webp', quality))
            : (file.type === 'image/png'
              ? (ctx.drawImage(img, 0, 0, cv.width, cv.height), cv.toDataURL('image/png'))
              : (ctx.fillStyle = '#fff', ctx.fillRect(0, 0, cv.width, cv.height), ctx.drawImage(img, 0, 0, cv.width, cv.height), cv.toDataURL('image/jpeg', quality)));
          if (!out || out.indexOf('data:image/') !== 0) return done(null);
          // hanya pakai hasil optimasi bila benar-benar lebih kecil dari aslinya
          const kb = Math.round(out.length * 0.75 / 1024);
          return done(out.length < file.size * 1.25 ? { dataUrl: out, kb, w: cv.width, h: cv.height } : null);
        } catch (e) { done(null); }
      };
      img.onerror = () => done(null);
      img.src = url;
    });
  }

  /* ===== formatter nominal: pemisah ribuan otomatis (4.500.000) ===== */
  const digitsOf = v => String(v === undefined || v === null ? '' : v).replace(/[^\d]/g, '');
  const moneyVal = el => { const d = digitsOf(el && el.value); return d ? Number(d) : 0; };
  const thousands = d => (d ? Number(d).toLocaleString('id-ID') : '');
  function initMoney(inp) {
    if (!inp || inp.dataset.moneyInit === '1') return;
    inp.dataset.moneyInit = '1';
    inp.type = 'text';
    inp.setAttribute('inputmode', 'numeric');
    inp.value = thousands(digitsOf(inp.value));
    inp.addEventListener('input', () => {
      const end = inp.selectionStart === inp.value.length;
      inp.value = thousands(digitsOf(inp.value));
      if (end) { try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { } }
    });
  }
  $$('input[data-money]').forEach(initMoney);
  /* ===== pemilih tanggal custom untuk semua input type=date ===== */
  const pad2 = n => String(n).padStart(2, '0');
  const dateParts = iso => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d ? { y, m: mo, d } : null;
  };
  const isoOf = (y, m, d) => `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`;
  const todayIso = () => { const d = new Date(); return isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  const displayOf = iso => {
    const p = dateParts(iso);
    return p ? `${pad2(p.d)}/${pad2(p.m)}/${p.y}` : '';
  };
  const monthParts = value => {
    const m = /^(\d{4})-(\d{2})$/.exec(String(value || ''));
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]);
    return mo >= 1 && mo <= 12 ? { y, m: mo } : null;
  };
  const monthOf = (y, m) => `${String(y).padStart(4, '0')}-${pad2(m)}`;
  const parseMonthText = text => {
    let m = /^(\d{4})-(\d{2})$/.exec(String(text || '').trim());
    if (m) return monthParts(`${m[1]}-${m[2]}`) ? `${m[1]}-${m[2]}` : '';
    m = /^(\d{1,2})[\/\-](\d{4})$/.exec(String(text || '').trim());
    if (m) {
      const value = monthOf(Number(m[2]), Number(m[1]));
      return monthParts(value) ? value : '';
    }
    return '';
  };
  const monthInRange = (value, min, max) => {
    if (!monthParts(value)) return false;
    if (min && value < min) return false;
    if (max && value > max) return false;
    return true;
  };
  const parseDateText = text => {
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || '').trim());
    if (m) return dateParts(`${m[1]}-${m[2]}-${m[3]}`) ? `${m[1]}-${m[2]}-${m[3]}` : '';
    m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(String(text || '').trim());
    if (m) {
      const iso = isoOf(Number(m[3]), Number(m[2]), Number(m[1]));
      return dateParts(iso) ? iso : '';
    }
    m = /^(\d{2})(\d{2})(\d{4})$/.exec(String(text || '').trim());
    if (m) {
      const iso = isoOf(Number(m[3]), Number(m[2]), Number(m[1]));
      return dateParts(iso) ? iso : '';
    }
    return '';
  };
  const inRange = (iso, min, max) => {
    if (!dateParts(iso)) return false;
    if (min && iso < min) return false;
    if (max && iso > max) return false;
    return true;
  };
  let activeDatePop = null;
  function closeDatePop() {
    if (!activeDatePop) return;
    activeDatePop.pop.remove();
    activeDatePop.show.setAttribute('aria-expanded', 'false');
    activeDatePop = null;
  }
  function setDate(native, iso, notify = false) {
    if (!native) return;
    const show = native._customDateInput;
    const valid = iso ? inRange(iso, show && show.dataset.min, show && show.dataset.max) : true;
    const value = valid ? String(iso || '') : '';
    native.value = value;
    if (show) {
      show.dataset.iso = value;
      show.value = displayOf(value);
      show.setCustomValidity('');
      if (notify) show.dispatchEvent(new Event('change', { bubbles: true }));
    }
    syncRangeDisplay(native);
  }
  function setMonth(native, value, notify = false) {
    if (!native) return;
    const show = native._customMonthInput;
    const valid = value ? monthInRange(value, show && show.dataset.min, show && show.dataset.max) : true;
    const next = valid ? String(value || '') : '';
    native.value = next;
    if (show) {
      show.dataset.iso = next;
      const p = monthParts(next);
      show.value = p ? `${pad2(p.m)}/${p.y}` : '';
      show.setCustomValidity('');
      if (notify) show.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  /* ===== dropdown pencarian global: native <select> tetap menjadi sumber nilai ===== */
  const searchSelectMenus = [];
  let activeSearchSelect = null;

  function closeSearchSelect() {
    if (!activeSearchSelect) return;
    activeSearchSelect.menu.hidden = true;
    activeSearchSelect.trigger.setAttribute('aria-expanded', 'false');
    activeSearchSelect = null;
  }

  function positionSearchSelect(state) {
    const rect = state.trigger.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 220), window.innerWidth - 16);
    const menuHeight = state.menu.offsetHeight || 260;
    let top = rect.bottom + 6;
    if (top + menuHeight > window.innerHeight - 8 && rect.top - menuHeight - 6 >= 8) {
      top = rect.top - menuHeight - 6;
    }
    state.menu.style.left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left)) + 'px';
    state.menu.style.top = Math.max(8, top) + 'px';
    state.menu.style.width = width + 'px';
  }

  function searchSelectLabel(select) {
    if (select.multiple) {
      const labels = Array.from(select.selectedOptions).map(o => o.textContent.trim()).filter(Boolean);
      return labels.length ? labels.join(', ') : '— Pilih —';
    }
    const option = select.options[select.selectedIndex];
    return option ? option.textContent.trim() : '— Pilih —';
  }

  function renderSearchSelect(state, query = '') {
    const q = String(query || '').trim().toLowerCase();
    const selected = new Set(Array.from(state.select.selectedOptions).map(o => o.value));
    const opts = Array.from(state.select.options).filter(o => o.value !== '' || o.textContent.trim());
    let visible = 0;
    let lastGroup = '';
    state.list.replaceChildren();
    opts.forEach(option => {
      if (option.disabled || option.hidden) return;
      const label = option.textContent.trim();
      if (q && !label.toLowerCase().includes(q)) return;
      const group = option.parentElement && option.parentElement.tagName === 'OPTGROUP'
        ? option.parentElement.label : '';
      if (group && group !== lastGroup) {
        const head = document.createElement('div');
        head.className = 'search-select-group';
        head.textContent = group;
        state.list.appendChild(head);
        lastGroup = group;
      }
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'search-select-option';
      item.setAttribute('role', 'option');
      item.dataset.value = option.value;
      item.setAttribute('aria-selected', String(selected.has(option.value)));
      item.innerHTML = `<span>${label.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))}</span><b aria-hidden="true">${selected.has(option.value) ? '✓' : ''}</b>`;
      item.addEventListener('click', () => {
        if (state.select.multiple) option.selected = !option.selected;
        else state.select.value = option.value;
        state.select.dispatchEvent(new Event('input', { bubbles: true }));
        state.select.dispatchEvent(new Event('change', { bubbles: true }));
        updateSearchSelect(state);
        if (state.select.multiple) renderSearchSelect(state, state.search.value);
        else {
          closeSearchSelect();
          state.trigger.focus();
        }
      });
      state.list.appendChild(item);
      visible++;
    });
    if (!visible) {
      const empty = document.createElement('div');
      empty.className = 'search-select-empty';
      empty.textContent = 'Pilihan tidak ditemukan';
      state.list.appendChild(empty);
    }
  }

  function updateSearchSelect(state) {
    state.trigger.textContent = '';
    const text = document.createElement('span');
    text.className = 'search-select-text';
    text.textContent = searchSelectLabel(state.select);
    const chevron = document.createElement('span');
    chevron.className = 'search-select-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = '⌄';
    state.trigger.append(text, chevron);
    state.trigger.disabled = state.select.disabled;
    state.trigger.setAttribute('aria-label', 'Pilih ' + text.textContent);
  }

  function openSearchSelect(state) {
    if (state.select.disabled) return;
    if (activeSearchSelect === state) return closeSearchSelect();
    closeSearchSelect();
    activeSearchSelect = state;
    state.search.value = '';
    renderSearchSelect(state);
    state.menu.hidden = false;
    state.trigger.setAttribute('aria-expanded', 'true');
    positionSearchSelect(state);
    setTimeout(() => state.search.focus(), 0);
  }

  function initSearchSelect(select) {
    if (!select || select.dataset.searchSelect === '1' || select.dataset.nativeSelect === '1'
      || select.matches('.date-month,.date-year')) return;
    select.dataset.searchSelect = '1';
    const wrap = document.createElement('div');
    wrap.className = 'search-select';
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'search-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    wrap.appendChild(trigger);

    const menu = document.createElement('div');
    menu.className = 'search-select-menu';
    menu.hidden = true;
    if (select.multiple) menu.setAttribute('data-multiple', '1');
    menu.innerHTML = '<div class="search-select-search"><span aria-hidden="true">⌕</span><input type="text" placeholder="Cari pilihan…" autocomplete="off"></div><div class="search-select-list" role="listbox"></div>';
    document.body.appendChild(menu);
    const search = menu.querySelector('input');
    const list = menu.querySelector('.search-select-list');
    const state = { select, wrap, trigger, menu, search, list };
    searchSelectMenus.push(state);

    trigger.addEventListener('click', () => openSearchSelect(state));
    trigger.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openSearchSelect(state);
      }
    });
    search.addEventListener('input', () => renderSearchSelect(state, search.value));
    search.addEventListener('keydown', e => {
      const items = Array.from(list.querySelectorAll('.search-select-option'));
      const current = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSearchSelect();
        trigger.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        (items[Math.min(items.length - 1, current + 1)] || items[0])?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        (items[Math.max(0, current - 1)] || items[items.length - 1])?.focus();
      } else if (e.key === 'Enter' && items.length === 1) {
        e.preventDefault();
        items[0].click();
      }
    });
    list.addEventListener('keydown', e => {
      const items = Array.from(list.querySelectorAll('.search-select-option'));
      const current = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSearchSelect();
        trigger.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        (items[Math.min(items.length - 1, current + 1)] || items[0])?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        (items[Math.max(0, current - 1)] || items[items.length - 1])?.focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        document.activeElement?.click();
      }
    });
    select.addEventListener('change', () => updateSearchSelect(state));
    select.addEventListener('input', () => updateSearchSelect(state));
    if (select.form) select.form.addEventListener('reset', () => setTimeout(() => updateSearchSelect(state), 0));
    const observer = new MutationObserver(() => {
      updateSearchSelect(state);
      if (activeSearchSelect === state) renderSearchSelect(state, search.value);
    });
    observer.observe(select, { attributes: true, childList: true, subtree: true });
    updateSearchSelect(state);
  }

  $$('select').forEach(initSearchSelect);
  const searchSelectObserver = new MutationObserver(mutations => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches('select')) initSearchSelect(node);
        node.querySelectorAll('select').forEach(initSearchSelect);
      }
    }
  });
  searchSelectObserver.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', e => {
    if (!activeSearchSelect) return;
    if (!activeSearchSelect.wrap.contains(e.target) && !activeSearchSelect.menu.contains(e.target)) closeSearchSelect();
  });
  window.addEventListener('resize', closeSearchSelect);
  window.addEventListener('resize', keepRangePopAnchored);
  window.addEventListener('scroll', e => {
    if (!activeSearchSelect) return;
    const target = e.target;
    if (target && (target === activeSearchSelect.menu || activeSearchSelect.menu.contains(target))) return;
    closeSearchSelect();
  }, true);
  window.addEventListener('scroll', keepRangePopAnchored, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeSearchSelect();
  });

  function positionDatePop(pop, show) {
    const rect = show.getBoundingClientRect();
    const w = Math.min(330, window.innerWidth - 16);
    const h = pop.offsetHeight || 360;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, rect.left));
    let top = rect.bottom + 6;
    if (top + h > window.innerHeight - 8 && rect.top - h - 6 >= 8) top = rect.top - h - 6;
    pop.style.left = left + 'px';
    pop.style.top = Math.max(8, top) + 'px';
    pop.style.width = w + 'px';
  }
  function keepRangePopAnchored() {
    if (!activeDatePop || !activeDatePop.pop.classList.contains('date-range-popover')) return;
    const rect = activeDatePop.show.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      closeDatePop();
      return;
    }
    positionRangePop(activeDatePop.pop, activeDatePop.show);
  }
  function openDatePop(show) {
    const native = show && show._customDateInput;
    if (!native || show.disabled) return;
    closeDatePop();
    const pop = document.createElement('div');
    pop.className = 'date-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Pilih tanggal');
    document.body.appendChild(pop);
    activeDatePop = { pop, show };
    show.setAttribute('aria-expanded', 'true');
    const initial = dateParts(native.value) || dateParts(todayIso());
    const state = { year: initial.y, month: initial.m, selected: native.value };
    const min = show.dataset.min || '';
    const max = show.dataset.max || '';
    const minP = dateParts(min), maxP = dateParts(max);
    const minYear = minP ? minP.y : 1900;
    const maxYear = maxP ? maxP.y : 2100;
    const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const render = () => {
      pop.replaceChildren();
      const head = document.createElement('div');
      head.className = 'date-popover-head';
      const prev = document.createElement('button');
      prev.type = 'button'; prev.className = 'date-nav'; prev.textContent = '‹'; prev.setAttribute('aria-label', 'Bulan sebelumnya');
      const month = document.createElement('select');
      month.className = 'date-month'; month.setAttribute('aria-label', 'Bulan');
      monthNames.forEach((name, i) => { const o = document.createElement('option'); o.value = String(i + 1); o.textContent = name; month.appendChild(o); });
      month.value = String(state.month);
      const year = document.createElement('select');
      year.className = 'date-year'; year.setAttribute('aria-label', 'Tahun');
      for (let y = minYear; y <= maxYear; y++) { const o = document.createElement('option'); o.value = String(y); o.textContent = String(y); year.appendChild(o); }
      year.value = String(state.year);
      const next = document.createElement('button');
      next.type = 'button'; next.className = 'date-nav'; next.textContent = '›'; next.setAttribute('aria-label', 'Bulan berikutnya');
      head.append(prev, month, year, next);
      pop.appendChild(head);
      const week = document.createElement('div');
      week.className = 'date-popover-week';
      ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].forEach(x => { const s = document.createElement('span'); s.textContent = x; week.appendChild(s); });
      pop.appendChild(week);
      const grid = document.createElement('div');
      grid.className = 'date-popover-grid';
      const first = (new Date(state.year, state.month - 1, 1).getDay() + 6) % 7;
      const days = new Date(state.year, state.month, 0).getDate();
      const prevDays = new Date(state.year, state.month - 1, 0).getDate();
      for (let i = 0; i < 42; i++) {
        let y = state.year, m = state.month, d;
        if (i < first) { d = prevDays - first + i + 1; m--; if (m < 1) { m = 12; y--; } }
        else if (i >= first + days) { d = i - first - days + 1; m++; if (m > 12) { m = 1; y++; } }
        else d = i - first + 1;
        const iso = isoOf(y, m, d);
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'date-cal-day'; btn.textContent = String(d); btn.dataset.date = iso;
        if (i < first || i >= first + days) btn.classList.add('is-outside');
        if (iso === state.selected) btn.classList.add('is-selected');
        if (iso === todayIso()) btn.classList.add('is-today');
        if (!inRange(iso, min, max)) { btn.disabled = true; btn.classList.add('is-disabled'); }
        btn.addEventListener('click', () => { setDate(native, iso, true); closeDatePop(); });
        grid.appendChild(btn);
      }
      pop.appendChild(grid);
      const foot = document.createElement('div');
      foot.className = 'date-popover-foot';
      const today = document.createElement('button');
      today.type = 'button'; today.textContent = 'Hari ini';
      today.disabled = !inRange(todayIso(), min, max);
      today.addEventListener('click', () => { setDate(native, todayIso(), true); closeDatePop(); });
      const clear = document.createElement('button');
      clear.type = 'button'; clear.textContent = 'Kosongkan';
      clear.disabled = show.required;
      clear.addEventListener('click', () => { setDate(native, '', true); closeDatePop(); });
      foot.append(today, clear); pop.appendChild(foot);
      prev.addEventListener('click', () => {
        state.month--; if (state.month < 1) { state.month = 12; state.year--; }
        if (state.year < minYear) { state.year = minYear; state.month = 1; }
        render();
      });
      next.addEventListener('click', () => {
        state.month++; if (state.month > 12) { state.month = 1; state.year++; }
        if (state.year > maxYear) { state.year = maxYear; state.month = 12; }
        render();
      });
      month.addEventListener('change', () => { state.month = Number(month.value); render(); });
      year.addEventListener('change', () => { state.year = Number(year.value); render(); });
      positionDatePop(pop, show);
    };
    render();
    const outside = e => {
      if (!pop.contains(e.target) && e.target !== show && !e.target.closest('.date-custom-btn')) closeDatePop();
    };
    const esc = e => { if (e.key === 'Escape') closeDatePop(); };
    document.addEventListener('pointerdown', outside, { once: true });
    document.addEventListener('keydown', esc, { once: true });
  }
  function rangePair(native) {
    const name = String(native && native.name || '');
    const pairs = [['from', 'to'], ['dari', 'sampai'], ['tanggal_mulai', 'tanggal_selesai']];
    const pair = pairs.find(p => p.includes(name));
    if (!pair || !native.form) return null;
    const start = native.form.elements.namedItem(pair[0]);
    const end = native.form.elements.namedItem(pair[1]);
    if (!start || !end || start === end) return null;
    return { start, end, isStart: name === pair[0] };
  }
  function syncRangeDisplay(native) {
    const pair = rangePair(native);
    if (!pair) return;
    const startShow = pair.start._customDateInput;
    const endShow = pair.end._customDateInput;
    if (!startShow || !endShow) return;
    const start = pair.start.value || '';
    const end = pair.end.value || '';
    startShow.value = start && end ? `${displayOf(start)} – ${displayOf(end)}`
      : start ? `${displayOf(start)} – ...`
        : end ? `... – ${displayOf(end)}`
          : '';
    startShow.dataset.iso = start && end ? `${start}/${end}` : start || end;
  }
  function setupRangeDatePair(start, end) {
    if (!start || !end || start.dataset.rangePair === '1') return;
    initDate(start);
    initDate(end);
    const startShow = start._customDateInput;
    const endShow = end._customDateInput;
    if (!startShow || !endShow) return;
    start.dataset.rangePair = '1';
    end.dataset.rangePair = '1';
    startShow.setAttribute('aria-label', 'Rentang Tanggal');
    startShow.setAttribute('placeholder', 'DD/MM/YYYY – DD/MM/YYYY');
    endShow.required = false;
    const startField = start.closest('.field,.pb-field') || start.parentElement;
    const endField = end.closest('.field,.pb-field') || end.parentElement;
    if (startField) {
      startField.classList.add('date-range-field');
      const label = startField.querySelector(':scope > label');
      if (label) label.textContent = 'Rentang Tanggal';
    }
    if (endField) {
      endField.classList.add('date-range-end');
      endField.hidden = true;
      endField.setAttribute('aria-hidden', 'true');
    }
    syncRangeDisplay(start);
    if (start.form) start.form.addEventListener('reset', () => setTimeout(() => syncRangeDisplay(start), 0));
  }
  function openRangePop(show) {
    const native = show && show._customDateInput;
    const pair = rangePair(native);
    if (!native || !pair || show.disabled) return;
    closeDatePop();
    const pop = document.createElement('div');
    pop.className = 'date-popover date-range-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Pilih rentang tanggal');
    document.body.appendChild(pop);
    activeDatePop = { pop, show };
    show.setAttribute('aria-expanded', 'true');
    const startNative = pair.start, endNative = pair.end;
    const startShow = startNative._customDateInput, endShow = endNative._customDateInput;
    const initial = dateParts(startNative.value) || dateParts(endNative.value) || dateParts(todayIso());
    const state = {
      year: initial.y,
      month: initial.m,
      start: startNative.value || '',
      end: endNative.value || ''
    };
    const min = startShow ? startShow.dataset.min : '';
    const max = endShow ? endShow.dataset.max : '';
    const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const addMonth = (year, month, delta) => {
      const d = new Date(year, month - 1 + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    };
    const renderMonth = (year, month) => {
      const panel = document.createElement('div');
      panel.className = 'date-range-month';
      const title = document.createElement('div');
      title.className = 'date-range-title';
      title.textContent = `${monthNames[month - 1]} ${year}`;
      panel.appendChild(title);
      const week = document.createElement('div');
      week.className = 'date-popover-week';
      ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].forEach(x => {
        const s = document.createElement('span'); s.textContent = x; week.appendChild(s);
      });
      panel.appendChild(week);
      const grid = document.createElement('div');
      grid.className = 'date-popover-grid';
      const first = (new Date(year, month - 1, 1).getDay() + 6) % 7;
      const days = new Date(year, month, 0).getDate();
      const prevDays = new Date(year, month - 1, 0).getDate();
      for (let i = 0; i < 42; i++) {
        let y = year, m = month, d;
        if (i < first) { d = prevDays - first + i + 1; m--; if (m < 1) { m = 12; y--; } }
        else if (i >= first + days) { d = i - first - days + 1; m++; if (m > 12) { m = 1; y++; } }
        else d = i - first + 1;
        const iso = isoOf(y, m, d);
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'date-cal-day'; btn.textContent = String(d); btn.dataset.date = iso;
        if (i < first || i >= first + days) btn.classList.add('is-outside');
        if (iso === todayIso()) btn.classList.add('is-today');
        if (iso === state.start || iso === state.end) btn.classList.add('is-selected');
        if (state.start && state.end && iso > state.start && iso < state.end) btn.classList.add('is-in-range');
        if (!inRange(iso, min, max)) { btn.disabled = true; btn.classList.add('is-disabled'); }
        btn.addEventListener('click', () => {
          if (!state.start || state.end || iso < state.start) {
            state.start = iso; state.end = '';
          } else {
            state.end = iso;
          }
          render();
        });
        grid.appendChild(btn);
      }
      panel.appendChild(grid);
      return panel;
    };
    const render = () => {
      pop.replaceChildren();
      const head = document.createElement('div');
      head.className = 'date-range-head';
      const prev = document.createElement('button');
      prev.type = 'button'; prev.className = 'date-nav'; prev.textContent = '‹'; prev.setAttribute('aria-label', 'Bulan sebelumnya');
      const label = document.createElement('div');
      label.className = 'date-range-label';
      label.textContent = state.start && state.end
        ? `${displayOf(state.start)} – ${displayOf(state.end)}`
        : state.start ? `${displayOf(state.start)} – ...` : 'Pilih tanggal mulai dan selesai';
      const next = document.createElement('button');
      next.type = 'button'; next.className = 'date-nav'; next.textContent = '›'; next.setAttribute('aria-label', 'Bulan berikutnya');
      head.append(prev, label, next);
      pop.appendChild(head);
      const months = document.createElement('div');
      months.className = 'date-range-months';
      months.appendChild(renderMonth(state.year, state.month));
      const nextMonth = addMonth(state.year, state.month, 1);
      months.appendChild(renderMonth(nextMonth.year, nextMonth.month));
      pop.appendChild(months);
      const foot = document.createElement('div');
      foot.className = 'date-popover-foot';
      const cancel = document.createElement('button');
      cancel.type = 'button'; cancel.textContent = 'Batal';
      cancel.addEventListener('click', () => closeDatePop());
      const apply = document.createElement('button');
      apply.type = 'button'; apply.className = 'date-range-apply'; apply.textContent = 'Pilih';
      apply.disabled = !state.start || !state.end;
      apply.addEventListener('click', () => {
        setDate(startNative, state.start, true);
        setDate(endNative, state.end, true);
        syncRangeDisplay(startNative);
        closeDatePop();
      });
      foot.append(cancel, apply);
      pop.appendChild(foot);
      prev.addEventListener('click', () => {
        const prevMonth = addMonth(state.year, state.month, -1);
        state.year = prevMonth.year; state.month = prevMonth.month; render();
      });
      next.addEventListener('click', () => {
        const nextMonth = addMonth(state.year, state.month, 1);
        state.year = nextMonth.year; state.month = nextMonth.month; render();
      });
      positionRangePop(pop, show);
    };
    render();
    const outside = e => {
      if (!pop.contains(e.target) && e.target !== show && !e.target.closest('.date-custom-btn')) closeDatePop();
    };
    const esc = e => { if (e.key === 'Escape') closeDatePop(); };
    document.addEventListener('pointerdown', outside, { once: true });
    document.addEventListener('keydown', esc, { once: true });
  }
  function positionRangePop(pop, show) {
    const rect = show.getBoundingClientRect();
    const w = Math.min(720, window.innerWidth - 16);
    const h = pop.offsetHeight || 420;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, rect.left));
    let top = rect.bottom + 6;
    if (top + h > window.innerHeight - 8 && rect.top - h - 6 >= 8) top = rect.top - h - 6;
    pop.style.left = left + 'px';
    pop.style.top = Math.max(8, top) + 'px';
    pop.style.width = w + 'px';
  }
  function openMonthPop(show) {
    const native = show && show._customMonthInput;
    if (!native || show.disabled || show.readOnly) return;
    closeDatePop();
    const pop = document.createElement('div');
    pop.className = 'date-popover month-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Pilih bulan');
    document.body.appendChild(pop);
    activeDatePop = { pop, show };
    show.setAttribute('aria-expanded', 'true');
    const initial = monthParts(native.value) || monthParts(todayIso().slice(0, 7));
    const state = { year: initial.y, selected: native.value };
    const min = show.dataset.min || '', max = show.dataset.max || '';
    const minP = monthParts(min), maxP = monthParts(max);
    const minYear = minP ? minP.y : 1900;
    const maxYear = maxP ? maxP.y : 2100;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const render = () => {
      pop.replaceChildren();
      const head = document.createElement('div');
      head.className = 'date-popover-head month-popover-head';
      const prev = document.createElement('button');
      prev.type = 'button'; prev.className = 'date-nav'; prev.textContent = '‹'; prev.setAttribute('aria-label', 'Tahun sebelumnya');
      const year = document.createElement('select');
      year.className = 'date-year'; year.setAttribute('aria-label', 'Tahun');
      for (let y = minYear; y <= maxYear; y++) { const o = document.createElement('option'); o.value = String(y); o.textContent = String(y); year.appendChild(o); }
      year.value = String(state.year);
      const next = document.createElement('button');
      next.type = 'button'; next.className = 'date-nav'; next.textContent = '›'; next.setAttribute('aria-label', 'Tahun berikutnya');
      head.append(prev, year, next); pop.appendChild(head);
      const grid = document.createElement('div');
      grid.className = 'month-popover-grid';
      monthNames.forEach((name, i) => {
        const value = monthOf(state.year, i + 1);
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'month-cal-btn'; btn.textContent = name; btn.dataset.month = value;
        if (value === state.selected) btn.classList.add('is-selected');
        if (value === todayIso().slice(0, 7)) btn.classList.add('is-today');
        if (!monthInRange(value, min, max)) { btn.disabled = true; btn.classList.add('is-disabled'); }
        btn.addEventListener('click', () => { setMonth(native, value, true); closeDatePop(); });
        grid.appendChild(btn);
      });
      pop.appendChild(grid);
      const foot = document.createElement('div');
      foot.className = 'date-popover-foot';
      const today = document.createElement('button');
      today.type = 'button'; today.textContent = 'Bulan ini';
      today.disabled = !monthInRange(todayIso().slice(0, 7), min, max);
      today.addEventListener('click', () => { setMonth(native, todayIso().slice(0, 7), true); closeDatePop(); });
      const clear = document.createElement('button');
      clear.type = 'button'; clear.textContent = 'Kosongkan';
      clear.disabled = show.required;
      clear.addEventListener('click', () => { setMonth(native, '', true); closeDatePop(); });
      foot.append(today, clear); pop.appendChild(foot);
      prev.addEventListener('click', () => { state.year--; if (state.year < minYear) state.year = minYear; render(); });
      next.addEventListener('click', () => { state.year++; if (state.year > maxYear) state.year = maxYear; render(); });
      year.addEventListener('change', () => { state.year = Number(year.value); render(); });
      positionDatePop(pop, show);
    };
    render();
    const outside = e => {
      if (!pop.contains(e.target) && e.target !== show && !e.target.closest('.date-custom-btn')) closeDatePop();
    };
    const esc = e => { if (e.key === 'Escape') closeDatePop(); };
    document.addEventListener('pointerdown', outside, { once: true });
    document.addEventListener('keydown', esc, { once: true });
  }
  function initDate(native) {
    if (!native || native.dataset.nativeDate === '1' || native.type !== 'date') return;
    const originalId = native.id || '';
    const originalName = native.name || '';
    const originalForm = native.getAttribute('form') || '';
    const originalRequired = native.required;
    const originalDisabled = native.disabled;
    const originalMin = native.min || '';
    const originalMax = native.max || '';
    const originalClass = native.className || '';
    const originalStyle = native.getAttribute('style') || '';
    const originalTitle = native.getAttribute('title') || '';
    const originalLabel = native.getAttribute('aria-label') || '';
    const dataAttrs = Array.from(native.attributes).filter(a => a.name.indexOf('data-') === 0);
    const wrap = document.createElement('div');
    wrap.className = 'date-custom';
    const show = document.createElement('input');
    show.type = 'text'; show.className = `${originalClass} date-custom-input`.trim();
    show.setAttribute('inputmode', 'numeric'); show.setAttribute('autocomplete', 'off');
    show.setAttribute('placeholder', 'DD/MM/YYYY'); show.setAttribute('aria-haspopup', 'dialog');
    show.setAttribute('aria-expanded', 'false'); show.dataset.customDate = '1';
    show.dataset.min = originalMin; show.dataset.max = originalMax;
    show.required = originalRequired; show.disabled = originalDisabled;
    if (originalForm) show.setAttribute('form', originalForm);
    if (originalStyle) show.setAttribute('style', originalStyle);
    if (originalTitle) show.setAttribute('title', originalTitle);
    show.setAttribute('aria-label', originalLabel || 'Tanggal');
    dataAttrs.forEach(a => show.setAttribute(a.name, a.value));
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'date-custom-btn'; btn.setAttribute('aria-label', 'Buka kalender');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>';
    if (originalId) { show.id = originalId; native.id = originalId + '-native'; }
    native.name = originalName; native.type = 'hidden'; native.dataset.nativeDate = '1';
    native.required = false; native.removeAttribute('min'); native.removeAttribute('max');
    native.removeAttribute('class'); native.removeAttribute('style'); native.removeAttribute('title');
    native.removeAttribute('aria-label'); native.removeAttribute('placeholder');
    dataAttrs.forEach(a => native.removeAttribute(a.name));
    native._customDateInput = show; show._customDateInput = native;
    show.dataset.iso = native.value || '';
    show.value = displayOf(native.value);
    native.parentNode.insertBefore(wrap, native);
    wrap.append(native, show, btn);
    show.addEventListener('focus', () => { show.setCustomValidity(''); });
    show.addEventListener('input', () => {
      const parsed = parseDateText(show.value);
      const iso = parsed && inRange(parsed, show.dataset.min, show.dataset.max) ? parsed : '';
      show.dataset.iso = iso; native.value = iso;
      show.setCustomValidity(parsed && !iso ? 'Tanggal di luar batas'
        : iso || !show.value ? '' : 'Gunakan format DD/MM/YYYY');
    });
    show.addEventListener('blur', () => {
      const parsed = parseDateText(show.value);
      if (show.value && (!parsed || !inRange(parsed, show.dataset.min, show.dataset.max))) {
        show.setCustomValidity(parsed ? 'Tanggal di luar batas' : 'Gunakan format DD/MM/YYYY');
        show.reportValidity();
      } else {
        show.value = displayOf(native.value);
        show.setCustomValidity('');
      }
    });
    show.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); openDatePop(show); }
    });
    show.addEventListener('click', () => rangePair(native) ? openRangePop(show) : openDatePop(show));
    btn.addEventListener('click', () => rangePair(native) ? openRangePop(show) : openDatePop(show));
  }
  function initMonth(native) {
    if (!native || native.dataset.nativeMonth === '1' || native.type !== 'month') return;
    const originalId = native.id || '', originalName = native.name || '';
    const originalForm = native.getAttribute('form') || '';
    const originalRequired = native.required, originalDisabled = native.disabled, originalReadOnly = native.readOnly;
    const originalMin = native.min || '', originalMax = native.max || '';
    const originalClass = native.className || '', originalStyle = native.getAttribute('style') || '';
    const originalTitle = native.getAttribute('title') || '', originalLabel = native.getAttribute('aria-label') || '';
    const dataAttrs = Array.from(native.attributes).filter(a => a.name.indexOf('data-') === 0);
    const wrap = document.createElement('div'); wrap.className = 'date-custom';
    const show = document.createElement('input');
    show.type = 'text'; show.className = `${originalClass} date-custom-input`.trim();
    show.setAttribute('inputmode', 'numeric'); show.setAttribute('autocomplete', 'off');
    show.setAttribute('placeholder', 'MM/YYYY'); show.setAttribute('aria-haspopup', 'dialog');
    show.setAttribute('aria-expanded', 'false'); show.dataset.customMonth = '1';
    show.dataset.min = originalMin; show.dataset.max = originalMax;
    show.required = originalRequired; show.disabled = originalDisabled; show.readOnly = originalReadOnly;
    if (originalForm) show.setAttribute('form', originalForm);
    if (originalStyle) show.setAttribute('style', originalStyle);
    if (originalTitle) show.setAttribute('title', originalTitle);
    show.setAttribute('aria-label', originalLabel || 'Bulan');
    dataAttrs.forEach(a => show.setAttribute(a.name, a.value));
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'date-custom-btn'; btn.setAttribute('aria-label', 'Buka pemilih bulan');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>';
    btn.disabled = originalDisabled || originalReadOnly;
    if (originalId) { show.id = originalId; native.id = originalId + '-native'; }
    native.name = originalName; native.type = 'hidden'; native.dataset.nativeMonth = '1';
    native.required = false; native.removeAttribute('min'); native.removeAttribute('max');
    native.removeAttribute('class'); native.removeAttribute('style'); native.removeAttribute('title');
    native.removeAttribute('aria-label'); native.removeAttribute('placeholder');
    dataAttrs.forEach(a => native.removeAttribute(a.name));
    native._customMonthInput = show; show._customMonthInput = native;
    show.dataset.iso = native.value || '';
    const p = monthParts(native.value);
    show.value = p ? `${pad2(p.m)}/${p.y}` : '';
    native.parentNode.insertBefore(wrap, native); wrap.append(native, show, btn);
    show.addEventListener('focus', () => show.setCustomValidity(''));
    show.addEventListener('input', () => {
      const parsed = parseMonthText(show.value);
      const value = parsed && monthInRange(parsed, show.dataset.min, show.dataset.max) ? parsed : '';
      show.dataset.iso = value; native.value = value;
      show.setCustomValidity(parsed && !value ? 'Bulan di luar batas'
        : value || !show.value ? '' : 'Gunakan format MM/YYYY');
    });
    show.addEventListener('blur', () => {
      const parsed = parseMonthText(show.value);
      if (show.value && (!parsed || !monthInRange(parsed, show.dataset.min, show.dataset.max))) {
        show.setCustomValidity(parsed ? 'Bulan di luar batas' : 'Gunakan format MM/YYYY'); show.reportValidity();
      } else {
        const q = monthParts(native.value);
        show.value = q ? `${pad2(q.m)}/${q.y}` : '';
        show.setCustomValidity('');
      }
    });
    show.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); openMonthPop(show); }
    });
    show.addEventListener('click', () => openMonthPop(show));
    btn.addEventListener('click', () => openMonthPop(show));
  }
  function initCustomDates(root) {
    const scope = root || document;
    const pairNames = [['from', 'to'], ['dari', 'sampai'], ['tanggal_mulai', 'tanggal_selesai']];
    const forms = scope.nodeType === 1 && scope.matches('form') ? [scope] : Array.from(scope.querySelectorAll ? scope.querySelectorAll('form') : []);
    if (scope === document) forms.push(...Array.from(document.forms));
    const seen = new Set();
    forms.forEach(form => {
      pairNames.forEach(pair => {
        const start = form.elements.namedItem(pair[0]);
        const end = form.elements.namedItem(pair[1]);
        if (!start || !end || seen.has(start) || seen.has(end)) return;
        seen.add(start); seen.add(end);
        setupRangeDatePair(start, end);
      });
    });
    const dateInputs = scope.nodeType === 1 && scope.matches('input[type=date]')
      ? [scope] : Array.from(scope.querySelectorAll ? scope.querySelectorAll('input[type=date]') : []);
    for (const start of dateInputs) {
      if (start.dataset.rangePair === '1') continue;
      const pair = pairNames.find(p => p[0] === start.name);
      if (!pair) continue;
      const root = start.form || start.closest('form') || scope;
      const end = root && root.elements ? root.elements.namedItem(pair[1]) : null;
      if (!end || seen.has(start) || seen.has(end)) continue;
      seen.add(start); seen.add(end);
      setupRangeDatePair(start, end);
    }
    if (scope.nodeType === 1 && scope.matches('input[type=date]')) initDate(scope);
    if (scope.nodeType === 1 && scope.matches('input[type=month]')) initMonth(scope);
    if (scope.querySelectorAll) scope.querySelectorAll('input[type=date],input[type=month]').forEach(el => {
      if (el.dataset.rangePair === '1') return;
      if (el.type === 'month') initMonth(el); else initDate(el);
    });
  }
  window.__simkeu = { initMoney, initDate, setDate, initMonth, setMonth };
  initCustomDates(document);
  const dateObserver = new MutationObserver(mutations => {
    mutations.forEach(m => m.addedNodes.forEach(n => {
      if (n && n.nodeType === 1) initCustomDates(n);
    }));
  });
  dateObserver.observe(document.documentElement, { childList: true, subtree: true });
  // sebelum dikirim ke server, buang titik pemisah ribuan
  document.addEventListener('submit', e => {
    const f = e.target;
    if (!f || !f.querySelectorAll) return;
    f.querySelectorAll('input[data-money]').forEach(i => { i.value = digitsOf(i.value); });
  }, true);

  /* Konfirmasi memakai dialog aplikasi, bukan dialog bawaan browser. */
  const confirmedSubmits = new WeakSet();
  const confirmedClicks = new WeakSet();
  const pendingClickConfirm = new WeakMap();
  let confirmQueue = Promise.resolve();
  function confirmInApp(message) {
    const show = () => new Promise(resolve => {
      let dialog = document.getElementById('appConfirmDialog');
      if (!dialog) {
        dialog = document.createElement('div');
        dialog.id = 'appConfirmDialog';
        dialog.className = 'modal app-confirm';
        dialog.setAttribute('aria-hidden', 'true');
        dialog.innerHTML = `<div class="modal-box app-confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="appConfirmTitle" aria-describedby="appConfirmMessage">
          <div class="app-confirm-top"><div class="app-confirm-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5 21 20H3L12 3.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17" r="1" fill="currentColor"/></svg></div></div>
          <div class="app-confirm-copy"><h3 id="appConfirmTitle">Konfirmasi Tindakan</h3><p class="app-confirm-message" id="appConfirmMessage"></p></div>
          <div class="app-confirm-actions"><button class="btn" type="button" data-confirm-cancel>Batal</button><button class="btn btn-primary" type="button" data-confirm-ok>Ya, Lanjutkan</button></div>
        </div>`;
        document.body.appendChild(dialog);
      }

      const cancel = dialog.querySelector('[data-confirm-cancel]');
      const accept = dialog.querySelector('[data-confirm-ok]');
      const box = dialog.querySelector('.modal-box');
      const previousFocus = document.activeElement;
      const messageEl = dialog.querySelector('#appConfirmMessage');
      const titleEl = dialog.querySelector('#appConfirmTitle');
      let settled = false;
      const text = String(message || 'Apakah Anda yakin ingin melanjutkan?');
      const danger = /\b(hapus|delete|reset|bersihkan|kosongkan|nonaktifkan)\b/i.test(text);
      messageEl.textContent = text;
      titleEl.textContent = danger ? 'Konfirmasi Penghapusan' : 'Konfirmasi Tindakan';
      dialog.classList.toggle('is-danger', danger);
      accept.textContent = danger ? 'Ya, Hapus' : 'Ya, Lanjutkan';
      const finish = yes => {
        if (settled) return;
        settled = true;
        dialog.classList.remove('show');
        dialog.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('confirm-open');
        dialog.removeEventListener('click', onClick);
        dialog.removeEventListener('keydown', onKeydown);
        if (previousFocus && previousFocus.isConnected && previousFocus.focus) previousFocus.focus();
        resolve(yes);
      };
      const onClick = e => {
        if (e.target.closest('[data-confirm-cancel]')) finish(false);
        else if (e.target.closest('[data-confirm-ok]')) finish(true);
      };
      const onKeydown = e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
          return;
        }
        if (e.key !== 'Tab') return;
        const focusable = Array.from(box.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
        if (!focusable.length) { e.preventDefault(); return; }
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      };
      dialog.addEventListener('click', onClick);
      dialog.addEventListener('keydown', onKeydown);
      dialog.classList.add('show');
      dialog.setAttribute('aria-hidden', 'false');
      document.body.classList.add('confirm-open');
      cancel.focus();
    });
    const result = confirmQueue.then(show, show);
    confirmQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  function noticeInApp(message) {
    const show = () => new Promise(resolve => {
      let dialog = document.getElementById('appNoticeDialog');
      if (!dialog) {
        dialog = document.createElement('div');
        dialog.id = 'appNoticeDialog';
        dialog.className = 'modal app-confirm app-notice';
        dialog.setAttribute('aria-hidden', 'true');
        dialog.innerHTML = `<div class="modal-box app-confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="appNoticeTitle" aria-describedby="appNoticeMessage">
          <div class="app-confirm-top"><div class="app-confirm-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v5M12 8h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></div></div>
          <div class="app-confirm-copy"><h3 id="appNoticeTitle">Perlu Perhatian</h3><p class="app-confirm-message" id="appNoticeMessage"></p></div>
          <div class="app-confirm-actions"><button class="btn btn-primary" type="button" data-notice-close>Tutup</button></div>
        </div>`;
        document.body.appendChild(dialog);
      }
      const close = dialog.querySelector('[data-notice-close]');
      const box = dialog.querySelector('.modal-box');
      const previousFocus = document.activeElement;
      let settled = false;
      dialog.querySelector('#appNoticeMessage').textContent = String(message || '');
      const finish = () => {
        if (settled) return;
        settled = true;
        dialog.classList.remove('show');
        dialog.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('confirm-open');
        dialog.removeEventListener('click', onClick);
        dialog.removeEventListener('keydown', onKeydown);
        if (previousFocus && previousFocus.isConnected && previousFocus.focus) previousFocus.focus();
        resolve();
      };
      const onClick = e => {
        if (e.target.closest('[data-notice-close]') || e.target === dialog) finish();
      };
      const onKeydown = e => {
        if (e.key === 'Escape') { e.preventDefault(); finish(); return; }
        if (e.key !== 'Tab') return;
        const focusable = Array.from(box.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
        if (focusable.length) { e.preventDefault(); focusable[0].focus(); }
      };
      dialog.addEventListener('click', onClick);
      dialog.addEventListener('keydown', onKeydown);
      dialog.classList.add('show');
      dialog.setAttribute('aria-hidden', 'false');
      document.body.classList.add('confirm-open');
      close.focus();
    });
    const result = confirmQueue.then(show, show);
    confirmQueue = result.then(() => undefined, () => undefined);
    return result;
  }
  window.simkolaAlert = message => noticeInApp(message);

  /* ===== Tahun pelajaran mengikuti TANGGAL transaksi =====
     Server menyimpan transaksi pada tahun pelajaran yang memuat tanggal transaksi
     (bukan tahun pelajaran yang sedang dibuka). Di sini pengguna diperingatkan
     lebih dulu: catatan langsung di bawah kolom tanggal + konfirmasi sebelum kirim. */
  (function trxTaGuard() {
    const ranges = Array.isArray(window.__TA_RANGES) ? window.__TA_RANGES.filter(t => t.from && t.to) : [];
    const sesi = window.__TA_SESI || null;
    if (!ranges.length) return;
    const taOf = (tgl) => {
      const d = String(tgl || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
      return ranges.filter(t => d >= t.from && d <= t.to)[0] || null;
    };
    /* form yang menulis transaksi ke BKU (modal input, edit penuh, edit inline,
       koreksi detail BKU, pindah saldo) */
    const isTrxForm = (f) => {
      if (!f) return false;
      if (f.matches('[data-trx-form]')) return true;
      const act = String(f.getAttribute('action') || '');
      if (!act) return false;
      return /\/transaksi\/(save|pindah)|\/bku\/[^/]+\/trx\/simpan/.test(act);
    };
    const dateInputsOf = (f) => Array.from(f.querySelectorAll('input[name="tanggal"], input[type="date"][name*="tanggal"]'));

    function noteFor(inp) {
      const ta = taOf(inp.value);
      if (!ta) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(inp.value || '').slice(0, 10))) return '';
        return {
          warn: true,
          text: 'Tanggal ini berada di luar rentang semua tahun pelajaran. Transaksi akan disimpan pada tahun pelajaran BKU yang dipilih ('
            + (sesi ? sesi.nama : '-') + ').'
        };
      }
      if (sesi && Number(ta.id) !== Number(sesi.id)) {
        return {
          warn: true,
          text: 'Tanggal ini masuk tahun pelajaran ' + ta.nama + ' (sesi tampilan: ' + sesi.nama + '). '
            + 'Transaksi otomatis disimpan pada BKU tahun pelajaran ' + ta.nama + '.'
        };
      }
      return { warn: false, text: 'Tanggal berada pada tahun pelajaran ' + ta.nama + (sesi && Number(ta.id) === Number(sesi.id) ? ' (sesuai tampilan).' : '.') };
    }

    function paint(inp) {
      const box = inp.closest('.field') || inp.parentElement;
      if (!box) return;
      let el = box.querySelector('.js-ta-note');
      const info = noteFor(inp);
      if (!info || !info.text) { if (el) el.remove(); return; }
      if (!el) {
        el = document.createElement('div');
        el.className = 'hint js-ta-note';
        el.setAttribute('data-ta-note', '1');
        box.appendChild(el);
      }
      el.textContent = info.text;
      el.style.color = info.warn ? 'var(--red)' : 'var(--o-700)';
      el.style.fontWeight = info.warn ? '700' : '500';
    }

    function paintAll(root) {
      const forms = [];
      if (root && root.matches && root.matches('form')) forms.push(root);
      if (root && root.querySelectorAll) Array.from(root.querySelectorAll('form')).forEach(f => forms.push(f));
      forms.filter(isTrxForm).forEach(f => dateInputsOf(f).forEach(paint));
    }
    paintAll(document);
    document.addEventListener('input', e => { if (e.target && e.target.name && /tanggal/.test(e.target.name)) paintAll(e.target.form || document); });
    document.addEventListener('change', e => { if (e.target && e.target.name && /tanggal/.test(e.target.name)) paintAll(e.target.form || document); });
    /* modal/halaman baru yang dirender belakangan (debounce agar tabel panjang tetap ringan) */
    if (window.MutationObserver) {
      let pending = 0;
      const schedule = () => {
        if (pending) return;
        pending = requestAnimationFrame(() => { pending = 0; paintAll(document); });
      };
      const mo = new MutationObserver(schedule);
      mo.observe(document.body, { childList: true, subtree: true });
    }

    document.addEventListener('submit', e => {
      const f = e.target;
      if (!isTrxForm(f)) return;
      const inp = f.querySelector('input[name="tanggal"]');
      if (!inp) return;
      const info = noteFor(inp);
      if (!info || !info.warn) {
        delete f.dataset.taConfirm;
        return;
      }
      f.dataset.taConfirm = 'PERINGATAN TAHUN PELAJARAN\n\n' + info.text
        + '\n\nLanjutkan menyimpan transaksi pada tahun pelajaran sesuai tanggal tersebut?';
    }, true);
  })();

  /* sidebar mobile */
  const burger = $('#burger'), sidebar = $('#sidebar'), scrim = $('#scrim');  if (burger) burger.addEventListener('click', () => { sidebar.classList.toggle('open'); scrim.classList.toggle('show'); });
  if (scrim) scrim.addEventListener('click', () => { sidebar.classList.remove('open'); scrim.classList.remove('show'); });

  /* ===== collapse / expand sidebar (area kerja lebih luas) + hover fly-out ===== */
  (function sidebarCollapse() {
    const KEY = 'simkeu:nav-collapsed';
    const HKEY = 'simkeu:nav-hover';
    const btn = document.getElementById('navCollapse');
    const shell = document.querySelector('.shell');
    const side = document.getElementById('sidebar');
    if (!shell) return;
    let collapsed = false, hoverOn = true;
    try { collapsed = localStorage.getItem(KEY) === '1'; } catch (e) { }
    try { hoverOn = localStorage.getItem(HKEY) !== '0'; } catch (e) { }
    const apply = () => {
      shell.classList.toggle('nav-collapsed', collapsed);
      document.body.classList.toggle('nav-collapsed', collapsed);
      if (!collapsed) shell.classList.remove('hover-open');
      if (btn) btn.setAttribute('aria-pressed', collapsed ? 'true' : 'false');
    };
    apply();
    if (btn) btn.addEventListener('click', () => {
      collapsed = !collapsed;
      try { localStorage.setItem(KEY, collapsed ? '1' : '0'); } catch (e) { }
      apply();
    });

    /* ---- sakelar preferensi: buka otomatis saat kursor mendekat ---- */
    const pref = document.getElementById('navHoverPref');
    if (pref) {
      pref.checked = hoverOn;
      pref.addEventListener('change', () => {
        hoverOn = !!pref.checked;
        try { localStorage.setItem(HKEY, hoverOn ? '1' : '0'); } catch (e) { }
        if (!hoverOn) shell.classList.remove('hover-open');
      });
    }
    /* ---- fly-out: kursor mendekat ke area sidebar saat menu dilipat ---- */
    let timer = null;
    const isDesktop = () => window.matchMedia('(min-width:981px)').matches;
    const buka = () => {
      if (!hoverOn || !collapsed || !isDesktop()) return;
      clearTimeout(timer);
      timer = setTimeout(() => shell.classList.add('hover-open'), 90);
    };
    const tutup = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!side || side.matches(':hover')) return;
        shell.classList.remove('hover-open');
      }, 180);
    };
    if (side) {
      side.addEventListener('mouseenter', buka);
      side.addEventListener('mouseleave', tutup);
      side.addEventListener('focusin', buka);
    }
    /* hotspot tipis di tepi kiri layar (memudahkan saat menu benar-benar ringkas) */
    document.addEventListener('mousemove', e => {
      if (!hoverOn || !collapsed || !isDesktop()) return;
      if (e.clientX <= 8 && !shell.classList.contains('hover-open')) buka();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') shell.classList.remove('hover-open'); });
  })();

  /* Menu profil: tutup saat klik di luar atau Escape. */
  (function profileMenu() {
    document.addEventListener('click', e => {
      const current = e.target.closest && e.target.closest('[data-profile-menu]');
      document.querySelectorAll('[data-profile-menu][open]').forEach(menu => {
        if (menu !== current) menu.removeAttribute('open');
      });
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const menu = document.querySelector('[data-profile-menu][open]');
      if (!menu) return;
      menu.removeAttribute('open');
      const trigger = menu.querySelector('summary');
      if (trigger) trigger.focus();
    });
  })();

  /* ===== menu bilah samping: akordeon EKSKLUSIF (satu grup terbuka) ===== */
  (function navAccordion() {
    const KEY = 'simkeu:nav-open-id';
    const groups = $$('.nav-group');
    if (!groups.length) return;
    let savedId = '';
    try { savedId = localStorage.getItem(KEY) || ''; } catch (e) { }
    if (!savedId) {
      // kompatibilitas format lama ({ id: 1/0 })
      try {
        const o = JSON.parse(localStorage.getItem('simkeu:nav-open') || '{}') || {};
        savedId = Object.keys(o).find(k => o[k]) || '';
      } catch (e) { }
    }
    const idOf = g => {
      const b = g.querySelector('[data-navtoggle]');
      return b ? (b.dataset.navtoggle || '') : '';
    };
    const setOpen = (g, open) => {
      g.classList.toggle('open', !!open);
      const b = g.querySelector('[data-navtoggle]');
      if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    // prioritas: grup yang memuat menu aktif → grup tersimpan → grup defaultOpen server
    const activeGroup = groups.find(g => g.querySelector('a.active'));
    const savedGroup = savedId ? groups.find(g => idOf(g) === savedId) : null;
    const target = activeGroup || savedGroup || groups.find(g => g.classList.contains('open')) || null;
    groups.forEach(g => setOpen(g, g === target));
    groups.forEach(g => {
      const btn = g.querySelector('[data-navtoggle]');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const willOpen = !g.classList.contains('open');
        if (willOpen) groups.forEach(other => { if (other !== g) setOpen(other, false); });
        setOpen(g, willOpen);
        try { localStorage.setItem(KEY, willOpen ? idOf(g) : ''); } catch (e) { }
      });
    });
    // di mobile: setelah memilih menu, tutup drawer agar halaman tujuan terlihat
    $$('.nav a').forEach(a => a.addEventListener('click', () => {
      if (sidebar) sidebar.classList.remove('open');
      if (scrim) scrim.classList.remove('show');
    }));
  })();

  /* ===== lonceng notifikasi: tandai dibaca saat diklik ===== */
  (function notifBell() {
    const bell = document.querySelector('.notif-bell[data-notif-url]');
    if (!bell) return;
    const url = bell.dataset.notifUrl;
    $$('[data-notif-item]', bell).forEach(a => a.addEventListener('click', () => {
      const id = a.dataset.notifItem;
      try {
        const fd = new URLSearchParams({ id: String(id) });
        if (navigator.sendBeacon) navigator.sendBeacon(url, fd);
        else fetch(url, { method: 'POST', body: fd, keepalive: true });
      } catch (e) { }
      const badge = bell.querySelector('.nbell');
      if (badge) {
        const n = Math.max(0, Number(badge.textContent) - 1);
        if (n) badge.textContent = n; else badge.remove();
      }
      a.classList.remove('unread');
    }));
    document.addEventListener('click', e => {
      if (bell.open && !bell.contains(e.target)) bell.open = false;
    });
  })();

  /* ===== pertahankan posisi scroll setelah simpan / edit / navigasi ===== */
  const SCROLL_KEY = 'simkeu:scroll-pos';
  const scrollYNow = () => (window.scrollY || window.pageYOffset || 0);
  function saveScrollPos() {
    try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ p: location.pathname, y: scrollYNow() })); } catch (e) { }
  }
  document.addEventListener('submit', saveScrollPos, true);
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || href.indexOf('javascript:') === 0) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    saveScrollPos();
  }, true);
  window.addEventListener('pagehide', saveScrollPos);
  (function restoreScrollPos() {
    let raw = null;
    try { raw = sessionStorage.getItem(SCROLL_KEY); } catch (e) { return; }
    if (!raw) return;
    let s = null;
    try { s = JSON.parse(raw); } catch (e) { }
    try { sessionStorage.removeItem(SCROLL_KEY); } catch (e) { }
    if (!s || s.p !== location.pathname || !(Number(s.y) > 30)) return;
    const apply = () => { try { window.scrollTo(0, Number(s.y)); } catch (e) { } };
    apply();
    window.addEventListener('load', () => {
      apply();
      if (window.requestAnimationFrame) requestAnimationFrame(() => { apply(); requestAnimationFrame(apply); });
      setTimeout(apply, 80);
      setTimeout(apply, 260);
    });
  })();

  /* menu export Data Iuran: tutup saat klik luar/pilih opsi */
  (function exportMenus() {
    const menus = $$('details.export-menu');
    if (!menus.length) return;
    const closeAll = except => menus.forEach(m => { if (m !== except) m.removeAttribute('open'); });
    menus.forEach(menu => {
      menu.addEventListener('toggle', () => { if (menu.open) closeAll(menu); });
      menu.querySelectorAll('[data-export-mode]').forEach(btn => btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-export-mode') || 'year';
        const form = btn.closest('form') || document.getElementById('fExpIuran');
        const input = form ? form.querySelector('#iuranExportMode') : null;
        if (input) input.value = mode;
        menu.removeAttribute('open');
      }));
    });
    document.addEventListener('click', e => { if (!e.target.closest('details.export-menu')) closeAll(); });
  })();

  /* dropdown <details class="multipick">: tutup saat klik di luar daftar */
  (() => {
    const closeMultipickOutside = event => {
      document.querySelectorAll('details.multipick[open]').forEach(menu => {
        if (!menu.contains(event.target)) menu.removeAttribute('open');
      });
    };
    document.addEventListener('click', closeMultipickOutside);
  })();

  /* modal */
  /* iframe di dalam modal (video panduan / dokumen PDF) dimuat saat modal dibuka
     dan dilepas saat ditutup → halaman ringan & pemutaran video berhenti. */
  function hydrateFrames(m) {
    if (!m) return;
    m.querySelectorAll('iframe[data-src]').forEach(f => { if (!f.getAttribute('src')) f.setAttribute('src', f.dataset.src); });
  }
  function unloadFrames(m) {
    if (!m) return;
    m.querySelectorAll('iframe[data-src]').forEach(f => f.removeAttribute('src'));
  }
  function portalModalToBody(m) {
    if (!m || m.parentElement === document.body) return;
    m.__modalParent = m.parentElement;
    m.__modalNext = m.nextSibling;
    document.body.appendChild(m);
  }
  function restoreModalFromBody(m) {
    if (!m || m.parentElement !== document.body) return;
    const parent = m.__modalParent;
    const next = m.__modalNext;
    try {
      if (parent && parent.isConnected) {
        if (next && next.parentElement === parent) parent.insertBefore(m, next);
        else parent.appendChild(m);
      }
    } catch (e) { }
  }
  function open(id) { const m = document.getElementById(id); if (m) { portalModalToBody(m); m.classList.remove('modal-closing'); m.classList.add('show'); document.body.style.overflow = 'hidden'; hydrateFrames(m); if (id === 'mBeasiswa') { setTimeout(() => { const body = m.querySelector('.modal-body'); if (body) body.scrollTop = 0; const steps = Array.from(m.querySelectorAll('[data-bea-step]')); steps.forEach((el, i) => el.classList.toggle('bea-step-active', i === 0)); const prev = m.querySelector('[data-bea-wizard-prev]'); const next = m.querySelector('[data-bea-wizard-next]'); const save = m.querySelector('[data-bea-wizard-save]'); if (prev) prev.style.display = 'none'; if (next) next.style.display = ''; if (save) save.style.display = 'none'; }, 0); } else { const f = m.querySelector('input:not([type=hidden]),select,textarea'); if (f) setTimeout(() => f.focus(), 80); } } }
  function close(m) {
    if (!m || m.classList.contains('modal-closing')) return;
    m.classList.remove('show');
    m.classList.add('modal-closing');
    unloadFrames(m);
    document.body.style.overflow = '';
    window.setTimeout(() => {
      m.classList.remove('modal-closing');
      restoreModalFromBody(m);
      if (!document.querySelector('.modal.show')) document.body.style.overflow = '';
    }, 130);
  }
  $$('[data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open)));

  /* ===== fallback tombol wizard Beasiswa ===== */
  document.addEventListener('click', e => {
    const cancel = e.target.closest('[data-bea-wizard-cancel]');
    if (cancel) {
      const modal = cancel.closest('#mBeasiswa');
      if (modal) close(modal);
      return;
    }
    const prev = e.target.closest('[data-bea-wizard-prev]');
    if (prev) {
      const modal = prev.closest('#mBeasiswa');
      if (modal) {
        const steps = Array.from(modal.querySelectorAll('[data-bea-step]'));
        const cur = steps.findIndex(el => el.classList.contains('bea-step-active'));
        const nextIndex = Math.max(0, cur - 1);
        steps.forEach((el, i) => el.classList.toggle('bea-step-active', i === nextIndex));
        prev.style.display = nextIndex === 0 ? 'none' : '';
        const nextBtn = modal.querySelector('[data-bea-wizard-next]');
        const saveBtn = modal.querySelector('[data-bea-wizard-save]');
        if (nextBtn) nextBtn.style.display = '';
        if (saveBtn) saveBtn.style.display = 'none';
        const body = modal.querySelector('.modal-body'); if (body) body.scrollTop = 0;
      }
      return;
    }
    const next = e.target.closest('[data-bea-wizard-next]');
    if (next) {
      const modal = next.closest('#mBeasiswa');
      if (modal) {
        const steps = Array.from(modal.querySelectorAll('[data-bea-step]'));
        let cur = steps.findIndex(el => el.classList.contains('bea-step-active'));
        if (cur < 0) cur = 0;
        if (cur === 0) {
          const form = modal.querySelector('[data-bea-form]');
          const name = form ? form.querySelector('input[name="nama"]') : null;
          if (name && !name.value.trim()) { name.focus(); noticeInApp('Isi Nama Beasiswa terlebih dahulu.'); return; }
        }
        const nextIndex = Math.min(1, cur + 1);
        steps.forEach((el, i) => el.classList.toggle('bea-step-active', i === nextIndex));
        const prevBtn = modal.querySelector('[data-bea-wizard-prev]');
        const saveBtn = modal.querySelector('[data-bea-wizard-save]');
        if (prevBtn) prevBtn.style.display = nextIndex === 0 ? 'none' : '';
        next.style.display = nextIndex === 1 ? 'none' : '';
        if (saveBtn) saveBtn.style.display = nextIndex === 1 ? '' : 'none';
        const body = modal.querySelector('.modal-body'); if (body) body.scrollTop = 0;
      }
    }
  });
  $$('[data-close]').forEach(b => b.addEventListener('click', () => close(document.getElementById(b.dataset.close))));
  /* pop-up otomatis (mis. peringatan Tutup BKU Bulanan) — sekali per sesi per kunci */
  $$('.modal[data-autoshow]').forEach(m => {
    const key = 'autoshow:' + m.id + ':' + (m.dataset.autokey || '');
    let seen = false;
    try { seen = sessionStorage.getItem(key) === '1'; } catch (e) { }
    if (!seen) open(m.id);
    $$('[data-dismiss-auto]', m).forEach(b => b.addEventListener('click', () => {
      try { sessionStorage.setItem(key, '1'); } catch (e) { }
    }));
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.modal.show').forEach(close); });
  window.__openModal = open;

  /* ===== sambutan penyiapan sekolah + panduan kontekstual dengan sorot aksi ===== */
  (function setupGuide() {
    const welcome = document.querySelector('[data-onboarding-welcome]');
    const setup = document.getElementById('setupAwal');
    const userId = welcome ? (welcome.dataset.onboardingUser || 'user') : (setup ? setup.dataset.setupUser : 'user');
    const dismissedKey = 'simkeu:setup-welcome-dismissed:' + userId;
    const dismissed = () => {
      try { localStorage.setItem(dismissedKey, '1'); } catch (e) { }
    };
    const dismissWelcome = () => {
      if (!welcome) return;
      dismissed();
      close(welcome);
    };
    if (welcome) {
      welcome.querySelectorAll('[data-onboarding-dismiss]').forEach(btn => btn.addEventListener('click', dismissWelcome));
      const closeBtn = welcome.querySelector('.xbtn');
      if (closeBtn) closeBtn.addEventListener('click', dismissWelcome);
      welcome.addEventListener('click', e => { if (e.target === welcome) dismissWelcome(); });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && welcome.classList.contains('show')) dismissWelcome();
      }, true);
      welcome.querySelectorAll('[data-onboarding-start]').forEach(btn => btn.addEventListener('click', () => {
        dismissWelcome();
        if (setup) setup.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
      const reopen = document.querySelector('[data-setup-welcome]');
      if (reopen) reopen.addEventListener('click', () => open(welcome.id));
      let opened = false;
      const tryOpen = () => {
        if (opened) return;
        try { if (localStorage.getItem(dismissedKey) === '1') return; } catch (e) { }
        if (document.querySelector('.modal.show')) { setTimeout(tryOpen, 350); return; }
        opened = true;
        open(welcome.id);
      };
      tryOpen();
    }

    const guides = {
      identitas: { n: 1, title: 'Lengkapi identitas sekolah', text: 'Isi nama, alamat, dan kontak sekolah. Identitas ini digunakan pada laporan, kuitansi, dan halaman portal publik.' },
      'tahun-ajaran': { n: 2, title: 'Atur tahun ajaran', text: 'Pastikan periode dan tanggal tahun ajaran aktif benar sebelum menambahkan kelas, siswa, atau transaksi.' },
      kelas: { n: 3, title: 'Siapkan kelas dan tingkat', text: 'Tambahkan kelas untuk tahun ajaran aktif. Setelah itu, siswa dapat ditempatkan pada kelas yang sesuai.' },
      siswa: { n: 4, title: 'Masukkan data siswa', text: 'Tambahkan siswa satu per satu atau gunakan fitur impor. Pastikan status dan penempatan tahun ajaran/kelasnya benar.' },
      bku: { n: 5, title: 'Siapkan BKU dan saldo awal', text: 'Periksa saldo awal dan aturan pemasukan tiap BKU. Jika penerimaan grup iuran harus menambah saldo BKU tertentu, atur BKU sasaran pada grup iuran.' },
      coa: { n: 6, title: 'Periksa kode rekening', text: 'Pastikan rekening pemasukan dan pengeluaran tersedia agar transaksi dapat dicatat dan dilaporkan dengan benar.' },
      iuran: { n: 7, title: 'Buat grup iuran dan tentukan tujuannya', text: 'Atur nominal tagihan, lalu pilih BKU sasaran di pengaturan grup bila penerimaannya harus menambah saldo BKU. Pembayaran akan mengikuti tujuan tersebut.' },
      pegawai: { n: 8, title: 'Masukkan data pegawai', text: 'Tahap ini opsional untuk pembukuan dasar. Lengkapi master pegawai bila akan menggunakan payroll, honor, atau fitur kepegawaian.' },
      transaksi: { n: 9, title: 'Catat transaksi pertama', text: 'Setelah BKU dan kode rekening siap, masukkan transaksi pertama untuk memulai pembukuan.' }
    };
    const params = new URLSearchParams(location.search);
    const guideId = params.get('panduan');
    const guide = guides[guideId];
    if (!guide) return;
    params.delete('panduan');
    const query = params.toString();
    history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);

    const targetSelectors = [
      '[data-guide-target]',
      'main .card-head a.btn-primary',
      'main .card-head button.btn-primary',
      'main a.btn-primary',
      'main button.btn-primary',
      'main form button[type="submit"]',
      'main form input[type="submit"]'
    ];
    let target = null;
    for (const selector of targetSelectors) {
      target = Array.from(document.querySelectorAll(selector)).find(el =>
        !el.disabled && el.getClientRects().length && !el.closest('.modal:not(.show)'));
      if (target) break;
    }

    const shade = document.createElement('div');
    shade.className = 'guide-tip';
    shade.setAttribute('role', 'dialog');
    shade.setAttribute('aria-label', guide.title);
    const head = document.createElement('div');
    head.className = 'guide-tip-head';
    const titleWrap = document.createElement('div');
    const kicker = document.createElement('div');
    kicker.className = 'guide-tip-kicker';
    kicker.textContent = 'Asisten Panduan SIMKOLA · Langkah ' + guide.n;
    const title = document.createElement('h3');
    title.textContent = guide.title;
    titleWrap.append(kicker, title);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'xbtn';
    x.setAttribute('aria-label', 'Lewati tutorial');
    x.textContent = '×';
    head.append(titleWrap, x);
    const description = document.createElement('p');
    description.textContent = guide.text + (target ? ' Elemen yang disorot adalah aksi awal yang dapat Anda gunakan.' : ' Cari tombol tambah atau simpan pada halaman ini untuk melanjutkan.');
    const actions = document.createElement('div');
    actions.className = 'guide-tip-actions';
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'btn btn-sm';
    skip.textContent = 'Lewati Tutorial';
    actions.appendChild(skip);
    shade.append(head, description, actions);
    document.body.appendChild(shade);
    if (target) {
      target.classList.add('guide-highlight');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const place = () => {
      const rect = target ? target.getBoundingClientRect() : null;
      const width = shade.offsetWidth;
      const height = shade.offsetHeight;
      let left = rect ? rect.left : 12;
      let top = rect ? rect.bottom + 14 : 90;
      left = Math.max(12, Math.min(left, window.innerWidth - width - 12));
      if (top + height > window.innerHeight - 12) top = rect ? rect.top - height - 14 : 90;
      top = Math.max(12, Math.min(top, window.innerHeight - height - 12));
      shade.style.left = left + 'px';
      shade.style.top = top + 'px';
    };
    const finish = () => {
      if (target) target.classList.remove('guide-highlight');
      shade.remove();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('keydown', onKey, true);
      if (target) target.removeEventListener('click', finish, true);
    };
    const onKey = e => { if (e.key === 'Escape') finish(); };
    skip.addEventListener('click', finish);
    x.addEventListener('click', finish);
    if (target) target.addEventListener('click', finish, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    place();
  })();

  /* Konfirmasi terpusat untuk form, peringatan TA, dan tombol aksi. */
  document.addEventListener('submit', e => {
    const form = e.target;
    if (!form || !form.matches || !form.matches('form')) return;
    if (confirmedSubmits.has(form)) {
      confirmedSubmits.delete(form);
      return;
    }
    const messages = [];
    if (form.dataset.confirm) messages.push(form.dataset.confirm);
    if (form.dataset.taConfirm) messages.push(form.dataset.taConfirm);
    const clickMessages = pendingClickConfirm.get(form);
    if (clickMessages) messages.push.apply(messages, clickMessages);
    pendingClickConfirm.delete(form);
    if (!messages.length) return;

    e.preventDefault();
    confirmInApp(messages.join('\n\n')).then(yes => {
      if (!yes) return;
      confirmedSubmits.add(form);
      try {
        if (form.requestSubmit) {
          if (e.submitter && e.submitter.form === form) form.requestSubmit(e.submitter);
          else form.requestSubmit();
        } else form.submit();
      } finally {
        confirmedSubmits.delete(form);
      }
    });
  }, true);

  /* flash auto-dismiss helpers not needed */

  /* auto-submit filter selects */
  $$('[data-autosubmit]').forEach(el => el.addEventListener('change', () => el.form && el.form.submit()));

  /* file -> base64 hidden input (nota / logo) */
  $$('input[type=file][data-b64]').forEach(inp => {
    const target = document.getElementById(inp.dataset.b64);
    const info = document.getElementById(inp.dataset.b64 + '-info');
    inp.addEventListener('change', () => {
      const f = inp.files[0];
      if (!f) { target.value = ''; if (info) info.textContent = ''; return; }
      const maxMB = Number(inp.dataset.max || 15);
      if (f.size > maxMB * 1024 * 1024) {
        target.value = '';
        inp.value = '';
        noticeInApp('Ukuran berkas melebihi ' + maxMB + ' MB.');
        return;
      }
      const allowedTypes = (inp.dataset.mime || '').split(',').filter(Boolean);
      if (allowedTypes.length && !allowedTypes.includes(f.type)) {
        target.value = '';
        inp.value = '';
        noticeInApp('Format berkas tidak didukung. Pilih JPG atau PNG.');
        return;
      }
      const nameTarget = inp.dataset.filename ? document.getElementById(inp.dataset.filename) : null;
      if (nameTarget) nameTarget.value = f.name;
      const finish = (dataUrl, extra) => {
        target.value = dataUrl;
        if (info) {
          const sizeTxt = extra && extra.kb
            ? '<span class="badge green plain">✓ ' + f.name + ' · WebP ' + extra.kb + ' KB (' + extra.w + '×' + extra.h + ')</span>'
            : '<span class="badge green plain">✓ ' + f.name + ' (' + (f.size / 1024 / 1024).toFixed(2) + ' MB)</span>';
          info.innerHTML = sizeTxt;
        }
        const pv = document.getElementById(inp.dataset.b64 + '-preview');
        if (pv && /^image\//.test(f.type || '')) pv.src = dataUrl;
        if (inp.form) {
          const btn = inp.form.querySelector('[type=submit]');
          if (btn) { btn.disabled = false; }
        }
        const submitBtn = inp.closest('form') ? inp.closest('form').querySelector('button[type=submit]') : null;
        if (submitBtn && submitBtn.dataset.locked) { submitBtn.disabled = false; submitBtn.dataset.locked = ''; }
      };
      if (inp.dataset.preserveFormat === '1') {
        const rd = new FileReader();
        rd.onload = () => finish(rd.result, null);
        rd.readAsDataURL(f);
        return;
      }
      // gambar raster otomatis dikonversi ke WebP (lebih kecil & modern), selain itu apa adanya
      optimizeImage(f, { max: 1600 }).then(opt => {
        if (opt) return finish(opt.dataUrl, opt);
        const rd = new FileReader();
        rd.onload = () => finish(rd.result, null);
        rd.readAsDataURL(f);
      });
      // varian kecil (96 px) untuk srcset gambar responsif — hanya bila form menyediakannya
      if (inp.dataset.thumb) {
        const small = document.getElementById(target.id + '_small');
        if (small) optimizeImage(f, { max: 96, quality: 0.8 }).then(o => { small.value = o ? o.dataUrl : ''; });
      }
    });
  });

  /* ===== foto profil: crop persegi + pratinjau WYSIWYG ===== */
  $$('input[type=file][data-avatar]').forEach(inp => {
    const hidden = document.getElementById(inp.dataset.avatar);
    const info = document.getElementById(inp.dataset.avatar + '-info');
    const posGroup = document.querySelector(`[data-avatar-pos="${inp.dataset.avatar}"]`);
    const previews = $$(`[data-avatar-preview="${inp.dataset.avatar}"]`);
    let srcImg = null;
    let pos = 0.5;                    // 0 = atas, 0.5 = tengah, 1 = bawah

    // target = elemen .avatar di dalam wrapper pratinjau (bukan wrapper-nya)
    const targetOf = el => el.classList.contains('avatar') ? el : (el.querySelector('.avatar') || el);

    function paintPlaceholder() {
      previews.forEach(el => {
        const t = targetOf(el);
        t.querySelectorAll(':scope > img').forEach(i => i.remove());
        const ini = t.querySelector('.avatar-ini');
        if (ini) ini.style.display = '';
      });
    }

    function render() {
      if (!srcImg) return;
      const W = 512;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = W;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, W);
      const iw = srcImg.naturalWidth || srcImg.width;
      const ih = srcImg.naturalHeight || srcImg.height;
      const side = Math.min(iw, ih);
      const sx = (iw - side) / 2;
      const sy = (ih - side) * pos;
      ctx.drawImage(srcImg, sx, sy, side, side, 0, 0, W, W);
      const dataUrl = canWebp ? cv.toDataURL('image/webp', 0.92) : cv.toDataURL('image/jpeg', 0.9);
      hidden.value = dataUrl;
      previews.forEach(el => {
        const t = targetOf(el);
        t.classList.add('avatar-img');
        let img = t.querySelector(':scope > img');
        if (!img) {
          img = document.createElement('img');
          img.alt = 'Pratinjau foto';
          t.appendChild(img);
        }
        img.src = dataUrl;
        const ini = t.querySelector('.avatar-ini');
        if (ini) ini.style.display = 'none';
      });
      if (info) {
        const kb = Math.round(dataUrl.length * 0.75 / 1024);
        const fname = (inp.files && inp.files[0]) ? inp.files[0].name : '';
        info.innerHTML = '<span class="badge green plain">✓ Siap disimpan</span> <span class="small muted">' +
          (fname ? fname + ' · ' : '') + 'avatar ' + kb + ' KB (512×512' + (canWebp ? ' WebP' : '') + ')</span>';
      }
    }

    if (posGroup) {
      posGroup.querySelectorAll('button[data-pos]').forEach(btn => {
        if (btn.dataset.pos === '0.5') btn.classList.add('on');
        btn.addEventListener('click', () => {
          pos = Number(btn.dataset.pos);
          posGroup.querySelectorAll('button').forEach(b => b.classList.remove('on'));
          btn.classList.add('on');
          if (srcImg) render();
        });
      });
    }

    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      if (!f) { srcImg = null; hidden.value = ''; paintPlaceholder(); if (info) info.textContent = ''; return; }
      if (!/^image\//.test(f.type)) { noticeInApp('Pilih berkas gambar (JPG/PNG).'); inp.value = ''; return; }
      const maxMB = Number(inp.dataset.max || 8);
      if (f.size > maxMB * 1024 * 1024) { noticeInApp('Ukuran berkas melebihi ' + maxMB + ' MB.'); inp.value = ''; return; }
      const nameTarget = inp.dataset.filename ? document.getElementById(inp.dataset.filename) : null;
      if (nameTarget) nameTarget.value = f.name;
      if (info) info.innerHTML = '<span class="small muted">Memproses gambar…</span>';
      const url = URL.createObjectURL(f);
      const im = new Image();
      im.onload = () => {
        srcImg = im;
        render();
        if (posGroup) posGroup.style.display = 'flex';
        URL.revokeObjectURL(url);
      };
      im.onerror = () => {
        if (info) info.innerHTML = '<span class="badge red plain">Gambar tidak bisa dibaca</span>';
        URL.revokeObjectURL(url);
      };
      im.src = url;
    });
  });

  /* permission matrix: per-module select all / toggle role column */
  $$('[data-toggle-col]').forEach(master => {
    master.addEventListener('change', () => {
      const role = master.dataset.toggleCol;
      $$('input[data-role="' + role + '"]').forEach(c => { c.checked = master.checked; });
    });
  });
  $$('[data-toggle-mod]').forEach(master => {
    master.addEventListener('change', () => {
      const mod = master.dataset.toggleMod;
      $$('input[data-mod="' + mod + '"]').forEach(c => { c.checked = master.checked; });
    });
  });

  /* form transaksi: live terbilang, peringatan approval & pagu anggaran */
  const fmtRp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  document.querySelectorAll('[data-trx-form]').forEach(form => {
    const nominal = form.querySelector('.js-nominal');
    const coa = form.querySelector('.js-coa');
    const ter = form.querySelector('.js-terbilang');
    const appr = form.querySelector('.js-approval');
    const paguBox = form.querySelector('.js-pagu');
    const itemFields = form.querySelector('[data-trx-item-fields]');
    const itemList = form.querySelector('[data-trx-item-list]');
    const generalDescription = form.querySelector('[data-trx-general-description]');
    const generalInput = generalDescription ? generalDescription.querySelector('textarea[name=uraian]') : null;
    const itemAdd = form.querySelector('[data-trx-item-add]');
    const jenisRadios = Array.from(form.querySelectorAll('input[name=jenis][type=radio]'));
    const jenisField = form.querySelector('input[name=jenis],select[name=jenis]');
    const threshold = Number(window.__THRESHOLD || 0);
    const paguMap = window.__PAGU || {};
    function itemRows() { return itemList ? Array.from(itemList.querySelectorAll('[data-trx-item-row]')) : []; }
    function refreshItemLabels() {
      itemRows().forEach((row, i) => {
        const label = row.querySelector('label');
        if (label) label.textContent = 'Nama Barang / Uraian ' + (i + 1);
        const remove = row.querySelector('[data-trx-item-remove]');
        if (remove) remove.disabled = itemRows().length <= 1;
      });
    }
    function itemTotal() {
      return itemRows().reduce((sum, row) => {
        const qty = Number(String(row.querySelector('.js-item-qty')?.value || '').replace(',', '.')) || 0;
        const price = moneyVal(row.querySelector('.js-item-price'));
        return sum + Math.round(qty * price);
      }, 0);
    }
    function sync() {
      const jenis = jenisRadios.length
        ? ((jenisRadios.find(r => r.checked) || {}).value || '')
        : ((jenisField || {}).value || '');
      if (jenisRadios.length && coa) {
        Array.from(coa.options).forEach(option => {
          if (!option.value || !option.dataset.jenis) return;
          const visible = option.dataset.jenis.split(',').includes(jenis);
          option.hidden = !visible;
          option.disabled = !visible;
          if (!visible && option.selected) coa.value = '';
        });
      }
      const selectedCoa = coa && coa.options[coa.selectedIndex];
      const itemMode = jenis === 'pengeluaran' && selectedCoa
        && ['5.2.01', '5.2.02'].includes(selectedCoa.dataset.kode);
      if (itemFields) itemFields.style.display = itemMode ? 'block' : 'none';
      if (generalDescription) generalDescription.style.display = itemMode ? 'none' : '';
      if (generalInput) generalInput.required = !itemMode;
      itemRows().forEach(row => {
        row.querySelectorAll('input,textarea').forEach(field => field.required = !!itemMode);
      });
      refreshItemLabels();
      if (nominal) nominal.readOnly = !!itemMode;
      if (itemMode && nominal) {
        const total = itemTotal();
        nominal.value = total ? thousands(total) : '';
      }
      const v = nominal ? moneyVal(nominal) : 0;
      if (ter) ter.textContent = v ? terbilang(v) : '';
      if (appr) {
        const over = jenis === 'pengeluaran' && threshold > 0 && v > threshold;
        appr.style.display = over ? 'flex' : 'none';
      }
      if (paguBox && jenis === 'pengeluaran' && coa && coa.value) {
        const sisa = paguMap[coa.value];
        if (sisa === undefined) { paguBox.style.display = 'none'; }
        else if (v > sisa) {
          paguBox.className = 'alert warn js-pagu';
          paguBox.style.display = 'flex';
          paguBox.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg><div><b>Melebihi sisa pagu anggaran.</b> Sisa plafon rekening ini ' + fmtRp(Math.max(0, sisa)) + ', sedangkan nominal ' + fmtRp(v) + '. Transaksi tetap dapat disimpan, tetapi akan tercatat sebagai over budget.</div>';
        } else {
          paguBox.className = 'alert ok js-pagu';
          paguBox.style.display = 'flex';
          paguBox.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="m4 12 5 5L20 6"/></svg><div>Sisa pagu rekening ini ' + fmtRp(sisa) + ' — masih mencukupi.</div>';
        }
      } else if (paguBox) { paguBox.style.display = 'none'; }
    }
    if (nominal) nominal.addEventListener('input', sync);
    if (coa) coa.addEventListener('change', sync);
    if (jenisField && jenisField.tagName === 'SELECT') jenisField.addEventListener('change', sync);
    if (itemList) itemList.addEventListener('input', sync);
    if (itemAdd && itemList) itemAdd.addEventListener('click', () => {
      const first = itemList.querySelector('[data-trx-item-row]');
      if (!first) return;
      const row = first.cloneNode(true);
      row.querySelectorAll('input,textarea').forEach(field => {
        field.value = '';
        field.removeAttribute('data-money-init');
      });
      itemList.appendChild(row);
      row.querySelectorAll('[data-money]').forEach(field => initMoney(field));
      refreshItemLabels();
      sync();
      row.querySelector('textarea')?.focus();
    });
    if (itemList) itemList.addEventListener('click', e => {
      const remove = e.target.closest('[data-trx-item-remove]');
      if (!remove) return;
      const rows = itemRows();
      if (rows.length <= 1) return;
      remove.closest('[data-trx-item-row]')?.remove();
      refreshItemLabels();
      sync();
    });
    jenisRadios.forEach(r => r.addEventListener('change', sync));
    sync();
  });

  /* tutup BKU bulanan: live hitung selisih opnam kas */
  document.querySelectorAll('[data-opnam-form]').forEach(form => {
    const buku = Number(form.dataset.saldoBuku || 0);
    const tunai = form.querySelector('.js-opnam-tunai');
    const bank = form.querySelector('.js-opnam-bank');
    const out = form.querySelector('.js-opnam-selisih');
    const alasan = form.querySelector('.js-alasan');
    const panel = form.querySelector('[data-opnam-panel]');
    const radios = $$('input[name=metode]', form);
    const fmt = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
    function sync() {
      const metode = (radios.find(r => r.checked) || {}).value || 'rollover';
      if (panel) panel.style.display = metode === 'opnam' ? 'block' : 'none';
      const riil = moneyVal(tunai) + moneyVal(bank);
      const sel = riil - buku;
      if (out) {
        if (metode !== 'opnam') { out.style.display = 'none'; }
        else {
          out.style.display = 'flex';
          if (Math.abs(sel) < 1) {
            out.className = 'js-opnam-selisih alert ok';
            out.innerHTML = '<div><b>Tidak ada selisih.</b> Kas riil ' + fmt(riil) + ' sama dengan saldo menurut buku.</div>';
          } else {
            out.className = 'js-opnam-selisih alert ' + (sel > 0 ? 'info' : 'err');
            out.innerHTML = '<div><b>Selisih kas ' + (sel > 0 ? 'LEBIH' : 'KURANG') + ' ' + fmt(Math.abs(sel)) + '.</b><br>' +
              'Saldo buku ' + fmt(buku) + ' vs kas riil ' + fmt(riil) + '. Sistem akan membukukan transaksi penyesuaian otomatis dan menetapkan saldo awal bulan baru sebesar ' + fmt(riil) + '.</div>';
          }
        }
      }
      if (alasan) alasan.required = metode === 'opnam' && Math.abs(sel) >= 1;
    }
    radios.forEach(r => r.addEventListener('change', sync));
    [tunai, bank].forEach(i => i && i.addEventListener('input', sync));
    sync();
  });

  /* tables: simple client search */
  const filterRowsOf = (tb, q) => {
    if (!tb) return 0;
    let shown = 0;
    Array.from(tb.rows).forEach(r => {
      if (r.classList.contains('inline-edit-row') || r.classList.contains('no-filter')) return;
      const ok = !q || r.textContent.toLowerCase().includes(q);
      r.style.display = ok ? '' : 'none';
      if (ok) shown++;
    });
    return shown;
  };
  $$('[data-table-search]').forEach(inp => {
    const targets = String(inp.dataset.tableSearch || '').split(',').map(t => t.trim()).filter(Boolean);
    inp.addEventListener('input', () => {
      const q = inp.value.toLowerCase();
      targets.forEach(sel => filterRowsOf(document.querySelector(sel + ' tbody'), q));
    });
  });

  /* =====================================================================
     INSTANT SEARCH GLOBAL — semua kolom pencarian (name q / cari / search,
     dsb.) memfilter tabel di sekitarnya secara REALTIME tanpa klik Filter.
     Tombol [Filter] tetap tersedia untuk pencarian ke seluruh data (server).
     ===================================================================== */
  const liveScopeOf = (inp) => {
    // area utama halaman (semua tabel di dalamnya ikut terfilter, kecuali tabel di dalam modal)
    const main = inp.closest('.content, .portal-wrap, .auth-wrap, main');
    if (main && main.querySelector('table tbody')) return main;
    let el = inp, hops = 0;
    while (el && el !== document.body && hops < 9) {
      if (el.querySelector && el.querySelector('table tbody')) return el;
      el = el.parentElement; hops++;
    }
    return null;
  };
  const LIVE_NAMES = /^(q|cari|search|keyword|kata_kunci|nama|cari_nama|nisn)$/i;
  $$('input[name]').forEach(inp => {
    const type = (inp.getAttribute('type') || 'text').toLowerCase();
    if (!['text', 'search'].includes(type)) return;
    if (!LIVE_NAMES.test(inp.name)) return;
    if (inp.hasAttribute('data-table-search')) return;
    if (inp.dataset.noLive !== undefined) return;
    const scope = liveScopeOf(inp);
    if (!scope) return;
    const tables = Array.from(scope.querySelectorAll('table')).filter(t => t.tBodies.length && !t.closest('.modal') && !t.closest('.no-live-search'));
    if (!tables.length) return;
    let timer = null;
    const run = () => {
      const q = inp.value.trim().toLowerCase();
      tables.forEach(t => Array.from(t.tBodies).forEach(tb => filterRowsOf(tb, q)));
      scope.querySelectorAll('.table-scroll,.table-wrap').forEach(w => { w.scrollTop = 0; });
    };
    inp.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 120); });
    inp.addEventListener('search', run);
  });

  /* ===== leger payroll: hitung komponen secara live ===== */
  const payTable = document.querySelector('.payroll-table');
  if (payTable) {
    const fmt = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
    const jamOf = el => {
      let s = String(el && el.value || '').trim().replace(/\s/g, '');
      if (!s) return 0;
      if (s.includes(',')) return Number(s.replace(/\./g, '').replace(',', '.')) || 0;
      if (s.includes('.')) { const p = s.split('.'); if (p.length === 2 && p[1].length <= 2 && Math.abs(Number(s)) < 1000) return Number(s) || 0; return Number(s.replace(/\./g, '')) || 0; }
      return Number(s) || 0;
    };
    const JAM_FIELDS = ['jam_efektif', 'jam_telat', 'jam_pembantu_kepsek', 'jam_wali_kelas', 'jam_sertifikasi'];
    const val = (tr, f) => {
      const el = tr.querySelector(`input[name$="_${f}"]`);
      if (!el) return 0;
      return JAM_FIELDS.includes(f) ? jamOf(el) : moneyVal(el);
    };
    function recalc(tr) {
      const je = val(tr, 'jam_efektif'), jt = val(tr, 'jam_telat'), hj = val(tr, 'honor_jam');
      const honor = Math.round(je * hj);
      const telat = Math.round(jt * 0.75 * hj);
      const ratePembantu = Number(window.__HONOR_TUGAS || 50000) || 50000;
      const rateWali = Number(window.__HONOR_WALI || ratePembantu) || ratePembantu;
      const rateSert = Number(window.__SERT_RATE || 12500) || 12500;
      const pembantu = Math.round(val(tr, 'jam_pembantu_kepsek') * ratePembantu);
      const wali = Math.round(val(tr, 'jam_wali_kelas') * rateWali);
      // sertifikasi: INPUT JAM → nominal = jam × tarif pengaturan
      const jamSert = val(tr, 'jam_sertifikasi');
      const sertifikasi = Math.round(jamSert * rateSert);
      const penerimaan = honor + val(tr, 'tunjangan_jabatan') + val(tr, 'tunjangan_masa_kerja') + val(tr, 'lembur')
        + val(tr, 'tambahan_penghasilan') + val(tr, 'tunjangan_khusus') + pembantu + wali;
      const potongan = telat + val(tr, 'pot_dana_sosial') + val(tr, 'pot_bpjs_kes') + val(tr, 'pot_bpjs_tk')
        + sertifikasi + val(tr, 'pot_kasbon');
      const diterima = penerimaan - potongan;
      const set = (sel, txt) => { const el = tr.querySelector(sel); if (el) el.textContent = txt; };
      set('.js-honor', fmt(honor)); set('.js-penerimaan', fmt(penerimaan));
      set('.js-pembantu', fmt(pembantu)); set('.js-wali', fmt(wali));
      set('.js-sert', `${fmt(sertifikasi)} = ${String(Math.round(jamSert * 100) / 100).replace('.', ',')} jam × ${fmt(rateSert)}`);
      set('.js-telat', fmt(telat)); set('.js-potongan', fmt(potongan));
      set('.js-diterima', fmt(diterima));
      const d = tr.querySelector('.js-diterima');
      if (d) d.style.color = diterima < 0 ? 'var(--red)' : 'var(--ink)';
    }
    payTable.addEventListener('input', e => {
      // kolom JAM hanya menerima angka (0-9) + koma/titik desimal
      const el = e.target;
      if (el && el.name && /jam_/.test(el.name)) {
        const bersih = String(el.value || '').replace(/[^0-9.,]/g, '');
        if (bersih !== el.value) {
          const pos = el.selectionStart;
          el.value = bersih;
          try { el.setSelectionRange(pos, pos); } catch (err) { }
        }
      }
      const tr = el.closest('tr[data-payroll-row]');
      if (tr) recalc(tr);
    });
    payTable.querySelectorAll('tr[data-payroll-row]').forEach(recalc);
  }

  /* ===== grafik keuangan dashboard: pie/donut, bar, line ===== */
  (function financeChart() {
    const host = document.getElementById('finChart');
    if (!host || !window.__FIN_DATA) return;
    const data = window.__FIN_DATA || { bku: [], bulan: [] };
    const typeSel = document.querySelector('[data-fin-type]');
    const modeSel = document.querySelector('[data-fin-mode]');
    const PALETTE = ['#F97316', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#14B8A6', '#6366F1', '#EF4444', '#84CC16', '#0EA5E9', '#A855F7'];
    const MODE_LABEL = { saldo: 'Saldo Akhir', keluar: 'Total Pengeluaran', masuk: 'Total Pemasukan' };
    const fmtRp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
    const shortRp = n => {
      const v = Number(n) || 0;
      if (Math.abs(v) >= 1e9) return 'Rp ' + (v / 1e9).toFixed(1).replace('.', ',') + ' M';
      if (Math.abs(v) >= 1e6) return 'Rp ' + (v / 1e6).toFixed(1).replace('.', ',') + ' jt';
      if (Math.abs(v) >= 1e3) return 'Rp ' + Math.round(v / 1e3) + ' rb';
      return fmtRp(v);
    };
    const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('simkeu:fin') || '{}') || {}; } catch (e) { saved = {}; }
    if (typeSel && saved.type) typeSel.value = saved.type;
    if (modeSel && saved.mode) modeSel.value = saved.mode;

    const tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.style.display = 'none';

    function render() {
      const type = (typeSel && typeSel.value) || 'donut';
      const mode = (modeSel && modeSel.value) || 'saldo';
      try { localStorage.setItem('simkeu:fin', JSON.stringify({ type, mode })); } catch (e) { }
      let svg = '', legend = '', empty = '';
      if (type === 'line') {
        const rows = data.bulan || [];
        const vals = rows.map(r => Number(r[mode]) || 0);
        if (!rows.length || !vals.some(v => v)) empty = 'Belum ada transaksi pada tahun ajaran ini.';
        else { const r = drawLine(rows, mode, vals); svg = r.svg; legend = r.legend; }
      } else {
        let rows = (data.bku || []).map(b => ({ nama: b.nama, val: Number(b[mode]) || 0 })).filter(x => x.val !== 0);
        if (mode !== 'saldo') rows = rows.filter(x => x.val > 0);
        if (!rows.length) empty = 'Belum ada nilai pada mode ' + (MODE_LABEL[mode] || mode) + '.';
        else {
          rows.sort((a, b) => (mode === 'saldo' ? Math.abs(b.val) - Math.abs(a.val) : b.val - a.val));
          const r = type === 'bar' ? drawBar(rows, mode) : drawDonut(rows, mode);
          svg = r.svg; legend = r.legend;
        }
      }
      host.innerHTML = empty
        ? `<div class="empty" style="padding:34px 16px"><div class="eico">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="8" width="3" height="10"/><rect x="17" y="5" width="3" height="13"/></svg>'}</div><h4>${escH(empty)}</h4></div>`
        : `<div class="chart-wrap fin-wrap">${svg}</div><div class="chart-legend">${legend}</div>`;
      if (!empty) host.appendChild(tip);
    }

    function drawDonut(rows, mode) {
      const W = 460, H = 300, cx = 150, cy = 150, r = 104, sw = 46;
      const total = rows.reduce((s, x) => s + Math.abs(x.val), 0) || 1;
      const circ = 2 * Math.PI * r;
      let off = 0, seg = '';
      rows.forEach((row, i) => {
        const frac = Math.abs(row.val) / total;
        const len = Math.max(0.5, frac * circ);
        const color = PALETTE[i % PALETTE.length];
        const pct = (frac * 100).toFixed(1).replace('.', ',');
        seg += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" 
          stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"
          transform="rotate(-90 ${cx} ${cy})" class="chart-hit" data-tip="${escH(row.nama)}|${fmtRp(row.val)}|${pct}%"></circle>`;
        off += len;
      });
      const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik donut keuangan">
        ${seg}
        <text x="${cx}" y="${cy - 6}" text-anchor="middle" font-size="12" fill="#8A7A70">${escH(MODE_LABEL[mode])}</text>
        <text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="17" font-weight="800" fill="#2A1A12">${escH(shortRp(total))}</text>
      </svg>`;
      const legend = rows.map((row, i) => `<span><i style="background:${PALETTE[i % PALETTE.length]}"></i>${escH(row.nama)}
        <b style="margin-left:2px">${shortRp(row.val)}</b>
        <span class="muted">${((Math.abs(row.val) / total) * 100).toFixed(1).replace('.', ',')}%</span></span>`).join('');
      return { svg, legend };
    }

    function drawBar(rows, mode) {
      const W = 920, H = 330, padL = 76, padR = 18, padT = 24, padB = rows.length > 8 ? 92 : 62;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const maxV = Math.max(1, ...rows.map(r => Math.abs(r.val)));
      const nice = (() => { const e = Math.pow(10, Math.floor(Math.log10(maxV))); const s = [1, 2, 2.5, 5, 10].find(x => maxV <= x * e) || 10; return s * e; })();
      const y = v => padT + plotH * (1 - Math.abs(v) / nice);
      let grid = '';
      for (let i = 0; i <= 4; i++) {
        const val = (nice / 4) * i, yy = y(val);
        grid += `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="#F1E3D8"/>`
          + `<text x="${padL - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#8A7A70">${escH(shortRp(val).replace('Rp ', ''))}</text>`;
      }
      const gw = plotW / rows.length, bw = Math.max(8, Math.min(46, gw * 0.55));
      let bars = '';
      rows.forEach((row, i) => {
        const cx = padL + gw * i + gw / 2;
        const h = Math.max(2, plotH - (y(row.val) - padT));
        const color = PALETTE[i % PALETTE.length];
        const pct = ((Math.abs(row.val) / maxV) * 100).toFixed(1).replace('.', ',');
        bars += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y(row.val).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4"
          fill="${color}" opacity=".92" class="chart-hit" data-tip="${escH(row.nama)}|${fmtRp(row.val)}|${pct}% dari nilai tertinggi"></rect>`
          + `<text x="${cx.toFixed(1)}" y="${(y(row.val) - 6).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5B4A40">${escH(shortRp(row.val).replace('Rp ', ''))}</text>`;
        const label = row.nama.length > 18 ? row.nama.slice(0, 17) + '…' : row.nama;
        if (rows.length > 8) {
          bars += `<text x="${cx.toFixed(1)}" y="${(padT + plotH + 12).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B4A40" transform="rotate(-38 ${cx.toFixed(1)} ${(padT + plotH + 12).toFixed(1)})">${escH(label)}</text>`;
        } else {
          bars += `<text x="${cx.toFixed(1)}" y="${(padT + plotH + 17).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="#5B4A40">${escH(label)}</text>`;
        }
      });
      return {
        svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Diagram batang keuangan">${grid}
          <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#EAD9CC"/>${bars}</svg>`,
        legend: `<span><i style="background:linear-gradient(135deg,#F97316,#EA580C)"></i>${escH(MODE_LABEL[mode])} per BKU</span>
          <span class="muted">Arahkan kursor pada batang untuk melihat nominal &amp; persentase</span>`
      };
    }

    function drawLine(rows, mode, vals) {
      const W = 920, H = 320, padL = 80, padR = 20, padT = 26, padB = 56;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const maxV = Math.max(1, ...vals), minV = Math.min(0, ...vals);
      const span = maxV - minV || 1;
      const x = i => padL + (rows.length === 1 ? plotW / 2 : (plotW / (rows.length - 1)) * i);
      const y = v => padT + plotH * (1 - (v - minV) / span);
      let grid = '';
      for (let i = 0; i <= 4; i++) {
        const val = minV + (span / 4) * i, yy = y(val);
        grid += `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="#F1E3D8"/>`
          + `<text x="${padL - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#8A7A70">${escH(shortRp(val).replace('Rp ', ''))}</text>`;
      }
      const pts = rows.map((r, i) => `${x(i).toFixed(1)},${y(Number(r[mode]) || 0).toFixed(1)}`).join(' ');
      const area = `M ${x(0).toFixed(1)},${(padT + plotH).toFixed(1)} L ` + rows.map((r, i) => `${x(i).toFixed(1)},${y(Number(r[mode]) || 0).toFixed(1)}`).join(' L ')
        + ` L ${x(rows.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
      let dots = '';
      rows.forEach((r, i) => {
        const v = Number(r[mode]) || 0;
        dots += `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.5" fill="#fff" stroke="#EA580C" stroke-width="2.4"
          class="chart-hit" data-tip="${escH(r.label)}|${fmtRp(v)}|${escH(MODE_LABEL[mode])}"></circle>`
          + `<text x="${x(i).toFixed(1)}" y="${(padT + plotH + 18).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="#5B4A40">${escH(r.label)}</text>`;
      });
      return {
        svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tren arus kas">
          <defs><linearGradient id="finArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#FB923C" stop-opacity=".38"/><stop offset="1" stop-color="#FB923C" stop-opacity=".03"/></linearGradient></defs>
          ${grid}<path d="${area}" fill="url(#finArea)"/>
          <polyline points="${pts}" fill="none" stroke="#EA580C" stroke-width="2.6" stroke-linejoin="round"/>${dots}</svg>`,
        legend: `<span><i style="background:#EA580C"></i>Tren ${escH(MODE_LABEL[mode])} per bulan</span>
          <span class="muted">${rows.length} bulan pada tahun ajaran aktif</span>`
      };
    }

    host.addEventListener('mouseover', e => {
      const hit = e.target.closest('[data-tip]');
      if (!hit) return;
      const [nm, val, pct] = String(hit.dataset.tip).split('|');
      tip.innerHTML = `<b>${escH(nm)}</b><div>${escH(val)}</div><div class="muted">${escH(pct || '')}</div>`;
      tip.style.display = 'block';
    });
    host.addEventListener('mousemove', e => {
      if (tip.style.display === 'none') return;
      const rect = host.getBoundingClientRect();
      let left = e.clientX - rect.left + 14, top = e.clientY - rect.top + 12;
      if (left + 220 > rect.width) left = Math.max(4, left - 240);
      tip.style.left = left + 'px';
      tip.style.top = top + 'px';
    });
    host.addEventListener('mouseout', e => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('[data-tip]')) tip.style.display = 'none'; });
    if (typeSel) typeSel.addEventListener('change', render);
    if (modeSel) modeSel.addEventListener('change', render);
    render();
  })();

})();

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); noticeInApp('Nomor bukti disalin.'); } catch (e) { }
}
function terbilang(n) {
  const satuan = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function t(x) {
    x = Math.floor(Math.abs(x || 0));
    if (x < 12) return satuan[x] || 'nol';
    if (x < 20) return t(x - 10) + ' belas';
    if (x < 100) return t(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + t(x % 10) : '');
    if (x < 200) return 'seratus' + (x % 100 ? ' ' + t(x % 100) : '');
    if (x < 1000) return t(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + t(x % 100) : '');
    if (x < 2000) return 'seribu' + (x % 1000 ? ' ' + t(x % 1000) : '');
    if (x < 1e6) return t(Math.floor(x / 1000)) + ' ribu' + (x % 1000 ? ' ' + t(x % 1000) : '');
    if (x < 1e9) return t(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + t(x % 1e6) : '');
    if (x < 1e12) return t(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + t(x % 1e9) : '');
    return t(Math.floor(x / 1e12)) + ' triliun' + (x % 1e12 ? ' ' + t(x % 1e12) : '');
  }
  const s = t(n).trim().replace(/\s+/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1) + ' rupiah';
}

/* ===== tambahan: ceklis massal, iuran, ekskul, drag & drop leger, hitung ceklis mutasi ===== */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ===== ceklis massal: "Pilih Semua" + penghitung "Terpilih: N" =====
     Satu grup ceklis dikenali dari NAMA pada:
       data-check-all / data-check-none (tombol), data-check-all-box (kotak di kepala tabel),
       data-check-count (penghitung jumlah terpilih).
     Anggota grup dicari lewat `data-check-item="nama"` — dipakai saat atribut `name`
     checkbox baris berbeda dari nama grup (mis. baris transaksi ber-name="id") — atau
     lewat `name="nama"`.
     Bila satu halaman memuat beberapa grup bernama sama (mis. dua tabel ber-name="ids"),
     batasi pencarian dengan `data-check-scope="#idTabel"` pada tombol/kotak/penghitung. */
  function scopeRootOf(el) {
    const sel = el && el.dataset ? String(el.dataset.checkScope || '') : '';
    if (sel) {
      try { const r = document.querySelector(sel); if (r) return r; } catch (e) { }
    }
    return document;
  }
  function groupBoxes(name, root) {
    const r = root || document;
    const seen = new Set();
    const out = [];
    const push = b => {
      if (!b || seen.has(b) || b.type !== 'checkbox' || b.disabled) return;
      if (b.hasAttribute('data-check-all-box')) return;
      if (b.closest('[hidden]')) return;
      seen.add(b); out.push(b);
    };
    $$('[data-check-item="' + name + '"]', r).forEach(push);
    $$('input[name="' + name + '"]', r).forEach(push);
    return out;
  }
  function ackMaster(name, root) {
    const list = groupBoxes(name, root);
    const on = list.filter(b => b.checked).length;
    $$('[data-check-all-box="' + name + '"]', root).forEach(m => {
      m.checked = list.length > 0 && on === list.length;
      m.indeterminate = on > 0 && on < list.length;
    });
    return on;
  }
  function syncCount() {
    // penghitung generik: <b data-check-count="nama"> untuk grup ceklis apa pun
    $$('[data-check-count]').forEach(el => {
      el.textContent = String(ackMaster(el.dataset.checkCount, scopeRootOf(el)));
    });
    $$('[data-check-action-bar]').forEach(bar => {
      bar.hidden = ackMaster(bar.dataset.checkActionBar, scopeRootOf(bar)) === 0;
    });
    // kotak "pilih semua" (dan tombol) ikut menyesuaikan diri terhadap isi grupnya
    $$('[data-check-all-box]').forEach(m => ackMaster(m.dataset.checkAllBox, scopeRootOf(m)));
    const out = document.getElementById('mutasiCount');
    if (out) out.textContent = String(groupBoxes('siswa_id').filter(b => b.checked).length);
  }
  $$('[data-check-all]').forEach(btn => btn.addEventListener('click', () => {
    groupBoxes(btn.dataset.checkAll, scopeRootOf(btn)).forEach(b => { b.checked = true; });
    syncCount();
  }));
  $$('[data-check-none]').forEach(btn => btn.addEventListener('click', () => {
    groupBoxes(btn.dataset.checkNone, scopeRootOf(btn)).forEach(b => { b.checked = false; });
    syncCount();
  }));
  $$('[data-check-all-box]').forEach(master => master.addEventListener('change', () => {
    groupBoxes(master.dataset.checkAllBox, scopeRootOf(master)).forEach(b => { b.checked = master.checked; });
    master.indeterminate = false;
    syncCount();
  }));
  document.addEventListener('change', e => { if (e.target && e.target.type === 'checkbox') syncCount(); });

  const tutupSearch = document.querySelector('[data-tutup-bku-search]');
  const tutupTable = document.getElementById('tblTutupBku');
  if (tutupSearch && tutupTable) {
    const run = () => {
      const q = tutupSearch.value.trim().toLowerCase();
      Array.from(tutupTable.rows).forEach(row => {
        row.hidden = !!q && !row.textContent.toLowerCase().includes(q);
      });
      syncCount();
    };
    tutupSearch.addEventListener('input', run);
    tutupSearch.addEventListener('search', run);
    run();
  }

  /* ===== panel filter Riwayat Transaksi Iuran ===== */
  const iuranFilterToggle = document.querySelector('[data-iuran-filter-toggle]');
  const iuranAdvancedFilter = document.getElementById('iuranAdvancedFilter');
  if (iuranFilterToggle && iuranAdvancedFilter) {
    iuranFilterToggle.addEventListener('click', () => {
      const open = iuranAdvancedFilter.hidden;
      iuranAdvancedFilter.hidden = !open;
      iuranFilterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      iuranFilterToggle.classList.toggle('btn-soft', open);
    });
  }

  /* ===== filter lanjutan & lompat halaman Transaksi Keuangan ===== */
  const trxFilterToggle = document.querySelector('[data-trx-filter-toggle]');
  const trxAdvancedFilter = document.getElementById('trxAdvancedFilter');
  if (trxFilterToggle && trxAdvancedFilter) {
    trxFilterToggle.addEventListener('click', () => {
      const open = trxAdvancedFilter.hidden;
      trxAdvancedFilter.hidden = !open;
      trxFilterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      trxFilterToggle.classList.toggle('btn-soft', open);
    });
  }
  $$('[data-trx-jump-form]').forEach(form => {
    const input = form.querySelector('[data-trx-jump]');
    if (!input) return;
    const max = Number(input.max) || 1;
    form.addEventListener('submit', event => {
      let value = Number.parseInt(input.value, 10);
      if (!Number.isFinite(value)) value = 1;
      input.value = String(Math.max(1, Math.min(value, max)));
    });
  });

  /* ===== panel filter Data Iuran ===== */
  const iuranDataFilterToggle = document.querySelector('[data-iuran-data-filter-toggle]');
  const iuranDataAdvancedFilter = document.getElementById('iuranDataAdvancedFilter');
  if (iuranDataFilterToggle && iuranDataAdvancedFilter) {
    iuranDataFilterToggle.addEventListener('click', () => {
      const open = iuranDataAdvancedFilter.hidden;
      iuranDataAdvancedFilter.hidden = !open;
      iuranDataFilterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      iuranDataFilterToggle.classList.toggle('btn-soft', open);
    });
  }

  /* ===== toggle Perubahan Massal Siswa ===== */
  const bulkSiswaForm = document.getElementById('fBulkSiswa');
  const bulkSiswaToggle = document.querySelector('[data-bulk-siswa-toggle]');
  const setBulkSiswaOpen = open => {
    if (!bulkSiswaForm || !bulkSiswaToggle) return;
    bulkSiswaForm.hidden = !open;
    bulkSiswaToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    bulkSiswaToggle.classList.toggle('btn-soft', open);
    if (open) bulkSiswaForm.classList.remove('bulk-panel-hide');
  };
  if (bulkSiswaToggle) bulkSiswaToggle.addEventListener('click', () => {
    setBulkSiswaOpen(bulkSiswaForm ? bulkSiswaForm.hidden : false);
  });
  const bulkSiswaClose = document.querySelector('[data-bulk-siswa-close]');
  if (bulkSiswaClose) bulkSiswaClose.addEventListener('click', () => {
    setBulkSiswaOpen(false);
    if (bulkSiswaToggle) bulkSiswaToggle.focus();
  });

  syncCount();

  /* ===== kop surat: tampilkan/sembunyikan teks manual sesuai sumber data ===== */
  $$('[data-kop-sumber]').forEach(sel => {
    const wrap = document.querySelector('[data-kop-manual]');
    if (!wrap) return;
    const sync = () => { wrap.style.display = sel.value === 'auto' ? 'none' : ''; };
    sel.addEventListener('change', sync);
    sync();
  });

  /* ===== tinjau / edit masal (mis. Antrean Posting Iuran) =====
     Menyalin ceklis sumber ke dalam modal agar modal dapat menampilkan & mengirim
     kelompok penerimaan yang dipilih di halaman. */
  $$('[data-mass-review]').forEach(btn => {
    btn.addEventListener('click', e => {
      const src = document.getElementById(btn.dataset.massReview || '');
      const modal = document.getElementById(btn.dataset.massTarget || '');
      if (!src || !modal) return;
      const picked = $$('input[name="ids"]').filter(b => b.form === src && b.checked && !b.disabled);
      const holder = modal.querySelector('[data-mass-ids]');
      const summary = modal.querySelector('[data-mass-summary]');
      const bkuWrap = modal.querySelector('[data-mass-bku-wrap]');
      const nonBkuBtn = modal.querySelector('[data-mass-nonbku]');
      const list = picked.map(b => String(b.value || '')).filter(Boolean);
      const totalIds = list.reduce((n, v) => n + v.split(',').filter(Boolean).length, 0);
      if (!list.length) {
        // modal tetap dibuka agar pengguna tahu harus mencentang kelompok penerimaan lebih dulu
        if (holder) holder.replaceChildren();
        if (summary) summary.textContent = 'Belum ada kelompok yang dipilih — centang dulu kelompok penerimaan pada tabel, lalu klik lagi.';
        if (bkuWrap) bkuWrap.hidden = false;
        if (nonBkuBtn) nonBkuBtn.hidden = false;
        open(modal.id);
        return;
      }
      if (holder) {
        holder.innerHTML = list.map(v =>
          '<input type="hidden" name="ids" value="' + v.replace(/"/g, '&quot;') + '" form="fMassTinjau">').join('');
      }
      if (summary) {
        summary.textContent = `${list.length} kelompok penerimaan terpilih · ${totalIds} pembayaran siswa akan diproses.`;
      }
      if (bkuWrap) bkuWrap.hidden = picked.length > 0 && picked.every(b => b.dataset.targetBku);
      if (nonBkuBtn) nonBkuBtn.hidden = picked.length > 0 && picked.every(b => b.dataset.nonbkuAllowed === '0');
      open(modal.id);
    });
  });

  $$('[data-ta-rollover]').forEach(rollover => {
    const form = rollover.form;
    const copy = form && form.querySelector('[data-ta-copy-bku]');
    const wrap = form && form.querySelector('[data-ta-copy-bku-wrap]');
    const state = form && form.querySelector('[data-ta-bku-copy-state]');
    if (!copy || !wrap || !state) return;
    const sync = () => {
      copy.disabled = rollover.checked;
      if (rollover.checked) copy.checked = false;
      wrap.classList.toggle('is-disabled', rollover.checked);
      state.textContent = rollover.checked
        ? 'Daftar BKU otomatis dibuat oleh rollover; opsi salin daftar saja tidak diperlukan.'
        : (copy.checked
          ? 'Daftar BKU akan disalin dengan saldo awal Rp0.'
          : 'BKU tidak disalin; Anda dapat membuatnya sendiri setelah tahun ajaran dibuat.');
    };
    rollover.addEventListener('change', sync);
    copy.addEventListener('change', sync);
    sync();
  });

  /* ===== grup iuran: jenis & mode nominal ===== */
  $$('[data-iuran-form]').forEach(form => {
    const jenis = form.querySelector('[data-iuran-jenis]');
    const wrapBulanan = form.querySelector('[data-jenis="bulanan"]');
    const wrapNon = form.querySelector('[data-jenis="nonbulanan"]');
    const bkuTarget = form.querySelector('[data-iuran-bku-target]');
    const namaGrup = form.querySelector('input[name="nama"]');
    function syncJenis() {
      const v = (jenis && jenis.value) || 'bulanan';
      if (wrapBulanan) wrapBulanan.style.display = v === 'bulanan' ? '' : 'none';
      if (wrapNon) wrapNon.style.display = v === 'nonbulanan' ? '' : 'none';
    }
    function syncBkuTarget() {
      if (!bkuTarget || bkuTarget.dataset.autoTarget !== '1') return;
      const isSpp = /(^|[^a-z0-9])spp([^a-z0-9]|$)/i.test((namaGrup && namaGrup.value) || '');
      bkuTarget.value = jenis && jenis.value === 'bulanan' && isSpp ? (bkuTarget.dataset.defaultBku || '') : '';
    }
    if (jenis) jenis.addEventListener('change', () => { syncJenis(); syncBkuTarget(); });
    if (namaGrup) namaGrup.addEventListener('input', syncBkuTarget);
    if (bkuTarget) bkuTarget.addEventListener('change', () => { bkuTarget.dataset.autoTarget = '0'; });
    const radios = $$('input[name=mode_nominal]', form);
    const rata = form.querySelector('[data-nominal-rata]');
    const grid = form.querySelector('[data-bulan-grid]');
    function syncMode() {
      const v = (radios.find(r => r.checked) || {}).value || 'rata';
      const rataWrap = rata ? rata.closest('.field') : null;
      if (rataWrap) rataWrap.style.display = v === 'rata' ? '' : 'none';
      if (grid) grid.style.opacity = v === 'rata' ? '.55' : '1';
      if (grid) grid.querySelectorAll('input').forEach(i => { i.disabled = v === 'rata'; });
    }
    radios.forEach(r => r.addEventListener('change', syncMode));
    syncJenis(); syncMode(); syncBkuTarget();
  });

  /* ===== form bayar iuran: dibayar = jumlah − potongan ===== */
  const digits = v => Number(String(v || '').replace(/[^\d]/g, '')) || 0;
  $$('[data-jumlah]').forEach(jumlah => {
    const form = jumlah.closest('form');
    const pot = form && form.querySelector('[data-potongan]');
    const dib = form && form.querySelector('[data-dibayar]');
    if (!form || !pot || !dib) return;
    function sync() {
      const j = digits(jumlah.value), p = Math.min(digits(pot.value), j);
      dib.value = (j - p) ? (j - p).toLocaleString('id-ID') : '0';
    }
    jumlah.addEventListener('input', sync);
    pot.addEventListener('input', sync);
    sync();
  });

  /* ===== honor ekskul: jumlah = kehadiran × harga (per baris grid) ===== */
  function ekskulBind(tr) {
    const kehadiran = tr.querySelector('[data-kehadiran]');
    const harga = tr.querySelector('[data-harga]');
    const out = tr.querySelector('[data-jumlah]');
    if (!kehadiran || !harga || !out) return;
    function sync() {
      const k = Number(String(kehadiran.value || '0').replace(',', '.')) || 0;
      const h = digits(harga.value);
      out.value = (k * h) ? Math.round(k * h).toLocaleString('id-ID') : '0';
    }
    kehadiran.addEventListener('input', sync);
    harga.addEventListener('input', sync);
    tr.dataset.ekskulBound = '1';
    sync();
  }
  $$('[data-ekskul-form]').forEach(form => ekskulBind(form));
  $$('[data-ekskul-grid]').forEach(form => {
    const tbody = form.querySelector('[data-ekskul-rows]');
    if (!tbody) return;
    const rowsOf = () => Array.from(tbody.querySelectorAll('tr[data-ekskul-row]'));
    const renumber = () => rowsOf().forEach((tr, i) => { const n = tr.querySelector('.row-no'); if (n) n.textContent = i + 1; });
    rowsOf().forEach(ekskulBind);
    const addBtn = form.querySelector('[data-ekskul-add-row]');
    if (addBtn) addBtn.addEventListener('click', () => {
      const tpl = rowsOf()[0];
      if (!tpl) return;
      const clone = tpl.cloneNode(true);
      clone.querySelectorAll('input').forEach(i => {
        i.value = '';
        if (i.dataset.moneyInit) delete i.dataset.moneyInit;
        if (i.hasAttribute('data-money') && window.__simkeu) window.__simkeu.initMoney(i);
      });
      clone.querySelectorAll('[data-jumlah]').forEach(i => { i.value = ''; });
      tbody.appendChild(clone);
      ekskulBind(clone);
      if (window.__simkeu && window.__simkeu.initPihak) window.__simkeu.initPihak(clone);
      renumber();
      const first = clone.querySelector('input[name="nama_pembina"]');
      if (first) first.focus();
    });
    tbody.addEventListener('click', e => {
      const btn = e.target.closest('[data-ekskul-del-row]');
      if (!btn) return;
      const tr = btn.closest('tr[data-ekskul-row]');
      if (!tr) return;
      if (rowsOf().length > 1) { tr.remove(); renumber(); }
      else tr.querySelectorAll('input:not([type=hidden])').forEach(i => { i.value = ''; });
    });
  });

  /* Tombol aksi dengan konfirmasi; submit akan diteruskan ke dialog terpusat di atas. */
  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('[data-confirm-click]');
    if (!btn) return;
    if (confirmedClicks.has(btn)) {
      confirmedClicks.delete(btn);
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    const form = btn.form || btn.closest('form');
    const isSubmit = form && ((btn.tagName === 'BUTTON' && (!btn.hasAttribute('type') || btn.type === 'submit'))
      || (btn.tagName === 'INPUT' && (btn.type === 'submit' || btn.type === 'image')));
    if (isSubmit) {
      const messages = pendingClickConfirm.get(form) || [];
      messages.push(btn.dataset.confirmClick);
      pendingClickConfirm.set(form, messages);
      confirmedClicks.add(btn);
      btn.click();
      if (pendingClickConfirm.has(form)) pendingClickConfirm.delete(form);
      return;
    }
    confirmInApp(btn.dataset.confirmClick).then(yes => {
      if (!yes) return;
      confirmedClicks.add(btn);
      btn.click();
    });
  }, true);

  /* ===== drag & drop urutan nama leger honor ===== */
  const payTable = document.querySelector('.payroll-table');
  const formUrut = document.getElementById('fUrutan');
  if (payTable && formUrut) {
    const tbody = payTable.querySelector('tbody');
    let dragged = null;
    tbody.querySelectorAll('tr[data-rid]').forEach(tr => {
      const handle = tr.querySelector('.drag-handle');
      if (handle) handle.addEventListener('dragstart', e => {
        dragged = tr;
        tr.classList.add('dragging');
        try { e.dataTransfer.setData('text/plain', tr.dataset.rid); e.dataTransfer.effectAllowed = 'move'; } catch (err) { }
      });
      if (handle) handle.addEventListener('dragend', () => { tr.classList.remove('dragging'); $$('tr.drag-over', tbody).forEach(x => x.classList.remove('drag-over')); dragged = null; });
      tr.addEventListener('dragover', e => {
        if (!dragged || dragged === tr) return;
        e.preventDefault();
        tr.classList.add('drag-over');
      });
      tr.addEventListener('dragleave', () => tr.classList.remove('drag-over'));
      tr.addEventListener('drop', e => {
        e.preventDefault();
        tr.classList.remove('drag-over');
        if (!dragged || dragged === tr) return;
        const rect = tr.getBoundingClientRect();
        const after = (e.clientY - rect.top) > rect.height / 2;
        tbody.insertBefore(dragged, after ? tr.nextSibling : tr);
        submitOrder();
      });
    });
    function submitOrder() {
      const ids = $$('tr[data-rid]', tbody).map(tr => tr.dataset.rid);
      formUrut.querySelector('input[name=ids]').value = ids.join(',');
      formUrut.submit();
    }
  }
})();

/* ===== tambahan ronde: toggle BKU piutang sertifikasi, review payroll, ceklis grup ===== */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* toggle "Masuk ke BKU" pada form pembayaran piutang sertifikasi */
  $$('[data-pl-bku]').forEach(chk => {
    const form = chk.closest('form');
    const wrap = form ? form.querySelector('[data-pl-bku-wrap]') : null;
    const label = form ? form.querySelector('[data-pl-bku-label]') : null;
    const sel = wrap ? wrap.querySelector('select') : null;
    function sync() {
      if (wrap) wrap.style.display = chk.checked ? '' : 'none';
      if (sel) sel.disabled = !chk.checked;
      if (label) label.textContent = chk.checked
        ? 'Pembayaran dicatat sebagai pemasukan pada BKU penerima'
        : 'Pembayaran hanya mengurangi piutang (tidak masuk BKU)';
    }
    chk.addEventListener('change', sync);
    sync();
  });

  /* ceklis semua untuk grup input berbasis data-check-group (mis. rekonsiliasi bank) */
  $$('[data-check-group-box]').forEach(master => {
    master.addEventListener('change', () => {
      $$('input[data-check-group="' + master.dataset.checkGroupBox + '"]').forEach(b => {
        if (!b.disabled) b.checked = master.checked;
      });
    });
  });
  $$('[data-check-group-all]').forEach(btn => btn.addEventListener('click', () => {
    const g = btn.dataset.checkGroupAll;
    $$('input[data-check-group="' + g + '"]').forEach(b => { if (!b.disabled) b.checked = true; });
    const m = document.querySelector('[data-check-group-box="' + g + '"]'); if (m) m.checked = true;
  }));
  $$('[data-check-group-none]').forEach(btn => btn.addEventListener('click', () => {
    const g = btn.dataset.checkGroupNone;
    $$('input[data-check-group="' + g + '"]').forEach(b => { b.checked = false; });
    const m = document.querySelector('[data-check-group-box="' + g + '"]'); if (m) m.checked = false;
  }));

  /* ===== leger payroll: state form selalu memakai data terbaru (anti "data stuck") ===== */
  (function payrollFreshState() {
    // Saat pengguna kembali ke halaman payroll (back/forward), browser bisa menampilkan
    // salinan form lama dari cache. Paksa muat ulang agar tabel & nilai selalu versi terbaru.
    window.addEventListener('pageshow', e => { if (e.persisted) window.location.reload(); });
    const payForm = document.getElementById('fPayroll');
    if (!payForm) return;
    let submitting = false;
    payForm.addEventListener('submit', () => {
      if (submitting) return;
      submitting = true;   // titik ribuan sudah dilepas oleh handler global submit capture
      const btn = payForm.querySelector('button[type=submit]');
      if (btn) { btn.disabled = true; btn.innerHTML = 'Menyimpan…'; }
    });
  }());

  /* ===== beasiswa: multi grup iuran, filter kelas tanpa reload, kalkulator & rekap ===== */
  const beaForm = document.querySelector('[data-bea-form]');
  if (beaForm) {
    const digits = v => Number(String(v || '').replace(/[^\d]/g, '')) || 0;
    const fmt = n => 'Rp ' + (Number(n) || 0).toLocaleString('id-ID');
    const nominalIn = beaForm.querySelector('[data-bea-nominal]');
    const persenIn = beaForm.querySelector('[data-bea-persen]');
    const wrapBulan = document.querySelector('[data-bea-bulan-wrap]');
    const grupChecks = Array.from(document.querySelectorAll('[data-bea-group]'));
    const bulanChecks = Array.from(document.querySelectorAll('[data-bea-bulan]'));
    let nominalMap = {};
    try {
      const mapEl = document.querySelector('[data-bea-nominal-map]');
      nominalMap = mapEl ? JSON.parse(mapEl.textContent || '{}') : {};
    } catch (e) { nominalMap = {}; }

    const selectedGroups = () => grupChecks.filter(c => c.checked).map(c => ({
      id: c.value, jenis: c.dataset.jenis || '', nama: (c.closest('label') ? (c.closest('label').querySelector('b') || {}).textContent : '') || ''
    }));
    const selectedBulan = () => bulanChecks.filter(c => c.checked).map(c => Number(c.value));
    const hasBulanan = () => selectedGroups().some(g => g.jenis === 'bulanan');

    function tagihanTotal() {
      const bulan = selectedBulan();
      let total = 0;
      for (const g of selectedGroups()) {
        const map = nominalMap[g.id] || {};
        if (g.jenis === 'bulanan') {
          const use = bulan.length ? bulan : Object.keys(map).filter(k => k !== 'all').map(Number);
          total += use.reduce((a, b) => a + Number(map[String(b)] || 0), 0);
        } else {
          total += Number(map.all || 0);
        }
      }
      return total;
    }
    function perSiswa() {
      const nom = digits(nominalIn ? nominalIn.value : '');
      if (nom > 0) return nom;
      const pct = Number(String(persenIn ? persenIn.value : '').replace(',', '.')) || 0;
      const base = tagihanTotal();
      return base > 0 && pct > 0 ? Math.round(base * pct / 100) : 0;
    }
    const jumlahSiswa = () => Array.from(document.querySelectorAll('input[name="penerima"]:checked')).length;

    function syncBulanWrap() {
      if (wrapBulan) wrapBulan.style.display = hasBulanan() ? '' : 'none';
    }
    function updateRekap() {
      const base = tagihanTotal();
      const per = perSiswa();
      const n = jumlahSiswa();
      const set = (sel, txt) => document.querySelectorAll(sel).forEach(el => { el.textContent = txt; });
      set('[data-bea-tagihan]', fmt(base));
      set('[data-bea-per-siswa]', fmt(per));
      set('[data-bea-jumlah]', String(n));
      set('[data-bea-total]', fmt(per * n));
      set('[data-bea-r-per]', fmt(per));
      set('[data-bea-r-siswa]', String(n));
      set('[data-bea-r-total]', fmt(per * n));
      const nm = beaForm.querySelector('input[name=nama]');
      set('[data-bea-r-nama]', (nm && nm.value.trim()) || '(belum diisi)');
      const gs = selectedGroups().map(g => g.nama.trim()).filter(Boolean);
      set('[data-bea-r-grup]', gs.length ? gs.join(', ') : '-');
      const bl = selectedBulan();
      set('[data-bea-r-bulan]', bl.length ? bl.map(b => ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][b - 1] || b).join(', ') : 'Semua bulan yang ditagihkan');
    }
    // kalkulator dua arah
    let lastEdit = 'nominal';
    if (nominalIn) {
      ['input', 'change'].forEach(ev => nominalIn.addEventListener(ev, () => { lastEdit = 'nominal'; if (persenIn) { const base = tagihanTotal(); const nom = digits(nominalIn.value); persenIn.value = (base > 0 && nom) ? String(Math.round(nom / base * 1000) / 10).replace('.', ',') : ''; } updateRekap(); }));
    }
    if (persenIn) {
      ['input', 'change'].forEach(ev => persenIn.addEventListener(ev, () => {
        lastEdit = 'persen';
        const base = tagihanTotal();
        const pct = Number(String(persenIn.value || '').replace(',', '.')) || 0;
        if (nominalIn) nominalIn.value = (base > 0 && pct > 0) ? Math.round(base * pct / 100).toLocaleString('id-ID') : '';
        updateRekap();
      }));
    }
    grupChecks.forEach(c => c.addEventListener('change', () => { syncBulanWrap(); if (lastEdit === 'persen' && persenIn) persenIn.dispatchEvent(new Event('input')); updateRekap(); }));
    bulanChecks.forEach(c => c.addEventListener('change', () => { if (lastEdit === 'persen' && persenIn) persenIn.dispatchEvent(new Event('input')); updateRekap(); }));
    document.querySelectorAll('[data-bea-bulan-all]').forEach(b => b.addEventListener('click', () => { bulanChecks.forEach(c => { c.checked = true; }); updateRekap(); }));
    document.querySelectorAll('[data-bea-bulan-none]').forEach(b => b.addEventListener('click', () => { bulanChecks.forEach(c => { c.checked = false; }); updateRekap(); }));

    /* ----- filter kelas & pencarian siswa (tanpa reload halaman) ----- */
    const kelasSel = document.querySelector('[data-bea-kelas]');
    const srcIn = document.querySelector('[data-bea-search]');
    function applyFilter() {
      const k = kelasSel ? kelasSel.value : '';
      const q = srcIn ? srcIn.value.trim().toLowerCase() : '';
      document.querySelectorAll('tr[data-bea-row]').forEach(tr => {
        const okKelas = !k || tr.dataset.kelas === k;
        const okQ = !q || String(tr.dataset.cari || '').includes(q);
        tr.style.display = okKelas && okQ ? '' : 'none';
      });
      updateRekap();
    }
    if (kelasSel) kelasSel.addEventListener('change', applyFilter);
    if (srcIn) srcIn.addEventListener('input', applyFilter);
    document.querySelectorAll('[data-bea-pick-visible]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('tr[data-bea-row]').forEach(tr => {
        if (tr.style.display === 'none') return;
        const c = tr.querySelector('input[name="penerima"]');
        if (c) c.checked = true;
      });
      updateRekap();
    }));
    document.querySelectorAll('[data-bea-unpick]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('input[name="penerima"]').forEach(c => { c.checked = false; });
      updateRekap();
    }));
    document.addEventListener('change', e => { if (e.target && e.target.name === 'penerima') updateRekap(); });
    if (beaForm) {
      const nmIn = beaForm.querySelector('input[name=nama]');
      if (nmIn) nmIn.addEventListener('input', updateRekap);
      beaForm.addEventListener('submit', e => {
        if (!selectedGroups().length) { e.preventDefault(); noticeInApp('Centang minimal satu grup iuran yang mendapat beasiswa.'); return; }
        if (!jumlahSiswa()) { e.preventDefault(); noticeInApp('Centang minimal satu siswa penerima beasiswa.'); return; }
        if (!perSiswa()) { e.preventDefault(); noticeInApp('Isi nominal potongan atau persentase beasiswa.'); return; }
      });
    }
    // ===== wizard modal Tambah/Edit Beasiswa =====
    const beaModal = document.getElementByById('mBeasiswa');
    const beaBody = beaModal ? beaModal.querySelector('.modal-body') : null;
    const beaSteps = beaModal ? Array.from(beaModal.querySelectorAll('[data-bea-step]')) : [];
    const beaPrev = beaModal ? beaModal.querySelector('[data-bea-wizard-prev]') : null;
    const beaNext = beaModal ? beaModal.querySelector('[data-bea-wizard-next]') : null;
    const beaSave = beaModal ? beaModal.querySelector('[data-bea-wizard-save]') : null;
    const beaCancel = beaModal ? beaModal.querySelector('[data-bea-wizard-cancel]') : null;
    let beaStep = 1;

    const showBeaStep = step => {
      beaStep = Math.max(1, Math.min(2, Number(step) || 1));
      beaSteps.forEach(el => {
        const active = Number(el.dataset.beaStep) === beaStep;
        el.classList.toggle('bea-step-active', active);
      });
      if (beaPrev) beaPrev.style.display = beaStep === 1 ? 'none' : '';
      if (beaNext) beaNext.style.display = beaStep === 2 ? 'none' : '';
      if (beaSave) beaSave.style.display = beaStep === 2 ? '' : 'none';
      if (beaBody) beaBody.scrollTop = 0;
      updateRekap();
    };

    const resetBeaWizard = () => {
      if (!beaModal) return;
      showBeaStep(1);
      if (beaForm) {
        const isEdit = !!beaForm.querySelector('input[name="id"]')?.value;
        if (!isEdit) {
          beaForm.reset();
          document.querySelectorAll('input[name="penerima"]').forEach(c => { c.checked = false; });
          syncBulanWrap();
          updateRekap();
        }
      }
    };

    if (beaPrev) beaPrev.addEventListener('click', () => showBeaStep(beaStep - 1));
    if (beaNext) beaNext.addEventListener('click', () => {
      if (beaStep === 1) {
        const nm = beaForm.querySelector('input[name="nama"]');
        if (!nm || !nm.value.trim()) { if (nm) nm.focus(); noticeInApp('Isi Nama Beasiswa terlebih dahulu.'); return; }
        if (!selectedGroups().length) { noticeInApp('Centang minimal satu grup iuran yang mendapat beasiswa.'); return; }
        if (!perSiswa()) { noticeInApp('Isi nominal potongan atau persentase beasiswa.'); return; }
        showBeaStep(2);
        return;
      }
      if (beaStep === 2) {
        if (!jumlahSiswa()) { noticeInApp('Centang minimal satu siswa penerima beasiswa.'); return; }
      }
    });
    if (beaCancel) beaCancel.addEventListener('click', () => { resetBeaWizard(); if (beaModal) close(beaModal); });
    if (beaModal) {
      beaModal.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', resetBeaWizard));
      const beaModalObserver = new MutationObserver(() => {
        if (beaModal.classList.contains('show')) {
          showBeaStep(beaStep || 1);
        } else if (!beaModal.classList.contains('modal-closing')) {
          resetBeaWizard();
        }
      });
      beaModalObserver.observe(beaModal, { attributes: true, attributeFilter: ['class'] });
    }

    showBeaStep(1);

    // selaraskan nominal/persentase saat halaman dibuka
    if (nominalIn && digits(nominalIn.value) > 0 && persenIn && !String(persenIn.value || '').trim()) {
      const base = tagihanTotal();
      if (base > 0) persenIn.value = String(Math.round(digits(nominalIn.value) / base * 1000) / 10).replace('.', ',');
    }
    syncBulanWrap();
    updateRekap();
  }

  /* ===== dashboard iuran: filter metode (tunai / transfer) realtime ===== */
  const selMetode = document.querySelector('[data-iuran-metode]');
  const tblGrup = document.getElementById('tblGrupIuran');
  if (selMetode && tblGrup) {
    const rp = n => (Number(n) || 0) ? 'Rp ' + Math.round(Number(n)).toLocaleString('id-ID') : '—';
    function applyMetode() {
      const m = selMetode.value;
      const pick = el => m === 'all'
        ? Number(el.dataset.tunai || 0) + Number(el.dataset.transfer || 0)
        : Number(el.dataset[m] || 0);
      const monthTotals = {};
      let grandAll = 0;
      tblGrup.querySelectorAll('tbody tr[data-grup-row]').forEach(tr => {
        let grand = 0;
        tr.querySelectorAll('td[data-tunai]').forEach(td => {
          const v = pick(td);
          td.textContent = rp(v);
          grand += v;
          const mo = td.cellIndex;
          monthTotals[mo] = (monthTotals[mo] || 0) + v;
        });
        const totCell = tr.querySelector('[data-total-tunai]');
        if (totCell) totCell.textContent = rp(grand);
        grandAll += grand;
      });
      tblGrup.querySelectorAll('tfoot td[data-foot-bulan]').forEach((td, i) => {
        td.textContent = rp(monthTotals[i + 1] || 0);
      });
      const footTotal = tblGrup.querySelector('[data-foot-total]');
      if (footTotal) footTotal.textContent = rp(grandAll);
    }
    selMetode.addEventListener('change', applyMetode);
    applyMetode();
  }

  /* ===== autocomplete nama (portal publik & form internal) ===== */
  $$('input[data-autocomplete]').forEach(inp => {
    const wrap = inp.closest('.field') || inp.parentElement;
    const list = wrap ? wrap.querySelector('[data-ac-list]') : null;
    const url = inp.dataset.autocomplete;
    const min = Number(inp.dataset.autocompleteMin || 3);
    if (!list || !url) return;
    let timer = null, lastQ = '', items = [];
    function hide() { list.classList.remove('show'); list.replaceChildren(); items = []; }
    function render() {
      list.innerHTML = items.map((it, i) =>
        `<button type="button" class="ac-item" data-ac-idx="${i}"><b>${it.label.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</b></button>`).join('');
      list.classList.add('show');
    }
    inp.addEventListener('input', () => {
      const q = inp.value.trim();
      if (q.length < min) { hide(); return; }
      if (q === lastQ) return;
      lastQ = q;
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const r = await fetch(url + '?q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } });
          const j = await r.json();
          items = (j && j.items) || [];
          if (!items.length) { hide(); return; }
          render();
        } catch (e) { hide(); }
      }, 220);
    });
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-ac-idx]');
      if (!b) return;
      const it = items[Number(b.dataset.acIdx)];
      if (!it) return;
      inp.value = it.nama;
      hide();
      inp.focus();
    });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) hide(); });
    inp.addEventListener('blur', () => setTimeout(hide, 180));
  });

  /* ===== toggle "Hanya Simpan Data Pembayaran (Non-BKU)" ===== */
  $$('[data-nonbku]').forEach(chk => {
    const form = chk.closest('form');
    if (!form) return;
    const sel = form.querySelector('[data-bku-select]');
    function sync() {
      if (!sel) return;
      sel.disabled = chk.checked;
      sel.required = !chk.checked;
      sel.style.opacity = chk.checked ? '.55' : '1';
    }
    chk.addEventListener('change', sync);
    sync();
  });

  /* ===== Bayar Item Terpilih: modal input massal per item ===== */
  const bulkBtn = document.querySelector('[data-bulk-pay]');
  if (bulkBtn) {
    const scope = document.querySelector('#fItems') || document;
    const modal = document.getElementById('mBayarItem');
    const rowsHost = modal ? modal.querySelector('[data-bulk-rows]') : null;
    const nInput = modal ? modal.querySelector('[data-bulk-n]') : null;
    const defaultDate = modal ? modal.querySelector('[data-bulk-date]') : null;
    const defaultBku = modal ? modal.querySelector('[data-bulk-bku]') : null;
    const defaultBkuWrap = modal ? modal.querySelector('[data-bulk-bku-wrap]') : null;
    const bkuOptions = defaultBku ? Array.from(defaultBku.options).map(o => `<option value="${o.value}">${o.textContent.replace(/</g, '')}</option>`).join('') : '';
    const thousands = v => (v ? Number(v).toLocaleString('id-ID') : '');
    bulkBtn.addEventListener('click', () => {
      const checked = Array.from(scope.querySelectorAll('input[name="item"]:checked'));
      if (!checked.length) { noticeInApp('Centang minimal satu item iuran (grup atau bulan) terlebih dahulu.'); return; }
      rowsHost.innerHTML = checked.map((c, i) => {
        const sisa = Number(c.dataset.sisa || 0);
        const label = (c.dataset.label || c.value).replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const targetBku = c.dataset.bku || '';
        const targetBkuLabel = (c.dataset.bkuLabel || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const nonBkuAllowed = c.dataset.nonbkuAllowed !== '0';
        return `<tr>
          <td><input type="hidden" name="key_${i}" value="${c.value}"><div class="t-strong">${label}</div>
            <div class="t-sub">Sisa ${'Rp ' + thousands(sisa)}</div></td>
          <td><input type="date" name="tanggal_${i}" value="${defaultDate ? defaultDate.value : ''}"></td>
          <td><select name="metode_${i}"><option value="tunai">Tunai</option><option value="transfer">Transfer</option></select></td>
          <td><input type="text" inputmode="numeric" name="jumlah_${i}" value="${thousands(sisa)}" data-money data-bulk-money></td>
          <td><input type="text" inputmode="numeric" name="potongan_${i}" value="" data-money data-bulk-money></td>
          <td>${targetBku
            ? `<input type="hidden" name="bku_${i}" value="${targetBku}"><span class="t-strong">${targetBkuLabel}</span><div class="t-sub">Tujuan Grup Iuran</div>`
            : `<select name="bku_${i}" data-bulk-row-bku>${bkuOptions}</select>`}</td>
          <td class="center">${nonBkuAllowed
            ? `<input type="checkbox" name="nonbku_${i}" value="1" data-bulk-nonbku>`
            : '<span class="t-sub" title="Tidak tersedia untuk BKU sasaran ini">—</span>'}</td>
        </tr>`;
      }).join('');
      nInput.value = String(checked.length);
      rowsHost.querySelectorAll('[data-bulk-money]').forEach(i => window.__simkeu && window.__simkeu.initMoney(i));
      if (defaultBku) rowsHost.querySelectorAll('[data-bulk-row-bku]').forEach(sel => {
        if (!sel.dataset.targetBku) sel.value = defaultBku.value || '';
      });
      if (defaultBkuWrap) defaultBkuWrap.hidden = !checked.some(c => !c.dataset.bku);
      rowsHost.querySelectorAll('[data-bulk-nonbku]').forEach(chk => chk.addEventListener('change', () => {
        const sel = chk.closest('tr').querySelector('[data-bulk-row-bku]');
        if (sel) {
          sel.disabled = chk.checked;
          sel.style.opacity = chk.checked ? '.55' : '1';
        }
      }));
      if (defaultDate) defaultDate.onchange = () => {
        const iso = defaultDate.dataset.iso || '';
        rowsHost.querySelectorAll('[data-native-date]').forEach(d => window.__simkeu.setDate(d, iso));
        rowsHost.querySelectorAll('input[type=date]').forEach(d => { d.value = iso; });
      };
      if (defaultBku) defaultBku.onchange = () => rowsHost.querySelectorAll('[data-bulk-row-bku]').forEach(sel => {
        if (!sel.dataset.targetBku) sel.value = defaultBku.value || '';
      });
      window.__openModal('mBayarItem');
    });
  }

  /* rincian bulanan: sembunyikan/tampilkan sub-baris */
  $$('[data-month-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const rows = $$('tr.month-row[data-group="' + btn.dataset.monthToggle + '"]');
    const hide = rows.some(r => r.style.display !== 'none');
    rows.forEach(r => { r.style.display = hide ? 'none' : ''; });
    btn.textContent = hide ? 'Tampilkan rincian bulan' : 'Sembunyikan rincian bulan';
  }));

  /* ===== tema & branding: pratinjau warna + unggah ikon menu ===== */
  (function () {
    const pick = document.querySelector('[data-tema-pick]');
    const hex = document.querySelector('[data-tema-hex]');
    const root = document.documentElement;
    function hsl(hexv) {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(hexv || '').trim());
      if (!m) return null;
      const n = parseInt(m[1], 16);
      const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      let h = 0; const l = (max + min) / 2;
      const s = d ? (l > 0.5 ? d / (2 - max - min) : d / (max + min)) : 0;
      if (d) {
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h *= 60;
      }
      return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
    }
    function apply(hexv) {
      const c = hsl(hexv);
      if (!c) return;
      const sat = Math.max(35, Math.min(100, c.s));
      const base = `hsl(${c.h} ${sat}% ${c.l}%)`;
      const v = [['--o-500', base], ['--o-600', `hsl(${c.h} ${sat}% ${Math.max(20, c.l - 6)}%)`],
        ['--o-700', `hsl(${c.h} ${sat}% ${Math.max(16, c.l - 13)}%)`], ['--o-300', `hsl(${c.h} ${sat}% ${Math.min(88, c.l + 22)}%)`],
        ['--o-100', `hsl(${c.h} ${Math.max(45, sat - 10)}% 94%)`], ['--o-50', `hsl(${c.h} ${Math.max(45, sat - 15)}% 97%)`]];
      v.forEach(([k, val]) => root.style.setProperty(k, val));
    }
    if (pick && hex) {
      const sync = src => {
        if (src === 'pick' && pick.value) hex.value = String(pick.value).toUpperCase();
        if (src === 'hex' && /^#?[0-9a-fA-F]{6}$/.test(hex.value.trim())) {
          const val = '#' + hex.value.trim().replace('#', '');
          pick.value = val; apply(val); return;
        }
        apply(pick.value);
      };
      pick.addEventListener('input', () => sync('pick'));
      hex.addEventListener('input', () => sync('hex'));
    }
    $$('[data-tema-set]').forEach(b => b.addEventListener('click', () => {
      const val = b.dataset.temaSet;
      if (pick) pick.value = val;
      if (hex) hex.value = val;
      apply(val);
    }));
    /* pratinjau ikon menu saat berkas dipilih */
    $$('[data-ico-input]').forEach(inp => {
      inp.addEventListener('change', () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        const box = document.querySelector('[data-ico-preview="' + inp.dataset.icoInput + '"]');
        if (!box) return;
        if (!/png$/i.test(f.type) && !/\.png$/i.test(f.name)) { noticeInApp('Ikon menu harus berkas PNG.'); inp.value = ''; return; }
        const url = URL.createObjectURL(f);
        box.innerHTML = '<img src="' + url + '" alt="">';
      });
    });
  }());

  /* ===== manajer tampilan menu: drag & drop baris + kelompok ===== */
  (function () {
    const form = document.getElementById('fMenu');
    if (!form) return;
    const rowsOf = () => $$('.menu-tbl tbody');
    function renumber() {
      rowsOf().forEach(tb => Array.from(tb.querySelectorAll('tr.drag-row')).forEach((tr, i) => {
        const n = tr.querySelector('[data-rownum]');
        if (n) n.textContent = String(i + 1);
      }));
    }
    /* geser baris dengan tombol ▲▼ */
    $$('[data-row-up]').forEach(b => b.addEventListener('click', () => {
      const tr = b.closest('tr');
      if (tr && tr.previousElementSibling) { tr.parentNode.insertBefore(tr, tr.previousElementSibling); renumber(); }
    }));
    $$('[data-row-down]').forEach(b => b.addEventListener('click', () => {
      const tr = b.closest('tr');
      if (tr && tr.nextElementSibling) { tr.parentNode.insertBefore(tr.nextElementSibling, tr); renumber(); }
    }));
    /* drag & drop baris */
    let dragRow = null;
    $$('tr.drag-row').forEach(tr => {
      tr.addEventListener('dragstart', e => {
        dragRow = tr; tr.classList.add('dragging');
        try { e.dataTransfer.setData('text/plain', tr.dataset.href || ''); } catch (err) { }
        e.dataTransfer.effectAllowed = 'move';
      });
      tr.addEventListener('dragend', () => { tr.classList.remove('dragging'); $$('tr.drag-row').forEach(x => x.classList.remove('drop-before', 'drop-after')); dragRow = null; });
      tr.addEventListener('dragover', e => {
        if (!dragRow || dragRow === tr || dragRow.parentNode !== tr.parentNode) return;
        e.preventDefault();
        const r = tr.getBoundingClientRect();
        const before = (e.clientY - r.top) < r.height / 2;
        tr.classList.toggle('drop-before', before);
        tr.classList.toggle('drop-after', !before);
      });
      tr.addEventListener('dragleave', () => tr.classList.remove('drop-before', 'drop-after'));
      tr.addEventListener('drop', e => {
        if (!dragRow || dragRow === tr || dragRow.parentNode !== tr.parentNode) return;
        e.preventDefault();
        const before = tr.classList.contains('drop-before');
        tr.parentNode.insertBefore(dragRow, before ? tr : tr.nextSibling);
        tr.classList.remove('drop-before', 'drop-after');
        renumber();
      });
    });
    /* geser kelompok menu */
    const moveGroup = (card, dir) => {
      const parent = card.parentNode;
      const sib = dir < 0 ? card.previousElementSibling : card.nextElementSibling;
      if (sib && sib.classList.contains('menu-group')) {
        parent.insertBefore(dir < 0 ? card : sib, dir < 0 ? sib : card);
      }
    };
    $$('[data-group-up]').forEach(b => b.addEventListener('click', () => moveGroup(b.closest('.menu-group'), -1)));
    $$('[data-group-down]').forEach(b => b.addEventListener('click', () => moveGroup(b.closest('.menu-group'), 1)));
    let dragGroup = null;
    $$('.menu-group').forEach(card => {
      card.addEventListener('dragstart', e => {
        if (e.target.closest('tr')) { e.stopPropagation(); return; }
        dragGroup = card; card.classList.add('dragging');
        try { e.dataTransfer.setData('text/plain', card.dataset.groupid || ''); } catch (err) { }
      });
      card.addEventListener('dragend', () => { card.classList.remove('dragging'); dragGroup = null; });
      card.addEventListener('dragover', e => { if (dragGroup && dragGroup !== card) { e.preventDefault(); } });
      card.addEventListener('drop', e => {
        if (!dragGroup || dragGroup === card) return;
        e.preventDefault();
        const r = card.getBoundingClientRect();
        const before = e.clientY < r.top + r.height / 2;
        card.parentNode.insertBefore(dragGroup, before ? card : card.nextSibling);
      });
    });
    /* tombol per kelompok: tampilkan / sembunyikan */
    $$('[data-menu-all]').forEach(b => b.addEventListener('click', () => {
      const card = b.closest('.menu-group');
      card.querySelectorAll('input[name="show"]').forEach(c => { if (!c.disabled) c.checked = true; });
    }));
    $$('[data-menu-none]').forEach(b => b.addEventListener('click', () => {
      const card = b.closest('.menu-group');
      card.querySelectorAll('input[name="show"]').forEach(c => { if (!c.disabled) c.checked = false; });
    }));
    /* saat submit: kirim urutan baris & kelompok */
    form.addEventListener('submit', () => {
      const order = [];
      $$('.menu-group').forEach(card => card.querySelectorAll('tr.drag-row').forEach(tr => order.push(tr.dataset.href)));
      const go = $$('.menu-group').map(c => c.dataset.groupid);
      const o = document.getElementById('nav_order'); if (o) o.value = order.join(',');
      const g = document.getElementById('group_order'); if (g) g.value = go.join(',');
    });
    renumber();
  }());
})();

var qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
var qs = function (sel, root) { return (root || document).querySelector(sel); };

/* ---------- reset password (panel Super Admin): generate & salin kredensial ---------- */
function pwAcak(len) {
  var L = 'abcdefghijkmnopqrstuvwxyz', U = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  var D = '23456789', S = '#@$%&*!?';
  var all = L + U + D + S, out = [];
  out.push(U[Math.floor(Math.random() * U.length)]);
  out.push(L[Math.floor(Math.random() * L.length)]);
  out.push(D[Math.floor(Math.random() * D.length)]);
  out.push(S[Math.floor(Math.random() * S.length)]);
  while (out.length < (len || 12)) out.push(all[Math.floor(Math.random() * all.length)]);
  for (var i = out.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = out[i]; out[i] = out[j]; out[j] = t; }
  return out.join('');
}
qsa('[data-generate-pw]').forEach(function (b) {
  b.addEventListener('click', function () {
    var form = b.closest('form');
    var inp = form && form.querySelector('.js-newpw');
    if (!inp) return;
    inp.value = pwAcak(12);
    inp.type = 'text';
    inp.focus();
    inp.select && inp.select();
  });
});
qsa('[data-copy-login]').forEach(function (b) {
  b.addEventListener('click', function () {
    var text = b.getAttribute('data-copy-text') || '';
    function done() {
      var old = b.innerHTML;
      b.innerHTML = '✓ Tersalin';
      setTimeout(function () { b.innerHTML = old; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { window.prompt('Salin kredensial:', text); });
    } else { window.prompt('Salin kredensial:', text); }
  });
});

/* ---------- Leger honor DINAMIS: hitung ulang baris & footer ---------- */
(function payrollDynamic() {
  var cols = window.__PAY_COLS || [];
  var base = window.__PAY_VARS || {};
  if (!cols.length || !document.querySelector('[data-payroll-row]')) return;

  function num(v) {
    var s = String(v === undefined || v === null ? '' : v).trim();
    if (!s) return 0;
    s = s.replace(/\s|Rp/gi, '');
    if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/\./g, '');
    var n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  }
  // evaluator rumus kecil (mirror payrollEval di server)
  function evaluate(expr, vars) {
    var src = String(expr || '').replace(/\s+/g, '');
    var i = 0;
    function peek() { return src[i]; }
    function number() {
      var m = /^\d+(\.\d+)?/.exec(src.slice(i));
      if (!m) throw new Error('angka');
      i += m[0].length; return Number(m[0]);
    }
    function factor() {
      if (peek() === '(') { i++; var v = additive(); if (peek() !== ')') throw new Error(')'); i++; return v; }
      if (peek() === '-') { i++; return -factor(); }
      if (peek() === '+') { i++; return factor(); }
      if (/[0-9.]/.test(peek() || '')) return number();
      var m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
      if (!m) throw new Error('token');
      i += m[0].length;
      var name = m[0];
      if (peek() === '(') {
        i++; var args = [];
        if (peek() !== ')') { for (;;) { args.push(additive()); if (peek() === ',') { i++; continue; } break; } }
        if (peek() !== ')') throw new Error(')');
        i++;
        if (name === 'round') return Math.round(args[0] || 0);
        if (name === 'min') return Math.min.apply(null, args);
        if (name === 'max') return Math.max.apply(null, args);
        if (name === 'abs') return Math.abs(args[0] || 0);
        throw new Error('fungsi');
      }
      return Number(vars[name]) || 0;
    }
    function multiplicative() {
      var v = factor();
      while (peek() === '*' || peek() === '/') {
        var op = src[i++], r = factor();
        v = op === '*' ? v * r : (r === 0 ? 0 : v / r);
      }
      return v;
    }
    function additive() {
      var v = multiplicative();
      while (peek() === '+' || peek() === '-') {
        var op = src[i++], r = multiplicative();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    }
    if (!src) return 0;
    var out = additive();
    if (i !== src.length) throw new Error('sisa');
    return out;
  }

  function fmt(n, satuan) {
    n = Math.round((Number(n) || 0) * 100) / 100;
    if (satuan === 'jam') return String(n).replace('.', ',');
    return Math.round(n).toLocaleString('id-ID');
  }

  function recalc() {
    var foot = {};
    var totP = 0, totK = 0;
    qsa('[data-payroll-row]').forEach(function (tr) {
      var vars = Object.assign({}, base);
      // nilai manual dulu
      qsa('.js-din', tr).forEach(function (inp) {
        vars[inp.getAttribute('data-kode')] = num(inp.value);
      });
      // kolom berumus: beberapa lintasan agar bisa saling rujuk
      for (var pass = 0; pass < 3; pass++) {
        cols.forEach(function (c) {
          if (!c.rumus) return;
          try { vars[c.kode] = Math.round(evaluate(c.rumus, vars) * 100) / 100; } catch (e) { vars[c.kode] = Number(vars[c.kode]) || 0; }
        });
      }
      // tulis hasil rumus ke sel
      qsa('.js-calc', tr).forEach(function (el) {
        var k = el.getAttribute('data-kode');
        el.textContent = fmt(vars[k], el.getAttribute('data-satuan'));
      });
      var P = 0, K = 0;
      cols.forEach(function (c) {
        var v = Number(vars[c.kode]) || 0;
        if (c.tipe === 'penerimaan') P += v;
        else if (c.tipe === 'potongan') K += v;
        foot[c.kode] = (foot[c.kode] || 0) + v;
      });
      P = Math.round(P); K = Math.round(K);
      totP += P; totK += K;
      var ep = qs('.js-penerimaan', tr), ek = qs('.js-potongan', tr), ed = qs('.js-diterima', tr);
      if (ep) ep.textContent = 'Rp ' + P.toLocaleString('id-ID');
      if (ek) ek.textContent = 'Rp ' + K.toLocaleString('id-ID');
      if (ed) {
        ed.textContent = 'Rp ' + (P - K).toLocaleString('id-ID');
        ed.style.color = (P - K) < 0 ? 'var(--red)' : 'var(--ink)';
      }
    });
    // footer mengikuti urutan & nama kolom
    cols.forEach(function (c) {
      var cell = document.querySelector('[data-foot-kode="' + c.kode + '"]');
      if (cell) cell.textContent = fmt(foot[c.kode] || 0, c.satuan);
    });
    var fp = document.querySelector('[data-foot="penerimaan"]');
    var fk = document.querySelector('[data-foot="potongan"]');
    var fd = document.querySelector('[data-foot="diterima"]');
    if (fp) fp.textContent = 'Rp ' + totP.toLocaleString('id-ID');
    if (fk) fk.textContent = 'Rp ' + totK.toLocaleString('id-ID');
    if (fd) fd.textContent = 'Rp ' + (totP - totK).toLocaleString('id-ID');
  }
  document.addEventListener('input', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('js-din')) recalc();
  });
  recalc();
})();

/* ---------- iuran: pindah tingkat tarif (reload, bukan submit POST) ---------- */
qsa('[data-nominal-tingkat-jump]').forEach(function (sel) {
  sel.addEventListener('change', function () {
    var base = sel.getAttribute('data-nominal-tingkat-jump');
    var v = sel.value;
    window.location.href = base + (v ? '?tingkat=' + encodeURIComponent(v) + '#nominal' : '#nominal');
  });
  sel.removeAttribute('data-autosubmit');
  sel.setAttribute('data-no-autosubmit', '1');
});

/* ---------- ceklis generik berdasarkan atribut name (mis. daftar fitur paket) ---------- */
qsa('[data-check-name-all],[data-check-name-none]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var name = btn.getAttribute('data-check-name-all') || btn.getAttribute('data-check-name-none');
    var on = btn.hasAttribute('data-check-name-all');
    var scope = btn.closest('form') || document;
    qsa('input[name="' + name + '"]', scope).forEach(function (i) { if (!i.disabled) i.checked = on; });
  });
});

/* =====================================================================
   PENGINGAT TAGIHAN WHATSAPP — modal kirim, pratinjau & tag dinamis
   (dipakai halaman /iuran/data dan /iuran/pengingat)
   ===================================================================== */
(function waReminderUI() {
  const q = (s, r) => (r || document).querySelector(s);
  const qa = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  if (!q) return;

  const openModal = id => open(id);
  const closeModal = id => close(document.getElementById(id));

  /* ---- helper: isi variabel {tag} pada template ---- */
  function fillTags(tpl, vars) {
    return String(tpl == null ? '' : tpl).replace(/\{([a-z_]+)\}/gi, (m, k) => {
      const v = vars && vars[String(k).toLowerCase()];
      return v === undefined ? m : String(v);
    });
  }
  const tplBank = () => {
    const el = q('script[data-wa-templates]');
    if (!el) return [];
    try { return JSON.parse(el.textContent || '[]') || []; } catch (e) { return []; }
  };
  const previewUrl = () => {
    const el = q('[data-wa-preview-url]');
    return el ? el.getAttribute('data-wa-preview-url') : '';
  };
  const defaultPesan = () => {
    const el = q('[data-wa-default-pesan]');
    return el ? el.getAttribute('data-wa-default-pesan') : '';
  };
  function templateText(id) {
    const row = tplBank().find(t => String(t.id) === String(id));
    return row ? row.isi : defaultPesan();
  }

  /* ================= modal kirim per siswa ================= */
  const mSatu = document.getElementById('mWaSatu');
  if (mSatu) {
    const info = () => document.getElementById('waSatuInfo');
    const ta = document.getElementById('waSatuPesan');
    const pv = document.getElementById('waSatuPreview');
    const selTpl = document.getElementById('waSatuTpl');
    const hid = document.getElementById('waSatuSiswa');
    let vars = null;

    function renderPrev() { if (pv) pv.textContent = fillTags(ta ? ta.value : '', vars || {}); }

    function fillInfo(d) {
      const el = info();
      if (!el) return;
      if (!d || !d.ok) {
        el.innerHTML = '<div class="alert err">' + ((d && d.error) || 'Gagal memuat data siswa.') + '</div>';
        return;
      }
      el.innerHTML = '<dt>Nama Siswa</dt><dd>' + (d.nama || '-') + '</dd>'
        + '<dt>Kelas</dt><dd>' + (d.kelas || '-') + '</dd>'
        + '<dt>Nomor Tujuan</dt><dd>' + (d.phone_display || '<span style="color:var(--red)">belum diisi</span>') + '</dd>'
        + '<dt>Tunggakan</dt><dd>' + (d.nominal_text || '-') + ' <span class="t-sub">(' + (d.items || 0) + ' tagihan)</span></dd>';
      if (!d.phone_display) {
        el.insertAdjacentHTML('beforeend', '<div class="alert err" style="grid-column:1/-1">Nomor HP/WA orang tua belum diisi. Lengkapi di menu <b>Data Siswa</b> sebelum mengirim pengingat.</div>');
      }
    }

    qa('[data-wa-single]').forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-wa-single');
      if (hid) hid.value = id;
      if (info()) info().innerHTML = '<div class="help">Memuat data siswa…</div>';
      if (ta) ta.value = defaultPesan();
      if (pv) pv.textContent = 'Memuat pratinjau…';
      if (selTpl) selTpl.value = '0';
      openModal('mWaSatu');
      try {
        const r = await fetch(previewUrl() + '?siswa_id=' + encodeURIComponent(id), { headers: { 'Accept': 'application/json' } });
        const d = await r.json();
        vars = d && d.vars;
        fillInfo(d);
        if (ta && d && d.pesan) ta.value = defaultPesan();
        renderPrev();
      } catch (e) {
        if (info()) info().innerHTML = '<div class="alert err">Gagal memuat pratinjau: ' + e.message + '</div>';
      }
    }));

    if (selTpl) selTpl.addEventListener('change', () => {
      if (ta) ta.value = templateText(selTpl.value);
      renderPrev();
    });
    if (ta) ta.addEventListener('input', renderPrev);
    const formSatu = document.getElementById('fWaSatu');
    if (formSatu) formSatu.addEventListener('submit', e => {
      if (!hid || !hid.value) { e.preventDefault(); noticeInApp('Siswa belum dipilih.'); return; }
      if (ta && !ta.value.trim()) { e.preventDefault(); noticeInApp('Isi pesan tidak boleh kosong.'); return; }
    });
  }

  /* ================= modal kirim massal ================= */
  const mMassal = document.getElementById('mWaMassal');
  if (mMassal) {
    const form = document.getElementById('fWaMassal');
    const ta = document.getElementById('waMassalPesan');
    const selTpl = document.getElementById('waMassalTpl');
    const countEl = () => q('[data-wa-count]', mMassal);
    const labelEl = () => q('[data-wa-count-label]', mMassal);
    const checkedIds = () => qa('input[name="siswa"]:checked').map(i => i.value);

    function refreshCount() {
      const n = checkedIds().length;
      const c = countEl(), l = labelEl();
      if (c) c.textContent = String(n);
      if (l) l.textContent = n
        ? 'Orang Tua Siswa Terpilih (centang manual)'
        : 'Siswa — gunakan filter kelas/tingkat di bawah (semua siswa bertunggakan)';
    }

    qa('[data-open="mWaMassal"]').forEach(btn => btn.addEventListener('click', () => {
      if (ta && !ta.value.trim()) ta.value = templateText(selTpl ? selTpl.value : '0');
      refreshCount();
      setTimeout(refreshCount, 50);
    }));
    document.addEventListener('change', e => {
      if (e.target && e.target.name === 'siswa' && mMassal.classList.contains('show')) refreshCount();
    });
    if (selTpl) selTpl.addEventListener('change', () => {
      if (ta) ta.value = templateText(selTpl.value);
    });
    if (form) form.addEventListener('submit', () => {
      // salin ceklis siswa (dari form export) menjadi hidden input form massal
      qa('input[type="hidden"][data-wa-pick]', form).forEach(el => el.remove());
      checkedIds().forEach(id => {
        const h = document.createElement('input');
        h.type = 'hidden'; h.name = 'siswa'; h.value = id; h.setAttribute('data-wa-pick', '1');
        form.appendChild(h);
      });
      if (ta && !ta.value.trim()) ta.value = templateText(selTpl ? selTpl.value : '0');
    });
  }

  /* ================= halaman jadwal pengingat ================= */
  /* sisipkan tag variabel ke textarea template */
  const tags = qa('[data-tpl-tag]');
  const tplArea = document.getElementById('tplIsi');
  if (tags.length && tplArea) {
    tags.forEach(b => b.addEventListener('click', () => {
      const tag = b.getAttribute('data-tpl-tag');
      const start = tplArea.selectionStart || tplArea.value.length;
      const end = tplArea.selectionEnd === undefined ? tplArea.value.length : tplArea.selectionEnd;
      tplArea.value = tplArea.value.slice(0, start) + tag + tplArea.value.slice(end);
      const pos = start + tag.length;
      tplArea.focus();
      try { tplArea.setSelectionRange(pos, pos); } catch (e) { }
      tplArea.dispatchEvent(new Event('input'));
    }));
  }
  const varsHost = q('[data-wa-tpl-vars]');
  if (tplArea && varsHost) {
    let vars = {};
    try { vars = JSON.parse(varsHost.getAttribute('data-wa-tpl-vars') || '{}') || {}; } catch (e) { vars = {}; }
    const pv = q('[data-tpl-preview]');
    const render = () => { if (pv) pv.textContent = fillTags(tplArea.value, vars); };
    tplArea.addEventListener('input', render);
    render();
    // muat template tersimpan ke editor
    qa('[data-tpl-load]').forEach(btn => btn.addEventListener('click', () => {
      tplArea.value = btn.getAttribute('data-tpl-load') || '';
      render();
      tplArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
  }
  /* lihat isi pesan pada riwayat */
  qa('[data-wa-view]').forEach(btn => btn.addEventListener('click', () => {
    const body = q('[data-wa-view-body]');
    if (body) body.textContent = btn.getAttribute('data-wa-view') || '';
    openModal('mWaViewTx');
  }));


  /* ================= kredensial pendaftaran: salin & lihat password ================= */
  qa('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
    const text = btn.getAttribute('data-copy') || '';
    const old = btn.innerHTML;
    const done = () => {
      btn.classList.add('copied'); btn.innerHTML = '✓ Tersalin';
      setTimeout(() => { btn.classList.remove('copied'); btn.innerHTML = old; }, 1600);
    };
    try { await navigator.clipboard.writeText(text); done(); }
    catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (err) { }
      ta.remove();
    }
  }));
  qa('[data-pw-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const host = btn.closest('.cred-cell, .cred-row') || document;
    const el = host.querySelector('[data-pw]');
    if (!el) return;
    const real = el.getAttribute('data-pw') || '';
    const shown = el.getAttribute('data-shown') === '1';
    if (shown) { el.textContent = '•'.repeat(real.length); el.setAttribute('data-shown', '0'); btn.innerHTML = btn.innerHTML.replace('Sembunyikan', 'Lihat'); }
    else { el.textContent = real; el.setAttribute('data-shown', '1'); btn.innerHTML = btn.innerHTML.replace('Lihat', 'Sembunyikan'); }
  }));
  qa('[data-password-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const host = btn.closest('.password-control');
    const input = host && host.querySelector('input[type="password"], input[type="text"]');
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', show ? 'true' : 'false');
    btn.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Lihat kata sandi');
  }));
  /* tutup kartu sambutan pendaftaran (sekali tampil, tidak muncul lagi) */
  const closeWelcome = q('[data-close-welcome]');
  if (closeWelcome) closeWelcome.addEventListener('click', () => {
    const card = document.getElementById('welcomeKredensial');
    if (card) card.remove();
    const hero = q('.card.hero');
    if (hero) hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ================= halaman publik: sakelar & pratinjau teks portal ================= */
  /* sakelar ON/OFF generik (.sw) — label status ikut berubah */
  qa('.sw input[type=checkbox]').forEach(chk => {
    const host = chk.closest('.sw');
    const state = host ? host.querySelector('.sw-state') : null;
    if (!state) return;
    const sync = () => { state.textContent = chk.checked ? 'ON' : 'OFF'; };
    chk.addEventListener('change', sync);
    sync();
  });
  /* pratinjau langsung judul tab browser + sub-judul banner portal */
  qa('[data-portal-preview]').forEach(pv => {
    const scope = pv.closest('form') || document;
    const inTitle = scope.querySelector('[data-pv-title]');
    const inSub = scope.querySelector('[data-pv-sub]');
    const inToken = scope.querySelector('[data-pv-token]');
    const tab = pv.querySelector('[data-pv-tab]');
    const tokTab = pv.querySelector('[data-pv-tokentab]');
    const sub = pv.querySelector('[data-pv-subtitle]');
    const hint = scope.querySelector('[data-pv-tabhint]');
    const tokHint = scope.querySelector('[data-pv-tokenhint]');
    const defTitle = pv.getAttribute('data-def-title') || 'Cek Tagihan';
    const defSub = pv.getAttribute('data-def-sub') || '';
    const school = pv.getAttribute('data-school') || '';
    const fill = (raw, base) => String(raw || '').replace(/\{(?:judul|title)\}/gi, base).replace(/\s+/g, ' ').trim();
    const render = () => {
      const t = ((inTitle && inTitle.value.trim()) || defTitle);
      const s = ((inSub && inSub.value.trim()) || defSub);
      const rawTok = (inToken && inToken.value.trim()) || '';
      const tok = fill(rawTok, t) || t;
      if (tab) tab.textContent = `${t} · ${school}`;
      if (tokTab) tokTab.textContent = `${tok} · ${school}`;
      if (sub) sub.textContent = s;
      if (hint) hint.textContent = `${t} · ${school}`;
      if (tokHint) tokHint.textContent = `${tok} · ${school}`;
    };
    [inTitle, inSub, inToken].forEach(el => { if (el) el.addEventListener('input', render); });
    render();
  });
})();

/* =========================================================================
   TAB & PRATINJAU LANGSUNG KOP — Desain Templat Cetak
   Dua template kop terpisah: `kwitansi` (kwitansi BKU / iuran / pinjaman)
   dan `laporan` (BKU, rekap, ledger, leger, laporan iuran, ekskul).
   ========================================================================= */
(function () {
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const $ = (s, r = document) => r.querySelector(s);

  /* ---------- tab generik ([data-tabgroup] + [data-tab-btn] + [data-tab-pane]) ---------- */
  $$('[data-tabgroup]').forEach(group => {
    const btns = $$('[data-tab-btn]', group);
    const panes = $$('[data-tab-pane]', document);
    if (!btns.length) return;
    const show = key => {
      btns.forEach(b => b.classList.toggle('on', b.dataset.tabBtn === key));
      panes.forEach(p => {
        const on = p.dataset.tabPane === key;
        p.style.display = on ? '' : 'none';
        p.hidden = !on;
      });
    };
    btns.forEach(b => b.addEventListener('click', () => {
      show(b.dataset.tabBtn);
      try { history.replaceState(null, '', '#' + b.dataset.tabBtn); } catch (e) { }
    }));
    const want = String(location.hash || '').replace('#', '');
    show(btns.some(b => b.dataset.tabBtn === want) ? want : btns[0].dataset.tabBtn);
  });

  /* ---------- pratinjau kop real-time ---------- */
  const numOr = (v, d) => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : d; };

  function kopBorderCss(garis, kw) {
    if (garis === 'none') return 'none';
    if (garis === 'single') return kw ? '1.4px solid #1F1B3A' : '1.5px solid #2A1A12';
    return kw ? '3px double #1F1B3A' : '3px double #2A1A12';
  }

  function renderKopv(box) {
    const form = box.closest('form');
    if (!form) return;
    const jenis = box.dataset.kopv || 'laporan';
    const kw = jenis === 'kwitansi';
    const unit = kw ? 'px' : 'pt';
    const sumberSel = $('[data-kopv-sumber]', form);
    const sumber = sumberSel ? sumberSel.value : 'manual';
    const manualWrap = $('[data-kopv-manual="' + jenis + '"]', form);
    if (manualWrap) manualWrap.style.display = sumber === 'auto' ? 'none' : '';

    const f = numOr(($('[data-kopv-font]', form) || {}).value, kw ? 9 : 10);
    const fb = numOr(($('[data-kopv-font-besar]', form) || {}).value, kw ? 11.5 : 15);

    let lines = [];
    if (sumber === 'auto') {
      const el = document.querySelector('[data-kopv-auto="' + jenis + '"]');
      try { lines = JSON.parse((el && el.textContent) || '[]'); } catch (e) { lines = []; }
      lines = lines.map(l => {
        const o = (typeof l === 'string') ? { teks: l } : l;
        return { teks: o.teks || '', size: Number(o.size) > 0 ? Number(o.size) : (o.nama ? fb : f), bold: !!o.bold, italic: false };
      });
    } else {
      const ta = $('[data-kopv-text]', form);
      lines = String((ta && ta.value) || '').split('\n').map(t => t.trim()).filter(Boolean)
        .map((t, i) => ({ teks: t, size: i === 3 ? fb : f, bold: i === 3, italic: false }));
    }

    const sizes = $$('[data-kopv-size]', form);
    const bolds = $$('[data-kopv-bold]', form);
    const italics = $$('[data-kopv-italic]', form);
    lines = lines.map((l, i) => {
      const s = sizes[i] ? numOr(sizes[i].value, l.size) : l.size;
      const bold = bolds[i] ? !!bolds[i].checked : l.bold;
      const italic = italics[i] ? !!italics[i].checked : l.italic;
      return { teks: l.teks, size: s || l.size, bold, italic };
    });

    const hidden = $('input[name="logo_b64"]', form);
    const logoUrl = (hidden && /^data:image\//i.test(hidden.value || '')) ? hidden.value : String(box.dataset.kopvLogo || '');
    const lw = numOr(($('[data-kopv-logo-w]', form) || {}).value, kw ? 34 : 76);
    const lh = numOr(($('[data-kopv-logo-h]', form) || {}).value, kw ? 34 : 76);
    const garisSel = $('[name="garis"]', form);
    const garis = garisSel ? garisSel.value : (kw ? 'single' : 'double');

    const logo = logoUrl
      ? '<img src="' + logoUrl.replace(/"/g, '&quot;') + '" alt="Logo" style="width:' + lw + 'px;height:' + lh + 'px;object-fit:contain;flex:0 0 ' + lw + 'px">'
      : '<div class="kopv-ph" style="width:' + lh + 'px;height:' + lh + 'px;flex:0 0 ' + lh + 'px">?</div>';
    const txt = lines.length
      ? lines.map(l => '<div style="font-size:' + l.size + unit + (l.bold ? ';font-weight:800' : '') + (l.italic ? ';font-style:italic' : '') + '">' + escapeHtml(l.teks) + '</div>').join('')
      : '<div class="muted" style="font-size:11px">' + (sumber === 'auto'
        ? 'Identitas sekolah belum lengkap — isi di menu Identitas Sekolah.'
        : 'Belum ada baris kop. Tulis teks kop pada kolom di atas.') + '</div>';
    box.innerHTML = '<div class="kopv-inner" style="border-bottom:' + kopBorderCss(garis, kw) + '">'
      + logo + '<div class="kopv-txt">' + txt + '</div></div>';
  }

  function escapeHtml(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  $$('[data-kopv]').forEach(box => {
    const form = box.closest('form');
    if (!form) return;
    const render = () => renderKopv(box);
    ['input', 'change'].forEach(ev => form.addEventListener(ev, render));
    const file = form.querySelector('input[type=file][data-b64]');
    if (file) file.addEventListener('change', () => { setTimeout(render, 400); setTimeout(render, 1200); });
    $$('[data-kopv-refresh]', form).forEach(b => b.addEventListener('click', render));
    // gambar yang gagal dimuat → tampilkan placeholder huruf
    box.addEventListener('error', e => {
      if (e.target && e.target.tagName === 'IMG') e.target.replaceWith(Object.assign(document.createElement('div'), { className: 'kopv-ph', textContent: '?' }));
    }, true);
    render();
  });

  /* ===================================================================
     PORTAL ORANG TUA — bayar iuran mandiri (multi pilih + total live)
     =================================================================== */
  (function bayarIuranUI() {
    const form = document.querySelector('[data-bayar-form]');
    if (!form) return;
    const boxes = $$('[data-bayar-item]', form);
    const totalEl = $('[data-bayar-total]', form);
    const countEl = $('[data-bayar-count]', form);
    const submitBtns = $$('[data-bayar-submit]', form);
    const manualPane = $('[data-bayar-pane="manual"]', form);
    const gatewayPane = $('[data-bayar-pane="gateway"]', form);
    const metodeInput = $('input[name="metode"]', form);
    const bukti = $('[data-bayar-bukti]', form);
    const buktiInfo = $('[data-bayar-bukti-info]', form);
    const fmt = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

    function hitung() {
      let total = 0, n = 0;
      boxes.forEach(b => { if (b.checked) { total += Number(b.dataset.amount || 0); n++; } });
      if (totalEl) totalEl.textContent = fmt(total);
      if (countEl) countEl.textContent = n + ' item dipilih';
      submitBtns.forEach(btn => {
        const perluBukti = metodeInput && metodeInput.value === 'manual';
        const kurangBukti = perluBukti && bukti && !(document.getElementById(bukti.dataset.b64 || '') || {}).value;
        btn.disabled = n === 0 || kurangBukti;
        btn.title = n === 0 ? 'Pilih minimal satu tagihan' : (kurangBukti ? 'Unggah bukti pembayaran dulu' : '');
      });
      return total;
    }
    boxes.forEach(b => b.addEventListener('change', hitung));

    /* pemilih metode (QRIS gateway / transfer manual) */
    $$('[data-bayar-method]', form).forEach(btn => btn.addEventListener('click', () => {
      const m = btn.dataset.bayarMethod;
      if (metodeInput) metodeInput.value = m;
      $$('[data-bayar-method]', form).forEach(x => x.classList.toggle('on', x === btn));
      if (manualPane) manualPane.classList.toggle('on', m === 'manual');
      if (gatewayPane) gatewayPane.classList.toggle('on', m === 'gateway');
      hitung();
    }));

    /* bukti bayar wajib untuk metode manual */
    if (bukti) bukti.addEventListener('change', () => setTimeout(hitung, 500));
    form.addEventListener('submit', e => {
      if (hitung() === 0) { e.preventDefault(); noticeInApp('Pilih minimal satu tagihan yang akan dibayar.'); return; }
      if (metodeInput && metodeInput.value === 'manual') {
        const hid = document.getElementById(bukti ? bukti.dataset.b64 : '');
        if (!hid || !hid.value) {
          e.preventDefault();
          noticeInApp('Unggah bukti pembayaran (foto / PDF) terlebih dahulu.');
          if (buktiInfo) buktiInfo.innerHTML = '<span class="badge red plain">Bukti pembayaran wajib diunggah</span>';
        }
      }
    });
    hitung();
  })();

  /* ===================================================================
     Kode BKU otomatis: ikut berubah saat Jenis BKU diganti
     (Umum → U01… · Kegiatan → K01…), hanya pada form BKU baru.
     =================================================================== */
  (function kodeBkuAuto() {
    $$('input[data-kode-auto]').forEach(inp => {
      if (!inp.hasAttribute('readonly')) return;
      const form = inp.closest('form');
      if (!form) return;
      const sel = form.querySelector('select[name="jenis"]');
      if (!sel) return;
      const apply = () => {
        inp.value = sel.value === 'kegiatan' ? (inp.dataset.kodeKegiatan || '') : (inp.dataset.kodeUmum || '');
      };
      sel.addEventListener('change', apply);
      apply();
    });
  })();

  /* ===================================================================
     Tutup BKU MASAAL: tampilkan panel opnam saat Opsi B dipilih
     =================================================================== */
  (function massalOpnam() {
    const radios = $$('input[name="metode_massal"]');
    if (!radios.length) return;
    const panels = $$('[data-massal-opnam]');
    const apply = () => {
      const opnam = radios.some(r => r.checked && r.value === 'opnam');
      panels.forEach(p => { p.style.display = opnam ? '' : 'none'; });
    };
    radios.forEach(r => r.addEventListener('change', apply));
    apply();
  })();

  /* ===================================================================
     Bantuan AI melayang
     Widget hanya ada bila diaktifkan Super Admin; pertanyaan dikirim ke route
     server agar API key tidak pernah tersedia di browser.
     =================================================================== */
  (function aiAssistant() {
    const host = document.querySelector('[data-ai-assistant]');
    if (!host) return;
    const panel = host.querySelector('[data-ai-panel]');
    const toggle = host.querySelector('[data-ai-toggle]');
    const close = host.querySelector('[data-ai-close]');
    const form = host.querySelector('[data-ai-form]');
    const input = form ? form.querySelector('input[name="message"]') : null;
    const messages = host.querySelector('[data-ai-messages]');
    const base = host.dataset.aiBase || '';

    function setOpen(open) {
      if (!panel) return;
      panel.hidden = !open;
      host.classList.toggle('open', open);
      if (open && input) setTimeout(() => input.focus(), 40);
    }
    if (toggle) toggle.addEventListener('click', () => setOpen(panel && panel.hidden));
    if (close) close.addEventListener('click', () => setOpen(false));

    const aiHead = host.querySelector('.ai-head');
    const aiTools = document.createElement('button');
    aiTools.type = 'button';
    aiTools.className = 'ai-history-btn';
    aiTools.textContent = 'Riwayat';
    aiTools.title = 'Lihat riwayat percakapan';
    if (close) aiHead && aiHead.insertBefore(aiTools, close); else aiHead && aiHead.appendChild(aiTools);

    const aiClear = document.createElement('button');
    aiClear.type = 'button';
    aiClear.className = 'ai-history-btn ai-clear';
    aiClear.textContent = 'Hapus';
    aiClear.title = 'Hapus riwayat percakapan saya';
    if (close) aiHead && aiHead.insertBefore(aiClear, close); else aiHead && aiHead.appendChild(aiClear);

    const aiCacheKey = 'simkeu:ai-chat:' + (base || '/');
    const aiCacheLoad = () => {
      try { return JSON.parse(sessionStorage.getItem(aiCacheKey) || '[]'); } catch (e) { return []; }
    };
    const aiCacheSave = rows => {
      try { sessionStorage.setItem(aiCacheKey, JSON.stringify((Array.isArray(rows) ? rows : []).slice(-30))); } catch (e) {}
    };

    async function loadSummary() {
      if (!messages) return;
      let old = host.querySelector('[data-ai-summary]');
      if (old) old.remove();
      try {
        const r = await fetch(base + '/ai/summary', { credentials: 'same-origin', cache: 'no-store' });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) return;
        const strip = document.createElement('div');
        strip.className = 'ai-summary';
        strip.setAttribute('data-ai-summary', '1');
        const title = document.createElement('b');
        title.textContent = 'Ringkasan halaman';
        const small = document.createElement('div');
        small.textContent = (j.notices && j.notices.length) ? j.notices.join(' • ') : 'Belum ada notifikasi penting pada tahun pelajaran ini.';
        strip.appendChild(title); strip.appendChild(small);
        messages.insertBefore(strip, messages.firstChild);
      } catch (e) {}
    }

    async function loadHistory(forceServer) {
      if (!messages) return;
      const cached = aiCacheLoad();
      if (cached.length && !forceServer) {
        cached.forEach(row => {
          if (row.type === 'user') addMessage(row.text, 'user', [], [], false);
          else addMessage(row.text, 'bot', row.actions || [], row.guides || [], false);
        });
        return;
      }
      try {
        const r = await fetch(base + '/ai/history', { credentials: 'same-origin', cache: 'no-store' });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) return;
        messages.replaceChildren();
        const rowsCache = [];
        (j.rows || []).slice(-12).forEach(row => {
          rowsCache.push({ type: 'user', text: String(row.message || '') });
          rowsCache.push({ type: 'bot', text: String(row.answer || ''), actions: row.actions || [], guides: row.guides || [] });
          addMessage('Anda: ' + String(row.message || ''), 'bot', [], [], false);
          addMessage(String(row.answer || ''), 'bot', row.actions || [], row.guides || [], false);
        });
        aiCacheSave(rowsCache);
      } catch (e) {
        cached.forEach(row => {
          if (row.type === 'user') addMessage(row.text, 'user', [], [], false);
          else addMessage(row.text, 'bot', row.actions || [], row.guides || [], false);
        });
      }
    }

    aiTools.addEventListener('click', () => loadHistory(true));
    let aiAlreadyCleared = false;
    try { aiAlreadyCleared = sessionStorage.getItem('simkeu:ai-chat-cleared') === '1'; } catch (e) {}
    if (aiAlreadyCleared) {
      aiCacheSave([]);
      messages.innerHTML = '<div class="ai-msg ai-msg-bot">Halo! Apa yang dapat saya bantu terkait halaman ini?</div>';
    } else {
      loadHistory(false);
    }

    aiClear.addEventListener('click', async () => {
      aiClear.disabled = true;
      aiClear.textContent = 'Menghapus…';
      try {
        let deleted = 0;
        try {
          const r = await fetch(base + '/ai/history/clear', {
            method: 'POST', credentials: 'same-origin', cache: 'no-store',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: '{}'
          });
          const j = await r.json().catch(() => ({}));
          deleted = j.deleted || 0;
          if (!r.ok || !j.ok) throw new Error(j.error || 'Riwayat server gagal dihapus.');
        } catch (e) {
          throw e;
        }

        aiCacheSave([]);
        try {
          Object.keys(sessionStorage).filter(k => k.indexOf('simkeu:ai-chat:') === 0).forEach(k => sessionStorage.removeItem(k));
          sessionStorage.setItem('simkeu:ai-chat-cleared', '1');
        } catch (e) {}
        messages.innerHTML = '<div class="ai-msg ai-msg-bot">Riwayat percakapan berhasil dihapus.' + (deleted ? ' (' + deleted + ' data).' : '') + '</div>';
        aiClear.textContent = 'Terhapus';
        setTimeout(() => { aiClear.textContent = 'Hapus'; aiClear.disabled = false; }, 1200);
        loadSummary();
      } catch (e) {
        aiClear.textContent = 'Coba Lagi';
        aiClear.disabled = false;
        if (messages) {
          const div = document.createElement('div');
          div.className = 'ai-msg ai-msg-bot';
          div.textContent = e && e.message ? e.message : 'Riwayat belum berhasil dihapus.';
          messages.appendChild(div);
        }
      }
    });

    if (toggle) toggle.addEventListener('click', () => {
      if (!panel || panel.hidden) setTimeout(loadSummary, 80);
    });

    function startAIGuides(guides, startIndex) {
      if (!Array.isArray(guides) || !guides.length) return;
      document.querySelectorAll('.ai-guide-tip,.guide-highlight').forEach(el => {
        el.classList && el.classList.remove('guide-highlight');
        if (el.classList && el.classList.contains('ai-guide-tip')) el.remove();
      });

      const aliasSelectors = {
        add: ['[data-guide-target]', 'main .card-head a.btn-primary', 'main .card-head button.btn-primary', 'main a.btn-primary', 'main button.btn-primary'],
        save: ['main form button[type="submit"]', 'main form input[type="submit"]', '.form-actions button.btn-primary', '[data-bayar-submit]'],
        search: ['input[data-table-search]', 'input[name="q"]', 'input[name="cari"]', 'input[name="search"]'],
        filter: ['.filterbar button[type="submit"]', '.filterbar select[data-autosubmit]', 'select[data-autosubmit]', '[data-iuran-metode]'],
        print: ['button[onclick*="print"]', 'a[href*="cetak"]', 'button[title*="Cetak"]', '.doc-actions button'],
        table: ['main table', '.table-wrap table', '.data-table'],
        submit: ['main form button[type="submit"]', 'main form input[type="submit"]'],
        export: ['a[href*="export"]', 'button[title*="Export"]', 'a[title*="Export"]'],
        edit: ['a[href*="edit"]', 'button[data-open*="Edit"]', 'button[title*="Edit"]', '[data-open^="mEdit"]'],
        delete: ['button[title*="Hapus"]', 'button[data-confirm*="hapus"]', 'a[href*="delete"]'],
        back: ['a[href*="back"]', 'a.btn[href] .guide-no-target'],
        close: ['.modal.show .modal-head .xbtn', '.modal.show [data-close]', '.modal.show button[aria-label*="Tutup"]']
      };

      let index = Math.max(0, Math.min(Number(startIndex || 0), guides.length - 1));
      let target = null;
      const shade = document.createElement('div');
      shade.className = 'ai-guide-tip guide-tip';
      shade.setAttribute('role', 'dialog');
      shade.setAttribute('aria-live', 'polite');

      const head = document.createElement('div');
      head.className = 'guide-tip-head';
      const titleWrap = document.createElement('div');
      const kicker = document.createElement('div');
      kicker.className = 'guide-tip-kicker';
      const title = document.createElement('h3');
      titleWrap.append(kicker, title);
      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'xbtn';
      closeBtn.setAttribute('aria-label', 'Tutup panduan');
      closeBtn.textContent = '×';
      head.append(titleWrap, closeBtn);

      const description = document.createElement('p');
      const actions = document.createElement('div');
      actions.className = 'guide-tip-actions';
      const prev = document.createElement('button'); prev.type = 'button'; prev.className = 'btn btn-sm'; prev.textContent = 'Sebelumnya';
      const next = document.createElement('button'); next.type = 'button'; next.className = 'btn btn-sm btn-primary'; next.textContent = 'Langkah Berikutnya';
      actions.append(prev, next);
      shade.append(head, description, actions);
      document.body.appendChild(shade);

      const place = () => {
        if (!target) return;
        const rect = target.getBoundingClientRect();
        const width = shade.offsetWidth, height = shade.offsetHeight;
        let left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
        let top = rect.bottom + 14;
        if (top + height > window.innerHeight - 12) top = rect.top - height - 14;
        top = Math.max(12, Math.min(top, window.innerHeight - height - 12));
        shade.style.left = left + 'px'; shade.style.top = top + 'px';
      };

      const finish = () => {
        if (target) target.classList.remove('guide-highlight');
        try { sessionStorage.removeItem('simkeu:ai-guide'); } catch (e) {}
        shade.remove();
        window.removeEventListener('resize', place);
        window.removeEventListener('scroll', place, true);
      };

      const render = () => {
        if (target) target.classList.remove('guide-highlight');
        const step = guides[index];
        const selectors = aliasSelectors[step.target] || [];
        target = null;
        for (const selector of selectors) {
          target = Array.from(document.querySelectorAll(selector)).find(el => el.getClientRects().length && !el.disabled && !el.closest('.modal:not(.show)'));
          if (target) break;
        }
        kicker.textContent = 'Panduan AI · Langkah ' + (index + 1) + ' dari ' + guides.length;
        title.textContent = step.title;
        description.textContent = target
          ? step.text + ' Elemen yang disorot adalah target tindakan.'
          : step.text + ' Target khusus tidak ditemukan di halaman ini.';
        prev.disabled = index === 0;
        next.textContent = index === guides.length - 1 ? 'Selesai' : 'Langkah Berikutnya';
        if (target) {
          target.classList.add('guide-highlight');
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(place, 380);
        } else {
          shade.style.left = '12px'; shade.style.top = '90px';
        }
      };

      prev.addEventListener('click', () => {
        if (index > 0) {
          index--;
          try { sessionStorage.setItem('simkeu:ai-guide', JSON.stringify({ index, guides })); } catch (e) {}
          const href = guides[index].href || '';
          if (href && location.pathname !== href) { location.assign(base + href); return; }
          render();
        }
      });
      next.addEventListener('click', () => {
        if (index < guides.length - 1) {
          index++;
          try { sessionStorage.setItem('simkeu:ai-guide', JSON.stringify({ index, guides })); } catch (e) {}
          const href = guides[index].href || '';
          if (href && location.pathname !== href) { location.assign(base + href); return; }
          render();
        } else finish();
      });
      closeBtn.addEventListener('click', finish);
      document.addEventListener('keydown', e => { if (e.key === 'Escape') finish(); }, { once: true });
      window.addEventListener('resize', place);
      window.addEventListener('scroll', place, true);
      render();
      let retry = 0;
      const retryTarget = () => {
        if (target || retry >= 12) return;
        retry++;
        render();
        setTimeout(retryTarget, 300);
      };
      setTimeout(retryTarget, 300);
    }

    function addMessage(text, type, actions, guides, cache) {
      if (!messages) return;
      const div = document.createElement('div');
      div.className = 'ai-msg ' + (type === 'user' ? 'ai-msg-user' : 'ai-msg-bot');
      div.textContent = text;
      if (type !== 'user' && Array.isArray(actions) && actions.length) {
        const group = document.createElement('div');
        group.className = 'ai-actions';
        actions.forEach(action => {
          if (!action || !/^\/[A-Za-z0-9\-._~!$&'()*+,;=:@%/?]*$/.test(String(action.href || ''))) return;
          const link = document.createElement('a');
          link.className = 'ai-action';
          link.href = base + action.href;
          link.setAttribute('role', 'link');
          link.textContent = String(action.label || 'Buka menu').slice(0, 80);
          link.addEventListener('click', () => {
            try {
              fetch(base + '/ai/action/draft', {
                method: 'POST', credentials: 'same-origin', cache: 'no-store',
                headers: { 'Content-Type':'application/json', 'Accept':'application/json' },
                body: JSON.stringify({ href: action.href, label: action.label })
              }).then(r => r.json()).catch(() => ({}));
            } catch (err) {}
          });
          group.appendChild(link);
        });
        if (group.children.length) div.appendChild(group);
      }
      if (type !== 'user' && Array.isArray(guides) && guides.length) {
        const guideButton = document.createElement('button');
        guideButton.type = 'button';
        guideButton.className = 'ai-guide-button';
        guideButton.textContent = 'Mulai panduan bertahap (' + guides.length + ' langkah)';
        guideButton.addEventListener('click', () => {
          const first = guides[0] || {};
          try { sessionStorage.setItem('simkeu:ai-guide', JSON.stringify({ index: 0, guides })); } catch (e) {}
          if (first.href) {
            const destination = base + first.href;
            if (location.pathname !== first.href) { location.assign(destination); return; }
          }
          startAIGuides(guides);
        });
        div.appendChild(guideButton);
      }
      messages.appendChild(div);
      messages.scrollTop = messages.scrollHeight;
      if (cache !== false) {
        const rows = aiCacheLoad();
        rows.push({ type: type === 'user' ? 'user' : 'bot', text: String(text || ''), actions: actions || [], guides: guides || [] });
        aiCacheSave(rows);
      }
      return div;
    }

    try {
      const saved = JSON.parse(sessionStorage.getItem('simkeu:ai-guide') || 'null');
      if (saved && Array.isArray(saved.guides) && saved.guides.length) {
        setTimeout(() => startAIGuides(saved.guides, saved.index || 0), 350);
      }
    } catch (e) {}

    if (form) form.addEventListener('submit', async e => {
      e.preventEvent?.();
      e.preventDefault();
      const text = input ? input.value.trim() : '';
      if (!text) return;
      input.value = '';
      input.disabled = true;
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      addMessage(text, 'user');
      const wait = addMessage('Sedang menyiapkan jawaban…', 'bot');
      if (wait) wait.classList.add('ai-loading');
      try {
        const r = await fetch(base + '/ai/chat', {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ message: text, page: document.title || '' })
        });
        const j = await r.json().catch(() => ({}));
        if (wait) wait.remove();
        if (!r.ok || !j.ok) throw new Error(j.error || 'Bantuan AI sedang tidak tersedia.');
        addMessage(j.answer || 'Tidak ada jawaban.', 'bot', j.actions || [], j.guides || []);
      } catch (err) {
        if (wait) wait.remove();
        addMessage(err && err.message ? err.message : 'Bantuan AI sedang tidak tersedia.', 'bot');
      } finally {
        input.disabled = false;
        if (submit) submit.disabled = false;
        input.focus();
      }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panel && !panel.hidden) setOpen(false);
    });
  })();

  /* ===================================================================
     Combobox "Nama Penerima / Penyetor"
     Pilih nama dari master pegawai (dropdown dengan pencarian) ATAU ketik
     manual — nilainya tetap teks bebas. Data dari <script id="pihakData">.
     =================================================================== */
  (function pihakPicker() {
    const dataEl = document.getElementById('pihakData');
    if (!dataEl) return;
    let list = [];
    try { list = JSON.parse(dataEl.textContent || '[]') || []; } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];

    const low = s => String(s == null ? '' : s).toLowerCase();
    const escTxt = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const boundInputs = new WeakSet();
    let current = null;

    function close() {
      if (!current) return;
      const st = current;
      st.menu.hidden = true;
      st.menu.style.left = '';
      st.menu.style.top = '';
      st.menu.style.bottom = '';
      st.menu.style.width = '';
      st.menu.style.maxHeight = '';
      if (st.menu.parentNode !== st.wrap) st.wrap.appendChild(st.menu);
      current = null;
    }
    function place(st) {
      const r = st.input.getBoundingClientRect();
      const m = st.menu;
      const edge = 8, gap = 4;
      const width = Math.min(Math.max(240, r.width), Math.max(1, window.innerWidth - edge * 2));
      const left = Math.max(edge, Math.min(r.left, window.innerWidth - width - edge));
      const below = Math.max(0, window.innerHeight - r.bottom - gap - edge);
      const above = Math.max(0, r.top - gap - edge);
      const openDown = below >= Math.min(m.scrollHeight, 236) || below >= above;
      const available = openDown ? below : above;
      m.style.left = left + 'px';
      m.style.width = width + 'px';
      m.style.maxHeight = Math.max(80, Math.min(236, available)) + 'px';
      if (!openDown) {
        m.style.top = 'auto';
        m.style.bottom = (window.innerHeight - r.top + gap) + 'px';
      } else {
        m.style.bottom = 'auto';
        m.style.top = (r.bottom + gap) + 'px';
      }
    }
    function draw(st) {
      const term = low(st.q).trim();
      const shown = (term ? list.filter(p => low(p.nama).includes(term) || low(p.jabatan).includes(term)) : list).slice(0, 80);
      st.shown = shown;
      if (st.active >= shown.length) st.active = -1;
      const head = '<div class="pihak-head">Pilih dari data pegawai (' +
        (term ? shown.length + ' cocok' : list.length + ' pegawai') + ') · atau ketik manual</div>';
      const body = shown.length
        ? shown.map((p, i) => '<button type="button" class="pihak-opt' + (i === st.active ? ' active' : '') +
          '" data-pihak-opt="' + i + '"><span class="nm">' + escTxt(p.nama) + '</span>' +
          (p.jabatan ? '<span class="jb">' + escTxt(p.jabatan) + '</span>' : '') + '</button>').join('')
        : '<div class="pihak-empty">Tidak ada pegawai yang cocok. Teks yang Anda ketik tetap disimpan apa adanya.</div>';
      st.menu.innerHTML = head + body;
    }
    function open(st) {
      if (current && current !== st) close();
      current = st;
      st.q = '';
      st.active = list.findIndex(p => low(p.nama) === low(st.input.value));
      if (st.active > 79) st.active = -1;
      draw(st);
      if (st.menu.parentNode !== document.body) document.body.appendChild(st.menu);
      st.menu.hidden = false;
      place(st);
    }
    function pick(st, i) {
      const p = st.shown[i];
      if (!p) return;
      st.input.value = p.nama;
      st.input.dispatchEvent(new Event('input', { bubbles: true }));
      st.input.dispatchEvent(new Event('change', { bubbles: true }));
      close();
    }

    function bind(input) {
      if (boundInputs.has(input)) return;
      const wrap = input.closest('.pihak-pick');
      if (!wrap) return;
      const menu = wrap.querySelector('[data-pihak-menu]');
      if (!menu) return;
      boundInputs.add(input);
      wrap.setAttribute('data-pihak-ready', '1');
      const st = { input, menu, wrap, active: -1, shown: [], q: '' };

      input.addEventListener('focus', () => { if (!current || current.input !== input) open(st); });
      input.addEventListener('click', () => { if (!current || current.input !== input) open(st); });
      input.addEventListener('input', () => {
        if (!current || current.input !== input) return;
        st.q = input.value; st.active = -1;
        draw(st); place(st);
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          if (current && current.input === input) {
            e.preventDefault();
            e.stopPropagation();
            close();
          }
          return;
        }
        if (!current || current.input !== input) {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            open(st);
            if (e.key === 'ArrowUp' && st.shown.length) {
              st.active = st.shown.length - 1;
              draw(st);
            }
          }
          return;
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const n = st.shown.length;
          if (!n) return;
          st.active = e.key === 'ArrowDown' ? (st.active + 1) % n : (st.active <= 0 ? n - 1 : st.active - 1);
          draw(st);
          const el = menu.querySelector('[data-pihak-opt="' + st.active + '"]');
          if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
          if (st.active >= 0) {
            e.preventDefault();
            e.stopPropagation();
            pick(st, st.active);
          }
          else close();
        }
      });
      const btn = wrap.querySelector('[data-pihak-btn]');
      if (btn) {
        btn.addEventListener('mousedown', e => e.preventDefault());
        btn.addEventListener('click', e => {
          e.preventDefault();
          if (current && current.input === input) { close(); return; }
          open(st);
          input.focus({ preventScroll: true });
        });
      }
      menu.addEventListener('mousedown', e => {
        const b = e.target.closest('[data-pihak-opt]');
        if (!b) return;
        e.preventDefault();
        pick(st, Number(b.dataset.pihakOpt));
      });
    }

    function bindAll(root) {
      if (root.matches && root.matches('input[data-pihak]')) bind(root);
      root.querySelectorAll('input[data-pihak]').forEach(bind);
    }
    if (window.__simkeu) window.__simkeu.initPihak = bindAll;
    bindAll(document);
    new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1) bindAll(node);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });

    document.addEventListener('mousedown', e => {
      if (!current) return;
      if (current.menu.contains(e.target) || current.wrap.contains(e.target)) return;
      close();
    });
    window.addEventListener('resize', close);
    document.addEventListener('scroll', () => { if (current) place(current); }, true);
  })();
})();
