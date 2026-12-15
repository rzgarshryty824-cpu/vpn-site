import { supabase } from "./supabase.js";

const $ = (id) => document.getElementById(id);
const toast = $("toast");
function showToast(msg, type = "success") {
  toast.textContent = msg;
  toast.className = `toast show ${type}`;
  setTimeout(() => toast.classList.remove("show"), 2500);
}

/* ---------- Theme ---------- */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem("theme", t);
  $("themeToggle").textContent = t === "dark" ? "🌙" : "☀️";
}
$("themeToggle").addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});
applyTheme(localStorage.getItem("theme") || "dark");

/* ---------- Auth Guard ---------- */
const { data: { session } } = await supabase.auth.getSession();
if (!session) location.href = "login.html";

const { data: profile } = await supabase
  .from("profiles").select("is_admin").eq("id", session.user.id).single();

if (!profile?.is_admin) { alert("فقط ادمین دسترسی دارد"); location.href = "index.html"; }

/* ---------- Tabs ---------- */
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    $(`tab-${tab.dataset.tab}`).classList.add("active");
  });
});

/* ---------- Dashboard ---------- */
async function loadDashboard() {
  const [{ count: cCount }, { count: fCount }, { count: tCount }] = await Promise.all([
    supabase.from("configs").select("*", { count: "exact", head: true }),
    supabase.from("files").select("*", { count: "exact", head: true }),
    supabase.from("tickets").select("*", { count: "exact", head: true })
  ]);
  $("dashStats").innerHTML = `
    <div class="stat-card"><span class="stat-value">${cCount||0}</span><span class="stat-label">کانفیگ‌ها</span></div>
    <div class="stat-card"><span class="stat-value">${fCount||0}</span><span class="stat-label">فایل‌ها</span></div>
    <div class="stat-card"><span class="stat-value">${tCount||0}</span><span class="stat-label">تیکت‌ها</span></div>
  `;
}

/* ---------- Configs ---------- */
$("configForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button");
  btn.disabled = true;

  const { error } = await supabase.from("configs").insert({
    name: $("cfgName").value.trim(),
    type: $("cfgType").value,
    category: $("cfgCategory").value.trim() || "عمومی",
    config: $("cfgConfig").value.trim(),
    expires_at: $("cfgExpires").value || null,
    active: $("cfgActive").checked
  });

  if (error) showToast("خطا: " + error.message, "error");
  else { showToast("کانفیگ اضافه شد ✅"); e.target.reset(); loadAdminConfigs(); }
  btn.disabled = false;
});

async function loadAdminConfigs() {
  const { data } = await supabase.from("configs").select("*").order("id", { ascending: false });
  if (!data) return;
  $("adminConfigs").innerHTML = data.map(c => `
    <div class="card">
      <div class="card-head">
        <div class="card-title">${c.name}</div>
        <span class="badge ${c.type}">${c.type}</span>
      </div>
      <div class="config-text">${c.config}</div>
      <div class="card-actions">
        <button class="btn btn-ghost toggle-cfg" data-id="${c.id}" data-active="${c.active}">
          ${c.active ? "غیرفعال کن" : "فعال کن"}
        </button>
        <button class="btn btn-danger del-cfg" data-id="${c.id}">🗑️</button>
      </div>
    </div>
  `).join("");

  document.querySelectorAll(".del-cfg").forEach(b => b.addEventListener("click", async () => {
    if (!confirm("حذف شود؟")) return;
    await supabase.from("configs").delete().eq("id", b.dataset.id);
    showToast("حذف شد ✅"); loadAdminConfigs();
  }));

  document.querySelectorAll(".toggle-cfg").forEach(b => b.addEventListener("click", async () => {
    const active = b.dataset.active === "true";
    await supabase.from("configs").update({ active: !active }).eq("id", b.dataset.id);
    loadAdminConfigs();
  }));
}

/* ---------- Files ---------- */
$("fileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("uploadBtn");
  btn.disabled = true;
  btn.textContent = "در حال آپلود...";

  const file = $("fileInput").files[0];
  const filePath = `${Date.now()}_${file.name}`;

  const { error: upErr } = await supabase.storage.from("npv-files").upload(filePath, file);
  if (upErr) { showToast("خطا در آپلود: " + upErr.message, "error"); btn.disabled = false; btn.textContent = "آپلود فایل"; return; }

  const { error: dbErr } = await supabase.from("files").insert({
    title: $("fileTitle").value.trim(),
    description: $("fileDesc").value.trim(),
    category: $("fileCategory").value.trim() || "عمومی",
    file_path: filePath,
    file_size: file.size
  });

  if (dbErr) showToast("خطا در ثبت: " + dbErr.message, "error");
  else { showToast("فایل آپلود شد ✅"); e.target.reset(); loadAdminFiles(); }
  btn.disabled = false;
  btn.textContent = "آپلود فایل";
});

