/* Проверяем аппаратный WebGL вне основного потока. */
const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { failIfMajorPerformanceCaveat: true });
const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
postMessage(!!gl && !/swiftshader|llvmpipe|softpipe|software|basic render|warp rasterizer/i.test(renderer));
