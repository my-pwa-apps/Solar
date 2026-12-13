const DAY = 86400000;

// The slider represents a UTC day within one year. Preview while dragging,
// then rebuild the orbital paths once when the user commits the change.
export function setupTimeline({ currentDate, seek, now }) {
    const panel = document.getElementById('timeline');
    if (!panel) return null;
    const slider = document.getElementById('timeline-day');
    const months = document.getElementById('timeline-months');
    const preview = document.getElementById('simulation-date');
    const yearButtons = panel.querySelectorAll('[data-years]');
    let start;
    let formatter;
    let language;
    let editing = false;

    function display(date) {
        const label = formatter.format(date);
        preview.textContent = label;
        preview.dateTime = date.toISOString().split('T')[0];
        slider.setAttribute('aria-valuetext', label);
        const percent = (100 * slider.valueAsNumber) / Number(slider.max);
        slider.style.setProperty('--elapsed', percent + '%');
    }

    function sync(date, scientific, dateFormat = formatter) {
        panel.hidden = !scientific;
        const valid = Number.isFinite(date.getTime());
        for (const button of yearButtons) button.disabled = !valid;
        if (!scientific || !valid) {
            editing = false;
            slider.disabled = true;
            return;
        }
        if (editing) return;
        slider.disabled = false;
        formatter = dateFormat;
        if (language !== document.documentElement.lang) {
            language = document.documentElement.lang;
            const shortMonth = new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' });
            months.replaceChildren(
                ...[0, 3, 6, 9, 11].map((month) => {
                    const label = document.createElement('span');
                    label.textContent = shortMonth.format(Date.UTC(2000, month, 1));
                    return label;
                })
            );
        }
        start = new Date(date);
        start.setUTCMonth(0, 1);
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setUTCFullYear(start.getUTCFullYear() + 1);
        slider.max = (end - start) / DAY - 1;
        slider.value = Math.floor((date - start) / DAY);
        display(date);
    }

    const selected = () => new Date(start.getTime() + slider.valueAsNumber * DAY);
    slider.addEventListener('input', () => {
        editing = true;
        display(selected());
    });
    slider.addEventListener('change', () => {
        editing = false;
        const date = selected();
        const clock = currentDate();
        date.setUTCHours(
            clock.getUTCHours(),
            clock.getUTCMinutes(),
            clock.getUTCSeconds(),
            clock.getUTCMilliseconds()
        );
        seek(date);
    });
    const cancel = () => {
        if (!editing) return;
        editing = false;
        sync(currentDate(), !panel.hidden);
    };
    slider.addEventListener('pointercancel', cancel);
    slider.addEventListener('blur', cancel);
    // A drag that ends on the original day may emit no change event.
    slider.addEventListener('pointerup', () => setTimeout(cancel, 0));
    panel.querySelector('[data-now]').addEventListener('click', now);
    for (const button of yearButtons) {
        button.addEventListener('click', () => {
            const date = currentDate();
            const month = date.getUTCMonth();
            date.setUTCFullYear(date.getUTCFullYear() + Number(button.dataset.years));
            if (date.getUTCMonth() !== month) date.setUTCDate(0); // Leap day → February 28.
            seek(date);
        });
    }
    return sync;
}
