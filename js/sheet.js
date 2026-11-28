// Shared behaviour for every sheet: service worker, work filter,
// period stepper, sheet viewer and the contact form.
(function () {
    'use strict';

    // sw.js sits at the site root, one level above this file
    const siteRoot = new URL('..', document.currentScript.src);

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        navigator.serviceWorker.register(new URL('sw.js', siteRoot))
            .catch(err => console.error('ServiceWorker registration failed: ', err));
    }

    // Work catalogue: the legend filters sheets by type
    const filters = document.querySelector('[data-filters]');
    if (filters) {
        const works = document.querySelectorAll('[data-cat]');
        const showType = type => {
            filters.querySelectorAll('button').forEach(button => {
                button.setAttribute('aria-pressed', String(button.dataset.filter === type));
            });
            works.forEach(work => {
                work.hidden = type !== 'all' && work.dataset.cat !== type;
            });
        };

        filters.addEventListener('click', event => {
            const button = event.target.closest('button[data-filter]');
            if (button) showType(button.dataset.filter);
        });

        // Legend links on the index sheet arrive as projects.html#hazard
        const fromHash = location.hash.slice(1);
        if (fromHash && filters.querySelector(`[data-filter="${CSS.escape(fromHash)}"]`)) {
            showType(fromHash);
        }
    }

    // Peru series: step through the five periods
    document.querySelectorAll('[data-periods]').forEach(group => {
        const link = group.closest('[data-cat]').querySelector('a[data-sheet]');
        const image = link.querySelector('img');

        const showPeriod = () => {
            const period = group.querySelector(':checked');
            const base = group.dataset.periods + period.value;
            if (image.getAttribute('src') !== `${base}.webp`) image.src = `${base}.webp`;
            link.href = `${base}-lg.webp`;
            link.dataset.sheet = `Peru Wildfire, ${period.dataset.label}`;
        };

        group.addEventListener('change', showPeriod);
        // Browsers restore the chosen period on reload and back navigation without a change event
        window.addEventListener('pageshow', showPeriod);
    });

    // Sheet viewer: open a map full-screen to pan and zoom.
    // Without Leaflet or <dialog> the link simply opens the image.
    const viewer = document.getElementById('viewer');
    if (viewer && viewer.showModal) {
        const hint = viewer.querySelector('.viewer-hint');
        const hintText = hint.textContent;
        let map = null;

        document.addEventListener('click', event => {
            const link = event.target.closest('a[data-sheet]');
            if (!link || !window.L || event.metaKey || event.ctrlKey || event.shiftKey) return;

            // Without a usable size the link is left alone and opens the image
            const [width, height] = (link.dataset.size || '').split('x').map(Number);
            if (!width || !height) return;
            event.preventDefault();

            const bounds = [[0, 0], [height, width]];
            const preview = link.querySelector('img');

            viewer.querySelector('[data-viewer-title]').textContent = link.dataset.sheet;
            hint.textContent = hintText;
            viewer.showModal();

            map = L.map('viewer-map', {
                crs: L.CRS.Simple,
                minZoom: -5,
                maxZoom: 1,
                zoomSnap: 0.25,
                attributionControl: false,
                maxBounds: bounds,
                maxBoundsViscosity: 1
            });
            // The card image is already loaded, so it stands in until the full sheet arrives
            L.imageOverlay(preview.currentSrc || preview.src, bounds).addTo(map);
            L.imageOverlay(link.href, bounds, { alt: preview.alt })
                .on('error', () => {
                    hint.textContent = 'The full-size sheet could not be loaded, so this is the smaller copy.';
                })
                .addTo(map);
            map.fitBounds(bounds);
            map.setMinZoom(map.getZoom());

            // On a tall screen the sheet opens filling the frame; zooming out still shows it whole
            const frame = map.getSize();
            if (frame.y > frame.x) {
                map.setView([height / 2, width / 2], map.getBoundsZoom(bounds, true), { animate: false });
            }
        });

        viewer.addEventListener('close', () => {
            if (map) map.remove();
            map = null;
        });
    }

    // Contact form: compose the message in the visitor's own email app
    const form = document.getElementById('contact-form');
    if (form) {
        const status = form.querySelector('[role="status"]');
        const fields = [...form.querySelectorAll('input, textarea')];

        const problemWith = field => {
            const name = field.labels[0].textContent;
            if (field.validity.valueMissing) return `${name} is required.`;
            if (field.validity.typeMismatch) return 'Enter an email address, such as name@example.org.';
            if (field.validity.tooShort) return `${name} needs at least ${field.minLength} characters.`;
            return field.validationMessage;
        };

        // Writes a field's problem beside it; returns true when the field is valid
        const check = field => {
            const valid = field.validity.valid;
            field.setAttribute('aria-invalid', String(!valid));
            document.getElementById(`${field.id}-error`).textContent = valid ? '' : problemWith(field);
            return valid;
        };

        // With scripting on, problems are spelled out beside each field
        // instead of in the browser's passing bubble
        form.noValidate = true;
        fields.forEach(field => {
            field.addEventListener('input', () => {
                if (field.getAttribute('aria-invalid') === 'true') check(field);
            });
        });

        form.addEventListener('submit', event => {
            event.preventDefault();

            const invalid = fields.filter(field => !check(field));
            if (invalid.length) {
                status.textContent = 'Nothing has been opened yet. Fix the fields marked above, then try again.';
                invalid[0].focus();
                return;
            }

            const data = new FormData(form);
            const body = `Name: ${data.get('name')}\nEmail: ${data.get('email')}\n\n${data.get('message')}`;

            location.href = `${form.action}?subject=${encodeURIComponent(data.get('subject'))}&body=${encodeURIComponent(body)}`;
            status.textContent = 'Your email app should open with this message ready to send. If nothing opens, write to annanshrestha1@gmail.com.';
        });
    }
})();
