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
    const urlPrueba = `${window.APP_CONFIG.apiBaseUrl}/api/usuario?nombre=Prueba&edad=0`;
    
    fetch(urlPrueba)
        .then(response => {
            if(response.ok) console.log('✅ El servidor Java está encendido y respondiendo.');
        })
        .catch(error => {
            console.warn('⏳ Esperando a que el servidor Java se encienda...');
        });
});