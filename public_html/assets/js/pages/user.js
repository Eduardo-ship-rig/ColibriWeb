const url = `${window.APP_CONFIG.apiBaseUrl}/api/user`;

fetch(url)
    .then(response => {
        if (!response.ok) {
            throw new Error(`Error HTTP ${response.status}`);
        }
        return response.json();
    })
    .then(data => {
        console.log('Conexión exitosa:', data);
        document.getElementById('resultado').innerHTML =
            `<strong>Respuesta de Java:</strong><br>UUID: ${data.uuid ?? 'N/A'}`;
    })
    .catch(error => {
        console.error('Error:', error);
        document.getElementById('resultado').innerText =
            `Error: No se pudo conectar con el backend. ${error.message}`;
    });