const STORAGE_URL_KEY = "mwm_api_url";
const STORAGE_KEY_KEY = "mwm_api_key";
let devices = [];
const statusEl = document.getElementById("connection-status");
const bodyEl = document.getElementById("devices-body");
const searchEl = document.getElementById("search-input");
const ssidEl = document.getElementById("ssid-select");
const filterEl = document.getElementById("filter-select");
const modalEl = document.getElementById("settings-modal");
const apiUrlInput = document.getElementById("api-url-input");
const apiKeyInput = document.getElementById("api-key-input");

function getConfig() {
  return {
    apiUrl: (localStorage.getItem(STORAGE_URL_KEY) || "").replace(/\/+$/, ""),
    apiKey: localStorage.getItem(STORAGE_KEY_KEY) || ""
  };
}
function setStatus(text, ok = false) {
  statusEl.textContent = text;
  statusEl.style.color = ok ? "#34d399" : "#fbbf24";
}
async function fetchDevices() {
  const { apiUrl, apiKey } = getConfig();
  if (!apiUrl) {
    setStatus("غير مرتبط بالوكيل — افتح إعدادات الوكيل");
    devices = []; render(); return;
  }
  try {
    setStatus("جاري قراءة الأجهزة من ZTE H188A...");
    const res = await fetch(`${apiUrl}/api/devices?ssid=${encodeURIComponent(ssidEl.value)}`, {
      headers: apiKey ? { "x-api-key": apiKey } : {}
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    devices = Array.isArray(data.devices) ? data.devices : [];
    setStatus(`متصل بـ ZTE H188A عبر الوكيل (${ssidEl.value})`, true);
    render();
  } catch (err) {
    setStatus("تعذر الوصول للوكيل المحلي");
    bodyEl.textContent = "";
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5; cell.className = "empty-row";
    cell.textContent = `تعذر الاتصال: ${err.message}`;
    row.appendChild(cell); bodyEl.appendChild(row);
  }
}
async function toggleBlock(mac, name, shouldBlock) {
  const { apiUrl, apiKey } = getConfig();
  if (!apiUrl) return;
  try {
    const res = await fetch(`${apiUrl}/api/devices/${encodeURIComponent(mac)}/${shouldBlock ? "block" : "unblock"}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(apiKey ? { "x-api-key": apiKey } : {}) },
      body: JSON.stringify({ ssid: ssidEl.value, name })
    });
    if (!res.ok) throw new Error("فشل تحديث قائمة الحظر على الراوتر");
    await fetchDevices();
  } catch (err) { alert(err.message); }
}
function updateStats() {
  document.getElementById("stat-total").textContent = devices.length;
  document.getElementById("stat-online").textContent = devices.filter(d => d.status === "online").length;
  document.getElementById("stat-offline").textContent = devices.filter(d => d.status === "offline").length;
  document.getElementById("stat-blocked").textContent = devices.filter(d => d.blocked).length;
}
function render() {
  updateStats();
  const q = searchEl.value.trim().toLowerCase(), f = filterEl.value;
  const rows = devices.filter(d => {
    const match = (d.name || "").toLowerCase().includes(q) || (d.ip || "").toLowerCase().includes(q) || (d.mac || "").toLowerCase().includes(q);
    if (!match) return false;
    if (f === "online") return d.status === "online";
    if (f === "offline") return d.status === "offline";
    if (f === "blocked") return Boolean(d.blocked);
    return true;
  });
  bodyEl.textContent = "";
  if (!rows.length) {
    const row = document.createElement("tr"), cell = document.createElement("td");
    cell.colSpan = 5; cell.className = "empty-row"; cell.textContent = "لا توجد أجهزة مطابقة.";
    row.appendChild(cell); bodyEl.appendChild(row); return;
  }
  rows.forEach(d => {
    const row = document.createElement("tr");
    [d.name || "جهاز", d.ip || "-", d.mac || "-"].forEach(value => {
      const cell = document.createElement("td"); cell.textContent = value; row.appendChild(cell);
    });
    const statusCell = document.createElement("td"), badge = document.createElement("span");
    badge.className = `badge ${d.blocked ? "badge-blocked" : d.status === "online" ? "badge-online" : "badge-offline"}`;
    badge.textContent = d.blocked ? "محظور" : d.status === "online" ? "متصل" : "غير متصل";
    statusCell.appendChild(badge); row.appendChild(statusCell);
    const actionCell = document.createElement("td"), button = document.createElement("button");
    button.className = `btn ${d.blocked ? "btn-success" : "btn-danger"}`;
    button.textContent = d.blocked ? "سماح" : "حظر";
    button.addEventListener("click", () => toggleBlock(d.mac, d.name || "", !d.blocked));
    actionCell.appendChild(button); row.appendChild(actionCell);
    bodyEl.appendChild(row);
  });
}
document.getElementById("refresh-btn").addEventListener("click", fetchDevices);
ssidEl.addEventListener("change", fetchDevices);
searchEl.addEventListener("input", render);
filterEl.addEventListener("change", render);
document.getElementById("settings-btn").addEventListener("click", () => {
  const { apiUrl, apiKey } = getConfig();
  apiUrlInput.value = apiUrl; apiKeyInput.value = apiKey;
  modalEl.classList.remove("hidden");
});
document.getElementById("close-settings-btn").addEventListener("click", () => modalEl.classList.add("hidden"));
document.getElementById("save-settings-btn").addEventListener("click", () => {
  localStorage.setItem(STORAGE_URL_KEY, apiUrlInput.value.trim());
  localStorage.setItem(STORAGE_KEY_KEY, apiKeyInput.value.trim());
  modalEl.classList.add("hidden"); fetchDevices();
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
fetchDevices();
