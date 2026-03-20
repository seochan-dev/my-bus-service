const busTimetable = {
  "75": {
    weekday: [
      "5:25", "6:01", "6:37", "7:13", "7:49", "8:25", "9:01",
      "9:37", "10:13", "10:49", "11:25", "12:01", "12:37",
      "13:40", "14:16", "14:52", "15:28", "16:04", "16:40",
      "17:16", "17:52", "18:28", "19:04", "19:49", "20:19",
      "20:55", "22:20"
    ],
    weekend: [
      "5:25", "6:10", "6:55", "7:40", "8:24", "9:10", "9:55",
      "10:40", "11:25", "12:10", "12:55", "14:03", "14:48",
      "15:33", "16:18", "17:03", "17:48", "18:33", "19:18",
      "20:11", "20:49", "22:20"
    ],
  },
  "262": {
    weekday: [
      "5:36", "6:33", "7:29", "8:26", "9:23", "10:19", "11:16",
      "12:13", "13:09", "14:44", "15:41", "16:38", "17:35",
      "18:32", "19:29", "20:26", "21:23", "22:20"
    ],
    weekend: [
      "5:36", "6:33", "7:29", "8:26", "9:23", "10:19", "11:16",
      "12:13", "13:09", "14:44", "15:41", "16:38", "17:35",
      "18:32", "19:29", "20:26", "21:23", "22:20"
    ],
  },
};

let referenceMinutes = null; // null = live mode; otherwise use this minutes-of-day
let liveIntervalId = null;

document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("bus-list");
  if (!container) return;

  Object.keys(busTimetable).forEach((busNumber) => {
    const section = document.createElement("section");

    const title = document.createElement("h2");
    title.textContent = busNumber;
    section.appendChild(title);

    const weekdayList = document.createElement("ul");
    busTimetable[busNumber].weekday.forEach((time) => {
      const li = document.createElement("li");
      const t = document.createElement("span");
      t.className = "time";
      t.textContent = time;
      const eta = document.createElement("span");
      eta.className = "eta";
      li.appendChild(t);
      li.appendChild(eta);
      weekdayList.appendChild(li);
    });
    section.appendChild(weekdayList);

    container.appendChild(section);
  });

  updateTimesAndRecommendation();
  liveIntervalId = setInterval(updateTimesAndRecommendation, 60 * 1000);

  const applyBtn = document.getElementById("apply-time");
  const resetBtn = document.getElementById("reset-time");
  const timeInput = document.getElementById("time-input");
  if (applyBtn && resetBtn && timeInput) {
    applyBtn.addEventListener("click", () => {
      const value = timeInput.value; // format HH:MM
      if (!value) return;
      referenceMinutes = parseTimeToMinutes(value);
      if (liveIntervalId) {
        clearInterval(liveIntervalId);
        liveIntervalId = null;
      }
      updateTimesAndRecommendation();
    });

    resetBtn.addEventListener("click", () => {
      referenceMinutes = null;
      if (!liveIntervalId) {
        liveIntervalId = setInterval(updateTimesAndRecommendation, 60 * 1000);
      }
      updateTimesAndRecommendation();
    });
  }
});

function parseTimeToMinutes(time) {
  const [hh, mm] = time.split(":").map(Number);
  return hh * 60 + mm;
}

function displayBusTimes() {
  const now = new Date();
  const nowMinutesLive = now.getHours() * 60 + now.getMinutes();
  const baseMinutes = referenceMinutes ?? nowMinutesLive;

  const container = document.getElementById("bus-list");
  if (!container) return;

  const sections = container.querySelectorAll("section");
  sections.forEach((section) => {
    const title = section.querySelector("h2");
    const list = section.querySelector("ul");
    if (!title || !list) return;

    // Clear previous highlight, if any
    list.querySelectorAll("li").forEach((li) => {
      li.classList.remove("next-bus");
      const etaSpan = li.querySelector(".eta");
      if (etaSpan) etaSpan.textContent = "";
    });

    const busNumber = title.textContent.trim();
    const times = (busTimetable[busNumber] && busTimetable[busNumber].weekday) || [];

    const { nextIndex, minutesLeft } = findNextIndexAndMinutes(times, baseMinutes);
    if (nextIndex !== -1) {
      const targetLi = list.querySelectorAll("li")[nextIndex];
      if (targetLi) {
        targetLi.classList.add("next-bus");
        const etaSpan = targetLi.querySelector(".eta");
        if (etaSpan) etaSpan.textContent = `${minutesLeft}분 후`;
      }
    }
  });
}

