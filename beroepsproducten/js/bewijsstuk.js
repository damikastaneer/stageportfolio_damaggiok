const evidenceRoot = document.getElementById("evidence-root");
const breadcrumbEvidence = document.getElementById("breadcrumb-evidence");
const backToTask = document.getElementById("back-to-task");

const params = new URLSearchParams(window.location.search);
const evidenceId = params.get("id");

async function loadEvidence() {
  try {
    if (!evidenceId) {
      showError("Er is geen bewijsstuk geselecteerd.");
      return;
    }

    const [prs, issues, documents, reviews, tasks] = await Promise.all([
      fetch("data/prs.json").then(checkResponse),
      fetch("data/issues.json").then(checkResponse),
      fetch("data/documenten.json").then(checkResponse),
      fetch("data/reviews.json").then(checkResponse),
      fetch("data/beroepstaken.json").then(checkResponse),
    ]);

    const allEvidence = [
      ...prs.map((item) => normalizeEvidence(item, "pr")),
      ...issues.map((item) => normalizeEvidence(item, "issue")),
      ...documents.map((item) => normalizeEvidence(item, "document")),
      ...reviews.map((item) => normalizeEvidence(item, "review")),
    ];

    const evidence = allEvidence.find((item) => item.id === evidenceId);

    if (!evidence) {
      showError("Dit bewijsstuk kon niet worden gevonden.");
      return;
    }

    renderEvidence(evidence, tasks);
  } catch (error) {
    console.error("Fout bij laden van bewijsstuk:", error);

    showError(
      "De gegevens konden niet worden geladen. Controleer of je de website via VS Code Live Server opent.",
    );
  }
}

async function checkResponse(response) {
  if (!response.ok) {
    throw new Error(`HTTP-fout: ${response.status}`);
  }

  return response.json();
}

// ==========================================
// BEWIJSSTUK NORMALISEREN
// ==========================================

function normalizeEvidence(item, type) {
  const phaseValue = item.fase ?? item.phase;

  const phase = phaseValue
    ? String(phaseValue).replace("Fase ", "").trim()
    : "";

  const screenshots = Array.isArray(item.screenshots)
    ? item.screenshots.map((screenshot, index) => {
        if (typeof screenshot === "string") {
          return {
            bestand: screenshot,
            onderschrift: `Screenshot ${index + 1}`,
          };
        }

        return screenshot;
      })
    : [];

  return {
    ...item,
    type,
    phase,
    tasks: item.beroepstaken ?? item.tasks ?? [],
    number: item.nummer ?? item.number ?? "",
    title: item.titel ?? item.title ?? "Naamloos bewijsstuk",
    description: item.beschrijving ?? item.description ?? "",
    contribution: item.bijdrage ?? item.contribution ?? "",
    reflection: item.reflectie ?? item.reflection ?? "",
    url: item.gitea_url ?? item.url ?? "",
    file: item.bestand ?? "",
    screenshots,
    issues: item.gekoppelde_issues ?? item.issues ?? [],
    changeTypes: item.wijzigingstype ?? [],
    applicationParts: item.onderdelen ?? [],
    addedImproved: item.toegevoegd_verbeterd ?? "",
    migrations: item.migrations ?? "",
    automatedTests: item.automated_tests ?? [],
    preconditions: item.preconditions ?? [],
    testScenarios: (() => {
      const scenarios = item.testscenario_s ?? item.testscenarios ?? [];

      if (
        scenarios.length > 0 &&
        scenarios.every((scenario) => typeof scenario === "string")
      ) {
        return [
          {
            titel: "Handmatige test",
            stappen: scenarios,
          },
        ];
      }

      return scenarios;
    })(),
    expectedResults: item.verwachte_resultaten ?? [],
    acceptanceCriteria: item.acceptatiecriteria ?? [],
    browsers: item.browsers ?? [],
    technicalChoices: item.technische_keuzes ?? "",
    additionalInformation: item.extra_informatie ?? "",
  };
}

// ==========================================
// HOOFDPAGINA
// ==========================================

