const ROOT_ATTR = "data-dsws-root";
const FLUID_ATTR = "data-dsws-fluid";
const CENTER_ATTR = "data-dsws-center";
const MESSAGE_ATTR = "data-dsws-message";
const READY_ATTR = "data-dsws-ready";

function toPx(value) {
  if (!value || value === "none") {
    return Number.POSITIVE_INFINITY;
  }
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
}

function isCentered(cs) {
  return cs.marginLeft === "auto" && cs.marginRight === "auto";
}

function isVisible(rect, cs) {
  return rect.width > 0 && rect.height > 0 && cs.display !== "none" && cs.visibility !== "hidden";
}

function scoreCandidate(element, rect, cs) {
  let score = 0;
  const maxWidth = toPx(cs.maxWidth);

  if (maxWidth >= 720 && maxWidth <= 1100) {
    score += 3;
  }

  if (rect.width >= 680 && rect.width <= 1150) {
    score += 2;
  }

  if (isCentered(cs)) {
    score += 2;
  }

  if (element.querySelector("textarea,[contenteditable='true']")) {
    score += 4;
  }

  const textLength = (element.textContent || "").trim().length;
  if (textLength > 30) {
    score += 1;
  }

  return score;
}

function collectCandidates() {
  const elements = Array.from(document.querySelectorAll("body *"));
  return elements
    .map((element) => {
      const cs = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return { element, cs, rect, score: scoreCandidate(element, rect, cs) };
    })
    .filter(({ cs, rect, score }) => {
      if (!isVisible(rect, cs) || score < 4) {
        return false;
      }

      const maxWidth = toPx(cs.maxWidth);
      const centered = isCentered(cs);
      return centered || (Number.isFinite(maxWidth) && maxWidth <= 1100);
    })
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return b.rect.width - a.rect.width;
    });
}

function isChatPage() {
  return /\/a\/chat\/s\//.test(window.location.pathname);
}

function isMessageCandidate(element, root) {
  if (!isChatPage() || !root.contains(element)) {
    return false;
  }

  if (element.hasAttribute(ROOT_ATTR) || element.hasAttribute(FLUID_ATTR)) {
    return false;
  }

  if (element.querySelector("textarea,[contenteditable='true']")) {
    return false;
  }

  const cs = getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  const maxWidth = toPx(cs.maxWidth);
  const textLength = (element.textContent || "").trim().length;

  if (!isVisible(rect, cs)) {
    return false;
  }

  if (!Number.isFinite(maxWidth) || maxWidth < 760 || maxWidth > 920) {
    return false;
  }

  if (rect.width < 700 || rect.width > 980) {
    return false;
  }

  if (textLength < 20) {
    return false;
  }

  return true;
}

function markFluidChildren(root) {
  const descendants = root.querySelectorAll("textarea,[contenteditable='true'],.ds-scroll-area");
  for (const element of descendants) {
    element.setAttribute(FLUID_ATTR, "true");
  }

  if (!isChatPage()) {
    return;
  }

  const messageCandidates = Array.from(root.querySelectorAll("div,main,section,article")).filter((element) =>
    isMessageCandidate(element, root)
  );

  for (const element of messageCandidates) {
    element.setAttribute(MESSAGE_ATTR, "true");
  }
}

function clearPreviousMarks() {
  for (const element of document.querySelectorAll(`[${ROOT_ATTR}], [${FLUID_ATTR}], [${CENTER_ATTR}], [${MESSAGE_ATTR}]`)) {
    element.removeAttribute(ROOT_ATTR);
    element.removeAttribute(FLUID_ATTR);
    element.removeAttribute(CENTER_ATTR);
    element.removeAttribute(MESSAGE_ATTR);
  }
}

function applyWidescreen() {
  clearPreviousMarks();

  const candidates = collectCandidates();
  const roots = [];

  for (const { element, cs } of candidates) {
    if (roots.some((root) => root.contains(element) || element.contains(root))) {
      continue;
    }

    roots.push(element);
    element.setAttribute(ROOT_ATTR, "true");

    if (isCentered(cs)) {
      element.setAttribute(CENTER_ATTR, "true");
    }

    markFluidChildren(element);

    if (roots.length >= 3) {
      break;
    }
  }

  document.body.setAttribute(READY_ATTR, "true");
}

let scheduled = false;

function scheduleApply() {
  if (scheduled) {
    return;
  }

  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    applyWidescreen();
  });
}

const observer = new MutationObserver(scheduleApply);
observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ["class", "style"]
});

window.addEventListener("load", scheduleApply, { once: true });
window.addEventListener("resize", scheduleApply);
scheduleApply();