function findNextIndexAndMinutes(times, nowMinutes) {
  if (!times || times.length === 0) return { nextIndex: -1, minutesLeft: Infinity };
  // 1) Pick the first time strictly after now (today)
  for (let i = 0; i < times.length; i += 1) {
    const t = parseTimeToMinutes(times[i]);
    if (t > nowMinutes) {
      return { nextIndex: i, minutesLeft: t - nowMinutes };
    }
  }
  // 2) Otherwise wrap to tomorrow's first bus
  const first = parseTimeToMinutes(times[0]);
  const diffToTomorrowFirst = 24 * 60 - nowMinutes + first;
  return { nextIndex: 0, minutesLeft: diffToTomorrowFirst };
}

function updateTimesAndRecommendation() {
  const now = new Date();
  const nowMinutesLive = now.getHours() * 60 + now.getMinutes();
  const baseMinutes = referenceMinutes ?? nowMinutesLive;

  const currentTimeEl = document.getElementById("current-time");
  if (currentTimeEl) {
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    currentTimeEl.textContent = `${hh}:${mm}`;
  }

  const viewModeEl = document.getElementById("view-mode");
  if (viewModeEl) {
    if (referenceMinutes == null) {
      viewModeEl.textContent = "";
    } else {
      viewModeEl.textContent = `📅 ${formatKoreanTime(referenceMinutes, true)} 기준으로 보는 중`;
    }
  }

  displayBusTimes();

  let bestRoute = null;
  let bestMinutes = Infinity;
  Object.keys(busTimetable).forEach((route) => {
    const times = (busTimetable[route] && busTimetable[route].weekday) || [];
    const { minutesLeft } = findNextIndexAndMinutes(times, baseMinutes);
    if (minutesLeft < bestMinutes) {
      bestMinutes = minutesLeft;
      bestRoute = route;
    }
  });

  const rec = document.getElementById("recommendation");
  if (rec && bestRoute) {
    if (referenceMinutes == null) {
      rec.innerHTML = `<span class="label">추천</span><span class="route">${bestRoute}번 버스</span><span class="eta-badge">${bestMinutes}분 후</span>`;
    } else {
      // Compute the actual next bus time string for the bestRoute
      const times = (busTimetable[bestRoute] && busTimetable[bestRoute].weekday) || [];
      const nextTime = getNextTimeString(times, baseMinutes);
      rec.textContent = `${formatKoreanTime(referenceMinutes, false)} 기준 추천: ${bestRoute}번 버스 (${formatBusTime(nextTime)})`;
    }
  }
}

function getNextTimeString(times, baseMinutes) {
  for (let i = 0; i < times.length; i += 1) {
    const t = parseTimeToMinutes(times[i]);
    if (t > baseMinutes) return times[i];
  }
  return times[0];
}

function formatKoreanTime(minutesOfDay, withMinutes) {
  const h24 = Math.floor(minutesOfDay / 60);
  const m = minutesOfDay % 60;
  const period = h24 < 12 ? "오전" : "오후";
  const h12 = ((h24 + 11) % 12) + 1;
  const mm = String(m).padStart(2, "0");
  return withMinutes ? `${period} ${h12}:${mm}` : `${period} ${h12}시`;
}

function formatBusTime(hhmm) {
  const [hh, mm] = hhmm.split(":").map(Number);
  return `${hh}시 ${String(mm).padStart(2, "0")}분`;
}


