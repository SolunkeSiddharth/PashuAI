// webapp/static/js/results.js
import { breeds } from "./api.js";
import { language, percent, t } from "./i18n.js";

let chart = null;
let renderedResult = null;
let renderedLanguage = null;
let counterFrame = 0;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const explanation = {
  en: "The percentages show how the model distributes probability across five supported breeds. They cannot establish genetic ancestry, breed purity or crossbreeding. An unsupported breed can receive a high score. Accuracy with multiple photographs has not been independently verified.",
  hi: "प्रतिशत बताते हैं कि मॉडल पाँच समर्थित नस्लों में प्रायिकता कैसे बाँटता है। इनसे आनुवंशिक वंश, नस्ल की शुद्धता या संकरण तय नहीं होता। किसी असमर्थित नस्ल को भी उच्च स्कोर मिल सकता है। कई तस्वीरों से मिलने वाले परिणामों की सटीकता की स्वतंत्र पुष्टि नहीं हुई है।",
  mr: "या टक्केवाऱ्या पाच समर्थित जातींसाठी मॉडेलने दिलेल्या संभाव्यता दाखवतात. त्यावरून आनुवंशिक वंश, जातीची शुद्धता किंवा संकर ठरत नाही. असमर्थित जातीलाही जास्त गुण मिळू शकतात. अनेक फोटोंवर मिळणाऱ्या निकालांची अचूकता स्वतंत्रपणे पडताळलेली नाही.",
};

function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function scoreList(probabilities) {
  const list = element("ul", "scorelist");

  breeds.forEach((breed, index) => {
    const item = element("li");
    item.append(
      document.createTextNode(t(breed)),
      element("strong", "", percent(probabilities[index])),
    );
    list.append(item);
  });

  return list;
}

function animateConfidence(node, confidence) {
  const start = performance.now();
  const duration = 420;

  function update(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - (1 - progress) ** 3;
    node.textContent = percent(confidence * eased);

    if (progress < 1 && !reducedMotion.matches) {
      counterFrame = requestAnimationFrame(update);
    } else {
      node.textContent = percent(confidence);
      counterFrame = 0;
    }
  }

  counterFrame = requestAnimationFrame(update);
}

function drawChart(canvas, combined, animate) {
  chart = new window.Chart(canvas, {
    type: "bar",
    data: {
      labels: breeds.map(breed => t(breed)),
      datasets: [{
        data: combined.probabilities.map(p => p * 100),
        backgroundColor: breeds.map(breed =>
          breed === combined.breed ? "#245b43" : "#8ba188"
        ),
        borderRadius: 5,
      }],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: animate ? { duration: 420, easing: "easeOutCubic" } : false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => percent(combined.probabilities[ctx.dataIndex]),
          },
        },
      },
      scales: {
        x: { min: 0, max: 100, ticks: { callback: value => `${value}%` } },
        y: { grid: { display: false } },
      },
    },
  });
}

function clearResults(root) {
  cancelAnimationFrame(counterFrame);
  counterFrame = 0;
  chart?.destroy();
  chart = null;
  root.getAnimations().forEach(animation => animation.cancel());
  root.replaceChildren();
  root.hidden = true;
  renderedResult = null;
  renderedLanguage = null;
}

export function displayResults(root, result, photos, edit, reset) {
  // During the staged integration, app.js may still return a legacy mock array.
  // Only render a real API response in this panel.
  if (!result || Array.isArray(result)) {
    clearResults(root);
    return;
  }

  const sameResult = result === renderedResult;
  if (sameResult && language === renderedLanguage) return;

  const openDetails = sameResult
    ? new Set(
        [...root.querySelectorAll("details[open][data-detail]")]
          .map(node => node.dataset.detail),
      )
    : new Set();

  clearResults(root);
  const animate = !sameResult && !reducedMotion.matches;
  const { combined, individual, agreement, warnings } = result;

  const heading = element("h2");
  const breedName = element("span", "", t(combined.breed));
  const confidence = element("span", "", percent(combined.confidence));

  // Screen readers get the final confidence immediately, without counter updates.
  heading.setAttribute(
    "aria-label",
    `${t("likely")}: ${t(combined.breed)}, ${percent(combined.confidence)}`,
  );
  confidence.setAttribute("aria-hidden", "true");
  heading.append(breedName, document.createTextNode(" · "), confidence);

  root.append(heading, element("p", "", t("likely")));

  if (agreement.applicable) {
    root.append(element("p", "", t("agreement", {
      agree: agreement.matching_combined,
      n: result.unique_count,
      breed: t(combined.breed),
    })));
  }

  // Use the backend's per-photo uncertainty decisions and agreement warnings.
  for (const warning of warnings) {
    if (warning.code === "low_single_image_confidence") {
      for (const index of warning.input_indices) {
        root.append(element("p", "notice", t("low", { n: index })));
      }
    } else if (warning.code === "inconsistent_photo_predictions") {
      root.append(element("p", "notice", t("disagree")));
    }
  }

  const chartBox = element("div", "chart");
  const canvas = element("canvas");
  canvas.setAttribute("aria-hidden", "true");
  chartBox.append(canvas);

  root.append(
    element("h3", "", t("distribution")),
    chartBox,
    scoreList(combined.probabilities),
    element("h3", "", t("individual")),
  );

  for (const prediction of individual) {
    const index = prediction.input_index;
    const photo = photos[index - 1];
    const detail = element("details", "individual");
    detail.dataset.detail = `photo-${index}`;
    detail.open = openDetails.has(detail.dataset.detail);

    const summary = element("summary");
    if (photo?.url) {
      const thumbnail = element("img");
      thumbnail.src = photo.url;
      thumbnail.alt = "";
      summary.append(thumbnail);
    }

    summary.append(document.createTextNode(
      `${t("photo", { n: index })} · ${t(prediction.breed)} · ${percent(prediction.confidence)}`,
    ));
    detail.append(summary, scoreList(prediction.probabilities));
    root.append(detail);
  }

  const meaning = element("details", "tips");
  meaning.dataset.detail = "meaning";
  meaning.open = openDetails.has("meaning");
  meaning.append(
    element("summary", "", t("meaning")),
    element("p", "", explanation[language]),
  );

  const actions = element("div", "result-actions");
  const editButton = element("button", "secondary", t("edit"));
  const resetButton = element("button", "primary", t("reset"));
  editButton.type = resetButton.type = "button";
  editButton.onclick = edit;
  resetButton.onclick = reset;
  actions.append(editButton, resetButton);

  root.append(meaning, actions);
  root.hidden = false;
  drawChart(canvas, combined, animate);

  if (animate) {
    root.animate(
      [
        { opacity: 0.65, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 240, easing: "ease-out" },
    );
    breedName.animate(
      [{ color: "#447853" }, { color: "#213329" }],
      { duration: 600, easing: "ease-out" },
    );
    animateConfidence(confidence, combined.confidence);
  }

  renderedResult = result;
  renderedLanguage = language;
}