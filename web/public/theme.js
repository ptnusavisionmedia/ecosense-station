// Terapkan tema tersimpan sebelum React render supaya tidak berkedip.
try { var t = localStorage.getItem("ecosense.theme"); if (t ? t === "dark" : true) document.documentElement.classList.add("dark"); } catch (e) {}