function renderEvidence(item, tasks) {
  document.title = `DTime | ${item.title}`;
  breadcrumbEvidence.textContent = item.title;

  const firstTask = item.tasks[0];

  if (firstTask) {
    backToTask.href = `beroepstaak.html?id=${encodeURIComponent(firstTask)}`;
    backToTask.textContent = `← Terug naar beroepstaak ${firstTask}`;
  } else {
    backToTask.href = "index.html#bewijsstukken";
    backToTask.textContent = "← Terug naar bewijsstukken";
  }

  evidenceRoot.innerHTML = "";

  // Introductie bovenaan
  evidenceRoot.appendChild(createIntroduction(item));

  // Twee kolommen
  const layout = document.createElement("div");
  layout.className = "evidence-layout";

  const main = document.createElement("div");
  main.className = "evidence-main";

  const sidebar = document.createElement("aside");
  sidebar.className = "evidence-sidebar";

  // Linkerkolom: belangrijkste informatie
  main.appendChild(createWorkSection(item));
  main.appendChild(createTechnicalChoicesSection(item));
  main.appendChild(createAcceptanceSection(item));
  main.appendChild(createReflectionSection(item));
  main.appendChild(createTestingSection(item));

  // Rechterkolom: aanvullende informatie
  sidebar.appendChild(createAdditionalInformation(item, tasks));

  layout.append(main, sidebar);
  evidenceRoot.appendChild(layout);

  // Externe link vóór de screenshots
  if (item.url || (item.type === "document" && item.file)) {
    evidenceRoot.appendChild(createExternalLink(item));
  }

  // Screenshots altijd als laatste
  evidenceRoot.appendChild(createScreenshotSection(item.screenshots));
}

// ==========================================
// INTRODUCTIE
// ==========================================

function createIntroduction(item) {
  const section = document.createElement("section");
  section.className = "evidence-introduction";

  const typeLabels = {
    pr: "PULL REQUEST",
    issue: "ISSUE",
    document: "DOCUMENT",
    review: "CODE REVIEW",
  };

  const eyebrow = document.createElement("div");
  eyebrow.className = "evidence-eyebrow";
  eyebrow.textContent =
    `${typeLabels[item.type] || item.type.toUpperCase()} · ` +
    (item.number ? `#${item.number}` : item.id);

  const title = document.createElement("h2");
  title.textContent = item.title;

  const description = document.createElement("p");
  description.textContent = `Bewijsstuk uit fase ${item.phase || "onbekend"} van mijn stage bij Inpaqt B.V.`;

  const badges = document.createElement("div");
  badges.className = "evidence-header-badges";

  badges.appendChild(
    createBadge(
      item.type === "pr"
        ? "Pull Request"
        : item.type === "issue"
          ? "Issue"
          : "Document",
      "blue",
    ),
  );

  if (item.phase) {
    badges.appendChild(createBadge(`Fase ${item.phase}`, "purple"));
  }

  section.append(eyebrow, title, description, badges);

  return section;
}

// ==========================================
// OPVOUWBARE SECTIES
// ==========================================

function createDisclosure(title, subtitle, className, content, open = true) {
  const details = document.createElement("details");
  details.className = `evidence-disclosure ${className || ""}`;
  details.open = open;

  const summary = document.createElement("summary");

  const heading = document.createElement("div");
  heading.className = "disclosure-heading";

  const titleElement = document.createElement("h3");
  titleElement.textContent = title;

  heading.appendChild(titleElement);

  if (subtitle) {
    const description = document.createElement("span");
    description.className = "disclosure-subtitle";
    description.textContent = subtitle;
    heading.appendChild(description);
  }

  const icon = document.createElement("span");
  icon.className = "disclosure-icon";
  icon.textContent = "⌄";

  summary.append(heading, icon);

  const body = document.createElement("div");
  body.className = "disclosure-content";

  if (content) {
    body.appendChild(content);
  }

  details.append(summary, body);

  return details;
}

function createContentBlock(label, content) {
  if (!content) return null;

  const block = document.createElement("div");
  block.className = "evidence-content-block";

  if (label) {
    const heading = document.createElement("h4");
    heading.textContent = label;
    block.appendChild(heading);
  }

  const paragraph = document.createElement("p");
  paragraph.textContent = content;

  block.appendChild(paragraph);

  return block;
}

// ==========================================
// WAT HEB IK GEDAAN?
// ==========================================

