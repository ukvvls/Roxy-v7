/* ROXY V4 — Track Switcher (Science / Arts), Progress, Spaced Repetition & Notifications Engine */
window.ROXY_ENGINE = (function () {
  const STORAGE_KEY = 'roxy_v4_ar_egypt_tracks_state';

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function createInitialState() {
    const today = todayISO();
    const lessons = window.ROXY_DATA.INITIAL_LESSONS.map(l => ({
      ...l,
      steps: { watch: false, summary: false, practice: false }
    }));
    return {
      track: 'science', // 'science' (علمي علوم) OR 'arts' (أدبي)
      theme: 'light',
      lowEnergy: false,
      activeTab: 'today',
      selectedSubjectByTrack: {
        science: 'chemistry',
        arts: 'history'
      },
      symbolFilter: 'all',
      todayLessonByTrack: {
        science: 'chem-f-1',
        arts: 'hist-f-1'
      },
      lastActiveDate: today,
      minutesToday: 0,
      weeklyMinutes: 0,
      notificationsEnabled: false,
      reminderTime: '17:00',
      lastReminderDate: '',
      lessons: lessons,
      errors: [],
      reviewsDue: [
        {
          id: 'seed-rev-sci-1',
          tracks: ['science'],
          subject: 'chemistry',
          title: 'استرجاع سريع: الفرق بين الذرة والأيون والجزئ وكتابة الصيغة',
          dueDate: today,
          intervalIndex: 0
        },
        {
          id: 'seed-rev-art-1',
          tracks: ['arts'],
          subject: 'history',
          title: 'استرجاع سريع: الفرق بين السبب المباشر والحقيقي وحساب القرون',
          dueDate: today,
          intervalIndex: 0
        }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      const base = createInitialState();
      const today = todayISO();
      if (parsed.lastActiveDate !== today) {
        parsed.lastActiveDate = today;
        parsed.minutesToday = 0;
      }
      const merged = Object.assign({}, base, parsed);
      merged.selectedSubjectByTrack = Object.assign({}, base.selectedSubjectByTrack, parsed.selectedSubjectByTrack || {});
      merged.todayLessonByTrack = Object.assign({}, base.todayLessonByTrack, parsed.todayLessonByTrack || {});
      return merged;
    } catch (e) {
      return createInitialState();
    }
  }

  function persistState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getTrackSubjects(track) {
    return window.ROXY_DATA.SUBJECTS.filter(s => s.tracks.includes(track));
  }

  function getTrackLessons(state) {
    return state.lessons.filter(l => l.tracks && l.tracks.includes(state.track));
  }

  function getDailyCap(state) {
    return state.lowEnergy
      ? window.ROXY_DATA.LOW_ENERGY_MAX_MINUTES
      : window.ROXY_DATA.DAILY_MAX_MINUTES;
  }

  function calcLessonProgress(lesson) {
    let pct = 0;
    if (lesson.steps && lesson.steps.watch) pct += 30;
    if (lesson.steps && lesson.steps.summary) pct += 20;
    if (lesson.steps && lesson.steps.practice) pct += 50;
    return pct;
  }

  function getCurrentPhase(now) {
    const d = now || new Date();
    if (d < new Date('2027-01-10T00:00:00')) return 'المرحلة 1: التأسيس وسد الفجوات';
    if (d < new Date('2027-03-01T00:00:00')) return 'المرحلة 2: دخول المنهج (قبل مراجعات مارس)';
    if (d < new Date('2027-05-01T00:00:00')) return 'المرحلة 3: إنهاء المنهج والتدريب';
    return 'المرحلة 4: المراجعة النهائية والامتحانات';
  }

  function addMinutesSafely(state, mins) {
    const cap = getDailyCap(state);
    if (state.minutesToday >= cap) {
      return { added: 0, capReached: true, cap: cap };
    }
    const added = Math.min(mins, cap - state.minutesToday);
    state.minutesToday += added;
    state.weeklyMinutes += added;
    return { added: added, capReached: false, cap: cap };
  }

  function scheduleNextReview(reviewItem) {
    const intervals = [1, 3, 7, 21];
    const nextIdx = (reviewItem.intervalIndex || 0) + 1;
    if (nextIdx >= intervals.length) {
      return { done: true, nextDays: null };
    }
    const d = new Date();
    d.setDate(d.getDate() + intervals[nextIdx]);
    reviewItem.dueDate = d.toISOString().slice(0, 10);
    reviewItem.intervalIndex = nextIdx;
    return { done: false, nextDays: intervals[nextIdx] };
  }

  return {
    todayISO,
    createInitialState,
    loadState,
    persistState,
    getTrackSubjects,
    getTrackLessons,
    getDailyCap,
    calcLessonProgress,
    getCurrentPhase,
    addMinutesSafely,
    scheduleNextReview
  };
})();
