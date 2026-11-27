// ======================================
// DATA LADEN
// ======================================

let evidence = [];

let currentPage = 1;
let rowsPerPage = 5;
let filteredEvidence = [];

const table = document.getElementById("evidence-table");

async function loadEvidence() {
  try {
    const [prs, issues, documenten, reviews] = await Promise.all([
      fetch("data/prs.json").then(checkResponse),
      fetch("data/issues.json").then(checkResponse),
      fetch("data/documenten.json").then(checkResponse),
      fetch("data/reviews.json").then(checkResponse),
    ]);

    evidence = [
      ...prs.map((item) => normalizeEvidence(item, "Pull request")),
      ...issues.map((item) => normalizeEvidence(item, "Issue")),
      ...documenten.map((item) => normalizeEvidence(item, "Document")),
      ...reviews.map((item) => normalizeEvidence(item, "Code review")),
    ];

    updateStatistics();
    filterEvidence();
  } catch (error) {
    console.error("Bewijsstukken konden niet worden geladen:", error);

    const emptyState = document.getElementById("empty-state");

    emptyState.classList.remove("hidden");
    emptyState.textContent =
      "De bewijsstukken konden niet worden geladen. Controleer of je de website via Live Server opent en of de JSON-bestanden bestaan.";
  }
}

async function checkResponse(response) {
  if (!response.ok) {
    throw new Error(`Bestand niet gevonden: ${response.url}`);
  }

  return response.json();
}

function normalizeEvidence(item, type) {
  const tasks = item.beroepstaken || (item.task ? [item.task] : []);

  return {
    ...item,
    id: String(item.id),
    number: item.nummer ?? item.id,
    title: item.titel || item.title || "Naamloos bewijsstuk",
    type,

    phase: item.fase
      ? `Fase ${String(item.fase).replace("Fase ", "")}`
      : item.phase,

    tasks,
    task: tasks.join(", ") || "—",
    status: item.status || "—",

    description: item.beschrijving || item.description || "",
    contribution: item.bijdrage || item.contribution || "",
    reflection: item.reflectie || item.reflection || "",

    images: item.screenshots || item.images || [],

    url: item.gitea_url || item.url || item.bestand || "",

    linkLabel: item.bestand
      ? "Open bewijsbestand →"
      : "Bekijk origineel in Gitea →",
  };
}

// ======================================
// STATISTIEKEN
// ======================================

function updateStatistics() {
  document.getElementById("total-evidence").textContent = evidence.length;

  document.getElementById("total-prs").textContent = evidence.filter(
    (item) => item.type === "Pull request",
  ).length;

  document.getElementById("total-issues").textContent = evidence.filter(
    (item) => item.type === "Issue",
  ).length;

  const totalReviews = document.getElementById("total-reviews");

  if (totalReviews) {
    totalReviews.textContent = evidence.filter(
      (item) => item.type === "Code review",
    ).length;
  }
}

// ======================================
// HTML VEILIGHEID EN STATUS
// ======================================

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

function getStatusClass(status) {
  const classes = {
    Gemerged: "merged",
    Open: "open",
    Gesloten: "closed",
  };

  return classes[status] || "";
}

// ======================================
// BEWIJSSTUKKEN TABEL
// ======================================

function renderEvidence(items) {
  table.innerHTML = "";

  filteredEvidence = items;

  const emptyState = document.getElementById("empty-state");

  emptyState.classList.toggle("hidden", items.length !== 0);

  const totalPages = Math.max(1, Math.ceil(items.length / rowsPerPage));

  // Zorg dat de huidige pagina geldig blijft
  if (currentPage > totalPages) {
    currentPage = totalPages;
  }

  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, items.length);

  const paginatedItems = items.slice(startIndex, endIndex);

  paginatedItems.forEach((item) => {
    const row = document.createElement("tr");
    row.className = "evidence-row";

    row.innerHTML = `
            <td>#${escapeHTML(item.number)}</td>

            <td class="evidence-title">
                ${escapeHTML(item.title)}
            </td>

            <td>${escapeHTML(item.type)}</td>

            <td>${escapeHTML(item.phase || "—")}</td>

            <td>
                ${item.tasks
                  .map(
                    (task) =>
                      `<span class="task-badge">${escapeHTML(task)}</span>`,
                  )
                  .join(" ")}
            </td>

            <td>
                <span class="status-badge ${getStatusClass(item.status)}">
                    ${escapeHTML(item.status)}
                </span>
            </td>

            <td>
                <button class="view-button" type="button">
                    Bekijken →
                </button>
            </td>
        `;

    row.tabIndex = 0;
    row.setAttribute("role", "link");
    row.setAttribute("aria-label", `Bekijk bewijsstuk: ${item.title}`);

    row.addEventListener("click", () => openEvidence(item));

    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openEvidence(item);
      }
    });

    table.appendChild(row);
  });

  // Resultatenteller
  document.getElementById("result-count").textContent =
    `${items.length} bewijsstukken`;

  // Pagination informatie
  const paginationInfo = document.getElementById("pagination-info");

  if (items.length === 0) {
    paginationInfo.textContent = "0–0 van 0 bewijsstukken";
  } else {
    paginationInfo.textContent = `${startIndex + 1}–${endIndex} van ${items.length} bewijsstukken`;
  }

  // Pagina-indicator
  document.getElementById("current-page").textContent =
    `${currentPage} / ${totalPages}`;

  // Vorige / volgende knoppen
  document.getElementById("previous-page").disabled = currentPage <= 1;

  document.getElementById("next-page").disabled = currentPage >= totalPages;
}

