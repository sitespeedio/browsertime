export const clsHighlightScript = `
(function(options) {
    const rectColor = options.color;
    const limit = options.limit;
    const observer = new PerformanceObserver(list => {});
    observer.observe({ type: 'layout-shift', buffered: true });
    const entries = observer.takeRecords();
    if (entries.length > 0) {
        const canvas = document.createElement('canvas');
        canvas.style.width='100%';
        canvas.style.height='100%';
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        canvas.style.position='absolute';
        canvas.style.left=0;
        canvas.style.top=0;
        canvas.style.zIndex=2147483646;
        canvas.id = "browsertime-ls";
        document.body.appendChild(canvas);
        const context = canvas.getContext('2d');

        function clip(clientRect) {
            const x = Math.max(0, clientRect.x);
            const y = Math.max(0, clientRect.y);
            return {
                x,
                y,
                width: Math.min(clientRect.x + clientRect.width, window.innerWidth) - x,
                height: Math.min(clientRect.y + clientRect.height, window.innerHeight) - y
            };
        }

        // Each rectangle needs its own path: without beginPath every fill and
        // stroke also paints all the rectangles before it again.
        function paintRectangle(clientRect, color, dashed) {
            const r = clip(clientRect);
            if (r.width <= 0 || r.height <= 0) {
                return;
            }
            context.beginPath();
            context.rect(r.x, r.y, r.width, r.height);
            // A fill over most of the screen hides the page, so large
            // elements only get the outline
            if (!dashed && r.width * r.height < window.innerWidth * window.innerHeight / 2) {
                context.fillStyle = color;
                context.globalAlpha = 0.1;
                context.fill();
            }
            context.globalAlpha = 1.0;
            context.strokeStyle = color;
            context.lineWidth = 3;
            context.setLineDash(dashed ? [8, 6] : []);
            context.stroke();
        }

        // Use the same session window as the CLS score: a new session starts
        // after a gap of more than 1 s or when the session is longer than 5 s.
        // The worst session is the one that gives the score.
        let worstSession = [];
        let worstScore = 0;
        let session = [];
        let sessionScore = 0;
        let firstTs = Number.NEGATIVE_INFINITY;
        let prevTs = Number.NEGATIVE_INFINITY;

        for (let entry of entries) {
            if (entry.hadRecentInput) {
                continue;
            }
            if (entry.startTime - firstTs > 5000 || entry.startTime - prevTs > 1000) {
                firstTs = entry.startTime;
                session = [];
                sessionScore = 0;
            }
            prevTs = entry.startTime;
            session.push(entry);
            sessionScore += entry.value;
            if (sessionScore > worstScore) {
                worstScore = sessionScore;
                worstSession = session;
            }
        }

        // One box for each element, also when it moved in many shifts: the
        // dashed box is where it was before its first shift, the solid box
        // where it was after its last shift. The limit is for the sum of the
        // shifts of the element: an animation can move an element in many
        // small shifts.
        const elements = new Map();
        for (let entry of worstSession) {
            for (let source of entry.sources) {
                if (source.previousRect && source.currentRect) {
                    const key = source.node || JSON.stringify(source.previousRect);
                    const element = elements.get(key);
                    if (element) {
                        element.score += entry.value;
                        element.currentRect = source.currentRect;
                    } else {
                        elements.set(key, {
                            score: entry.value,
                            previousRect: source.previousRect,
                            currentRect: source.currentRect
                        });
                    }
                }
            }
        }

        const labelHeight = 30;
        const placedLabels = [];
        const sorted = [...elements.values()]
            .filter(element => element.score > limit)
            .sort((a, b) => b.score - a.score);
        for (let element of sorted) {
            paintRectangle(element.previousRect, rectColor, true);
            paintRectangle(element.currentRect, rectColor, false);
        }
        context.font = "bolder 24px Arial";
        context.setLineDash([]);
        for (let element of sorted) {
            const r = clip(element.currentRect);
            if (r.width <= 0 || r.height <= 0) {
                continue;
            }
            // Put the label in the top right corner, where it covers less of
            // the text, and move it down until it does not cover another label
            const text = element.score.toFixed(4);
            const labelWidth = context.measureText(text).width + 12;
            const x = Math.max(r.x, r.x + r.width - labelWidth - 6);
            let y = r.y + 6;
            while (placedLabels.some(l => x < l.x + l.width && l.x < x + labelWidth && y < l.y + labelHeight && l.y < y + labelHeight)) {
                y += labelHeight;
            }
            if (y + labelHeight > window.innerHeight) {
                continue;
            }
            placedLabels.push({ x, y, width: labelWidth });
            context.globalAlpha = 0.85;
            context.fillStyle = "white";
            context.fillRect(x, y, labelWidth, labelHeight);
            context.globalAlpha = 1.0;
            context.fillStyle = "black";
            context.fillText(text, x + 6, y + 23);
        }
    }
})(arguments[arguments.length - 1]);
`;
