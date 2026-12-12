// Central icon registry: real SVG files from public/icons (Lucide, ISC license).
// Fetch once at startup, then reuse the same markup everywhere.
const cache = {};

async function loadIcon(name) {
    if (cache[name]) return cache[name];
    const res = await fetch(`/icons/${name}.svg`);
    const svg = await res.text();
    // Strip width/height so CSS controls sizing.
    const cleaned = svg
        .replace(/\s*width="24"\s*/, ' ')
        .replace(/\s*height="24"\s*/, ' ')
        .replace('<svg ', '<svg class="icon-svg" ');
    cache[name] = cleaned;
    return cleaned;
}

export const Icons = {
    // Insert icon markup into an element. Returns the element.
    async set(el, name) {
        el.innerHTML = await loadIcon(name);
        return el;
    },

    // Return raw markup (must be awaited; callers embed in innerHTML).
    async get(name) {
        return loadIcon(name);
    }
};