function createWorkSection(item) {
  const content = document.createElement("div");
  content.className = "evidence-section-inner";

  const description = createContentBlock("Omschrijving", item.description);

  const contribution = createContentBlock(
    "Mijn persoonlijke bijdrage",
    item.contribution,
  );

  const improvements = createContentBlock(
    "Toegevoegd en verbeterd",
    item.addedImproved,
  );

  [description, contribution, improvements]
    .filter(Boolean)
    .forEach((block) => content.appendChild(block));

  if (!content.children.length) return document.createElement("div");

  return createDisclosure(
    "Wat heb ik gedaan?",
    "Mijn werkzaamheden en gerealiseerde functionaliteit",
    "disclosure-work",
    content,
  );
}

// ==========================================
// TECHNISCHE KEUZES
// ==========================================

function createTechnicalChoicesSection(item) {
  if (!item.technicalChoices && !item.migrations) {
    return document.createElement("div");
  }

  const content = document.createElement("div");
  content.className = "evidence-section-inner";

  const choices = createContentBlock(
    "Technische keuzes en alternatieven",
    item.technicalChoices,
  );

  const migrations = createContentBlock("Database migraties", item.migrations);

  [choices, migrations]
    .filter(Boolean)
    .forEach((block) => content.appendChild(block));

  return createDisclosure(
    "Technische keuzes",
    "Architectuur, onderbouwing en gemaakte afwegingen",
    "disclosure-technical",
    content,
  );
}

// ==========================================
// ACCEPTATIECRITERIA
// ==========================================

function createAcceptanceSection(item) {
  if (
    !Array.isArray(item.acceptanceCriteria) ||
    item.acceptanceCriteria.length === 0
  ) {
    return document.createElement("div");
  }

  const content = document.createElement("div");
  content.className = "evidence-section-inner";

  const completedCount = item.acceptanceCriteria.length;

  const total = item.acceptanceCriteria.length;
  const percentage = Math.round((completedCount / total) * 100);

  const progress = document.createElement("div");
  progress.className = "acceptance-progress";

  const progressHeader = document.createElement("div");
  progressHeader.className = "acceptance-progress-header";

  const progressText = document.createElement("span");
  progressText.textContent = `${completedCount} van ${total} voltooid`;

  const progressPercentage = document.createElement("strong");
  progressPercentage.textContent = `${percentage}%`;

  progressHeader.append(progressText, progressPercentage);

  const progressTrack = document.createElement("div");
  progressTrack.className = "acceptance-progress-track";

  const progressBar = document.createElement("div");
  progressBar.className = "acceptance-progress-bar";
  progressBar.style.width = `${percentage}%`;

  progressTrack.appendChild(progressBar);
  progress.append(progressHeader, progressTrack);

  const list = document.createElement("ul");
  list.className = "acceptance-list";

  item.acceptanceCriteria.forEach((criterion) => {
    const completed = true;

    const text =
      typeof criterion === "string"
        ? criterion
        : criterion.tekst || criterion.titel || "";

    const listItem = document.createElement("li");
    listItem.className = completed
      ? "acceptance-item completed"
      : "acceptance-item pending";

    const icon = document.createElement("span");
    icon.className = "acceptance-icon";
    icon.textContent = completed ? "✓" : "○";

    const description = document.createElement("span");
    description.textContent = text;

    const status = document.createElement("span");
    status.className = "acceptance-status";
    status.textContent = completed ? "Voltooid" : "Open";

    listItem.append(icon, description, status);
    list.appendChild(listItem);
  });

  content.append(progress, list);

  return createDisclosure(
    "Acceptatiecriteria",
    "De voorwaarden waaraan de functionaliteit moet voldoen",
    "disclosure-acceptance",
    content,
  );
}

// ==========================================
// REFLECTIE
// ==========================================

function createReflectionSection(item) {
  if (!item.reflection) return document.createElement("div");

  const content = createContentBlock("Wat heb ik geleerd?", item.reflection);

  return createDisclosure(
    "Reflectie",
    "Mijn leerervaring en persoonlijke ontwikkeling",
    "disclosure-reflection",
    content,
  );
}

// ==========================================
// TESTEN
// ==========================================