// ======================================
// FILTERS
// ======================================

const searchFilter = document.getElementById("search-filter");
const phaseFilter = document.getElementById("phase-filter");
const typeFilter = document.getElementById("type-filter");
const taskFilter = document.getElementById("task-filter");
const statusFilter = document.getElementById("status-filter");

function filterEvidence() {
  currentPage = 1;

  const search = searchFilter.value.toLowerCase().trim();
  const phase = phaseFilter.value;
  const type = typeFilter.value;
  const task = taskFilter.value;
  const status = statusFilter.value;

  const filtered = evidence.filter((item) => {
    const matchesSearch = `${item.number} ${item.title}`
      .toLowerCase()
      .includes(search);

    const matchesPhase = !phase || item.phase === phase;
    const matchesType = !type || item.type === type;
    const matchesTask = !task || item.tasks.includes(task);
    const matchesStatus = !status || item.status === status;

    return (
      matchesSearch &&
      matchesPhase &&
      matchesType &&
      matchesTask &&
      matchesStatus
    );
  });

  renderEvidence(filtered);
}

[searchFilter, phaseFilter, typeFilter, taskFilter, statusFilter].forEach(
  (input) => {
    input.addEventListener(
      input === searchFilter ? "input" : "change",
      filterEvidence,
    );
  },
);

// ======================================
// FILTERS RESETTEN
// ======================================

document.getElementById("reset-filters").addEventListener("click", () => {
  searchFilter.value = "";
  phaseFilter.value = "";
  typeFilter.value = "";
  taskFilter.value = "";
  statusFilter.value = "";

  filterEvidence();
});

// ======================================
// PAGINATION
// ======================================

document.getElementById("rows-per-page").addEventListener("change", (event) => {
  rowsPerPage = Number(event.target.value);
  currentPage = 1;

  renderEvidence(filteredEvidence);
});

document.getElementById("previous-page").addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage--;
    renderEvidence(filteredEvidence);
  }
});

document.getElementById("next-page").addEventListener("click", () => {
  const totalPages = Math.max(
    1,
    Math.ceil(filteredEvidence.length / rowsPerPage),
  );

  if (currentPage < totalPages) {
    currentPage++;
    renderEvidence(filteredEvidence);
  }
});

// ======================================
// FASE-LINKS
// ======================================

document.querySelectorAll("[data-phase-link]").forEach((link) => {
  link.addEventListener("click", () => {
    phaseFilter.value = link.dataset.phaseLink;
    filterEvidence();
  });
});

// ======================================
// BEROEPSTAKEN KLIKBAAR MAKEN
// ======================================

document.querySelectorAll("[data-task]").forEach((card) => {
  card.addEventListener("click", () => {
    const selectedTask = card.dataset.task;

    // Stel het beroepstakenfilter in
    taskFilter.value = selectedTask;

    // Toon de bijbehorende bewijsstukken
    filterEvidence();

    // Scroll naar de bewijsstukken
    document.getElementById("bewijsstukken").scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  });
});

// ======================================
// BEWIJSSTUK DETAILS
// ======================================

function openEvidence(item) {
  window.location.href = `bewijsstuk.html?id=${encodeURIComponent(item.id)}`;
}

// ======================================
// INITIALIZATION
// ======================================

loadEvidence();
