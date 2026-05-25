const questionText = document.querySelector("#question-text");
const questionImageWrap = document.querySelector("#question-image-wrap");
const questionImage = document.querySelector("#question-image");
const optionsContainer = document.querySelector("#options");
const feedback = document.querySelector("#feedback");
const feedbackTitle = document.querySelector("#feedback-title");
const feedbackText = document.querySelector("#feedback-text");
const explanationButton = document.querySelector("#explanation-button");
const explanation = document.querySelector("#explanation");
const nextButton = document.querySelector("#next-button");
const restartButton = document.querySelector("#restart-button");
const refreshQuizzesButton = document.querySelector("#refresh-quizzes-button");
const quizSelect = document.querySelector("#quiz-select");
const progress = document.querySelector("#progress");
const scoreLabel = document.querySelector("#score");

const quizzesDirectory = "quizzes/";

const quizTitleOverrides = {
  omicas_01_conceptos_generales: "Conceptos generales",
  omicas_ge_01_metodos_secuenciacion_dna: "Genómica: Métodos de secuenciación de DNA",
  omicas_ge_02_ensamblaje_genomas: "Genómica: Ensamblaje de genomas",
  omicas_ge_03_anotacion_analisis_genomas: "Genómica: Anotación y análisis de genomas",
  omicas_ge_04_aplicaciones_ultrasecuenciacion: "Genómica: Aplicaciones de la ultrasecuenciación",
  omicas_ge_05_metagenomica_metatranscriptomica: "Genómica: Metagenómica y metatranscriptómica",
  omicas_pr_01_intro_proteomica: "Proteómica: Introducción a la proteómica",
  omicas_pr_02_espectrometria_masas: "Proteómica: Espectrometría de masas",
  omicas_pr_03_identificacion_pmf: "Proteómica: Identificación por PMF",
  omicas_pr_04_proteomica_cuantitativa: "Proteómica: Proteómica cuantitativa",
  omicas_tr_01_intro_transcriptomica: "Transcriptómica: Introducción a la transcriptómica",
  omicas_tr_02_microarrays: "Transcriptómica: Microarrays",
  omicas_tr_03_rnaseq: "Transcriptómica: RNA-seq",
  omicas_tr_04_analisis_datos_rnaseq: "Transcriptómica: Análisis de datos RNA-seq",
  omicas_tr_05_single_cell_eucariotas: "Transcriptómica: Single-cell en eucariotas",
  omicas_tr_06_scrnaseq_procariotas: "Transcriptómica: scRNA-seq en procariotas",
  omicas_tr_07_otros_rnaseq: "Transcriptómica: Otros RNA-seq",
  omicas_tr_08_epigenetica_multiomicas: "Transcriptómica: Epigenética y multiómicas",
  strbioinf_complex: "Complejos macromoleculares",
  strbioinf_idps: "Proteínas intrínsecamente desordenadas",
  strbioinf_nuclacid: "Ácidos nucleicos",
  strbioinf_protstr_i: "Estructura de proteínas I",
  strbioinf_protstr_ii: "Estructura de proteínas II",
  tema1_homologia_alineamientos: "Tema 1: Homología y alineamientos",
  tema2_modelos_evolucion: "Tema 2: Modelos de evolución",
  tema3_inferencia_filogenetica: "Tema 3: Inferencia filogenética",
  tema4_1_seleccion_neutralidad: "Tema 4.1: Selección y neutralidad",
  tema4_2_seleccion_molecular: "Tema 4.2: Selección molecular",
  tema4_recombinacion: "Tema 4: Recombinación",
  tema7_filodinamica_filogeografia: "Tema 7: Filodinámica y filogeografía",
  tema8_filogenomica_transferencia_horizontal: "Tema 8: Filogenómica y transferencia horizontal",
  tema9_divergencia_funcional: "Tema 9: Divergencia funcional",
};

const quizSubjectRules = [
  { prefix: /^omicas(?:_|$)/i, name: "Técnicas Ómicas", order: 0 },
  { prefix: /^strbioinf(?:_|$)/i, name: "Bioinformática Estructural", order: 1 },
  { prefix: /^tema\d/i, name: "Evolución Molecular", order: 2 },
];

