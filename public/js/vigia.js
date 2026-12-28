addEventListener("load", () => {
  setTimeout(() => {
    try {
      const veces = +(sessionStorage.getItem("recargas") ?? 0);
      if (document.documentElement.dataset.listo) return sessionStorage.removeItem("recargas");
      if (veces >= 3) return;
      sessionStorage.setItem("recargas", veces + 1);
      location.reload();
    } catch {}
  }, 5000);
});
