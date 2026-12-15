import { supabase } from "./supabase.js";

const $ = (id) => document.getElementById(id);
const toast = $("toast");

function showToast(msg, type = "success") {
  toast.textContent = msg;
  toast.className = `toast show ${type}`;
  setTimeout(() => toast.classList.remove("show"), 2200);
}

/* ---------- Theme ---------- */
const themeBtn = $("themeToggle");
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem("theme", t);
  themeBtn.textContent = t === "dark" ? "🌙" : "☀️";
}
themeBtn.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});
applyTheme(localStorage.getItem("theme") || "dark");

/* ---------- Auth Guard ---------- */
const { data: { session } } = await supabase.auth.getSession();
if (!session) location.href = "login.html";

$("userEmail").textContent = session.user.email;

const { data: profile } = await supabase
  .from("profiles").select("is_admin").eq("id", session.user.id).single();

if (profile?.is_admin) $("adminLink").style.display = "grid";

$("logoutBtn").addEventListener("click", async () => {
  await supabase.auth.signOut();
  location.href = "login.html";
});

/* ---------- Announcement ---------- */
async function loadAnnouncement() {
  const { data } = await supabase
    .from("announcements").select("message").eq("active", true)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (data) {
    $("announcement").innerHTML = `📢 ${data.message}`;
    $("announcement").style.display = "flex";
  }
}

/* ---------- Configs ---------- */
let configsData = [];

async function loadConfigs() {
  const { data, error } = await supabase
    .from("configs").select("*").order("updated", { ascending: false });
  if (error) { showToast("خطا در بارگذاری کانفیگ‌ها", "error"); return; }
  configsData = data || [];
  renderConfigs();
}

const typeLabels = { v2ray: "V2Ray", npv: "Npv Tunnel", other: "سایر" };

function isExpired(c) {
  return c.expires_at && new Date(c.expires_at) < new Date();
}

function renderConfigs() {
  const q = $("search").value.trim().toLowerCase();
  const type = document.querySelector(".chip.active").dataset.filter;
  const sort = $("sort").value;

  let list = [...configsData];
  if (type !== "all") list = list.filter(c => c.type === type);
  if (q) list = list.filter(c => c.name.toLowerCase().includes(q) || c.config.toLowerCase().includes(q));

  switch (sort) {
    case "newest": list.sort((a,b) => new Date(b.updated) - new Date(a.updated)); break;
    case "oldest": list.sort((a,b) => new Date(a.updated) - new Date(b.updated)); break;
    case "name": list.sort((a,b) => a.name.localeCompare(b.name, "fa")); break;
    case "popular": list.sort((a,b) => (b.copies||0) - (a.copies||0)); break;
  }

  $("statTotal").textContent = configsData.length;
  $("statActive").textContent = configsData.filter(c => c.active && !isExpired(c)).length;
  $("statInactive").textContent = configsData.filter(c => !c.active || isExpired(c)).length;
  $("statCopies").textContent = configsData.reduce((s,c) => s + (c.copies||0), 0);

  if (!list.length) {
    $("configs").innerHTML = "";
    $("emptyConfigs").style.display = "block";
    return;
  }
  $("emptyConfigs").style.display = "none";

  $("configs").innerHTML = list.map(c => {
    const expired = isExpired(c);
    const inactive = !c.active || expired;

    const badge = expired
      ? `<span class="badge expired-badge">منقضی شده</span>`
      : c.active
        ? `<span class="badge ${c.type}">${typeLabels[c.type]}</span>`
        : `<span class="badge inactive-badge">غیرفعال</span>`;

    return `
      <div class="card ${expired ? "expired" : ""}">
        <div class="card-head">
          <div class="card-title">
            <span class="dot ${inactive ? "inactive" : ""}"></span>
            ${c.name}
          </div>
          ${badge}
        </div>
        <div class="config-text">${c.config}</div>
        <div class="card-meta">
          <span>📅 ${c.updated}</span>
          <span>📋 ${c.copies||0} کپی</span>
          ${c.category ? `<span>🏷️ ${c.category}</span>` : ""}
          ${c.expires_at ? `<span>⏳ ${c.expires_at}</span>` : ""}
        </div>
        <div class="card-actions">
          <button class="btn btn-primary copy-btn" data-config="${encodeURIComponent(c.config)}" data-id="${c.id}" ${inactive ? "disabled" : ""}>
            📋 کپی کانفیگ
          </button>
          <button class="btn btn-ghost qr-btn" data-config="${encodeURIComponent(c.config)}" data-name="${c.name}">
            QR
          </button>
        </div>
      </div>
    `;
  }).join("");

  bindConfigEvents();
}