let questionBank = [];
let questions = [];
let currentIndex = 0;
let score = 0;
let answered = false;
let currentQuizPath = "";

async function loadAvailableQuizzes() {
  try {
    const quizzes = await discoverQuizzes();
    renderQuizSelect(quizzes);

    if (!quizzes.length) {
      showEmptyState("No hay archivos .json en la carpeta quizzes.");
      return;
    }

    await loadQuiz(quizzes[0].path);
  } catch (error) {
    renderQuizSelect([]);
    showEmptyState("No se pudo leer la carpeta quizzes.");
  }
}

async function discoverQuizzes() {
  const manifestQuizzes = await discoverQuizzesFromManifest();

  if (manifestQuizzes) {
    return manifestQuizzes;
  }

  return discoverQuizzesFromDirectory();
}

async function discoverQuizzesFromManifest() {
  const manifestUrl = new URL("manifest.json", new URL(quizzesDirectory, window.location.href));
  const response = await fetch(manifestUrl.pathname, { cache: "no-store" });

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  const entries = Array.isArray(data) ? data : data.quizzes;

  if (!Array.isArray(entries)) {
    return [];
  }

  return entries
    .map((entry) => {
      if (typeof entry !== "string" && (!entry || typeof entry !== "object")) {
        return null;
      }

      const href = typeof entry === "string" ? entry : entry.path;

      if (typeof href !== "string" || !href.toLowerCase().endsWith(".json")) {
        return null;
      }

      const display = getQuizDisplayData(href, typeof entry === "object" ? entry : {});

      return {
        name: display.name,
        subject: display.subject,
        subjectOrder: display.subjectOrder,
        sortKey: display.sortKey,
        path: new URL(href, new URL(quizzesDirectory, window.location.href)).pathname,
      };
    })
    .filter(Boolean)
    .sort(sortQuizzes);
}

async function discoverQuizzesFromDirectory() {
  const response = await fetch(quizzesDirectory, { cache: "no-store" });

  if (!response.ok) {
    throw new Error("No se pudo listar la carpeta quizzes.");
  }

  const html = await response.text();
  const documentHtml = new DOMParser().parseFromString(html, "text/html");
  const links = [...documentHtml.querySelectorAll("a")]
    .map((link) => link.getAttribute("href") || "")
    .map((href) => decodeURIComponent(href))
    .filter((href) => href.toLowerCase().endsWith(".json"))
    .map((href) => {
      const display = getQuizDisplayData(href);

      return {
        name: display.name,
        subject: display.subject,
        subjectOrder: display.subjectOrder,
        sortKey: display.sortKey,
        path: new URL(href, new URL(quizzesDirectory, window.location.href)).pathname,
      };
    });

  return links.sort(sortQuizzes);
}

function renderQuizSelect(quizzes) {
  quizSelect.innerHTML = "";
  quizSelect.disabled = !quizzes.length;

  if (!quizzes.length) {
    const option = document.createElement("option");
    option.textContent = "Sin quizzes disponibles";
    quizSelect.append(option);
    return;
  }

  quizzes.forEach((quiz) => {
    const option = document.createElement("option");
    option.value = quiz.path;
    option.textContent = quiz.name;
    quizSelect.append(option);
  });
}

function formatQuizName(path) {
  return getQuizDisplayData(path).name;
}

function getQuizDisplayData(path, entry = {}) {
  const key = getQuizKey(path);
  const subjectRule = getQuizSubjectRule(key);
  const subject = getQuizSubject(subjectRule, entry.subject);
  const subjectOrder = subjectRule?.order ?? Number.MAX_SAFE_INTEGER;
  const title = getQuizTitle(key, entry.name);
  const name =
    subject && !title.toLocaleLowerCase("es").includes(subject.toLocaleLowerCase("es"))
      ? `${subject} - ${title}`
      : title;

  return { name, subject, subjectOrder, sortKey: key, title };
}

function getQuizKey(path) {
  return path
    .split("/")
    .pop()
    .replace(/\.json$/i, "");
}

