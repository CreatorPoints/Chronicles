(() => {
  const balanceEl = document.getElementById('simFramesBalance');
  const targetInputs = [
    document.getElementById('simTargetUser'),
    document.getElementById('simDeductTargetUser')
  ].filter(Boolean);

  let targetSlackId = '';

  const setStatus = (el, text, isError = false) => {
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.classList.toggle('is-error', isError);
    el.classList.toggle('is-ok', !isError);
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
      const displayVal = targetSlackId ? `${label} (${targetSlackId})` : label;
      targetInputs.forEach((input) => {
        input.value = displayVal;
      });
    } catch {}
  };

  const bindFramesForm = ({ formEl, amountEl, messageEl, submitEl, statusEl, sign }) => {
    if (!formEl || !amountEl || !messageEl || !submitEl || !statusEl) {
      return;
    }
    formEl.addEventListener('submit', async (event) => {
      event.preventDefault();
      const magnitude = Number(amountEl.value);
      const message = messageEl.value.trim();

      if (!Number.isInteger(magnitude) || magnitude <= 0 || magnitude > 100000) {
        setStatus(statusEl, 'Enter a whole number between 1 and 100000.', true);
        return;
      }
      if (!message) {
        setStatus(statusEl, 'Enter a message.', true);
        return;
      }

      const amount = sign * magnitude;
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
        setStatus(statusEl, data.slackNotified ? `${baseMsg} Sent Slack DM.` : `${baseMsg} (Slack DM not sent: ${data.slackError || 'unavailable'})`);
      } catch (err) {
        setStatus(statusEl, err.message || 'Could not adjust Frames.', true);
      } finally {
        submitEl.disabled = false;
      }
    });
  };

  bindFramesForm({
    formEl: document.getElementById('simFramesForm'),
    amountEl: document.getElementById('simFramesAmount'),
    messageEl: document.getElementById('simFramesMessage'),
    submitEl: document.getElementById('simFramesSubmit'),
    statusEl: document.getElementById('simFramesStatus'),
    sign: 1
  });

  bindFramesForm({
    formEl: document.getElementById('simDeductForm'),
    amountEl: document.getElementById('simDeductAmount'),
    messageEl: document.getElementById('simDeductMessage'),
    submitEl: document.getElementById('simDeductSubmit'),
    statusEl: document.getElementById('simDeductStatus'),
    sign: -1
  });

  loadState();
})();
