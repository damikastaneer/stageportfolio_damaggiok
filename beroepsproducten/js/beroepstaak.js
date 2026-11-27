// ==========================================
// ELEMENTEN
// ==========================================

const taskTitle = document.getElementById("task-title");
const taskDescription = document.getElementById("task-description");
const breadcrumbTask = document.getElementById("breadcrumb-task");

const evidenceList = document.getElementById("task-evidence-list");
const evidenceCount = document.getElementById("evidence-count");
const evidenceEmpty = document.getElementById("evidence-empty");

const searchInput = document.getElementById("evidence-search");
const typeSelect = document.getElementById("evidence-type");

const resetButton = document.getElementById("reset-evidence-filters");

const phaseTabs = document.querySelectorAll(".task-phase-tab");
const phaseTitle = document.getElementById("selected-phase-title");

const rowsPerPageSelect = document.getElementById("rows-per-page");
const paginationInfo = document.getElementById("pagination-info");
const previousPageButton = document.getElementById("previous-page");
const nextPageButton = document.getElementById("next-page");
const currentPageDisplay = document.getElementById("current-page");

let currentPage = 1;
let rowsPerPage = 5;

// ==========================================
// STATE
// ==========================================

const params = new URLSearchParams(window.location.search);
const evidenceTableContainer = document.getElementById(
  "evidence-table-container",
);

const taskId = params.get("id");

let currentPhase = "1";

let allEvidence = [];

// ==========================================
// DATA LADEN
// ==========================================

async function loadData() {
  try {
    const [tasks, prs, issues, documents, reviews] = await Promise.all([
      fetch("data/beroepstaken.json").then(checkResponse),
      fetch("data/prs.json").then(checkResponse),
      fetch("data/issues.json").then(checkResponse),
      fetch("data/documenten.json").then(checkResponse),
      fetch("data/reviews.json").then(checkResponse),
    ]);

    // Beroepstaak zoeken
    const task = tasks.find((item) => item.id === taskId);

    if (!task) {
      showError("Deze beroepstaak kon niet worden gevonden.");

      return;
    }

    // Beroepstaak informatie weergeven
    renderTaskInformation(task);

    // Bewijsstukken combineren
    allEvidence = [
      ...prs.map((item) => normalizeEvidence(item, "pr")),
      ...issues.map((item) => normalizeEvidence(item, "issue")),
      ...documents.map((item) => normalizeEvidence(item, "document")),
      ...reviews.map((item) => normalizeEvidence(item, "review")),
    ];

    // Eerste weergave
    renderEvidence();
  } catch (error) {
    console.error("Fout bij laden van gegevens:", error);

    showError("Er is een fout opgetreden bij het laden van de gegevens.");
  }
}

// ==========================================
// RESPONSE CONTROLEREN
// ==========================================

async function checkResponse(response) {
  if (!response.ok) {
    throw new Error(`HTTP-fout: ${response.status}`);
  }

  return response.json();
}

// ==========================================
// BEROEPSTAAK WEERGEVEN
// ==========================================

function renderTaskInformation(task) {
  taskTitle.textContent = `${task.id} – ${task.titel}`;

  taskDescription.textContent = task.beschrijving;

  breadcrumbTask.textContent = task.id;

  document.title = `DTime | ${task.id} - ${task.titel}`;
}

// ==========================================
// BEWIJSSTUKKEN NORMALISEREN
// ==========================================

function normalizeEvidence(item, type) {
  const phaseValue = item.fase ?? item.phase;

  const phase = phaseValue
    ? String(phaseValue).replace("Fase ", "").trim()
    : "";

  return {
    ...item,

    type,

    phase,

    tasks: item.beroepstaken ?? item.tasks ?? [],

    number: item.nummer ?? item.number ?? "",

    title: item.titel ?? item.title ?? "Naamloos bewijsstuk",

    description: item.beschrijving ?? item.description ?? "",
    shortDescription: item.korte_beschrijving ?? item.shortDescription ?? "",

    contribution: item.bijdrage ?? item.contribution ?? "",

    reflection: item.reflectie ?? item.reflection ?? "",

    url: item.gitea_url ?? item.bestand ?? item.url ?? "",
  };
}

// ==========================================
// BEWIJSSTUKKEN FILTEREN
// ==========================================

function filterEvidence() {
  const searchTerm = searchInput.value.trim().toLowerCase();

  const selectedType = typeSelect.value;

  return allEvidence.filter((item) => {
    // Hoort het bewijsstuk bij deze beroepstaak?
    const matchesTask =
      Array.isArray(item.tasks) && item.tasks.includes(taskId);

    // Hoort het bewijsstuk bij de geselecteerde fase?
    const matchesPhase = item.phase === currentPhase;

    // Komt het bewijstype overeen?
    const matchesType = selectedType === "all" || item.type === selectedType;

    // Zoeken op titel of nummer
    const searchableText = [item.title, item.number].join(" ").toLowerCase();

    const matchesSearch = searchableText.includes(searchTerm);

    return matchesTask && matchesPhase && matchesType && matchesSearch;
  });
}

// ==========================================
// BEWIJSSTUKKEN WEERGEVEN IN TABEL
// ==========================================

