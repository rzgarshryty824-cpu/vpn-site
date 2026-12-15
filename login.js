import { supabase } from "./supabase.js";

const form = document.getElementById("loginForm");
const btn = document.getElementById("loginBtn");
const toast = document.getElementById("toast");

function showToast(msg, type = "error") {
  toast.textContent = msg;
  toast.className = `toast show ${type}`;
  setTimeout(() => toast.classList.remove("show"), 2500);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  btn.disabled = true;
  btn.textContent = "در حال ورود...";
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  
  if (error) {
    showToast("ایمیل یا رمز اشتباه است", "error");
    btn.disabled = false;
    btn.textContent = "ورود";
    return;
  }
  showToast("خوش آمدی! ✅", "success");
  setTimeout(() => location.href = "index.html", 600);
});

supabase.auth.getSession().then(({ data }) => {
  if (data.session) location.href = "index.html";
});