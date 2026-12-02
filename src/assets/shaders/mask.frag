#version 300 es
precision highp float;

uniform vec2 uCenterCells;   // obstacle centre, in cells
uniform float uRadiusCells;  // obstacle radius, in cells

out vec4 outColor;

void main() {
    float dist = length(gl_FragCoord.xy - uCenterCells);
    float inside = step(dist, uRadiusCells);
    outColor = vec4(vec3(inside), 1.0);
}