function renderEvidence() {
  const filteredEvidence = filterEvidence();

  const totalItems = filteredEvidence.length;
  const totalPages = Math.ceil(totalItems / rowsPerPage);

  // Pagina corrigeren wanneer er minder resultaten zijn
  if (currentPage > totalPages && totalPages > 0) {
    currentPage = totalPages;
  }

  if (totalPages === 0) {
    currentPage = 1;
  }

  // Tabel leegmaken
  evidenceList.innerHTML = "";

  // Resultaatcounter
  evidenceCount.textContent = `${totalItems} bewijsstuk${totalItems === 1 ? "" : "ken"}`;

  // Lege resultaten tonen
  evidenceEmpty.hidden = totalItems !== 0;
  evidenceTableContainer.hidden = totalItems === 0;

  // Paginering bijwerken
  updatePagination(totalItems, totalPages);

  if (totalItems === 0) {
    return;
  }

  // Begin- en eindpositie berekenen
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalItems);

  // Alleen de huidige pagina weergeven
  const currentItems = filteredEvidence.slice(startIndex, endIndex);

  currentItems.forEach((item) => {
    const row = createEvidenceRow(item);
    evidenceList.appendChild(row);
  });
}

function updatePagination(totalItems, totalPages) {
  const start = totalItems === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1;

  const end = Math.min(currentPage * rowsPerPage, totalItems);

  paginationInfo.textContent = `${start}–${end} van ${totalItems} bewijsstukken`;

  currentPageDisplay.textContent = `${currentPage} / ${Math.max(totalPages, 1)}`;

  previousPageButton.disabled = currentPage <= 1;

  nextPageButton.disabled = currentPage >= totalPages || totalPages === 0;
}

// ==========================================
// TABELRIJ MAKEN
// ==========================================

function createEvidenceRow(item) {
  const row = document.createElement("tr");

  // Maak de volledige rij klikbaar
  row.classList.add("clickable-evidence-row");
  row.tabIndex = 0;
  row.setAttribute("role", "link");
  row.setAttribute("aria-label", `Bekijk ${item.title}`);

  // Navigeren naar de detailpagina
  function openDetails() {
    window.location.href = `bewijsstuk.html?id=${encodeURIComponent(item.id)}`;
  }

  row.addEventListener("click", openDetails);

  row.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDetails();
    }
  });

  // Type
  const typeCell = document.createElement("td");

  const typeLabels = {
    pr: "Pull Request",
    issue: "Issue",
    document: "Document",
    review: "Code Review",
  };

  const typeBadge = document.createElement("span");
  typeBadge.className = `evidence-type-label ${item.type}`;
  typeBadge.textContent = typeLabels[item.type] || item.type;

  typeCell.appendChild(typeBadge);

  // Nummer
  const numberCell = document.createElement("td");
  numberCell.textContent = item.number ? `#${item.number}` : "—";

  // Titel
  const titleCell = document.createElement("td");
  const title = document.createElement("strong");

  title.className = "evidence-table-title";
  title.textContent = item.title;

  titleCell.appendChild(title);

  // Korte beschrijving
  const descriptionCell = document.createElement("td");

  descriptionCell.className = "evidence-table-description";
  descriptionCell.textContent =
    item.shortDescription ||
    item.description ||
    "Geen beschrijving beschikbaar.";

  row.append(typeCell, numberCell, titleCell, descriptionCell);

  return row;
}

// ==========================================
// FASE SELECTEREN
// ==========================================

function selectPhase(phase) {
  currentPhase = phase;

  // Actieve tab aanpassen
  phaseTabs.forEach((tab) => {
    const isActive = tab.dataset.phase === phase;

    tab.classList.toggle("active", isActive);
  });

  // Fase titel aanpassen
  phaseTitle.textContent = `Fase ${phase}`;

  // Bewijsstukken opnieuw weergeven
  renderEvidence();
}

// ==========================================
// FILTERS RESETTEN
// ==========================================

function resetFilters() {
  searchInput.value = "";

  typeSelect.value = "all";

  renderEvidence();
}

// ==========================================
// FOUTMELDING
// ==========================================

function showError(message) {
  taskTitle.textContent = "Er is iets misgegaan";

  taskDescription.textContent = message;

  breadcrumbTask.textContent = "Fout";

  evidenceTableContainer.hidden = true;
  evidenceList.hidden = true;

  evidenceEmpty.hidden = false;

  evidenceEmpty.querySelector("h3").textContent = "Gegevens niet beschikbaar";

  evidenceEmpty.querySelector("p").textContent = message;
}

// ==========================================
// EVENT LISTENERS
// ==========================================

// Zoeken
searchInput.addEventListener("input", renderEvidence);

// Type filter
typeSelect.addEventListener("change", renderEvidence);

// Filters wissen
resetButton.addEventListener("click", resetFilters);
currentPage = 1;
renderEvidence();

// Rijen per pagina aanpassen
rowsPerPageSelect.addEventListener("change", () => {
  rowsPerPage = Number(rowsPerPageSelect.value);
  currentPage = 1;

  renderEvidence();
});

// Vorige pagina
previousPageButton.addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage--;
    renderEvidence();
  }
});

// Volgende pagina
nextPageButton.addEventListener("click", () => {
  const totalItems = filterEvidence().length;
  const totalPages = Math.ceil(totalItems / rowsPerPage);

  if (currentPage < totalPages) {
    currentPage++;
    renderEvidence();
  }
});

// Fase tabs
phaseTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    selectPhase(tab.dataset.phase);
  });
});

// ==========================================
// INITIALISEREN
// ==========================================

loadData();
