(() => {
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const endpoint = local ? 'http://127.0.0.1:8790/v1/beta' : 'https://support.audiocitra.com/v1/beta';
  const form = document.getElementById('windows');
  const select = form.querySelector('select[name=daw]');
  const seats = document.getElementById('seats');
  const statusLine = document.getElementById('availability');
  const refresh = document.getElementById('refresh');
  const submit = form.querySelector('.send');
  const result = document.getElementById('result');
  const unlisted = ['specialist', 'other'];
  const mail = 'support@audiocitra.com';

  function markSelection() {
    for (const button of seats.children) button.setAttribute('aria-pressed', String(button.value === select.value));
  }
  select.addEventListener('change', markSelection);

  async function availability() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    try {
      const response = await fetch(endpoint, {cache: 'no-store', signal: AbortSignal.timeout(10000)});
      if (!response.ok) throw Error();
      const groups = ((await response.json()).seats || []).filter(g => g && g.id && !unlisted.includes(g.id));
      if (!groups.length) throw Error();
      const previous = select.value;
      seats.replaceChildren();
      select.length = 1;
      for (const {id, label, remaining, capacity} of groups) {
        const button = document.createElement('button');
        button.type = 'button';
        button.value = id;
        button.textContent = label;
        const count = document.createElement('span');
        count.textContent = remaining ? remaining + ' of ' + capacity + ' open' : 'Reserve list';
        button.append(count);
        button.onclick = () => {
          select.value = id;
          markSelection();
          form.querySelector('input[name=name]').focus();
        };
        seats.append(button);
        select.add(new Option(label + (remaining ? '' : ' (reserve list)'), id));
      }
      select.value = previous;
      markSelection();
      const open = groups.reduce((n, g) => n + (g.remaining || 0), 0);
      const total = groups.reduce((n, g) => n + (g.capacity || 0), 0);
      statusLine.textContent = open + ' of ' + total + ' places open · updated ' + new Date().toLocaleTimeString();
    } catch {
      statusLine.textContent = seats.children.length
        ? 'Showing previous counts. Refresh to try again.'
        : 'Availability is unavailable right now. Please refresh before applying.';
    } finally { refresh.disabled = false; }
  }
  refresh.onclick = availability;
  availability();
  setInterval(() => {
    if (!document.hidden && !seats.contains(document.activeElement) && document.activeElement !== select) availability();
  }, 120000);

  submit.disabled = false;
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    result.className = '';
    if (!form.checkValidity()) {
      form.reportValidity();
      result.textContent = 'Please complete the required fields.';
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    delete data.agree;
    for (const key of Object.keys(data)) data[key] = String(data[key]).trim();
    if (!data.notes) delete data.notes;
    if (['name', 'email', 'daw', 'version', 'windows'].some(k => !data[k])) {
      result.textContent = 'Please remove empty spaces or enter a value.';
      return;
    }
    submit.disabled = true;
    result.textContent = 'Sending…';
    try {
      const res = await fetch(endpoint, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...data, platform: 'windows', consent: true}),
        signal: AbortSignal.timeout(15000)
      });
      if (res.status === 429) { result.textContent = 'Too many attempts. Please try again later.'; return; }
      if (res.status === 400) { result.textContent = 'Check your email and required fields, then try again.'; return; }
      if (!res.ok || !(await res.json()).ok) throw Error();
      form.reset();
      markSelection();
      result.className = 'ok';
      result.textContent = 'Thank you. We’ll email the selected testers. Applying does not give you Pro. A repeat application keeps your original details.';
      availability();
    } catch {
      result.textContent = 'We couldn’t confirm your submission. Your answers are still here. Please retry or email ' + mail + '.';
    } finally { submit.disabled = false; }
  };
})();
