/* Этапы проверки: один плеер, три ролика. Свои элементы управления вместо браузерных. */
(() => {
  'use strict';
  const root = document.getElementById('vcheck');
  if (!root) return;
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => [...r.querySelectorAll(s)];

  const wrap = $('#vPlayer'), v = $('video', wrap);
  const bPlay = $('#vPlay'), bBig = $('#vBig'), bMute = $('#vMute'), bFs = $('#vFs');
  const seek = $('#vSeek'), fill = $('.vseek__fill', seek), buf = $('.vseek__buf', seek), dot = $('.vseek__dot', seek), tip = $('.vseek__tip', seek);
  const vol = $('#vVol'), cur = $('#vCur'), dur = $('#vDur'), tag = $('#vTag');
  const items = $$('.vitem');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fmt = t => {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + String(s).padStart(2, '0');
  };
  const cls = (c, on) => wrap.classList.toggle(c, on);

  /* ---------- загрузка ролика ---------- */
  let idx = -1;
  const load = (i, autoplay) => {
    const it = items[i];
    if (!it) return;
    idx = i;
    items.forEach((x, k) => x.setAttribute('aria-current', String(k === i)));
    cls('is-error', false); cls('is-ended', false); cls('is-playing', false); cls('is-idle', false);
    v.pause();
    v.poster = it.dataset.poster;
    v.src = it.dataset.src;
    v.preload = autoplay ? 'auto' : 'metadata';
    v.load();
    tag.replaceChildren(`Этап ${it.dataset.n} из ${items.length}`);
    const tt = document.createElement('em');
    tt.textContent = ' · ' + it.dataset.title;
    tag.append(tt);
    cur.textContent = '0:00';
    dur.textContent = it.dataset.dur;
    paint();
    wrap.setAttribute('aria-label', `Видео: ${it.dataset.title}`);
    if (autoplay) v.play().catch(() => {});
  };
  items.forEach((it, i) => it.addEventListener('click', () => {
    if (i === idx) { toggle(); return; }
    load(i, true);
    if (matchMedia('(max-width:1000px)').matches) wrap.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  }));

  /* ---------- воспроизведение ---------- */
  const toggle = () => {
    if (v.ended) v.currentTime = 0;
    if (v.paused) v.play().catch(() => cls('is-error', true));
    else v.pause();
  };
  bPlay.addEventListener('click', toggle);
  bBig.addEventListener('click', toggle);
  v.addEventListener('click', toggle);
  v.addEventListener('play', () => { cls('is-playing', true); cls('is-ended', false); poke(); raf(); });
  v.addEventListener('pause', () => { cls('is-playing', false); cls('is-idle', false); bPlay.setAttribute('aria-label', 'Смотреть'); });
  v.addEventListener('playing', () => { cls('is-loading', false); bPlay.setAttribute('aria-label', 'Пауза'); });
  v.addEventListener('waiting', () => cls('is-loading', true));
  v.addEventListener('canplay', () => cls('is-loading', false));
  v.addEventListener('error', () => { cls('is-error', true); cls('is-playing', false); });
  v.addEventListener('loadedmetadata', () => { dur.textContent = fmt(v.duration); const d = $('.vitem__dur', items[idx]); if (d) d.textContent = fmt(v.duration); });
  v.addEventListener('progress', () => paint());
  v.addEventListener('timeupdate', () => paint());
  v.addEventListener('ended', () => {
    cls('is-playing', false); cls('is-ended', true); cls('is-idle', false);
    items[idx].classList.add('is-seen');
    items[idx].style.setProperty('--p', '100%');
  });

  /* ---------- шкала ---------- */
  let seeking = false, rafId = 0;
  const paint = () => {
    const d = v.duration || 0, t = v.currentTime || 0, p = d ? t / d * 100 : 0;
    fill.style.width = p + '%';
    dot.style.left = p + '%';
    cur.textContent = fmt(t);
    if (d && v.buffered.length) buf.style.width = Math.min(100, v.buffered.end(v.buffered.length - 1) / d * 100) + '%';
    else buf.style.width = '0';
    seek.setAttribute('aria-valuenow', String(Math.round(t)));
    seek.setAttribute('aria-valuemax', String(Math.round(d)));
    seek.setAttribute('aria-valuetext', `${fmt(t)} из ${fmt(d)}`);
    if (idx > -1 && !v.ended) items[idx].style.setProperty('--p', p + '%');
  };
  const raf = () => { cancelAnimationFrame(rafId); const tick = () => { paint(); if (!v.paused && !v.ended) rafId = requestAnimationFrame(tick); }; rafId = requestAnimationFrame(tick); };
  const ratio = e => { const r = seek.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
  const seekTo = e => { if (v.duration) { v.currentTime = ratio(e) * v.duration; paint(); } };
  seek.addEventListener('pointerdown', e => { seeking = true; wrap.classList.add('is-seeking'); seek.setPointerCapture(e.pointerId); seekTo(e); poke(); });
  seek.addEventListener('pointermove', e => {
    const r = ratio(e); tip.style.left = r * 100 + '%'; tip.textContent = fmt(r * (v.duration || 0));
    if (seeking) seekTo(e);
  });
  const endSeek = () => { seeking = false; wrap.classList.remove('is-seeking'); };
  seek.addEventListener('pointerup', endSeek);
  seek.addEventListener('pointercancel', endSeek);
  seek.addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -5 : 0;
    if (step) { e.preventDefault(); e.stopPropagation(); v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + step)); paint(); }
  });

  /* ---------- звук ---------- */
  const syncVol = () => {
    cls('is-muted', v.muted || v.volume === 0);
    bMute.setAttribute('aria-label', v.muted ? 'Включить звук' : 'Выключить звук');
    bMute.setAttribute('aria-pressed', String(v.muted));
    vol.style.setProperty('--v', (v.muted ? 0 : v.volume * 100) + '%');
    vol.value = v.muted ? 0 : v.volume;
  };
  bMute.addEventListener('click', () => { v.muted = !v.muted; if (!v.muted && v.volume === 0) v.volume = .6; });
  vol.addEventListener('input', () => { v.volume = +vol.value; v.muted = +vol.value === 0; });
  v.addEventListener('volumechange', syncVol);
  syncVol();

  /* ---------- во весь экран ---------- */
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const iosFs = () => { if (v.webkitEnterFullscreen) { try { v.webkitEnterFullscreen(); } catch (_) {} } };
  if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled || v.webkitEnterFullscreen)) bFs.hidden = true;
  bFs.addEventListener('click', () => {
    if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    const req = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
    if (!req) { iosFs(); return; }
    const p = req.call(wrap);
    if (p && p.catch) p.catch(iosFs);
  });
  const onFs = () => { const on = fsEl() === wrap; cls('is-fs', on); bFs.setAttribute('aria-label', on ? 'Выйти из полного экрана' : 'Во весь экран'); };
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);

  /* ---------- скрытие панели при просмотре ---------- */
  let idleT;
  function poke() {
    cls('is-idle', false);
    clearTimeout(idleT);
    if (!v.paused && !seeking) idleT = setTimeout(() => { if (!v.paused && !seeking) cls('is-idle', true); }, 2600);
  }
  ['pointermove', 'pointerdown', 'touchstart'].forEach(ev => wrap.addEventListener(ev, poke, { passive: true }));
  wrap.addEventListener('pointerleave', () => { if (!v.paused) { clearTimeout(idleT); idleT = setTimeout(() => cls('is-idle', true), 900); } });

  /* ---------- клавиатура ---------- */
  wrap.addEventListener('keydown', e => {
    if (e.target !== wrap) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') { e.preventDefault(); toggle(); }
    else if (k === 'arrowright') { v.currentTime = Math.min(v.duration || 0, v.currentTime + 5); paint(); }
    else if (k === 'arrowleft') { v.currentTime = Math.max(0, v.currentTime - 5); paint(); }
    else if (k === 'm') { v.muted = !v.muted; }
    else if (k === 'f') { bFs.click(); }
    poke();
  });

  /* ---------- пауза, когда слайд ушёл с экрана ---------- */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting && !v.paused && !fsEl()) v.pause(); }), { threshold: .15 }).observe(wrap);
  }

  load(0, false);
})();
