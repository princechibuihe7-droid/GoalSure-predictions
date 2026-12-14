
const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = (id) => document.getElementById(id);

function showMessage(message) {
  if ($("auth-message")) $("auth-message").textContent = message;
}

function showStatus(message) {
  if ($("status")) $("status").textContent = message;
}

function showPanel(isLoggedIn) {
  if ($("auth-panel")) $("auth-panel").hidden = isLoggedIn;
  if ($("app-panel")) $("app-panel").hidden = !isLoggedIn;
}

function displayMatches(items) {
  const container = $("matches");
  if (!container) return;

  if (!items || items.length === 0) {
    container.textContent = "No predictions available yet.";
    return;
  }

  container.innerHTML = "";

  items.forEach((match) => {
    const card = document.createElement("div");
    card.className = "match-card";

    const home = match.homeTeam || match.home || match.home_team || "Home team";
    const away = match.awayTeam || match.away || match.away_team || "Away team";
    const date = match.utcDate || match.date || match.matchDate || "";
    const score = match.predictedScore || match.predicted_score || match.score || "Pending";
    const probabilities = match.probabilities || match.oneXtwo || {};

    card.innerHTML = `
      <h3>${home} vs ${away}</h3>
      <p>Kick-off: ${date ? new Date(date).toLocaleString() : "To be announced"}</p>
      <p><strong>Predicted score: ${score}</strong></p>
      <p>Home win: ${probabilities.home ?? probabilities["1"] ?? "—"}%</p>
      <p>Draw: ${probabilities.draw ?? probabilities["X"] ?? "—"}%</p>
      <p>Away win: ${probabilities.away ?? probabilities["2"] ?? "—"}%</p>
    `;

    container.appendChild(card);
  });
}

async function loadPredictions() {
  showStatus("Loading fixtures and predictions...");

  try {
    const [fixturesResult, predictionsResult] = await Promise.all([
      supabaseClient.functions.invoke("fetch-fixtures"),
      supabaseClient.functions.invoke("predict-matches", {
        body: {}
      })
    ]);

    if (fixturesResult.error) throw fixturesResult.error;
    if (predictionsResult.error) throw predictionsResult.error;

    const predictionData = predictionsResult.data;
    const predictions = Array.isArray(predictionData)
      ? predictionData
      : predictionData?.predictions || predictionData?.matches || [];

    displayMatches(predictions);

    showStatus(
      predictions.length
        ? "Predictions updated."
        : "Fixtures loaded, but no predictions were returned."
    );

  } catch (error) {
    console.error(error);
    showStatus("Could not load predictions. Please try again.");
  }
}

async function checkLogin() {
  const { data } = await supabaseClient.auth.getSession();
  const session = data.session;

  showPanel(!!session);

  if (session) {
    if ($("user-email")) {
      $("user-email").textContent = session.user.email;
    }
    await loadPredictions();
  }
}

$("auth-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = $("email").value.trim();
  const password = $("password").value;

  showMessage("Signing in...");

  const { error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showMessage(error.message);
    return;
  }

  showMessage("Signed in successfully.");
  await checkLogin();
});

$("signup-btn")?.addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;

  if (!email || !password) {
    showMessage("Enter your email and password first.");
    return;
  }

  showMessage("Creating your account...");

  const { error } = await supabaseClient.auth.signUp({
    email,
    password
  });

  showMessage(
    error ? error.message : "Account created. Check your email if confirmation is required."
  );
});

$("logout-btn")?.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  showPanel(false);
  showMessage("You have signed out.");
});

$("refresh-btn")?.addEventListener("click", loadPredictions);

supabaseClient.auth.onAuthStateChange((_event, session) => {
  showPanel(!!session);
  if (session && $("user-email")) {
    $("user-email").textContent = session.user.email;
  }
});

if ($("year")) {
  $("year").textContent = new Date().getFullYear();
}

checkLogin();
