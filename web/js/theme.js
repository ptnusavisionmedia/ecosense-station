// Terapkan tema tersimpan sebelum render supaya tidak berkedip.
try { const t = localStorage.getItem("ecosense.theme"); if (t) document.documentElement.dataset.theme = t; } catch {}