function createTestingSection(item) {
  const hasTesting =
    item.testScenarios.length ||
    item.preconditions.length ||
    item.automatedTests.length ||
    item.expectedResults.length ||
    item.browsers.length;

  if (!hasTesting) return document.createElement("div");

  const content = document.createElement("div");
  content.className = "evidence-section-inner";

  appendListBlock(content, "Randvoorwaarden", item.preconditions);
  appendListBlock(content, "Geautomatiseerde tests", item.automatedTests);

  if (item.testScenarios.length) {
    const scenarios = document.createElement("div");
    scenarios.className = "test-scenarios";

    item.testScenarios.forEach((scenario, index) => {
      const article = document.createElement("article");
      article.className = "test-scenario";

      const title = document.createElement("h4");
      title.textContent = scenario.titel || `Testscenario ${index + 1}`;

      article.appendChild(title);

      if (Array.isArray(scenario.stappen)) {
        const steps = document.createElement("ol");

        scenario.stappen.forEach((step) => {
          const li = document.createElement("li");
          li.textContent = step;
          steps.appendChild(li);
        });

        article.appendChild(steps);
      }

      if (scenario.verwacht_resultaat) {
        const result = document.createElement("p");
        result.className = "expected-result";

        const label = document.createElement("strong");
        label.textContent = "Verwacht resultaat: ";

        result.append(label, scenario.verwacht_resultaat);
        article.appendChild(result);
      }

      scenarios.appendChild(article);
    });

    const scenarioBlock = document.createElement("div");
    scenarioBlock.className = "evidence-content-block";

    const heading = document.createElement("h4");
    heading.textContent = "Testscenario's";

    scenarioBlock.append(heading, scenarios);
    content.appendChild(scenarioBlock);
  }

  appendListBlock(content, "Verwachte resultaten", item.expectedResults);
  appendListBlock(content, "Geteste browsers", item.browsers);

  return createDisclosure(
    "Testen en evalueren",
    "Testvoorwaarden, scenario's en verwachte resultaten",
    "disclosure-testing",
    content,
    false,
  );
}

// ==========================================
// LIJSTEN
// ==========================================

function appendListBlock(parent, title, items) {
  if (!Array.isArray(items) || items.length === 0) return;

  const block = document.createElement("div");
  block.className = "evidence-content-block";

  const heading = document.createElement("h4");
  heading.textContent = title;

  const list = document.createElement("ul");
  list.className = "evidence-list";

  items.forEach((item) => {
    const li = document.createElement("li");

    if (typeof item === "string") {
      li.textContent = item;
    } else if (item && typeof item === "object") {
      li.textContent =
        item.tekst ?? item.titel ?? item.naam ?? JSON.stringify(item);
    }

    list.appendChild(li);
  });

  block.append(heading, list);
  parent.appendChild(block);
}

// ==========================================
// RECHTERKOLOM
// ==========================================

function createAdditionalInformation(item, tasks) {
  const card = document.createElement("div");
  card.className = "evidence-info-card";

  const heading = document.createElement("h3");
  heading.textContent = "Aanvullende informatie";

  card.appendChild(heading);

  appendInfoGroup(card, "Type", [
    item.type === "pr"
      ? "Pull Request"
      : item.type === "issue"
        ? "Issue"
        : "Document",
  ]);

  if (item.number) {
    appendInfoGroup(card, "Nummer", [`#${item.number}`]);
  }

  if (item.phase) {
    appendInfoGroup(card, "Fase", [`Fase ${item.phase}`]);
  }

  if (item.tasks.length) {
    const taskNames = item.tasks.map((taskId) => {
      const task = tasks.find((entry) => entry.id === taskId);
      return task ? `${task.id} · ${task.titel}` : taskId;
    });

    appendInfoGroup(card, "Beroepstaken", taskNames, "blue");
  }

  if (item.issues.length) {
    appendInfoGroup(card, "Gerelateerde issues", item.issues);
  }

  if (item.changeTypes.length) {
    appendInfoGroup(card, "Wijzigingstype", item.changeTypes, "purple");
  }

  if (item.applicationParts.length) {
    appendInfoGroup(card, "Betrokken onderdelen", item.applicationParts);
  }

  if (item.additionalInformation) {
    appendInfoGroup(card, "Extra informatie", [item.additionalInformation]);
  }

  // if (item.url) {
  //   const group = document.createElement("div");
  //   group.className = "evidence-info-group";

  //   const label = document.createElement("span");
  //   label.className = "evidence-info-label";
  //   label.textContent = "Pull Request";

  //   const link = document.createElement("a");
  //   link.href = item.url;
  //   link.textContent = "Bekijk Pull Request";
  //   link.target = "_blank";
  //   link.rel = "noopener noreferrer";

  //   group.append(label, link);
  //   card.appendChild(group);
  // }

  return card;
}

