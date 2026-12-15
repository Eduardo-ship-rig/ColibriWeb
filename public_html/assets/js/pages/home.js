// 1. Función para enviar los datos (se llama desde el botón en el HTML)
function enviarDatos() {
    var nombre = document.getElementById('nombreInput').value;
    var edad = document.getElementById('edadInput').value;

    // Validación rápida (opcional pero recomendada)
    if (!nombre || !edad) {
        document.getElementById('resultado').innerText = "Por favor, llena todos los campos.";
        return;
    }

    const url = `${window.APP_CONFIG.apiBaseUrl}/api/usuario?nombre=${nombre}&edad=${edad}`;

    // Mostramos un mensaje de carga mientras Java responde
    document.getElementById('resultado').innerText = "Conectando con Java...";

    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error("Error en el servidor Java");
            }
            return response.json();
        })
        .then(data => {
            console.log('Conexión exitosa:', data);
            document.getElementById('resultado').innerHTML =
                `<strong>Respuesta de Java:</strong><br>
                 UUID: ${data.uuid}<br>
                 Nombre: ${data.nombre}<br>
                 Edad: ${data.edad}<br>
                 Mensaje: ${data.mensaje}`;
        })
        .catch(error => {
            console.error('Error:', error);
            document.getElementById('resultado').innerText = "Error: No se pudo conectar con el backend. " + error.message;
        });
}

// 2. Prueba de conexión inicial (Opcional)
// Si quieres comprobar si el servidor Java está encendido apenas cargue la página:
document.addEventListener('DOMContentLoaded', () => {
    const artCard = document.querySelector('.home-art-card');
    const visual = artCard?.closest('.home-visual');
    const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (artCard && visual && supportsHover && !prefersReducedMotion) {
        let bounds;

        visual.addEventListener('pointerenter', () => {
            bounds = artCard.getBoundingClientRect();
        });

        visual.addEventListener('pointermove', (event) => {
            if (event.pointerType === 'touch') return;
            if (!bounds) bounds = artCard.getBoundingClientRect();

            const x = Math.max(-0.5, Math.min(0.5, (event.clientX - bounds.left) / bounds.width - 0.5));
            const y = Math.max(-0.5, Math.min(0.5, (event.clientY - bounds.top) / bounds.height - 0.5));

            artCard.style.setProperty('--tilt-x', `${-y * 24}deg`);
            artCard.style.setProperty('--tilt-y', `${x * 28}deg`);
            artCard.style.setProperty('--image-x', `${x * 5}px`);
            artCard.style.setProperty('--image-y', `${y * 5}px`);
            artCard.classList.add('is-tilting');
        });

        visual.addEventListener('pointerleave', () => {
            bounds = undefined;
            artCard.classList.remove('is-tilting');
            artCard.style.removeProperty('--tilt-x');
            artCard.style.removeProperty('--tilt-y');
            artCard.style.removeProperty('--image-x');
            artCard.style.removeProperty('--image-y');
        });
    }

    const urlPrueba = `${window.APP_CONFIG.apiBaseUrl}/api/usuario?nombre=Prueba&edad=0`;
    
    fetch(urlPrueba)
        .then(response => {
            if(response.ok) console.log('✅ El servidor Java está encendido y respondiendo.');
        })
        .catch(error => {
            console.warn('⏳ Esperando a que el servidor Java se encienda...');
        });
});