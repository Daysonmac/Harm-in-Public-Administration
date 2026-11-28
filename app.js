(() => {
  const config = window.PUBLIC_RECORD_CONFIG || {};
  const apiReady = typeof config.supabaseUrl === 'string' &&
    typeof config.supabaseAnonKey === 'string' &&
    /^https:\/\/[a-zA-Z0-9-]+\.supabase\.co$/.test(config.supabaseUrl) &&
    config.supabaseAnonKey.length > 20 &&
    !config.supabaseAnonKey.includes('YOUR-');
  const categories = [
    { key: 'access', label: 'Barriers to access', icon: '↗' },
    { key: 'treatment', label: 'Unfair or disrespectful treatment', icon: '◎' },
    { key: 'process', label: 'Confusing or harmful processes', icon: '≋' },
    { key: 'financial', label: 'Financial or benefits impact', icon: '◌' },
    { key: 'safety', label: 'Safety, health, or wellbeing', icon: '✳' },
    { key: 'other', label: 'Other experiences', icon: '＋' }
  ];
  const form = document.querySelector('#experience-form');
  const story = document.querySelector('#story');
  const count = document.querySelector('#char-count');
  const message = document.querySelector('#form-message');
  const submit = form.querySelector('button[type="submit"]');
  const grid = document.querySelector('#pattern-grid');

  story.addEventListener('input', () => { count.textContent = story.value.length; });

  function showMessage(text, kind) {
    message.textContent = text;
    message.className = `form-message show ${kind}`;
  }

  function headers(prefer) {
    return {
      'apikey': config.supabaseAnonKey,
      'Authorization': `Bearer ${config.supabaseAnonKey}`,
      'Content-Type': 'application/json',
      ...(prefer ? { 'Prefer': prefer } : {})
    };
  }

  async function loadPatterns() {
    if (!apiReady) {
      grid.innerHTML = '<div class="loading-card">Community themes will appear here once the archive is connected.</div>';
      return;
    }
    try {
      const response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/get_public_theme_counts`, {
        method: 'POST', headers: headers(), body: '{}'
      });
      if (!response.ok) throw new Error('Unable to load public themes');
      const counts = await response.json();
      const byKey = new Map(counts.map(item => [item.theme, item.total]));
grid.innerHTML = categories.map(category => {
  const total = byKey.get(category.key);
  const shown = (total === null || total === undefined) ? '&lt;5' : total;
  return `
    <article class="pattern-card">
      <div class="pattern-top"><span class="pattern-icon" aria-hidden="true">${category.icon}</span><span class="pattern-count">${shown}</span></div>
      <h3>${category.label}</h3>
    </article>`;
}).join('');
    } catch (error) {
      grid.innerHTML = '<div class="loading-card">Shared themes are temporarily unavailable. Please check back soon.</div>';
      console.error(error);
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.className = 'form-message';
    if (!apiReady) {
      showMessage('The archive is not connected yet. Please try again later.', 'error');
      return;
    }
    const topics = [...form.querySelectorAll('input[name="topics"]:checked')].map(input => input.value);
    if (!topics.length) {
      showMessage('Please choose at least one topic that fits your experience.', 'error');
      form.querySelector('input[name="topics"]')?.focus();
      return;
    }
    const storyText = story.value.trim();
    if (storyText.length < 20) {
      showMessage('Please add a little more detail (at least 20 characters), if you feel comfortable.', 'error');
      story.focus();
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Submitting…';
    const payload = {
      topics,
      service_area: form.elements.agency.value || null,
      narrative: storyText,
      desired_change: form.elements.improvement.value.trim() || null
    };
    try {
      const response = await fetch(`${config.supabaseUrl}/rest/v1/experiences`, {
        method: 'POST', headers: headers('return=minimal'), body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(detail.message || 'The submission could not be saved.');
      }
      form.reset();
      count.textContent = '0';
      showMessage('Thank you. Your experience has been added to the private archive. Only aggregate themes are shared publicly.', 'success');
      await loadPatterns();
    } catch (error) {
      showMessage(`${error.message} Your response has not been submitted. Please try again.`, 'error');
      console.error(error);
    } finally {
      submit.disabled = false;
      submit.innerHTML = 'Submit anonymously <span aria-hidden="true">→</span>';
    }
  });

  loadPatterns();
})();
