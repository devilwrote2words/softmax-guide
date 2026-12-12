(() => {
  const windCanvas = document.querySelector('.wind-tunnel');
  const windContext = windCanvas?.getContext('2d');
  if (windCanvas && windContext) {
    let width = 0;
    let height = 0;
    let frame = 0;
    let flows = [];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resizeWind = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      width = innerWidth;
      height = innerHeight;
      windCanvas.width = width * dpr;
      windCanvas.height = height * dpr;
      windContext.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = width < 600 ? 12 : 16;
      flows = Array.from({ length: count }, (_, i) => ({
        y: (height * (i + .5)) / count,
        amp: 12 + (i % 5) * 8,
        phase: i * .73,
        pulse: (i * .17) % 1
      }));
    };
    const drawWind = (time = 0) => {
      windContext.clearRect(0, 0, width, height);
      flows.forEach((flow, index) => {
        const drift = reducedMotion ? 0 : time * .00012;
        windContext.beginPath();
        for (let x = -20; x <= width + 20; x += 16) {
          const progress = x / width;
          const y = flow.y + Math.sin(progress * 5 + flow.phase + drift) * flow.amp + Math.sin(progress * 2.2 + drift * .55) * flow.amp * .55;
          x === -20 ? windContext.moveTo(x, y) : windContext.lineTo(x, y);
        }
        windContext.strokeStyle = 'rgba(255,255,255,.06)';
        windContext.lineWidth = 1;
        windContext.stroke();
        if (!reducedMotion) {
          const px = ((time * .00009 + flow.pulse) % 1) * width;
          const py = flow.y + Math.sin((px / width) * 5 + flow.phase + drift) * flow.amp;
          windContext.beginPath();
          windContext.arc(px, py, index % 4 === 0 ? 1.6 : 1.1, 0, Math.PI * 2);
          windContext.fillStyle = '#DC2626';
          windContext.fill();
        }
      });
      if (!reducedMotion) frame = requestAnimationFrame(drawWind);
    };
    resizeWind();
    addEventListener('resize', resizeWind, { passive: true });
    drawWind();
  }
  const compare = document.querySelector('[data-compare]');
  const compareRange = compare?.querySelector('input[type="range"]');
  const vehicleInputs = [...document.querySelectorAll('input[name="vehicle"]')];
  const serviceInputs = [...document.querySelectorAll('.service-option input[type="checkbox"]')];
  const vehicleLabel = document.getElementById('vehicle-label');
  const vehicleFactor = document.getElementById('vehicle-factor');
  const estimateList = document.getElementById('estimate-list');
  const totalPrice = document.getElementById('total-price');
  const durationLabel = document.getElementById('duration-label');
  const leadForm = document.getElementById('lead-form');
  const successPanel = document.getElementById('success-panel');
  let displayedTotal = 0;
  if (compare && compareRange) {
    const setSplit = () => compare.style.setProperty('--split', `${compareRange.value}%`);
    compareRange.addEventListener('input', setSplit);
    setSplit();
  }

  const formatMoney = (value) => new Intl.NumberFormat('ru-RU').format(value);
  const selectedServices = () => serviceInputs.filter((input) => input.checked);
  const updateEstimate = () => {
    const vehicle = vehicleInputs.find((input) => input.checked);
    const multiplier = Number(vehicle?.value || 1);
    const picked = selectedServices();
    const baseTotal = picked.reduce((sum, input) => sum + Number(input.value), 0);
    const total = Math.round(baseTotal * multiplier / 5) * 5;
    const serviceDays = picked.map((input) => Number(input.dataset.days || 1));
    const days = serviceDays.reduce((sum, n) => sum + n, 0);
    const duration = days === 0 ? '—' : days === 1 ? '1 день' : `${days} ${days < 5 ? 'дня' : 'дней'}`;

    vehicleLabel.textContent = vehicle?.dataset.label || 'Седан / Купе';
    vehicleFactor.textContent = `×${multiplier.toFixed(multiplier % 1 ? 2 : 1).replace(/0$/, '').replace(/\.$/, '')}`;
    const from = displayedTotal;
    const started = performance.now();
    const durationMs = 360;
    const animateTotal = (now) => {
      const progress = Math.min(1, (now - started) / durationMs);
      const eased = 1 - (1 - progress) ** 3;
      totalPrice.innerHTML = `${formatMoney(Math.round(from + (total - from) * eased))} <small>BYN</small>`;
      if (progress < 1) requestAnimationFrame(animateTotal);
      else displayedTotal = total;
    };
    requestAnimationFrame(animateTotal);
    totalPrice.closest('.estimate-total')?.classList.add('is-counting');
    window.setTimeout(() => totalPrice.closest('.estimate-total')?.classList.remove('is-counting'), 300);
    durationLabel.textContent = duration;

    if (!picked.length) {
      estimateList.innerHTML = '<p class="empty-state">Выберите услуги слева,<br>чтобы собрать смету.</p>';
      return;
    }
    estimateList.replaceChildren(...picked.map((input) => {
      const row = document.createElement('div');
      row.className = 'estimate-item';
      const name = document.createElement('span');
      name.textContent = input.dataset.name;
      const amount = document.createElement('strong');
      amount.textContent = `${formatMoney(Math.round(Number(input.value) * multiplier / 5) * 5)} BYN`;
      row.append(name, amount);
      return row;
    }));
  };

  vehicleInputs.forEach((input) => input.addEventListener('change', () => {
    document.querySelectorAll('.vehicle-option').forEach((option) => option.classList.toggle('is-selected', option.contains(input) && input.checked));
    updateEstimate();
  }));
  serviceInputs.forEach((input) => input.addEventListener('change', updateEstimate));
  updateEstimate();

  leadForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!selectedServices().length) {
      const firstOption = serviceInputs[0];
      firstOption?.focus();
      document.querySelector('.service-group legend')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const existing = document.getElementById('service-validation');
      if (!existing) {
        const note = document.createElement('p');
        note.id = 'service-validation';
        note.className = 'validation-note';
        note.setAttribute('role', 'alert');
        note.textContent = 'Сначала выберите хотя бы одну услугу.';
        document.querySelector('.service-group legend')?.after(note);
      }
      return;
    }
    document.getElementById('service-validation')?.remove();
    if (!leadForm.reportValidity()) return;
    const data = new FormData(leadForm);
    const name = String(data.get('name') || '').trim();
    const car = String(data.get('car') || '').trim();
    const number = `KD-${Math.floor(1000 + Math.random() * 9000)}`;
    document.getElementById('success-name').textContent = name.split(/\s+/)[0];
    document.getElementById('ticket-number').textContent = number;
    document.getElementById('success-car').textContent = car;
    document.getElementById('success-price').textContent = `${totalPrice.textContent.replace(/\s*BYN\s*/, '')} BYN`;
    leadForm.hidden = true;
    successPanel.hidden = false;
    successPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  document.getElementById('edit-request')?.addEventListener('click', () => {
    successPanel.hidden = true;
    leadForm.hidden = false;
    leadForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach((item, index) => {
      item.style.transitionDelay = `${Math.min(index % 3, 2) * 70}ms`;
      observer.observe(item);
    });
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  const year = document.getElementById('footer-year');
  if (year) year.textContent = new Date().getFullYear();
  document.querySelectorAll('[data-demo-contact]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
      document.querySelector('#lead-form input[name="contact"]')?.focus({ preventScroll: true });
    });
  });
})();