function bindConfigEvents() {
  document.querySelectorAll(".copy-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const cfg = decodeURIComponent(btn.dataset.config);
      const id = btn.dataset.id;
      await navigator.clipboard.writeText(cfg);
      btn.textContent = "✅ کپی شد!";
      btn.classList.add("copied");

      const { data } = await supabase.from("configs").select("copies").eq("id", id).single();
      await supabase.from("configs").update({ copies: (data?.copies || 0) + 1 }).eq("id", id);

      setTimeout(() => { btn.textContent = "📋 کپی کانفیگ"; btn.classList.remove("copied"); loadConfigs(); }, 1200);
    });
  });

  document.querySelectorAll(".qr-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      openQR(btn.dataset.name, decodeURIComponent(btn.dataset.config));
    });
  });
}

$("search").addEventListener("input", renderConfigs);
$("sort").addEventListener("change", renderConfigs);
$("filterChips").addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
  chip.classList.add("active");
  renderConfigs();
});

/* ---------- QR ---------- */
function openQR(name, text) {
  $("qrTitle").textContent = name;
  $("qrCode").innerHTML = "";
  new QRCode($("qrCode"), { text, width: 220, height: 220 });
  $("qrModal").classList.add("open");
}
$("qrClose").addEventListener("click", () => $("qrModal").classList.remove("open"));
$("qrModal").addEventListener("click", e => { if (e.target === $("qrModal")) $("qrModal").classList.remove("open"); });

/* ---------- Files ---------- */
async function loadFiles() {
  const { data, error } = await supabase.from("files").select("*").order("created_at", { ascending: false });
  if (error) return;
  if (!data?.length) {
    $("files").innerHTML = "";
    $("emptyFiles").style.display = "block";
    return;
  }
  $("emptyFiles").style.display = "none";

  $("files").innerHTML = data.map(f => {
    const { data: urlData } = supabase.storage.from("npv-files").getPublicUrl(f.file_path);
    const sizeMB = f.file_size ? (f.file_size / 1024 / 1024).toFixed(2) + " MB" : "";
    return `
      <div class="card">
        <div class="card-head">
          <div class="card-title">${f.title}</div>
          <span class="badge other">${sizeMB}</span>
        </div>
        ${f.description ? `<p style="color:var(--text-dim);font-size:0.85rem;margin-bottom:10px;">${f.description}</p>` : ""}
        <div class="card-meta">
          <span>📥 ${f.downloads||0} دانلود</span>
          ${f.category ? `<span>🏷️ ${f.category}</span>` : ""}
        </div>
        <div class="card-actions">
          <a class="btn btn-primary" href="${urlData.publicUrl}" download onclick="incrementDownloads(${f.id})">⬇️ دانلود</a>
        </div>
      </div>
    `;
  }).join("");
}

window.incrementDownloads = async (id) => {
  const { data } = await supabase.from("files").select("downloads").eq("id", id).single();
  if (data) await supabase.from("files").update({ downloads: (data.downloads || 0) + 1 }).eq("id", id);
};

/* ---------- Sub Links ---------- */
async function loadSubLinks() {
  const { data } = await supabase.from("settings").select("*").eq("key", "sub_links");
  const container = $("subLinks");
  let links = [];
  if (data?.[0]?.value) {
    try { links = JSON.parse(data[0].value); } catch {}
  }
  if (!links.length) {
    container.innerHTML = `<p style="color:var(--text-dim);text-align:center">لینک سابسکریپشنی تنظیم نشده</p>`;
    return;
  }
  container.innerHTML = links.map(l => `
    <div class="card">
      <div class="card-head"><div class="card-title">${l.name}</div></div>
      <div class="config-text">${l.url}</div>
      <div class="card-actions">
        <button class="btn btn-primary sub-copy" data-url="${encodeURIComponent(l.url)}">📋 کپی لینک</button>
      </div>
    </div>
  `).join("");
  document.querySelectorAll(".sub-copy").forEach(b => b.addEventListener("click", async () => {
    await navigator.clipboard.writeText(decodeURIComponent(b.dataset.url));
    showToast("لینک کپی شد ✅");
  }));
}

/* ---------- Ticket ---------- */
$("ticketForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { error } = await supabase.from("tickets").insert({
    user_id: session.user.id,
    user_email: session.user.email,
    subject: $("ticketSubject").value.trim(),
    message: $("ticketMessage").value.trim()
  });
  if (error) showToast("خطا در ارسال", "error");
  else { showToast("پیام ارسال شد ✅"); e.target.reset(); }
});

/* ---------- Tabs ---------- */
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    $(`tab-${tab.dataset.tab}`).classList.add("active");
  });
});

/* ---------- Init ---------- */
$("year").textContent = new Date().getFullYear();
loadAnnouncement();
loadConfigs();
loadFiles();
loadSubLinks();