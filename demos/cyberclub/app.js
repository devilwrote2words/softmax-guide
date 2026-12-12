(() => {
  "use strict";

  const prices = {
    standard: {label:"Standard Zone", hourly:8, night:25, seats:10},
    pro: {label:"Pro Bootcamp", hourly:12, night:35, seats:5},
    vip: {label:"PS5 Lounge VIP", hourly:18, night:null, seats:2}
  };
  const initialBusy = ["standard-3", "standard-8", "pro-2", "vip-2"];
  const storageKey = "crescent-arena-demo-bookings-v1";
  const standardSeats = document.querySelector("#standardSeats");
  const proSeats = document.querySelector("#proSeats");
  const vipSeats = document.querySelector("#vipSeats");
  const form = document.querySelector("#bookingForm");
  const confirmButton = document.querySelector("#confirmBooking");
  const formNote = document.querySelector("#formNote");
  const selectedSeat = document.querySelector("#selectedSeat");
  const selectedSeatLabel = document.querySelector("#selectedSeatLabel");
  const selectedSeatStatus = document.querySelector("#selectedSeatStatus");
  const bookingIntro = document.querySelector("#bookingIntro");
  const totalPrice = document.querySelector("#totalPrice");
  const nightOption = document.querySelector("#nightOption");
  const ticket = document.querySelector("#ticket");
  const ticketCode = document.querySelector("#ticketCode");
  const ticketDetails = document.querySelector("#ticketDetails");

  let busySeats = readStoredBookings();
  let activeSeat = null;
  let activeDuration = 1;

  function readStoredBookings() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return new Set([...initialBusy, ...(Array.isArray(saved) ? saved : [])]);
    } catch {
      return new Set(initialBusy);
    }
  }

  function saveBookings() {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...busySeats].filter(id => !initialBusy.includes(id))));
    } catch {
      formNote.textContent = "Бронь создана, но браузер не сохранил состояние места.";
    }
  }

  function makeSeat(zone, number, container, isVip = false) {
    const id = `${zone}-${number}`;
    const occupied = busySeats.has(id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = isVip ? "vip-room" : "seat";
    button.dataset.seatId = id;
    button.dataset.zone = zone;
    button.setAttribute("aria-pressed", "false");
    button.disabled = occupied;

    if (isVip) {
      button.setAttribute("aria-label", `Комната PS5 Lounge VIP ${number}, ${occupied ? "занято" : "свободно"}`);
      button.innerHTML = `<span class="vip-room-copy"><b>VIP / ${number}</b><small>4K OLED · PS5</small></span><span class="vip-room-status">${occupied ? "ЗАНЯТО" : "FREE"}</span>`;
      if (occupied) button.classList.add("is-busy");
    } else {
      button.setAttribute("aria-label", `Место ${prices[zone].label}, ${number}, ${occupied ? "занято" : "свободно"}`);
      button.innerHTML = `<span class="seat-number">${number}</span><span class="seat-label">${occupied ? "BUSY" : "FREE"}</span>`;
      if (occupied) button.classList.add("is-busy");
    }
    container.append(button);
  }

  for (let number = 1; number <= prices.standard.seats; number++) makeSeat("standard", number, standardSeats);
  for (let number = 1; number <= prices.pro.seats; number++) makeSeat("pro", number, proSeats);
  for (let number = 1; number <= prices.vip.seats; number++) makeSeat("vip", number, vipSeats, true);

  function renderSelection(button) {
    document.querySelectorAll("[data-seat-id]").forEach(seat => {
      const selected = seat === button;
      seat.classList.toggle("is-selected", selected);
      seat.setAttribute("aria-pressed", String(selected));
      const status = seat.querySelector(".seat-label, .vip-room-status");
      if (status && !seat.disabled) status.textContent = selected ? "SELECTED" : "FREE";
    });

    activeSeat = button ? {id:button.dataset.seatId, zone:button.dataset.zone, number:button.dataset.seatId.split("-")[1]} : null;
    if (!activeSeat) {
      selectedSeatLabel.textContent = "Пока не выбрано";
      selectedSeatStatus.textContent = "WAITING";
      selectedSeat.classList.remove("is-ready");
      bookingIntro.textContent = "Выбери свободное место на схеме, чтобы продолжить.";
      confirmButton.disabled = true;
      totalPrice.textContent = "— BYN";
      return;
    }

    const zone = prices[activeSeat.zone];
    selectedSeatLabel.textContent = `${zone.label} · ${activeSeat.number}`;
    selectedSeatStatus.textContent = "SELECTED";
    selectedSeat.classList.add("is-ready");
    bookingIntro.textContent = `${zone.label} · выбери длительность сессии.`;
    confirmButton.disabled = false;
    nightOption.classList.toggle("is-hidden", !zone.night);
    if (!zone.night && activeDuration === "night") activeDuration = 1;
    // Re-enable duration controls whenever a seat is selected, then keep the
    // current choice (or reset an unavailable Night package for VIP rooms).
    chooseDuration(String(activeDuration));
  }

  function chooseDuration(value) {
    activeDuration = value === "night" ? "night" : Number(value);
    document.querySelectorAll(".duration-option").forEach(option => {
      const isActive = option.dataset.duration === String(activeDuration);
      option.classList.toggle("is-active", isActive);
      option.setAttribute("aria-pressed", String(isActive));
      option.disabled = !activeSeat || (option.dataset.duration === "night" && !prices[activeSeat.zone].night);
    });
    updatePrice();
  }

  function updatePrice() {
    if (!activeSeat) {
      totalPrice.textContent = "— BYN";
      return;
    }
    const zone = prices[activeSeat.zone];
    const amount = activeDuration === "night" ? zone.night : zone.hourly * activeDuration;
    totalPrice.textContent = `${amount} BYN`;
  }

  document.querySelectorAll("#floorPlan [data-seat-id]").forEach(button => button.addEventListener("click", () => {
    if (!button.disabled) renderSelection(button);
  }));

  document.querySelectorAll(".duration-option").forEach(option => option.addEventListener("click", () => {
    if (!option.disabled) chooseDuration(option.dataset.duration);
  }));

  document.querySelectorAll("[data-zone-link]").forEach(link => link.addEventListener("click", () => {
    const zone = link.dataset.zoneLink;
    const firstFree = document.querySelector(`[data-seat-id^="${zone}-"]:not(:disabled)`);
    if (firstFree) renderSelection(firstFree);
  }));

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!activeSeat) {
      formNote.textContent = "Сначала выбери свободное место на схеме.";
      formNote.classList.add("is-error");
      return;
    }
    const name = document.querySelector("#guestName").value.trim();
    const contact = document.querySelector("#guestContact").value.trim();
    if (name.length < 2 || contact.length < 3) {
      formNote.textContent = "Заполни имя и никнейм или телефон, чтобы получить демо-билет.";
      formNote.classList.add("is-error");
      return;
    }

    const zone = prices[activeSeat.zone];
    const amount = activeDuration === "night" ? zone.night : zone.hourly * activeDuration;
    const code = `CA-${Math.floor(100000 + Math.random() * 900000)}`;
    const durationLabel = activeDuration === "night" ? "Пакет «Ночь»" : `${activeDuration} ${activeDuration === 1 ? "час" : "часа"}`;

    busySeats.add(activeSeat.id);
    saveBookings();
    const bookedButton = document.querySelector(`[data-seat-id="${activeSeat.id}"]`);
    if (bookedButton) {
      bookedButton.disabled = true;
      bookedButton.classList.remove("is-selected");
      bookedButton.classList.add("is-busy");
      bookedButton.setAttribute("aria-pressed", "false");
      bookedButton.setAttribute("aria-label", `${zone.label}, место ${activeSeat.number}, занято`);
      const seatStatus = bookedButton.querySelector(".seat-label, .vip-room-status");
      if (seatStatus) seatStatus.textContent = "ЗАНЯТО";
    }
    ticketCode.textContent = code;
    ticketDetails.textContent = `${zone.label} · место ${activeSeat.number} · ${durationLabel} · ${amount} BYN`;
    ticket.classList.remove("is-hidden");
    formNote.classList.remove("is-error");
  });

  document.querySelector("#newBooking").addEventListener("click", () => {
    ticket.classList.add("is-hidden");
    form.reset();
    formNote.textContent = "Демо: настоящая оплата не списывается.";
    formNote.classList.remove("is-error");
    chooseDuration("1");
    renderSelection(null);
  });

  chooseDuration("1");

  const revealItems = document.querySelectorAll(".zones-section, .zone-card, .booking-section, .floor-panel, .booking-panel, .club-section");
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    document.body.classList.add("has-scroll-reveal");
    revealItems.forEach(item => item.classList.add("scroll-reveal"));
    const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    }), {threshold:.12, rootMargin:"0px 0px -24px 0px"});
    revealItems.forEach(item => revealObserver.observe(item));
  }

  const gameCanvas = document.querySelector("#miniGame");
  const gameContext = gameCanvas?.getContext("2d", {alpha:true});
  if (gameContext) {
    const game = {width:480,height:240,ratio:1,ball:{x:240,y:196,vx:2.45,vy:-2.7,r:4},paddle:{x:210,y:218,width:60,height:4},bricks:[],trail:[],sparks:[],score:0};
    const gameReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gameVisible = true;
    let gameFrame = 0;
    let previousFrame = 0;

    const seedBricks = () => {
      game.bricks = [];
      const columns = 10;
      const rows = 3;
      const gap = 7;
      const margin = 13;
      const brickWidth = (game.width - margin * 2 - gap * (columns - 1)) / columns;
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) game.bricks.push({x:margin + column * (brickWidth + gap),y:25 + row * 16,width:brickWidth,height:7,color:row === 0 ? "#60A5FA" : "#38BDF8",alive:true});
      }
    };

    const resizeGame = () => {
      const rect = gameCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      game.ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      gameCanvas.width = Math.round(rect.width * game.ratio);
      gameCanvas.height = Math.round(rect.height * game.ratio);
      gameContext.setTransform(gameCanvas.width / game.width, 0, 0, gameCanvas.height / game.height, 0, 0);
      paintGame();
    };

    const addSparks = (x, y) => {
      for (let index = 0; index < 5; index++) game.sparks.push({x,y,vx:(Math.random() - .5) * 3,vy:(Math.random() - .5) * 3,life:1});
    };

    const paintGame = () => {
      gameContext.clearRect(0,0,game.width,game.height);
      gameContext.strokeStyle = "rgba(56,189,248,.07)";
      gameContext.lineWidth = .6;
      for (let x = 0; x < game.width; x += 32) { gameContext.beginPath(); gameContext.moveTo(x,0); gameContext.lineTo(x,game.height); gameContext.stroke(); }
      for (let y = 0; y < game.height; y += 24) { gameContext.beginPath(); gameContext.moveTo(0,y); gameContext.lineTo(game.width,y); gameContext.stroke(); }
      for (const brick of game.bricks) {
        if (!brick.alive) continue;
        gameContext.save();
        gameContext.shadowColor = brick.color;
        gameContext.shadowBlur = 7;
        gameContext.fillStyle = brick.color;
        gameContext.globalAlpha = .78;
        gameContext.fillRect(brick.x,brick.y,brick.width,brick.height);
        gameContext.restore();
      }
      for (let index = 0; index < game.trail.length; index++) {
        const point = game.trail[index];
        gameContext.beginPath();
        gameContext.fillStyle = `rgba(125,211,252,${(index / game.trail.length * .32).toFixed(2)})`;
        gameContext.arc(point.x,point.y,game.ball.r * index / game.trail.length,0,Math.PI * 2);
        gameContext.fill();
      }
      gameContext.save();
      gameContext.shadowColor = "#38BDF8";
      gameContext.shadowBlur = 12;
      gameContext.fillStyle = "#EAF6FF";
      gameContext.beginPath();
      gameContext.arc(game.ball.x,game.ball.y,game.ball.r,0,Math.PI * 2);
      gameContext.fill();
      gameContext.restore();
      gameContext.shadowColor = "#2563EB";
      gameContext.shadowBlur = 8;
      gameContext.fillStyle = "#38BDF8";
      gameContext.fillRect(game.paddle.x,game.paddle.y,game.paddle.width,game.paddle.height);
      gameContext.shadowBlur = 0;
      gameContext.fillStyle = "rgba(234,246,255,.8)";
      gameContext.fillRect(game.paddle.x + 5,game.paddle.y,game.paddle.width - 10,1);
      for (const spark of game.sparks) {
        gameContext.globalAlpha = Math.max(0,spark.life);
        gameContext.fillStyle = "#93DFFF";
        gameContext.fillRect(spark.x,spark.y,1.7,1.7);
      }
      gameContext.globalAlpha = 1;
    };

    const tickGame = timestamp => {
      gameFrame = 0;
      if (!gameVisible || document.hidden) return;
      if (!gameReducedMotion) {
        const delta = Math.min(2,(timestamp - (previousFrame || timestamp)) / 16.67);
        previousFrame = timestamp;
        const ball = game.ball;
        game.trail.push({x:ball.x,y:ball.y});
        if (game.trail.length > 10) game.trail.shift();
        ball.x += ball.vx * delta;
        ball.y += ball.vy * delta;
        if (ball.x < ball.r || ball.x > game.width - ball.r) ball.vx *= -1;
        if (ball.y < ball.r) ball.vy = Math.abs(ball.vy);
        game.paddle.x += (ball.x - game.paddle.width / 2 - game.paddle.x) * Math.min(.13,.075 * delta);
        game.paddle.x = Math.max(2,Math.min(game.width - game.paddle.width - 2,game.paddle.x));
        if (ball.vy > 0 && ball.y + ball.r >= game.paddle.y && ball.y - ball.r < game.paddle.y + game.paddle.height && ball.x >= game.paddle.x && ball.x <= game.paddle.x + game.paddle.width) {
          ball.vy = -Math.abs(ball.vy);
          ball.vx += ((ball.x - (game.paddle.x + game.paddle.width / 2)) / game.paddle.width) * .8;
          addSparks(ball.x,game.paddle.y);
        }
        for (const brick of game.bricks) {
          if (!brick.alive) continue;
          const closestX = Math.max(brick.x,Math.min(ball.x,brick.x + brick.width));
          const closestY = Math.max(brick.y,Math.min(ball.y,brick.y + brick.height));
          if (Math.hypot(ball.x - closestX,ball.y - closestY) > ball.r) continue;
          brick.alive = false;
          ball.vy *= -1;
          game.score += 10;
          addSparks(closestX,closestY);
          break;
        }
        game.sparks = game.sparks.filter(spark => spark.life > 0);
        for (const spark of game.sparks) { spark.x += spark.vx * delta; spark.y += spark.vy * delta; spark.life -= .035 * delta; }
        if (ball.y > game.height + 8) { ball.x = game.paddle.x + game.paddle.width / 2; ball.y = game.paddle.y - 7; ball.vx = 2.45 * (Math.random() > .5 ? 1 : -1); ball.vy = -2.7; game.trail.length = 0; }
        if (game.bricks.every(brick => !brick.alive)) seedBricks();
      }
      paintGame();
      if (!gameReducedMotion) gameFrame = requestAnimationFrame(tickGame);
    };

    const startGame = () => { if (!gameFrame && gameVisible && !document.hidden && !gameReducedMotion) gameFrame = requestAnimationFrame(tickGame); };
    seedBricks();
    resizeGame();
    if (gameReducedMotion) paintGame();
    else {
      if ("IntersectionObserver" in window) new IntersectionObserver(entries => {
        gameVisible = entries[0].isIntersecting;
        if (gameVisible) startGame();
        else { cancelAnimationFrame(gameFrame); gameFrame = 0; }
      }, {threshold:.05}).observe(gameCanvas);
      window.addEventListener("resize",resizeGame,{passive:true});
      document.addEventListener("visibilitychange",() => {
        if (document.hidden) { cancelAnimationFrame(gameFrame); gameFrame = 0; }
        else startGame();
      });
      startGame();
    }
  }
})();
