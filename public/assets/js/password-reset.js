const requestForm = document.getElementById("request-reset");
const resetForm = document.getElementById("reset-password");
const form = requestForm || resetForm;
const errorMessage = document.getElementById("recovery-error");
const statusMessage = document.getElementById("recovery-status");
const requestNewLink = document.getElementById("request-new-link");
const passwordHint = document.getElementById("password-hint");
const token = location.hash.slice(1);

api.get("/toko").then(({ data }) => {
  if (data?.nama) document.querySelector(".recovery-brand").textContent = data.nama;
  const help = document.getElementById("recovery-help");
  const phone = String(data?.wa || "").replace(/\D/g, "");
  if (help && phone) {
    help.querySelector("a").href = `https://wa.me/${phone}?text=${encodeURIComponent("Halo, saya perlu bantuan reset kata sandi akun SORTIK.")}`;
    help.hidden = false;
  }
});

function showRecoveryError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function showRecoveryStatus(message) {
  statusMessage.textContent = message;
  statusMessage.hidden = false;
  statusMessage.focus();
}

if (resetForm) {
  window.addEventListener("hashchange", () => location.reload());
  if (/^[a-f0-9]{64}$/.test(token)) {
    resetForm.hidden = false;
  } else {
    passwordHint.hidden = true;
    showRecoveryError("Buka tautan reset dari email Anda atau minta tautan baru.");
    requestNewLink.hidden = false;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorMessage.hidden = true;
  statusMessage.hidden = true;
  const button = form.querySelector("button");
  if (button.disabled) return;

  if (resetForm && form.elements.password.value !== form.elements.confirmation.value) {
    showRecoveryError("Kedua kata sandi harus sama.");
    form.elements.confirmation.focus();
    return;
  }

  const label = button.textContent;
  button.disabled = true;
  button.textContent = requestForm ? "Mengirim…" : "Menyimpan…";
  const result = requestForm
    ? await api.post("/lupa-sandi", { email: form.elements.email.value.trim() })
    : await api.post("/atur-sandi", { token, sandi: form.elements.password.value });
  button.disabled = false;
  button.textContent = label;

  if (result.error) {
    showRecoveryError(result.error);
    if (resetForm && result.status === 410) {
      form.reset();
      form.hidden = true;
      passwordHint.hidden = true;
      requestNewLink.hidden = false;
      requestNewLink.querySelector("a").focus();
    }
    return;
  }

  if (requestForm) {
    showRecoveryStatus("Jika email ini terdaftar, kami akan mengirim tautan reset. Periksa kotak masuk dan folder spam.");
    return;
  }

  history.replaceState(null, "", location.pathname);
  form.reset();
  form.hidden = true;
  passwordHint.hidden = true;
  requestNewLink.hidden = true;
  showRecoveryStatus("Kata sandi berhasil diubah. Silakan masuk kembali.");
});
