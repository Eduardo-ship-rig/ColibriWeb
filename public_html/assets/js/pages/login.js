document.addEventListener("DOMContentLoaded", () => {
    const btnLogin = document.getElementById("btn-tab-login");
    const btnRegistro = document.getElementById("btn-tab-registro");
    const formLogin = document.getElementById("form-login");
    const formRegistro = document.getElementById("form-registro");
    const mensajeAuth = document.getElementById("mensaje-auth");

    const mostrarMensaje = (texto, tipo = "") => {
        mensajeAuth.textContent = texto;
        mensajeAuth.classList.add("visible");
        mensajeAuth.classList.toggle("error", tipo === "error");
        mensajeAuth.classList.toggle("exito", tipo === "exito");
    };

    const limpiarMensaje = () => {
        mensajeAuth.textContent = "";
        mensajeAuth.classList.remove("visible", "error", "exito");
    };

    btnLogin.addEventListener("click", () => {
        formLogin.classList.remove("oculto");
        formRegistro.classList.add("oculto");
        btnLogin.classList.add("activo");
        btnRegistro.classList.remove("activo");
        limpiarMensaje();
    });

    btnRegistro.addEventListener("click", () => {
        formRegistro.classList.remove("oculto");
        formLogin.classList.add("oculto");
        btnRegistro.classList.add("activo");
        btnLogin.classList.remove("activo");
        limpiarMensaje();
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
    
    
    

    formRegistro.addEventListener("submit", async (event) => {
        event.preventDefault();

        const nombre = document.getElementById("reg-nombre").value;
        const email = document.getElementById("reg-correo").value;
        const password = document.getElementById("reg-password").value;
        const confirmar = document.getElementById("reg-confirmar").value;

        if (password !== confirmar) {
            mostrarMensaje("Las contraseñas no coinciden.", "error");
            return;
        }

        const datosRegistro = {
            nombre,
            username: email.split("@")[0],
            email,
            password,
            mode: "USER"
        };

        mostrarMensaje("Creando cuenta...");

        try {
            const response = await fetch(
                `${window.APP_CONFIG.apiBaseUrl}/api/usuario/registrar`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(datosRegistro)
                }
            );

            const responseText = await response.text();
            let data = {};
            if (responseText) {
                try {
                    data = JSON.parse(responseText);
                } catch {
                    data = { error: responseText };
                }
            }

            if (!response.ok) {
                const errorMessage = data && typeof data.error === "string"
                    ? data.error
                    : `Error al registrar (HTTP ${response.status}).`;
                mostrarMensaje(errorMessage, "error");
                return;
            }

            mostrarMensaje("¡Cuenta creada con éxito! Ya puedes iniciar sesión.", "exito");
            formRegistro.reset();
            setTimeout(() => btnLogin.click(), 2000);
        } catch (error) {
            console.error("Error al registrar:", error);
            mostrarMensaje("No se pudo conectar con el servidor.", "error");
        }
    });

    formLogin.addEventListener("submit", (event) => {
        event.preventDefault();
        mostrarMensaje("La conexión de inicio de sesión con el backend aún está pendiente.");
    });
});
