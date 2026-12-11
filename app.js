/* ROXY V4 — UI, Science/Arts Track Switcher, Notifications & Google Install (PWA) Controller */
(function () {
  const DATA = window.ROXY_DATA;
  const ENGINE = window.ROXY_ENGINE;

  let state = ENGINE.loadState();
  let remainingSec = 45 * 60;
  let timerId = null;
  let deferredInstallPrompt = null;

  /* ==================== PWA Install (التثبيت من جوجل كروم كـ تطبيق) ==================== */
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    renderInstallCard();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    renderInstallCard();
    notify('تم تثبيت تطبيق ROXY على جهازك بنجاح!');
  });

  function renderInstallCard() {
    const btn = document.getElementById('pwa-install-btn');
    const hint = document.getElementById('pwa-install-hint');
    if (!btn || !hint) return;

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (isStandalone) {
      btn.textContent = '✓ التطبيق مثبّت ويعمل كتطبيق مستقل';
      btn.disabled = true;
      hint.textContent = 'أنت الآن تستخدم نسخة التطبيق المثبّتة على جهازك.';
      return;
    }

    if (deferredInstallPrompt) {
      btn.textContent = '⬇ تثبيت التطبيق الآن (من جوجل كروم)';
      btn.disabled = false;
      hint.textContent = 'جاهز للتثبيت بضغطة واحدة ليظهر أيقونة على الشاشة الرئيسية ويعمل بدون شريط متصفح.';
    } else {
      btn.textContent = 'طريقة التثبيت من جوجل كروم / سفاري';
      btn.disabled = false;
      hint.textContent = 'في جوجل كروم: اضغط على الثلاث نقاط (⋮) بالأعلى ثم اختر «تثبيت التطبيق» أو «الإضافة إلى الشاشة الرئيسية».';
    }
  }

  /* ==================== Notifications ==================== */
  function playBeep() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch (e) {}
  }

  function notify(msg, systemTitle) {
    const el = document.getElementById('toast');
    if (el) {
      el.textContent = msg;
      el.classList.add('show');
      setTimeout(() => el.classList.remove('show'), 2800);
    }
    if (state.notificationsEnabled) {
      playBeep();
      if ('Notification' in window && Notification.permission === 'granted' && systemTitle) {
        try {
          new Notification(systemTitle, {
            body: msg,
            tag: 'roxy-v6-notif'
          });
        } catch (e) {}
      }
    }
  }

  async function enableNotifications() {
    state.notificationsEnabled = true;
    ENGINE.persistState(state);
    if (!('Notification' in window)) {
      notify('تم تفعيل التنبيهات الصوتية والمرئية داخل التطبيق');
      renderNotificationStatus();
      return;
    }
    if (Notification.permission === 'granted') {
      notify('إشعارات ROXY تعمل الآن داخل وخارج التطبيق بنجاح!', 'ROXY V6 — الإشعارات مفعّلة');
    } else if (Notification.permission !== 'denied') {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        notify('تم تفعيل إشعارات المتصفح والنظام بنجاح!', 'ROXY V4 — أهلاً بك');
      } else {
        notify('تم تفعيل التنبيهات داخل التطبيق (اسمح بالإشعارات من إعدادات المتصفح للخارج)');
      }
    } else {
      notify('التنبيهات الداخلية مفعّلة (إشعارات المتصفح محظورة من إعدادات الجهاز)');
    }
    renderNotificationStatus();
  }

  function renderNotificationStatus() {
    const btn = document.getElementById('notif-toggle-btn');
    const statusText = document.getElementById('notif-status-text');
    const timeInput = document.getElementById('notif-time-input');
    if (!btn || !statusText) return;

    if (timeInput) timeInput.value = state.reminderTime || '17:00';

    const browserPerm = ('Notification' in window) ? Notification.permission : 'unsupported';
    if (state.notificationsEnabled) {
      btn.textContent = 'إيقاف الإشعارات';
      btn.classList.remove('btn-primary');
      statusText.innerHTML = `<span class="notif-badge-dot"></span>مفعّلة (داخل التطبيق${browserPerm === 'granted' ? ' + إشعارات النظام' : ''})`;
    } else {
      btn.textContent = 'تفعيل الإشعارات';
      btn.classList.add('btn-primary');
      statusText.textContent = 'متوقفة حاليًا — فعّلها للتذكير بموعد المذاكرة وانتهاء الجلسات';
    }
  }

  function startReminderWatcher() {
    setInterval(() => {
      if (!state.notificationsEnabled || !state.reminderTime) return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const today = ENGINE.todayISO();
      if (hhmm === state.reminderTime && state.lastReminderDate !== today) {
        state.lastReminderDate = today;
        ENGINE.persistState(state);
        const dueCount = state.reviewsDue.filter(
          r => r.dueDate <= today && (!r.tracks || r.tracks.includes(state.track))
        ).length;
        notify(
          `حان موعد جلسة المذاكرة اليومية! لديك ${dueCount} مراجعة مستحقة اليوم.`,
          'ROXY V4 — تذكير المذاكرة اليومي'
        );
      }
    }, 20000);
  }

  /* ==================== Track Switcher (علمي علوم / أدبي) ==================== */
  function switchTrack(newTrack) {
    if (state.track === newTrack) return;
    state.track = newTrack;
    state.symbolFilter = 'all';
    const trackSubjects = ENGINE.getTrackSubjects(newTrack);
    if (!trackSubjects.some(s => s.id === state.selectedSubjectByTrack[newTrack])) {
      state.selectedSubjectByTrack[newTrack] = trackSubjects[0].id;
    }
    const trackLessons = ENGINE.getTrackLessons(state);
    if (!trackLessons.some(l => l.id === state.todayLessonByTrack[newTrack])) {
      state.todayLessonByTrack[newTrack] = trackLessons[0].id;
    }
    render();
    notify(newTrack === 'science' ? 'تم التحويل إلى شعبة علمي علوم' : 'تم التحويل إلى الشعبة الأدبية');
  }

  function renderHeaderAndKpis() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.documentElement.setAttribute('data-track', state.track);

    const trackBadge = document.getElementById('track-header-badge');
    if (trackBadge) {
      trackBadge.textContent = state.track === 'science' ? 'علمي علوم • 2027' : 'أدبي • 2027';
      trackBadge.className = `badge ${state.track === 'science' ? 'badge-curriculum' : 'badge-arts'}`;
    }

    const btnSci = document.getElementById('track-science-btn');
    const btnArt = document.getElementById('track-arts-btn');
    if (btnSci && btnArt) {
      btnSci.className = `track-btn ${state.track === 'science' ? 'active-science' : ''}`;
      btnArt.className = `track-btn ${state.track === 'arts' ? 'active-arts' : ''}`;
    }

    const lowBtn = document.getElementById('toggle-low-energy');
    lowBtn.textContent = state.lowEnergy ? 'طاقة منخفضة: مفعّل' : 'طاقة منخفضة: إيقاف';
    lowBtn.classList.toggle('btn-primary', state.lowEnergy);

    const daysLeft = Math.max(0, Math.ceil((DATA.EXAM_DATE - new Date()) / (1000 * 60 * 60 * 24)));
    document.getElementById('days-left').textContent = `${daysLeft} يوم`;
    document.getElementById('current-phase').textContent = ENGINE.getCurrentPhase();

    const cap = ENGINE.getDailyCap(state);
    document.getElementById('daily-cap-text').textContent = `${cap} د`;
    document.getElementById('minutes-kpi').textContent = `${state.minutesToday} / ${cap} د`;
    document.getElementById('minutes-bar').style.width = `${Math.min(100, (state.minutesToday / cap) * 100)}%`;
  }

  function renderTodayTab() {
    const trackLessons = ENGINE.getTrackLessons(state);
    const currentId = state.todayLessonByTrack[state.track];
    const lesson = trackLessons.find(l => l.id === currentId) || trackLessons[0];
    const subj = DATA.SUBJECTS.find(s => s.id === lesson.subject);

    document.getElementById('today-badge').textContent = `${subj ? subj.name : ''} • ${lesson.chapter}`;
    document.getElementById('today-title').textContent = lesson.title;
    document.getElementById('today-meta').textContent =
      `${lesson.teacher} • ${lesson.duration} • إنجاز الدرس: ${ENGINE.calcLessonProgress(lesson)}%`;
    document.getElementById('today-prereq').textContent = lesson.prereq;
    document.getElementById('today-after').textContent = `بعد المشاهدة: ${lesson.afterWatch}`;
    document.getElementById('today-link').href = lesson.url;
    document.getElementById('today-notes').value = lesson.notes || '';

    document.getElementById('chk-watch').textContent = lesson.steps.watch ? '✓ 30% مشاهدة وتدوين' : '○ 30% مشاهدة وتدوين';
    document.getElementById('chk-summary').textContent = lesson.steps.summary ? '✓ 20% ملخصي بأسلوبي' : '○ 20% ملخصي بأسلوبي';
    document.getElementById('chk-practice').textContent = lesson.steps.practice ? '✓ 50% حل أسئلة وأخطاء' : '○ 50% حل أسئلة وأخطاء';

    const today = ENGINE.todayISO();
    const due = state.reviewsDue.filter(
      r => r.dueDate <= today && (!r.tracks || r.tracks.includes(state.track))
    );
    document.getElementById('due-badge').textContent = `${due.length}`;
    const dueBox = document.getElementById('due-list');
    dueBox.innerHTML = due.length
      ? due.map(r => {
          const s = DATA.SUBJECTS.find(x => x.id === r.subject);
          return `
            <div class="item-card glass-sub" style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <div style="min-width:0;">
                <div style="font-size:13px; font-weight:700;">${r.title}</div>
                <div class="muted">${s ? s.name : r.subject}</div>
              </div>
              <button class="btn btn-success btn-sm" style="flex-shrink:0;" data-rev-id="${r.id}">تمت</button>
            </div>
          `;
        }).join('')
      : '<div class="muted">لا توجد مراجعات مستحقة اليوم.</div>';

    dueBox.querySelectorAll('[data-rev-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.revId;
        const item = state.reviewsDue.find(x => x.id === id);
        if (!item) return;
        const res = ENGINE.scheduleNextReview(item);
        if (res.done) {
          state.reviewsDue = state.reviewsDue.filter(x => x.id !== id);
          notify('تم تثبيت النقطة بالكامل');
        } else {
          notify(`المراجعة القادمة بعد ${res.nextDays} أيام`);
        }
        render();
      });
    });
  }

  function normalizeStudyText(value) {
    return String(value || '').toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function renderStudyDocuments() {
    const host = document.getElementById('study-docs');
    if (!host || !window.ROXY_STUDY_LIBRARY) return;
    const docs = window.ROXY_STUDY_LIBRARY.filter(doc => doc.track === state.track || doc.track === 'shared');
    host.innerHTML = docs.map(doc => {
      const paragraphs = doc.text.split(/\n{2,}/).map(x => x.trim()).filter(x => x.length > 18);
      return `<details class="card glass-panel study-doc" ${doc.track === 'shared' ? 'open' : ''}>
        <summary><strong>${doc.title}</strong><span class="muted">${doc.track === 'shared' ? 'مشترك لكل الشعب' : (state.track === 'science' ? 'علمي علوم' : 'أدبي')}</span></summary>
        <div class="study-doc-content">${paragraphs.map(part => `<p>${escapeStudyHTML(part).replace(/\n/g,'<br>')}</p>`).join('')}</div>
      </details>`;
    }).join('');
  }

  function escapeStudyHTML(value) {
    return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }

  function splitStudyChunks(text) {
    return String(text || '').split(/\n{1,}|(?<=[.!؟])\s+/).map(x => x.trim()).filter(x => x.length > 24);
  }

  function explainStudyChunk(chunk, question) {
    const q = normalizeStudyText(question);
    const asksWhy = /ليه|لماذا|سبب|ازاي|كيف|اشرح|فهمني|يعني ايه|ما معنى/.test(q);
    const asksFormula = /قانون|معادله|معادلة|formula|رمز|رموز/.test(q);
    const lines = [];
    if (asksWhy || asksFormula) {
      lines.push('**الفكرة ببساطة:** المعلومة الأساسية الموجودة في المنهج هي:');
      lines.push(chunk);
      if (asksFormula) lines.push('**طريقة التعامل مع القانون:** حدّد المطلوب أولًا، واكتب المعطيات ووحداتها، ثم طابق كل رمز بمعناه قبل التعويض.');
      else lines.push('**للمذاكرة:** اربط الفكرة بسببها أو نتيجتها، ثم حاول تشرحها بجملة من عندك من غير ما تبص على الملخص.');
    } else {
      lines.push(chunk);
      lines.push('**مفتاح المراجعة:** استخرج المصطلح أو القانون، ثم راجع شروط استخدامه والرموز المرتبطة به من نفس الدرس.');
    }
    return lines.join('\n\n');
  }

  function answerStudyQuestion(question) {
    const output = document.getElementById('study-ai-answer');
    const docs = (window.ROXY_STUDY_LIBRARY || []).filter(doc => doc.track === state.track || doc.track === 'shared');
    const q = normalizeStudyText(question);
    const terms = [...new Set(q.split(' ').filter(w => w.length > 1))];
    if (!terms.length) { output.textContent = 'اكتب سؤالك أو اسم القانون أو الدرس عشان أقدر أبحث في المكتبة.'; return; }
    const ranked = [];
    docs.forEach(doc => {
      splitStudyChunks(doc.text).forEach(chunk => {
        const normalized = normalizeStudyText(chunk);
        let score = 0;
        terms.forEach(term => {
          if (normalized.includes(term)) score += term.length >= 5 ? 4 : 2;
          else if (term.length >= 5 && normalized.split(' ').some(word => word.startsWith(term.slice(0,4)))) score += 1;
        });
        if (normalized.includes(q)) score += 10;
        if (score) ranked.push({doc, chunk, score});
      });
    });
    ranked.sort((a,b) => b.score-a.score);
    const best = ranked.slice(0,3);
    if (!best.length || best[0].score < 2) {
      output.textContent = 'مش لاقي إجابة موثوقة في مكتبة الشعبة الحالية. جرّب اسم المادة أو الباب أو ارفع ملخص الدرس الناقص. مش هخمن معلومة من خارج المصادر.';
      return;
    }
    output.innerHTML = `<div class="roxy-ai-intro"><strong>ROXY فهم سؤالك وبحث في محتوى المنهج المحلي.</strong><div class="muted" style="font-size:11px">الشعبة: ${state.track === 'science' ? 'علمي علوم' : 'أدبي'} • النتائج مرتبة حسب صلتها بسؤالك</div></div>` + best.map((item,index) =>
      `<article class="study-answer-source"><span class="badge badge-foundation">${escapeStudyHTML(item.doc.title)}</span><div class="ai-answer-text">${escapeStudyHTML(explainStudyChunk(item.chunk,question)).replace(/\n\n/g,'<br><br>').replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')}</div></article>`
    ).join('') + `<p class="muted" style="font-size:11px">الإجابة مبنية على نصوص المكتبة المضافة. الشرح المنهجي المولّد هنا تبسيط لطريقة المذاكرة وليس بديلًا عن نص الكتاب أو المدرس.</p>`;
  }

  function renderMapCollection(host, subjects, query) {
    if (!host) return;
    const esc = escapeStudyHTML;
    const q = normalizeStudyText(query || '');
    const filtered = (subjects || []).map((subject, index) => {
      const chapters = (subject.chapters || subject.map || []);
      const matching = chapters.map(chapter => {
        const titleMatch = normalizeStudyText(chapter.title).includes(q);
        const points = (chapter.points || []).filter(point => !q || titleMatch || normalizeStudyText(point).includes(q));
        return Object.assign({}, chapter, { points });
      }).filter(chapter => !q || normalizeStudyText(chapter.title).includes(q) || chapter.points.length);
      return Object.assign({}, subject, { chapters: matching, index });
    }).filter(subject => !q || normalizeStudyText(subject.name).includes(q) || subject.chapters.length);

    if (!filtered.length) {
      host.innerHTML = '<div class="mindmap-empty">مش لاقي نتيجة مطابقة. جرّب كلمة أبسط أو اسم الباب.</div>';
      return;
    }
    host.innerHTML = filtered.map(subject => {
      const chapters = subject.chapters;
      const palette = ['#4f8df7','#20a78a','#e2a23a','#9b78e8','#e07891','#28a8bd','#7f9d4e','#d27a45'];
      const color = palette[subject.index % palette.length];
      const count = chapters.reduce((n, chapter) => n + chapter.points.length, 0);
      const status = subject.status ? `<span class="mindmap-status">${esc(subject.status)}</span>` : '';
      return `<details class="mindmap-subject mindmap-color-${subject.index % palette.length}" style="--map-accent:${color}" open>
        <summary><span class="mindmap-root-node">${esc(subject.name)}</span><span class="mindmap-count">${chapters.length} محاور • ${count} فكرة</span></summary>
        ${status}<div class="mindmap-branches">${chapters.map((chapter, ci) => `
          <details class="mindmap-branch" ${q ? 'open' : ''}>
            <summary><span class="mindmap-branch-node">${esc(chapter.title)}</span><span class="mindmap-count">${chapter.points.length} فكرة</span></summary>
            <div class="mindmap-leaves">${chapter.points.map((point, pi) => `<div class="mindmap-leaf"><span class="mindmap-dot"></span><span>${esc(point)}</span></div>`).join('')}</div>
          </details>`).join('')}</div></details>`;
    }).join('');
  }

  function renderMindMap() {
    const host = document.getElementById('mindmap-root');
    if (!host || !window.ROXY_MINDMAPS) return;
    const map = window.ROXY_MINDMAPS[state.track];
    const lessons = ENGINE.getTrackLessons(state);
    const subjects = ENGINE.getTrackSubjects(state.track);
    const normalized = subjects.map(subject => {
      const chapters = (map && map[subject.id]) || [];
      const byChapter = {};
      lessons.filter(l => l.subject === subject.id).forEach(l => {
        const key = l.chapter || 'دروس أخرى';
        (byChapter[key] ||= []).push(l);
      });
      const combined = [...chapters];
      Object.keys(byChapter).forEach(key => {
        const existing = combined.find(c => c.title === key);
        if (!existing) combined.push({title:key,points:byChapter[key].map(l=>l.title)});
      });
      return {id:subject.id,name:subject.name,chapters:combined};
    });
    renderMapCollection(host, normalized, document.getElementById('mindmap-search')?.value || '');
  }

  function renderBaccalaureateTab() {
    const host = document.getElementById('bac-mindmap-root');
    const bac = window.ROXY_MINDMAPS && window.ROXY_MINDMAPS.baccalaureate;
    if (!host || !bac) return;
    renderMapCollection(host, bac.subjects, document.getElementById('bac-map-search')?.value || '');
  }

  function bindMindMapControls() {
    const pairs = [
      ['mindmap-search','mindmap-root','mindmap-expand','mindmap-collapse'],
      ['bac-map-search','bac-mindmap-root','bac-map-expand','bac-map-collapse']
    ];
    pairs.forEach(([searchId,rootId,expandId,collapseId]) => {
      const search = document.getElementById(searchId);
      const root = document.getElementById(rootId);
      const expand = document.getElementById(expandId);
      const collapse = document.getElementById(collapseId);
      if (search && !search.dataset.bound) {
        search.dataset.bound = '1';
        search.addEventListener('input', () => searchId === 'mindmap-search' ? renderMindMap() : renderBaccalaureateTab());
      }
      if (expand && !expand.dataset.bound) {
        expand.dataset.bound = '1';
        expand.addEventListener('click', () => root && root.querySelectorAll('details').forEach(d => d.open = true));
      }
      if (collapse && !collapse.dataset.bound) {
        collapse.dataset.bound = '1';
        collapse.addEventListener('click', () => root && root.querySelectorAll('details').forEach(d => d.open = false));
      }
    });
  }

  function renderFoundationsTab() {
    renderStudyDocuments();
    renderMindMap();
    bindMindMapControls();
    const aiForm = document.getElementById('study-ai-form');
    if (aiForm && !aiForm.dataset.bound) {
      aiForm.dataset.bound = '1';
      aiForm.addEventListener('submit', event => {
        event.preventDefault();
        const input = document.getElementById('study-ai-question');
        answerStudyQuestion(input.value.trim());
      });
    }
    const trackSubjects = ENGINE.getTrackSubjects(state.track);
    const chips = document.getElementById('symbol-chips');
    const filters = [{ id: 'all', name: 'الكل' }].concat(trackSubjects);
    chips.innerHTML = filters.map(f => `
      <button class="chip ${f.id === state.symbolFilter ? 'active' : ''}" data-sym-filter="${f.id}">${f.name}</button>
    `).join('');

    chips.querySelectorAll('[data-sym-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.symbolFilter = btn.dataset.symFilter;
        renderFoundationsTab();
        ENGINE.persistState(state);
      });
    });

    const list = DATA.FOUNDATION_SYMBOLS.filter(item => {
      const inTrack = item.tracks && item.tracks.includes(state.track);
      if (!inTrack) return false;
      return state.symbolFilter === 'all' ? true : item.subject === state.symbolFilter;
    });

    document.getElementById('symbols-list').innerHTML = list.map(item => {
      const s = DATA.SUBJECTS.find(x => x.id === item.subject);
      return `
        <div class="item-card glass-sub">
          <div style="margin-bottom:8px;">
            <span class="badge badge-foundation">${s ? s.name : ''} • ${item.category}</span>
          </div>
          <div class="symbol-box">
            <div class="symbol-code">${item.symbol}</div>
            <div class="symbol-meaning">${item.arabicMeaning}</div>
          </div>
          <div class="muted">${item.explanation}</div>
        </div>
      `;
    }).join('');
  }

  function renderSubjectsTab() {
    const trackSubjects = ENGINE.getTrackSubjects(state.track);
    const selectedSubjId = state.selectedSubjectByTrack[state.track] || trackSubjects[0].id;

    const chips = document.getElementById('subject-chips');
    chips.innerHTML = trackSubjects.map(s => `
      <button class="chip ${s.id === selectedSubjId ? 'active' : ''}" data-subj="${s.id}">${s.name}</button>
    `).join('');

    chips.querySelectorAll('[data-subj]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedSubjectByTrack[state.track] = btn.dataset.subj;
        render();
      });
    });

    const subj = trackSubjects.find(s => s.id === selectedSubjId) || trackSubjects[0];
    const lessons = ENGINE.getTrackLessons(state).filter(l => l.subject === subj.id);
    const fLessons = lessons.filter(l => l.stage === 'foundation');
    const cLessons = lessons.filter(l => l.stage === 'curriculum');

    const avg = arr => arr.length
      ? Math.round(arr.reduce((sum, l) => sum + ENGINE.calcLessonProgress(l), 0) / arr.length)
      : 0;

    const fPct = avg(fLessons);
    const cPct = avg(cLessons);

    document.getElementById('subject-card').innerHTML = `
      <h2 style="margin:0 0 4px; font-size:19px;">${subj.name}</h2>
      <div class="muted">المدرس: ${subj.teacher}</div>
      <div class="muted">المرجع الأساسي: ${subj.primaryBook} • الخارجي: ${subj.externalBook}</div>
      <div class="muted">توقيت المرجع الخارجي: ${subj.whenBook}</div>
      ${fLessons.length ? `
        <div style="margin-top:10px; display:flex; justify-content:space-between; font-size:12px;">
          <span>تقدم التأسيس</span><strong class="num">${fPct}%</strong>
        </div>
        <div class="bar-track"><div class="bar-fill amber" style="width:${fPct}%"></div></div>
      ` : ''}
      <div style="margin-top:10px; display:flex; justify-content:space-between; font-size:12px;">
        <span>تقدم المنهج والتدريب</span><strong class="num">${cPct}%</strong>
      </div>
      <div class="bar-track"><div class="bar-fill ${state.track === 'arts' ? 'purple' : ''}" style="width:${cPct}%"></div></div>
    `;

    document.getElementById('lessons-list').innerHTML = lessons.map(l => `
      <div class="item-card glass-sub">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
          <span class="badge ${l.stage === 'foundation' ? 'badge-foundation' : (state.track === 'arts' ? 'badge-arts' : 'badge-curriculum')}">${l.chapter}</span>
          <strong class="num" style="font-size:12px;">${ENGINE.calcLessonProgress(l)}%</strong>
        </div>
        <div style="font-size:14px; font-weight:700; margin:6px 0 4px;">${l.title}</div>
        <div class="muted">${l.teacher} • ${l.duration}</div>
        <div class="prereq-note">${l.prereq}</div>
        <div class="muted" style="margin-bottom:10px;">بعد الشرح: ${l.afterWatch}</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a href="${l.url}" target="_blank" rel="noopener" class="btn ${state.track === 'arts' ? 'btn-purple' : 'btn-primary'} btn-sm">▶ أحدث شرح (2027)</a>
          <button class="btn btn-sm" data-pick-lesson="${l.id}">اجعله درس اليوم</button>
        </div>
      </div>
    `).join('');

    document.querySelectorAll('[data-pick-lesson]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.todayLessonByTrack[state.track] = btn.dataset.pickLesson;
        setTab('today');
        render();
        notify('تم تعيين درس اليوم');
      });
    });

    document.getElementById('portal-box').innerHTML = `
      <div style="font-size:13px; font-weight:700; margin-bottom:4px;">${DATA.OFFICIAL_MINISTRY_PORTAL.name}</div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
        <a href="${DATA.OFFICIAL_MINISTRY_PORTAL.booksUrl}" target="_blank" rel="noopener" class="btn btn-sm">المكتبة الإلكترونية</a>
        <a href="${DATA.OFFICIAL_MINISTRY_PORTAL.secBooksUrl}" target="_blank" rel="noopener" class="btn btn-sm">كتب الثانوي العام</a>
      </div>
    `;
  }

  function renderErrorsTab() {
    const trackSubjects = ENGINE.getTrackSubjects(state.track);
    const errSelect = document.getElementById('err-subject');
    const prevVal = errSelect.value;
    errSelect.innerHTML = trackSubjects.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    if (trackSubjects.some(s => s.id === prevVal)) {
      errSelect.value = prevVal;
    }

    const active = state.errors.filter(
      e => !e.resolved && (!e.track || e.track === state.track)
    );
    document.getElementById('errors-count').textContent = `${active.length}`;
    const list = document.getElementById('errors-list');
    list.innerHTML = active.length
      ? active.map(e => {
          const s = DATA.SUBJECTS.find(x => x.id === e.subject);
          return `
            <div class="item-card glass-sub">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                <span class="badge badge-danger">${s ? s.name : e.subject}</span>
                <span class="muted">${e.reason}</span>
              </div>
              <div style="font-size:14px; font-weight:700; margin:6px 0 8px;">${e.topic}</div>
              <button class="btn btn-success btn-sm" data-resolve-err="${e.id}">تم تصحيحه وإتقانه</button>
            </div>
          `;
        }).join('')
      : '<div class="card glass-panel muted">لا توجد أخطاء نشطة في هذه الشعبة حاليًا.</div>';

    list.querySelectorAll('[data-resolve-err]').forEach(btn => {
      btn.addEventListener('click', () => {
        const err = state.errors.find(x => x.id === btn.dataset.resolveErr);
        if (err) err.resolved = true;
        render();
        notify('تم تحديث دفتر الأخطاء');
      });
    });
  }

  function renderReportTab() {
    const trackLessons = ENGINE.getTrackLessons(state);
    const overall = trackLessons.length
      ? Math.round(trackLessons.reduce((sum, l) => sum + ENGINE.calcLessonProgress(l), 0) / trackLessons.length)
      : 0;
    const fullDone = trackLessons.filter(l => ENGINE.calcLessonProgress(l) === 100).length;

    document.getElementById('report-kpis').innerHTML = `
      <div class="kpi glass-sub">
        <div class="muted">إنجاز (${state.track === 'science' ? 'علمي علوم' : 'أدبي'})</div>
        <div class="kpi-value num">${overall}%</div>
        <div class="muted num">مكتمل 100%: ${fullDone} / ${trackLessons.length}</div>
      </div>
      <div class="kpi glass-sub">
        <div class="muted">وقت الأسبوع المسجل</div>
        <div class="kpi-value num">${state.weeklyMinutes} د</div>
        <div class="muted num">اليوم: ${state.minutesToday} د</div>
      </div>
    `;

    const schedule = DATA.WEEKLY_SCHEDULE_BY_TRACK[state.track] || [];
    document.getElementById('schedule-list').innerHTML = schedule.map(row => `
      <div class="item-card glass-sub" style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
        <strong>${row.day}</strong>
        <span class="muted num">${row.plan}</span>
      </div>
    `).join('');
  }

  function setTab(tab) {
    state.activeTab = tab;
    ['today', 'foundations', 'baccalaureate', 'subjects', 'errors', 'report'].forEach(id => {
      const el = document.getElementById(`view-${id}`);
      if (el) el.classList.toggle('hidden', id !== tab);
    });
    document.querySelectorAll('.dock-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    ENGINE.persistState(state);
  }

  function renderTimer() {
    const m = Math.floor(remainingSec / 60);
    const s = remainingSec % 60;
    document.getElementById('timer-text').textContent =
      `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function render() {
    renderHeaderAndKpis();
    renderInstallCard();
    renderNotificationStatus();
    renderTodayTab();
    renderFoundationsTab();
    renderBaccalaureateTab();
    renderSubjectsTab();
    renderErrorsTab();
    renderReportTab();
    renderTimer();
    ENGINE.persistState(state);
  }

  function bindEvents() {
    document.getElementById('track-science-btn').addEventListener('click', () => switchTrack('science'));
    document.getElementById('track-arts-btn').addEventListener('click', () => switchTrack('arts'));

    document.querySelectorAll('.dock-btn').forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });

    document.getElementById('toggle-low-energy').addEventListener('click', () => {
      state.lowEnergy = !state.lowEnergy;
      remainingSec = (state.lowEnergy ? 25 : 45) * 60;
      render();
      notify(state.lowEnergy ? 'وضع الطاقة المنخفضة مفعّل' : 'الوضع الأساسي مفعّل');
    });

    document.getElementById('toggle-theme').addEventListener('click', () => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      render();
    });

    document.getElementById('pwa-install-btn').addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          renderInstallCard();
        }
      } else {
        notify('اضغط على قائمة المتصفح (⋮) بالأعلى واختر «تثبيت التطبيق» أو «الإضافة إلى الشاشة الرئيسية»');
      }
    });

    document.getElementById('notif-toggle-btn').addEventListener('click', () => {
      if (state.notificationsEnabled) {
        state.notificationsEnabled = false;
        ENGINE.persistState(state);
        renderNotificationStatus();
        notify('تم إيقاف الإشعارات');
      } else {
        enableNotifications();
      }
    });

    document.getElementById('notif-test-btn').addEventListener('click', () => {
      if (!state.notificationsEnabled) {
        enableNotifications();
      } else {
        notify('تجربة إشعار ناجحة! هكذا ستصلك تنبيهات المذاكرة والمراجعة.', 'ROXY V4 — إشعار تجريبي');
      }
    });

    document.getElementById('notif-time-input').addEventListener('change', e => {
      state.reminderTime = e.target.value || '17:00';
      state.lastReminderDate = '';
      ENGINE.persistState(state);
      notify(`تم ضبط التذكير اليومي الساعة ${state.reminderTime}`);
    });

    ['watch', 'summary', 'practice'].forEach(stepKey => {
      document.getElementById(`chk-${stepKey}`).addEventListener('click', () => {
        const trackLessons = ENGINE.getTrackLessons(state);
        const currentId = state.todayLessonByTrack[state.track];
        const lesson = trackLessons.find(l => l.id === currentId) || trackLessons[0];
        lesson.steps[stepKey] = !lesson.steps[stepKey];
        render();
      });
    });

    document.getElementById('save-notes').addEventListener('click', () => {
      const trackLessons = ENGINE.getTrackLessons(state);
      const currentId = state.todayLessonByTrack[state.track];
      const lesson = trackLessons.find(l => l.id === currentId) || trackLessons[0];
      lesson.notes = document.getElementById('today-notes').value;
      ENGINE.persistState(state);
      notify('تم حفظ ملخص الدرس');
    });

    document.getElementById('next-lesson').addEventListener('click', () => {
      const trackLessons = ENGINE.getTrackLessons(state);
      const currentId = state.todayLessonByTrack[state.track];
      const idx = trackLessons.findIndex(l => l.id === currentId);
      state.todayLessonByTrack[state.track] = trackLessons[(idx + 1) % trackLessons.length].id;
      render();
    });

    document.getElementById('timer-start').addEventListener('click', () => {
      if (timerId) return;
      timerId = setInterval(() => {
        if (remainingSec > 0) {
          remainingSec--;
          renderTimer();
        } else {
          clearInterval(timerId);
          timerId = null;
          const minsDone = state.lowEnergy ? 25 : 45;
          const res = ENGINE.addMinutesSafely(state, minsDone);
          remainingSec = minsDone * 60;
          render();
          notify(
            res.capReached ? `وصلت للحد اليومي (${res.cap} د)` : `انتهت الجلسة! تم تسجيل +${res.added} دقيقة`,
            'ROXY V4 — انتهت جلسة المذاكرة'
          );
        }
      }, 1000);
    });

    document.getElementById('timer-pause').addEventListener('click', () => {
      clearInterval(timerId);
      timerId = null;
    });

    document.getElementById('timer-add15').addEventListener('click', () => {
      const res = ENGINE.addMinutesSafely(state, 15);
      render();
      notify(
        res.capReached ? `وصلت للحد اليومي (${res.cap} د)` : `تم تسجيل +${res.added} دقيقة`,
        'ROXY V4 — تحديث الوقت'
      );
    });

    document.getElementById('add-error-btn').addEventListener('click', () => {
      const topic = document.getElementById('err-topic').value.trim();
      if (!topic) return notify('اكتب فكرة السؤال أو الدرس أولًا');
      const subject = document.getElementById('err-subject').value;
      const reason = document.getElementById('err-reason').value;
      state.errors.unshift({
        id: `err-${Date.now()}`,
        track: state.track,
        subject,
        topic,
        reason,
        resolved: false
      });
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      state.reviewsDue.push({
        id: `rev-${Date.now()}`,
        tracks: [state.track],
        subject,
        title: `مراجعة خطأ: ${topic}`,
        dueDate: tomorrow.toISOString().slice(0, 10),
        intervalIndex: 0
      });
      document.getElementById('err-topic').value = '';
      render();
      notify('تمت الإضافة وجدولة المراجعة بعد يوم');
    });

    document.getElementById('export-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `roxy-v4-${state.track}-${ENGINE.todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('import-btn').addEventListener('click', () => {
      document.getElementById('import-input').click();
    });

    document.getElementById('import-input').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = Object.assign({}, ENGINE.createInitialState(), JSON.parse(reader.result));
          render();
          notify('تم استيراد البيانات');
        } catch (err) {
          notify('ملف غير صالح');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('reset-btn').addEventListener('click', () => {
      if (!confirm('إعادة ضبط كل البيانات والبدء من جديد؟')) return;
      state = ENGINE.createInitialState();
      remainingSec = 45 * 60;
      render();
      notify('تمت إعادة الضبط');
    });
  }

  /* ==================== Register Service Worker for Google Chrome PWA Install ==================== */
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  bindEvents();
  startReminderWatcher();
  setTab(state.activeTab);
  render();
})();
