document.addEventListener('DOMContentLoaded', async () => {
    try {
        // Detecta si la URL actual incluye la carpeta "pages"
        const enCarpetaPages = window.location.pathname.includes('/pages/');
        
        // Si está en pages, sube un nivel (../). Si está en la raíz, busca normal.
        const rutaNavbar = enCarpetaPages ? '../components/navbar.html' : 'components/navbar.html';

        const response = await fetch(rutaNavbar);
        if (!response.ok) throw new Error('No se pudo cargar navbar.html');
        
        const html = await response.text();
        document.getElementById('navbar-container').innerHTML = html;

        // Efecto scroll
        window.addEventListener('scroll', function () {
            const navbar = document.getElementById('miNavbar');
            if (!navbar) return;
            if (window.scrollY > 10) navbar.classList.add('scrolled');
            else navbar.classList.remove('scrolled');
        });

    } catch (error) {
        console.error('Error cargando navbar:', error);
    }
});