function getQuizSubjectRule(key) {
  return quizSubjectRules.find((rule) => rule.prefix.test(key));
}

function getQuizSubject(subjectRule, subjectOverride) {
  if (typeof subjectOverride === "string" && subjectOverride.trim()) {
    return subjectOverride.trim();
  }

  return subjectRule?.name || "";
}

function getQuizTitle(key, titleOverride) {
  if (typeof titleOverride === "string" && titleOverride.trim()) {
    return titleOverride.trim();
  }

  return quizTitleOverrides[key] || humanizeQuizKey(key);
}

function humanizeQuizKey(key) {
  return key
    .replace(/^omicas_(?:ge|pr|tr)_\d+_/i, "")
    .replace(/^omicas_\d+_/i, "")
    .replace(/^strbioinf_/i, "")
    .replace(/^tema(\d+)_(\d+)_/i, "Tema $1.$2: ")
    .replace(/^tema(\d+)_/i, "Tema $1: ")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (letter) => letter.toLocaleUpperCase("es"));
}

function sortQuizzes(a, b) {
  return (
    a.subjectOrder - b.subjectOrder ||
    a.sortKey.localeCompare(b.sortKey, "es", { numeric: true }) ||
    a.name.localeCompare(b.name, "es")
  );
}

async function loadQuiz(path) {
  try {
    const response = await fetch(path, { cache: "no-store" });

    if (!response.ok) {
      throw new Error("No se pudo cargar el quiz.");
    }

    currentQuizPath = path;
    const data = await response.json();
    setQuestions(data, path);
  } catch (error) {
    showEmptyState("No se pudo cargar el quiz seleccionado.");
  }
}

function setQuestions(data, sourcePath = currentQuizPath) {
  const normalized = normalizeQuestions(data, sourcePath);

  if (!normalized.length) {
    showEmptyState("El JSON no contiene preguntas válidas.");
    return;
  }

  questionBank = normalized;
  questions = prepareQuizQuestions(questionBank);
  currentIndex = 0;
  score = 0;
  renderQuestion();
}

function prepareQuizQuestions(list) {
  return shuffleList(list).map(shuffleQuestionOptions);
}

function shuffleQuestionOptions(question) {
  const indexedOptions = question.options.map((option, index) => ({
    option,
    isCorrect: index === question.correctIndex,
  }));
  const shuffledOptions = shuffleList(indexedOptions);

  return {
    ...question,
    options: shuffledOptions.map((item) => item.option),
    correctIndex: shuffledOptions.findIndex((item) => item.isCorrect),
  };
}

function shuffleList(list) {
  const shuffled = [...list];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }

  return shuffled;
}

function normalizeQuestions(data, sourcePath) {
  const list = Array.isArray(data) ? data : data.questions;

  if (!Array.isArray(list)) {
    return [];
  }

  return list
    .map((item) => {
      const statement = item.enunciado ?? item.question ?? item.text;
      const options = item.opciones ?? item.options ?? item.answers;
      const correct = item.correcta ?? item.verdadera ?? item.correct ?? item.answer;
      const explanationText = item.explicacion ?? item.explanation ?? "";
      const image = item.imagen ?? item.image ?? item.img ?? "";
      const imageAlt = item.imagenAlt ?? item.imageAlt ?? item.alt ?? "";

      if (typeof statement !== "string" || !Array.isArray(options) || options.length !== 4) {
        return null;
      }

      const correctIndex =
        typeof correct === "number" ? correct : options.findIndex((option) => option === correct);

      if (correctIndex < 0 || correctIndex > 3) {
        return null;
      }

      return {
        statement,
        options: options.map(String),
        correctIndex,
        explanation: String(explanationText),
        image: typeof image === "string" ? resolveQuizAsset(image, sourcePath) : "",
        imageAlt: typeof imageAlt === "string" ? imageAlt : "",
      };
    })
    .filter(Boolean);
}

