document.addEventListener("DOMContentLoaded", () => {
    const btnLogin = document.getElementById("btn-tab-login");
    const btnRegistro = document.getElementById("btn-tab-registro");
    const formLogin = document.getElementById("form-login");
    const formRegistro = document.getElementById("form-registro");

    btnLogin.addEventListener("click", () => {
        formLogin.classList.remove("oculto");
        formRegistro.classList.add("oculto");
        btnLogin.classList.add("activo");
        btnRegistro.classList.remove("activo");
    });

    btnRegistro.addEventListener("click", () => {
        formRegistro.classList.remove("oculto");
        formLogin.classList.add("oculto");
        btnRegistro.classList.add("activo");
        btnLogin.classList.remove("activo");
    });

    document.querySelectorAll(".btn-toggle-pass").forEach((boton) => {
        boton.addEventListener("click", () => {
            const input = document.getElementById(boton.dataset.target);
            if (!input) return;

            const mostrar = input.type === "password";
            input.type = mostrar ? "text" : "password";

            boton.setAttribute("aria-pressed", String(mostrar));
            boton.setAttribute("aria-label", mostrar ? "Ocultar contraseña" : "Mostrar contraseña");

            boton.querySelector(".icono-ojo")?.classList.toggle("oculto", mostrar);
            boton.querySelector(".icono-ojo-cerrado")?.classList.toggle("oculto", !mostrar);
        });
    });
});