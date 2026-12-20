"use strict";

const book = document.querySelector("#book");
const reader = document.querySelector(".reader");
const invite = document.querySelector(".invitation");
const previous = document.querySelector("#prev");
const next = document.querySelector("#next");
const progress = document.querySelector("#progress");
const contents = document.querySelector("#contents");
const fullscreen = document.querySelector("#fullscreen");
const compact = matchMedia("(max-aspect-ratio: 11/10), (max-width: 720px)");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const chapters = lifebook.chapters;
const last = chapters.length + 1;
const blankPage = '<div class="page blank" aria-hidden="true"></div>';
const number = n => String(n).padStart(2, "0");
const escapeHTML = value => String(value).replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// A shared chapter link opens its spread. Missing or unknown names open the cover.
const requestedChapter = new URLSearchParams(location.search).get("chapter")?.toLowerCase().replaceAll("-", " ") ?? "";
let current = chapters.findIndex(item =>
  String(item.year).toLowerCase() === requestedChapter || item.alias === requestedChapter
) + 1;
let turn = null;

document.title = `${lifebook.name} — ${lifebook.title}`;
document.querySelector(".brand span").textContent = lifebook.name;
progress.max = last + 1;
document.querySelector(".total").textContent = number(last + 1);

function cover() {
  return `<article class="page front cover">
    <h1>portfolio.</h1>
    <img class="portrait" src="${escapeHTML(lifebook.coverPhoto)}" alt="Black-and-white portrait in a dark suit" width="853" height="1280" draggable="false">
    <div class="rule">
      <div class="credit">
        <span>${escapeHTML(lifebook.name)}</span>
        <span>${escapeHTML(lifebook.years)}</span>
        <small>${escapeHTML(lifebook.coverNote)}</small>
      </div>
    </div>
    <span class="category">${escapeHTML(lifebook.title)}</span>
  </article>`;
}

function backCover() {
  return `<article class="page back cover">
    <h2>to be<br>continued.</h2>
    <a class="profile" href="${escapeHTML(lifebook.github)}" target="_blank" rel="noopener noreferrer">
      GitHub
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>
    </a>
    <button class="restart" type="button">Back to cover <span>↺</span></button>
  </article>`;
}

function chapterImage(item, thumbnail = false) {
  if (!item.image) return "";
  const attributes = thumbnail ? 'alt="" loading="lazy"' : `alt="${escapeHTML(item.alt)}" draggable="false"`;
  return `<img src="${escapeHTML(item.image)}"${item.collage ? ' class="collage"' : ""} ${attributes}>`;
}

function page(index, side) {
  if (index === 0) return side === "right" ? cover() : "";
  if (index === last) return side === "left" || compact.matches ? backCover() : "";

  const item = chapters[index - 1];
  const image = chapterImage(item);
  if (side === "right" && !compact.matches) {
    if (!image) return blankPage;
    return `<figure class="page photograph">${image}</figure>`;
  }

  const header = item.header ?? `Chapter ${number(index)}`;
  return `<article class="page chapter">
    <div class="chapter-head"><span>${escapeHTML(header)}</span><span>${escapeHTML(lifebook.title)}</span></div>
    <h2 class="${String(item.year).length > 9 ? "long-label" : ""}">${escapeHTML(item.year)}<span>.</span></h2>
    ${compact.matches ? image : ""}
    <div class="story">
      <h3>${escapeHTML(item.title)}</h3>
      <p>${escapeHTML(item.text)}</p>
    </div>
    <nav class="years" aria-label="Chapters">${chapters.map((chapter, i) =>
      `<button type="button" data-page="${i + 1}" ${i + 1 === index ? 'aria-current="page"' : ""}>${escapeHTML(chapter.year)}</button>`).join("")}
    </nav>
  </article>`;
}

// The desk holds the stationary pages. Only the sheet above them rotates.
function stationary(index, side) {
  if (compact.matches && side === "left") return "";
  const content = page(index, side);
  if (!content) return "";
  const ribbon = side === "right" || index === last ? '<div class="ribbon"></div>' : "";
  return `<div class="stack ${side}">${ribbon}${content}</div>`;
}

function placement(index) {
  if (compact.matches || index === 0) return "translateX(-25%)";
  return index === last ? "translateX(25%)" : "translateX(0%)";
}

function render() {
  book.innerHTML = stationary(current, "left") + stationary(current, "right");
  book.style.transform = placement(current);
  book.classList.remove("turning");

  // Warm the browser cache for the photos on either side of this spread.
  for (const nearby of [chapters[current - 2], chapters[current]]) {
    if (nearby?.image) {
      const image = new Image();
      image.fetchPriority = "low";
      image.src = nearby.image;
    }
  }
}

function pageName(index) {
  if (index === 0) return "Cover";
  if (index === last) return "Back cover";
  const item = chapters[index - 1];
  return `${item.year} · ${item.title}`;
}

