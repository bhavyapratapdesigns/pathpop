// Runs ImageTracer off the main thread so the page stays responsive.
importScripts('imagetracer_v1.2.6.js');
self.onmessage = e => {
  const { id, imgd, opts } = e.data;
  try {
    const svg = self.ImageTracer.imagedataToSVG(imgd, opts);
    self.postMessage({ id, svg });
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