async function loadAdminFiles() {
  const { data } = await supabase.from("files").select("*").order("id", { ascending: false });
  if (!data) return;
  $("adminFiles").innerHTML = data.map(f => {
    const { data: urlData } = supabase.storage.from("npv-files").getPublicUrl(f.file_path);
    return `
      <div class="card">
        <div class="card-head"><div class="card-title">${f.title}</div></div>
        <div class="card-meta"><span>📥 ${f.downloads||0}</span></div>
        <div class="card-actions">
          <a class="btn btn-ghost" href="${urlData.publicUrl}" target="_blank">دانلود</a>
          <button class="btn btn-danger del-file" data-id="${f.id}" data-path="${f.file_path}">🗑️</button>
        </div>
      </div>
    `;
  }).join("");

  document.querySelectorAll(".del-file").forEach(b => b.addEventListener("click", async () => {
    if (!confirm("حذف شود؟")) return;
    await supabase.storage.from("npv-files").remove([b.dataset.path]);
    await supabase.from("files").delete().eq("id", b.dataset.id);
    showToast("حذف شد ✅"); loadAdminFiles();
  }));
}

/* ---------- Users ---------- */
$("userForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("newUserEmail").value.trim();
  const password = $("newUserPass").value;

  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) { showToast("خطا: " + error.message, "error"); return; }
  showToast("کاربر ساخته شد ✅ (اگر ایمیل تأیید نیاز دارد، از پنل Supabase تأیید کن)");
  e.target.reset();
  loadUsers();
});

async function loadUsers() {
  const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
  if (!data) return;
  $("usersList").innerHTML = data.map(u => `
    <div class="card">
      <div class="card-head">
        <div class="card-title">${u.username || "بدون نام"}</div>
        <span class="badge ${u.is_admin ? "v2ray" : "other"}">${u.is_admin ? "ادمین" : "کاربر"}</span>
      </div>
      <div class="card-actions">
        ${u.is_admin ? "" : `<button class="btn btn-danger del-user" data-id="${u.id}">🗑️ حذف</button>`}
      </div>
    </div>
  `).join("");
}

/* ---------- Tickets ---------- */
async function loadTickets() {
  const { data } = await supabase.from("tickets").select("*").order("created_at", { ascending: false });
  if (!data) return;
  $("ticketsList").innerHTML = data.map(t => `
    <div class="card">
      <div class="card-head">
        <div class="card-title">${t.subject}</div>
        <span class="badge ${t.status === "open" ? "other" : t.status === "answered" ? "v2ray" : "inactive-badge"}">${t.status}</span>
      </div>
      <p style="font-size:.85rem;color:var(--text-dim)">${t.user_email}</p>
      <p style="margin:10px 0">${t.message}</p>
      ${t.reply ? `<p style="background:var(--bg-elev);padding:10px;border-radius:8px;font-size:.85rem">پاسخ: ${t.reply}</p>` : ""}
      <div class="card-actions">
        <button class="btn btn-primary reply-ticket" data-id="${t.id}">پاسخ</button>
      </div>
    </div>
  `).join("");

  document.querySelectorAll(".reply-ticket").forEach(b => b.addEventListener("click", async () => {
    const reply = prompt("متن پاسخ:");
    if (!reply) return;
    await supabase.from("tickets").update({ reply, status: "answered" }).eq("id", b.dataset.id);
    showToast("پاسخ ثبت شد ✅"); loadTickets();
  }));
}

/* ---------- Announcement ---------- */
$("announceForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  await supabase.from("announcements").update({ active: false }).eq("active", true);
  await supabase.from("announcements").insert({ message: $("announceMsg").value.trim(), active: true });
  showToast("اطلاعیه ذخیره شد ✅"); e.target.reset(); loadAnnouncements();
});

async function loadAnnouncements() {
  const { data } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
  if (!data) return;
  $("announceList").innerHTML = data.map(a => `
    <div class="card">
      <div class="card-head">
        <div class="card-title">${a.message}</div>
        <span class="badge ${a.active ? "v2ray" : "inactive-badge"}">${a.active ? "فعال" : "غیرفعال"}</span>
      </div>
      <div class="card-actions">
        <button class="btn btn-danger del-ann" data-id="${a.id}">🗑️</button>
      </div>
    </div>
  `).join("");
  document.querySelectorAll(".del-ann").forEach(b => b.addEventListener("click", async () => {
    await supabase.from("announcements").delete().eq("id", b.dataset.id);
    loadAnnouncements();
  }));
}

/* ---------- Sub links ---------- */
let subLinks = [];
async function loadSubs() {
  const { data } = await supabase.from("settings").select("*").eq("key", "sub_links");
  if (data?.[0]?.value) { try { subLinks = JSON.parse(data[0].value); } catch { subLinks = []; } }
  renderSubs();
}

function renderSubs() {
  $("subsList").innerHTML = subLinks.map((l, i) => `
    <div class="card">
      <div class="card-head"><div class="card-title">${l.name}</div></div>
      <div class="config-text">${l.url}</div>
      <div class="card-actions">
        <button class="btn btn-danger del-sub" data-i="${i}">🗑️</button>
      </div>
    </div>
  `).join("");
  document.querySelectorAll(".del-sub").forEach(b => b.addEventListener("click", async () => {
    subLinks.splice(Number(b.dataset.i), 1);
    await saveSubs();
  }));
}

async function saveSubs() {
  await supabase.from("settings").upsert({ key: "sub_links", value: JSON.stringify(subLinks) });
  renderSubs();
}

$("subForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  subLinks.push({ name: $("subName").value.trim(), url: $("subUrl").value.trim() });
  await saveSubs();
  showToast("لینک اضافه شد ✅"); e.target.reset();
});

/* ---------- Init ---------- */
loadDashboard();
loadAdminConfigs();
loadAdminFiles();
loadUsers();
loadTickets();
loadAnnouncements();
loadSubs();