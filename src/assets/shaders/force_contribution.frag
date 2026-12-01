#version 300 es
precision highp float;

uniform sampler2D uF0to3;
uniform sampler2D uF4to7;
uniform sampler2D uF8;
uniform sampler2D uMask;
uniform vec2 uTexelSize;

in vec2 vUv;
out vec4 outColor;

void main() {
    float isSolid = texture(uMask, vUv).r;

    if (isSolid > 0.5) {
        outColor = vec4(0.0);
        return;
    }

    vec4 own0 = texture(uF0to3, vUv);
    vec4 own1 = texture(uF4to7, vUv);
    vec4 own2 = texture(uF8, vUv);

    vec2 force = vec2(0.0);

    vec2 src1 = vUv - vec2(1.0, 0.0) * uTexelSize;
    if (texture(uMask, src1).r > 0.5) force += 2.0 * own0.w * vec2(0)
}
