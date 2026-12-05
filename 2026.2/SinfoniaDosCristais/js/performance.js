/* Frame telemetry is local and opt-in for inspection; it never sends data. */
(() => {
  'use strict';
  const intervals = new Float64Array(1800);
  const costs = new Float64Array(1800);
  let count = 0;
  let cursor = 0;
  let previous = 0;

  const getClock = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());
  const percentile = (a, p) => (a.length ? a[Math.min(a.length - 1, Math.floor((a.length - 1) * p))] : 0);

  const api = {
    begin(now, active = true) {
      if (!active || (typeof document !== 'undefined' && document.hidden)) {
        previous = 0;
        return 0;
      }
      const ts = typeof now === 'number' && Number.isFinite(now) ? now : getClock();
      if (previous) {
        const dt = ts - previous;
        if (dt > 0 && dt < 1000) {
          intervals[cursor] = dt;
          costs[cursor] = 0;
          cursor = (cursor + 1) % intervals.length;
          count = Math.min(count + 1, intervals.length);
        }
      }
      previous = ts;
      return getClock();
    },

    end(start) {
      if (start && count) {
        const work = Math.max(0, getClock() - start);
        costs[(cursor + costs.length - 1) % costs.length] = work;
      }
    },

    reset() {
      count = 0;
      cursor = 0;
      previous = 0;
      intervals.fill(0);
      costs.fill(0);
    },

    report() {
      if (!count) {
        return {
          samples: 0,
          fps: 0,
          frameTime: 0,
          frameMsMedian: 0,
          frameMsP95: 0,
          frameMsP99: 0,
          updateMsMean: 0,
          updateMsP95: 0,
          framesOver25ms: 0
        };
      }
      const samples = Array.from(intervals.subarray(0, count)).sort((a, b) => a - b);
      const work = Array.from(costs.subarray(0, count)).sort((a, b) => a - b);
      const mean = samples.reduce((a, b) => a + b, 0) / count;
      const workMean = work.reduce((a, b) => a + b, 0) / count;
      return {
        samples: count,
        fps: mean ? 1000 / mean : 0,
        frameTime: mean,
        frameMsMedian: percentile(samples, 0.5),
        frameMsP95: percentile(samples, 0.95),
        frameMsP99: percentile(samples, 0.99),
        updateMsMean: workMean,
        updateMsP95: percentile(work, 0.95),
        framesOver25ms: samples.filter(v => v > 25).length
      };
    }
  };

  if (typeof window !== 'undefined') window.CrystalPerformance = api;
  if (typeof globalThis !== 'undefined') globalThis.CrystalPerformance = api;
})();