function updateControls() {
  reader.dataset.view = current === 0 ? "front" : current === last ? "back" : "open";
  previous.disabled = current === 0;
  next.disabled = current === last;
  invite.hidden = current !== 0;
  document.querySelector(".current").textContent = number(current + 1);
  progress.value = current + 1;
  progress.style.setProperty("--filled", `${100 * (current + 1) / (last + 1)}%`);
  const status = `Page ${current + 1} of ${last + 1}, ${pageName(current)}`;
  progress.setAttribute("aria-valuetext", status);
  document.querySelector('[role="status"]').textContent = status;
  contents.querySelector("[aria-current]")?.removeAttribute("aria-current");
  contents.querySelectorAll(".thumbnail")[current].setAttribute("aria-current", "page");
}

function finishTurn() {
  if (turn) {
    turn.onfinish = null;
    turn.cancel();
    turn = null;
  }
  book.getAnimations().forEach(animation => animation.cancel());
  render();
}

function goTo(index, animate = true) {
  if (index < 0 || index > last || index === current) return;
  if (turn) finishTurn();
  const from = current;
  current = index;
  updateControls();

  if (!animate || reduceMotion.matches || !book.animate) {
    render();
    return;
  }

  const forward = current > from;
  const mobile = compact.matches;
  const side = forward || mobile ? "right" : "left";
  const recto = page(mobile && !forward ? current : from, side);
  const verso = mobile ? "" : page(current, forward ? "left" : "right");
  book.innerHTML = stationary(forward ? from : current, "left")
    + stationary(forward ? current : from, "right")
    + `<div class="leaf ${side}" inert>
      <div class="face">${recto}</div>
      ${verso ? `<div class="face reverse">${verso}</div>` : ""}
    </div>`;
  book.classList.add("turning");
  const timing = {
    duration: mobile ? 480 : 780,
    easing: "cubic-bezier(.33, .01, .2, 1)",
    fill: "both",
  };
  const angle = mobile ? -94 : forward ? -180 : 180;
  const frames = [{ transform: "rotateY(0deg)" }, { transform: `rotateY(${angle}deg)` }];
  if (mobile && !forward) frames.reverse();
  if (placement(from) !== placement(current)) {
    book.animate([{ transform: placement(from) }, { transform: placement(current) }], timing);
  }
  turn = book.querySelector(".leaf").animate(frames, timing);
  turn.onfinish = finishTurn;
}

function makeIndex() {
  const list = document.querySelector(".thumbnails");
  for (let i = 0; i <= last; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "thumbnail";
    button.setAttribute("aria-label", pageName(i));
    const item = chapters[i - 1];
    button.innerHTML = `<div class="mini">${item
      ? chapterImage(item, true) || blankPage
      : (i === 0 ? cover() : '<div class="mini-back">to be<br>continued.</div>')}
      </div><span>${item ? escapeHTML(item.year) : pageName(i)}</span>`;
    button.addEventListener("click", () => {
      contents.close();
      goTo(i);
    });
    list.append(button);
  }
}

makeIndex();
render();
updateControls();
compact.addEventListener("change", finishTurn);
previous.addEventListener("click", () => goTo(current - 1));
next.addEventListener("click", () => goTo(current + 1));
invite.addEventListener("click", () => goTo(1));
document.querySelector(".brand").addEventListener("click", () => goTo(0));
progress.addEventListener("input", () => goTo(Number(progress.value) - 1, false));
document.querySelector("#index").addEventListener("click", () => contents.showModal());
document.querySelector("#close").addEventListener("click", () => contents.close());
contents.addEventListener("click", event => {
  if (event.target === contents) contents.close();
});

document.addEventListener("keydown", event => {
  if (contents.open || event.target === progress || event.altKey || event.ctrlKey || event.metaKey) return;
  const destination = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: last };
  if (Object.hasOwn(destination, event.key)) {
    event.preventDefault();
    goTo(destination[event.key]);
  }
});

let gesture;
book.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || event.target.closest("a,button")) return;
  gesture = { x: event.clientX, y: event.clientY, id: event.pointerId };
  book.setPointerCapture(event.pointerId);
});
book.addEventListener("pointercancel", () => { gesture = null; });
book.addEventListener("pointerup", event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = null;
  if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) {
    goTo(current + (dx < 0 ? 1 : -1));
  } else if (Math.hypot(dx, dy) < 12 && !turn) {
    const left = event.clientX < window.innerWidth / 2;
    const goBack = current === last || (current > 0 && left);
    goTo(current + (goBack ? -1 : 1));
  }
});
book.addEventListener("click", event => {
  if (event.target.closest(".restart")) goTo(0);
  const year = event.target.closest("[data-page]");
  if (year) goTo(Number(year.dataset.page));
});

if (document.fullscreenEnabled) {
  fullscreen.hidden = false;
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      document.querySelector('[role="status"]').textContent = "Fullscreen is unavailable in this browser.";
    }
  });
  document.addEventListener("fullscreenchange", () => {
    const active = !!document.fullscreenElement;
    fullscreen.classList.toggle("active", active);
    fullscreen.title = active ? "Exit fullscreen" : "Enter fullscreen";
    fullscreen.setAttribute("aria-label", fullscreen.title);
  });
}
