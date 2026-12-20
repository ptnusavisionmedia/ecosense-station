// Terapkan tema tersimpan sebelum React render supaya tidak berkedip.
try { var t = localStorage.getItem("ecosense.theme"); if (t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches) document.documentElement.classList.add("dark"); } catch (e) {}
