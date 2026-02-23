const btn = document.getElementById("checkBtn");
const result = document.getElementById("result");
const input = document.getElementById("urlInput");

const bulkBtn = document.getElementById("bulkBtn");
const bulkInput = document.getElementById("bulkInput");
const bulkResult = document.getElementById("bulkResult");

const BULK_DELAY = 1200;

const API =
  "https://p6-us-author.samsung.com/sysapi/v6/check/workflow-status";


function extractContentPath(value) {
  if (!value) return null;

  value = value.trim();

  if (value.startsWith("/content/")) {
    return value.replace(".html", "");
  }

  try {
    const url = new URL(value);

    if (url.pathname.includes("/content/")) {
      return url.pathname.replace(".html", "");
    }

    const parts = url.pathname.split("/").filter(Boolean);

    if (parts.length > 0) {
      return `/content/samsung/${parts.join("/")}`;
    }

    return "/content/samsung";
  } catch {
    return null;
  }
}

function setState(type, html) {
  result.className = type;
  result.innerHTML = html;
}

async function checkWorkflow(path) {
  const body = new URLSearchParams();
  body.append("path", path);

  const response = await fetch(API, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: body.toString()
  });

  if (!response.ok) {
    throw new Error("API error");
  }

  return response.json();
}

btn.addEventListener("click", async () => {
  const rawValue = input.value;

  const contentPath = extractContentPath(rawValue);

  if (!contentPath) {
    setState("error", "Invalid URL or path");
    return;
  }
  setState("loading", "Checking workflow...");

  try {
  const data = await checkWorkflow(contentPath);

  const workflow = data?.[0];

  const workflowTitle = workflow?.workflowTitle || "";
  const workflowId = workflowTitle.split(" ")[0];

  if (workflow?.status === "RUNNING") {

  const jiraLink = `https://jira.secext.samsung.net/browse/${workflowId}`;

  setState(
    "locked",
    `
      <div class="status-line">
        <span class="lock-icon">🔒 Locked</span>
      </div>

      <div class="path">${contentPath}</div>

      <div class="wf-container">
        <span class="wf-badge">${workflowId}</span>

        <a class="jira-btn" href="${jiraLink}" target="_blank">
          Open Jira <i class="fa fa-external-link" aria-hidden="true"></i>
        </a>
      </div>
    `
  );

} else {
  setState(
    "unlocked",
    `
      <div class="status-line">✅ Free</div>
      <div class="path">${contentPath}</div>
    `
  );
}

} catch (err) {
  console.error(err);
  setState("error", "Error calling AEM API");
}
});

input.addEventListener("keydown", e => {
  if (e.key === "Enter") btn.click();
});


function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runBulkCheck() {
  bulkResult.innerHTML = "Iniciando verificação por bulking...<br>";

  const lines = bulkInput.value
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean);

  if (!lines.length) {
    bulkResult.innerHTML = "Nenhuma URL fornecida";
    return;
  }

  for (let i = 0; i < lines.length; i++) {
    const rawValue = lines[i];

    const contentPath = extractContentPath(rawValue);

    const row = document.createElement("div");
    row.className = "bulk-row";
    row.innerHTML = `⏳ Checking: ${rawValue}`;
    bulkResult.appendChild(row);

    if (!contentPath) {
      row.innerHTML = `❌ Invalid → ${rawValue}`;
      continue;
    }

    try {
      const data = await checkWorkflow(contentPath);

      const workflow = data?.[0];
      const workflowTitle = workflow?.workflowTitle || "";
      const workflowId = workflowTitle.split(" ")[0];

      if (workflow?.status === "RUNNING") {
        const jiraLink = `https://jira.secext.samsung.net/browse/${workflowId}`;

        row.innerHTML = `
          🔒 <strong>Locked</strong><br>
          <span>${contentPath}</span><br>
          <a href="${jiraLink}" target="_blank">${workflowId}</a>
        `;
      } else {
        row.innerHTML = `
          ✅ Free<br>
          <span>${contentPath}</span>
        `;
      }

    } catch (err) {
      console.error(err);
      row.innerHTML = `❌ Error → ${contentPath}`;
    }

    await sleep(BULK_DELAY);
  }

  bulkResult.innerHTML += "<br>✅ Bulk finalizado";
}

bulkBtn.addEventListener("click", runBulkCheck);