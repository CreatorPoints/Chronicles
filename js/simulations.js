(() => {
  const balanceEl = document.getElementById('simFramesBalance');
  const formEl = document.getElementById('simFramesForm');
  const targetUserEl = document.getElementById('simTargetUser');
  const amountEl = document.getElementById('simFramesAmount');
  const messageEl = document.getElementById('simFramesMessage');
  const submitEl = document.getElementById('simFramesSubmit');
  const statusEl = document.getElementById('simFramesStatus');

  if (!formEl || !targetUserEl || !amountEl || !messageEl || !submitEl || !statusEl) {
    return;
  }

  let targetSlackId = '';

  const setStatus = (text, isError = false) => {
    statusEl.textContent = text;
    statusEl.classList.remove('hidden');
    statusEl.classList.toggle('is-error', isError);
    statusEl.classList.toggle('is-ok', !isError);
  };

  const loadState = async () => {
    try {
      const res = await fetch('/auth/simulations/frames', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (!res.ok) {
        return;
      }
      const data = await res.json();
      if (balanceEl) {
        balanceEl.textContent = String(Number(data.framesBalance) || 0);
      }
      const user = data.user || {};
      targetSlackId = typeof user.slack_id === 'string' ? user.slack_id : '';
      const label = (user.display_name || user.name || 'Organiser').trim();
      targetUserEl.value = targetSlackId ? `${label} (${targetSlackId})` : label;
    } catch {}
  };

  formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    const amount = Number(amountEl.value);
    const message = messageEl.value.trim();

    if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 100000) {
      setStatus('Enter a non-zero whole number between -100000 and 100000.', true);
      return;
    }
    if (!message) {
      setStatus('Enter a message.', true);
      return;
    }

    submitEl.disabled = true;
    statusEl.classList.add('hidden');
    try {
      const res = await fetch('/auth/simulations/frames', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, message, targetSlackId })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not adjust Frames.');
      }
      if (balanceEl) {
        balanceEl.textContent = String(Number(data.framesBalance) || 0);
      }
      amountEl.value = '';
      messageEl.value = '';
      const baseMsg = `Saved ${amount > 0 ? `+${amount}` : amount} Frames. New balance: ${data.framesBalance}.`;
      setStatus(data.slackNotified ? `${baseMsg} Sent Slack DM.` : `${baseMsg} (Slack DM not sent: ${data.slackError || 'unavailable'})`);
    } catch (err) {
      setStatus(err.message || 'Could not adjust Frames.', true);
    } finally {
      submitEl.disabled = false;
    }
  });

  loadState();
})();