function resolveQuizAsset(path, sourcePath) {
  if (!path) {
    return "";
  }

  if (/^(https?:|data:|blob:|\/)/i.test(path)) {
    return path;
  }

  return new URL(path, new URL(sourcePath, window.location.href)).pathname;
}

function renderQuestion() {
  const question = questions[currentIndex];
  answered = false;

  questionText.textContent = question.statement;
  renderQuestionImage(question);
  optionsContainer.innerHTML = "";
  feedback.hidden = true;
  explanation.hidden = true;
  explanation.textContent = "";
  explanationButton.textContent = "Ver explicación";
  explanationButton.hidden = !question.explanation;
  nextButton.disabled = true;
  nextButton.textContent = currentIndex === questions.length - 1 ? "Terminar" : "Siguiente";

  question.options.forEach((option, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "option-button";
    button.textContent = option;
    button.addEventListener("click", () => answerQuestion(index));
    optionsContainer.append(button);
  });

  updateStatus();
}

function renderQuestionImage(question) {
  if (!question.image) {
    questionImageWrap.hidden = true;
    questionImage.removeAttribute("src");
    questionImage.alt = "";
    return;
  }

  questionImage.src = question.image;
  questionImage.alt = question.imageAlt || question.statement;
  questionImageWrap.hidden = false;
}

function answerQuestion(selectedIndex) {
  if (answered) {
    return;
  }

  const question = questions[currentIndex];
  const isCorrect = selectedIndex === question.correctIndex;
  answered = true;

  if (isCorrect) {
    score += 1;
  }

  [...optionsContainer.children].forEach((button, index) => {
    button.disabled = true;
    if (index === question.correctIndex) {
      button.classList.add("correct");
    } else if (index === selectedIndex) {
      button.classList.add("incorrect");
    }
  });

  feedback.hidden = false;
  feedbackTitle.textContent = isCorrect ? "Correcto" : "Incorrecto";
  feedbackText.textContent = isCorrect
    ? "Has elegido la respuesta verdadera."
    : `La respuesta correcta es: ${question.options[question.correctIndex]}`;
  nextButton.disabled = false;
  updateStatus();
}

function showExplanation() {
  const question = questions[currentIndex];
  explanation.textContent = question.explanation || "Esta pregunta no tiene explicación.";
  explanation.hidden = !explanation.hidden;
  explanationButton.textContent = explanation.hidden ? "Ver explicación" : "Ocultar explicación";
}

function goNext() {
  if (currentIndex >= questions.length - 1) {
    showResults();
    return;
  }

  currentIndex += 1;
  renderQuestion();
}

function showResults() {
  questionText.textContent = `Resultado final: ${score} de ${questions.length} aciertos.`;
  questionImageWrap.hidden = true;
  questionImage.removeAttribute("src");
  questionImage.alt = "";
  optionsContainer.innerHTML = "";
  feedback.hidden = true;
  nextButton.disabled = true;
  nextButton.textContent = "Siguiente";
  updateStatus();
}

function restartQuiz() {
  if (!questionBank.length) {
    loadAvailableQuizzes();
    return;
  }

  questions = prepareQuizQuestions(questionBank);
  currentIndex = 0;
  score = 0;
  renderQuestion();
}

function showEmptyState(message) {
  questionBank = [];
  questions = [];
  currentIndex = 0;
  score = 0;
  questionText.textContent = message;
  questionImageWrap.hidden = true;
  questionImage.removeAttribute("src");
  questionImage.alt = "";
  optionsContainer.innerHTML = "";
  feedback.hidden = true;
  nextButton.disabled = true;
  updateStatus();
}

function updateStatus() {
  const total = questions.length;
  const current = total ? Math.min(currentIndex + 1, total) : 0;
  progress.textContent = `${current} / ${total}`;
  scoreLabel.textContent = `${score} aciertos`;
}

quizSelect.addEventListener("change", async (event) => {
  await loadQuiz(event.target.value);
});

nextButton.addEventListener("click", goNext);
restartButton.addEventListener("click", restartQuiz);
refreshQuizzesButton.addEventListener("click", loadAvailableQuizzes);
explanationButton.addEventListener("click", showExplanation);

loadAvailableQuizzes();
