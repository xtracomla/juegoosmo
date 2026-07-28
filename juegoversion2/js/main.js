document.addEventListener("DOMContentLoaded", () => {
  const buttons = document.querySelectorAll("nav button");
  const mainContent = document.getElementById("mainContent");

  buttons.forEach(button => {
    button.addEventListener("click", async () => {
      const formName = button.getAttribute("data-form");
      try {
        const response = await fetch(`forms/${formName}.html`);
        if (!response.ok) throw new Error("Error al cargar el formulario");
        const html = await response.text();
        mainContent.innerHTML = html;
      } catch (error) {
        mainContent.innerHTML = `<p style="color:red;">No se pudo cargar el formulario.</p>`;
        console.error(error);
      }
    });
  });
});