function appendInfoGroup(parent, title, values, color = "") {
  if (!values || !values.length) return;

  const group = document.createElement("div");
  group.className = "evidence-info-group";

  const label = document.createElement("span");
  label.className = "evidence-info-label";
  label.textContent = title;

  const content = document.createElement("div");
  content.className = "evidence-info-values";

  values.forEach((value) => {
    const text =
      typeof value === "string"
        ? value
        : (value.tekst ?? value.titel ?? value.naam ?? JSON.stringify(value));

    const element = document.createElement("span");
    element.className = color ? `info-chip ${color}` : "info-value";
    element.textContent = text;

    content.appendChild(element);
  });

  group.append(label, content);
  parent.appendChild(group);
}

// ==========================================
// SCREENSHOTS - HELEMAAL ONDERAAN
// ==========================================

function createScreenshotSection(screenshots) {
  const section = document.createElement("section");
  section.className = "evidence-screenshot-section";

  const heading = document.createElement("div");
  heading.className = "screenshot-section-heading";

  const title = document.createElement("h3");
  title.textContent = "Screenshots en visueel bewijs";

  const subtitle = document.createElement("p");
  subtitle.textContent =
    "Visuele weergave van de gerealiseerde functionaliteit.";

  heading.append(title, subtitle);
  section.appendChild(heading);

  if (!Array.isArray(screenshots) || screenshots.length === 0) {
    const empty = document.createElement("p");
    empty.className = "screenshot-empty";
    empty.textContent =
      "Er zijn nog geen screenshots aan dit bewijsstuk gekoppeld.";

    section.appendChild(empty);
    return section;
  }

  const gallery = document.createElement("div");
  gallery.className = "screenshot-gallery";

  screenshots.forEach((screenshot, index) => {
    const file =
      typeof screenshot === "string"
        ? screenshot
        : screenshot.bestand || screenshot.url || "";

    const caption =
      typeof screenshot === "string"
        ? `Screenshot ${index + 1}`
        : screenshot.onderschrift ||
          screenshot.titel ||
          `Screenshot ${index + 1}`;

    if (!file) return;

    const figure = document.createElement("figure");
    figure.className = "screenshot-item";

    const imageLink = document.createElement("a");
    imageLink.href = file;
    imageLink.target = "_blank";
    imageLink.rel = "noopener noreferrer";
    imageLink.className = "screenshot-image-link";

    const image = document.createElement("img");
    image.src = file;
    image.alt = caption;
    image.loading = "lazy";

    image.addEventListener("error", () => {
      image.classList.add("image-error");
      image.alt = "Screenshot kon niet worden geladen";
    });

    const figcaption = document.createElement("figcaption");
    figcaption.textContent = caption;

    imageLink.appendChild(image);
    figure.append(imageLink, figcaption);
    gallery.appendChild(figure);
  });

  section.appendChild(gallery);
  return section;
}

// ==========================================
// EXTERNE LINK
// ==========================================

function createExternalLink(item) {
  const container = document.createElement("div");
  container.className = "detail-external-container";

  const link = document.createElement("a");
  link.className = "external-link";

  link.href = item.url || item.file;

  if (item.type === "document") {
    link.textContent = "Bekijk document →";
  } else {
    link.textContent = "Bekijk origineel in Gitea →";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }

  container.appendChild(link);
  return container;
}

// ==========================================
// BADGES
// ==========================================

function createBadge(text, color = "blue") {
  const badge = document.createElement("span");
  badge.className = `evidence-badge ${color}`;
  badge.textContent = text;
  return badge;
}

// ==========================================
// FOUTMELDING
// ==========================================

function showError(message) {
  breadcrumbEvidence.textContent = "Niet gevonden";
  evidenceRoot.innerHTML = "";

  const container = document.createElement("div");
  container.className = "not-found";

  const heading = document.createElement("h2");
  heading.textContent = "Bewijsstuk niet beschikbaar";

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  const link = document.createElement("a");
  link.href = "index.html#bewijsstukken";
  link.textContent = "Terug naar het overzicht";

  container.append(heading, paragraph, link);
  evidenceRoot.appendChild(container);
}

// ==========================================
// INITIALISEREN
// ==========================================

loadEvidence();
