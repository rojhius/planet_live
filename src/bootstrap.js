import './style.css';

// THREE/WebGLRenderer requires WebGL 2. The observatory's Canvas 2D globe
// keeps the Earth and data tools usable on devices with disabled graphics.
function canRenderGlobe() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

function openObservatory() {
  window.location.replace('/observatorio/index.html?view=compatible');
}

if (canRenderGlobe()) {
  document.getElementById('globe')?.addEventListener('webglcontextlost', openObservatory, {capture:true,once:true});
  import('./main.js').catch((error) => {
    console.error('Planet Live 3D could not initialize:', error);
    openObservatory();
  });
} else {
  openObservatory();
}
