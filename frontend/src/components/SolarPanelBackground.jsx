import { useEffect, useRef } from "react";

// =====================================================
// Moving solar panel behind a whole admin page (WebGL). Stays in
// place while the page scrolls. Without WebGL only the plain
// dark colour shows.
//
// It stands still for people who turned animations off on
// their phone or computer.
//
// The page's outer div needs isolation: "isolate", to keep this
// behind the page's content.
// =====================================================

const VERTEX_SHADER = `attribute vec2 a_position;
varying vec2 v_texCoord;
void main() {
  v_texCoord = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `precision highp float;
uniform float u_time;
varying vec2 v_texCoord;
void main() {
    vec2 uv = v_texCoord;
    vec2 grid = fract(uv * 10.0);
    float lines = smoothstep(0.0, 0.05, grid.x) * smoothstep(1.0, 0.95, grid.x) *
                  smoothstep(0.0, 0.05, grid.y) * smoothstep(1.0, 0.95, grid.y);
    vec3 color = vec3(0.1, 0.15, 0.2);
    float glint = sin(uv.x * 5.0 + uv.y * 3.0 + u_time * 0.8) * 0.5 + 0.5;
    glint = pow(glint, 20.0) * 0.2;
    color += glint;
    color *= lines * 0.5 + 0.8;
    color += vec3(0.05, 0.05, 0.1) * (1.0 - uv.y);
    gl_FragColor = vec4(color, 1.0);
}`;

// Seconds into the movement where the light crosses the middle
const STILL_TIME = 4.8;

function addShader(gl, program, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
}

export default function SolarPanelBackground() {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const gl = canvas.getContext("webgl");
        if (!gl) return;

        const program = gl.createProgram();
        addShader(gl, program, gl.VERTEX_SHADER, VERTEX_SHADER);
        addShader(gl, program, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
        gl.linkProgram(program);
        gl.useProgram(program);

        // Two triangles that cover the whole canvas
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
            gl.STATIC_DRAW,
        );

        const position = gl.getAttribLocation(program, "a_position");
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

        const time = gl.getUniformLocation(program, "u_time");
        const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const draw = (seconds) => {
            const { clientWidth, clientHeight } = canvas;

            if (canvas.width !== clientWidth || canvas.height !== clientHeight) {
                canvas.width = clientWidth;
                canvas.height = clientHeight;
                gl.viewport(0, 0, clientWidth, clientHeight);
            }

            gl.uniform1f(time, seconds);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };

        // Still: draw now, and again only when the size changes
        if (lessMotion) {
            const observer = new ResizeObserver(() => draw(STILL_TIME));
            observer.observe(canvas);
            return () => observer.disconnect();
        }

        let frame;

        const drawNext = (ms) => {
            draw(ms / 1000);
            frame = requestAnimationFrame(drawNext);
        };

        frame = requestAnimationFrame(drawNext);
        return () => cancelAnimationFrame(frame);
    }, []);

    return (
        <div
            aria-hidden="true"
            style={{ position: "fixed", inset: 0, zIndex: -10, background: "#111926" }}
        >
            <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />

            {/* Dark layer, so that text on top is easy to read */}
            <div style={{ position: "absolute", inset: 0, background: "rgba(10, 15, 25, 0.55)" }} />
        </div>
    );
}
