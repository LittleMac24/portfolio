// Marching-squares background (adapted from @TheCodingTrain's tutorial:
// https://thecodingtrain.com/challenges/c5-marching-squares).
//
// Customised for this portfolio:
//   - Transparent background so the CSS gradient shows through
//   - Theme-aware stroke colour (low-opacity amber in dark mode, near-black in light mode)
//   - Thinner lines (1.5px) so the pattern reads as texture, not a focal point

let rez;
let field = [];
let cols, rows;
const increment = 0.1;
let noise;
let zoff = 0;
let w, h;

const STROKE_DARK  = 'rgba(232, 181, 71, 0.14)';   // muted amber on black bg
const STROKE_LIGHT = 'rgba(20, 16, 8, 0.09)';       // muted ink on cream bg

function currentStroke() {
    const theme = document.documentElement.getAttribute('data-theme');
    return theme === 'light' ? STROKE_LIGHT : STROKE_DARK;
}

function setup() {
    setResolution();
    const c = createCanvas(w, h, P2D);
    c.parent(document.body);
    createField();
    noise = new OpenSimplexNoise();
    frameRate(15);
    clear();
}

function setResolution() {
    w = document.documentElement.clientWidth;
    h = document.documentElement.clientHeight;
    if (w > 1200)      rez = 38;
    else if (w > 400)  rez = w / (1200 / 38);
    else               rez = 400 / (1200 / 38);
}

function createField() {
    field = [];
    cols = 1 + width / rez;
    rows = 1 + height / rez;
    for (let i = 0; i < cols; i++) {
        const column = [];
        for (let j = 0; j < rows; j++) column.push(0);
        field.push(column);
    }
}

function drawLine(v1, v2) { line(v1.x, v1.y, v2.x, v2.y); }

window.onresize = () => {
    setResolution();
    resizeCanvas(w, h, P2D);
    createField();
};

function draw() {
    clear();                         // transparent — let body gradient show through
    strokeWeight(1.5);
    stroke(currentStroke());

    let xoff = 0;
    for (let i = 0; i < cols; i++) {
        xoff += increment;
        let yoff = 0;
        for (let j = 0; j < rows; j++) {
            field[i][j] = float(noise.noise3D(xoff, yoff, zoff));
            yoff += increment;
        }
    }
    zoff += 0.0015;

    for (let i = 0; i < cols - 1; i++) {
        for (let j = 0; j < rows - 1; j++) {
            const x = i * rez;
            const y = j * rez;

            const state = getState(
                ceil(field[i][j]),
                ceil(field[i + 1][j]),
                ceil(field[i + 1][j + 1]),
                ceil(field[i][j + 1])
            );

            const a_val = field[i][j] + 1;
            const b_val = field[i + 1][j] + 1;
            const c_val = field[i + 1][j + 1] + 1;
            const d_val = field[i][j + 1] + 1;

            const a = createVector();
            let amt = (1 - a_val) / (b_val - a_val);
            a.x = lerp(x, x + rez, amt);
            a.y = y;

            const b = createVector();
            amt = (1 - b_val) / (c_val - b_val);
            b.x = x + rez;
            b.y = lerp(y, y + rez, amt);

            const c = createVector();
            amt = (1 - d_val) / (c_val - d_val);
            c.x = lerp(x, x + rez, amt);
            c.y = y + rez;

            const d = createVector();
            amt = (1 - a_val) / (d_val - a_val);
            d.x = x;
            d.y = lerp(y, y + rez, amt);

            switch (state) {
                case 1:  drawLine(c, d); break;
                case 2:  drawLine(b, c); break;
                case 3:  drawLine(b, d); break;
                case 4:  drawLine(a, b); break;
                case 5:  drawLine(a, d); drawLine(b, c); break;
                case 6:  drawLine(a, c); break;
                case 7:  drawLine(a, d); break;
                case 8:  drawLine(a, d); break;
                case 9:  drawLine(a, c); break;
                case 10: drawLine(a, b); drawLine(c, d); break;
                case 11: drawLine(a, b); break;
                case 12: drawLine(b, d); break;
                case 13: drawLine(b, c); break;
                case 14: drawLine(c, d); break;
            }
        }
    }
}

function getState(a, b, c, d) { return a * 8 + b * 4 + c * 2 + d * 1; }
