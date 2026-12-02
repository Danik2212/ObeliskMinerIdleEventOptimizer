const costs = [
  [10,14,20,28,39,55,77,108,151,211,295,413,578,809,1133,1586,2220,3108,4351,6091,8527,11938,16713,23398,32757],
  [10,13,16,20,25,31,39,49,61,76,95,119,149,186,233,291,364,455,569,711],
  [100,140,196,274,384,538,753,1054,1476,2066,2892,4049,5669,7937,11112],
  [250,350,490,686,960,1344,1882,2635,3689,5165],
  [500,700,980,1372,1921,2689,3765,5271,7379,10331],
  [1000,1400,1960,2744,3842,5379,7531,10543,14760,20664,28930,40502,56703,79384,111138],
  [2500],
];
const maximum = costs.map(track => track.length);
const rainbowMultiplierTrack = 5;
const bonusSnowfallTrack = 6;
// Keep bonus snowfall inside each layer so only two time buffers are needed.
const innerTracks = [bonusSnowfallTrack, 0, 1, 2, 3, 4];
const trackOrder = [...innerTracks, rainbowMultiplierTrack];

function income([catchLevel, snowfall, goldChance, goldMultiplier, rainbowChance, rainbowMultiplier, bonusSnowfall], manualCatch) {
  const autoCatch = catchLevel * 0.04;
  const catchChance = autoCatch + (1 - autoCatch) * manualCatch;
  const gold = goldChance * 0.02;
  const rainbow = rainbowChance * 0.01;
  const reward = 1 - gold + gold * (5 + goldMultiplier) * (1 + rainbow * (4 + rainbowMultiplier));
  // Only ordinary flakes can trigger a burst. Bonus flakes have the same catch chance as ordinary flakes.
  const bonusSpawns = 1 + bonusSnowfall * 0.005 * 10 * catchChance;
  return 225 * (1 + 0.05 * snowfall) * catchChance * reward * bonusSpawns;
}

function solve(start, manualCatch = 0) {
  if (start[0] === 0 && manualCatch === 0) return { rate: 0, rows: [] };
  const caps = maximum.slice();
  if (start.length === bonusSnowfallTrack) {
    start = [...start, 0];
    caps[bonusSnowfallTrack] = 0;
  }
  const widths = caps.map((cap, i) => cap - start[i] + 1);
  let size = 1;
  const stride = [];
  for (const track of trackOrder) {
    stride[track] = size;
    size *= widths[track];
  }
  const layerSize = stride[rainbowMultiplierTrack];
  let current = new Float64Array(layerSize);
  let next = new Float64Array(layerSize);
  const choices = new Uint8Array(size);
  const levels = caps.slice();

  for (let layer = widths[rainbowMultiplierTrack] - 1; layer >= 0; layer--) {
    levels[rainbowMultiplierTrack] = start[rainbowMultiplierTrack] + layer;
    for (let offset = layerSize - 1; offset >= 0; offset--) {
      const index = layer * layerSize + offset;
      if (index === size - 1) {
        current[offset] = 0;
        continue;
      }
      for (const track of innerTracks) {
        levels[track] = start[track] + Math.floor(offset / stride[track]) % widths[track];
      }
      const rate = income(levels, manualCatch);
      let best = Infinity;
      for (let track = 0; track < levels.length; track++) {
        const level = levels[track];
        if (level === caps[track]) continue;
        const remaining = track === rainbowMultiplierTrack ? next[offset] : current[offset + stride[track]];
        const time = costs[track][level] / rate + remaining;
        if (time < best) {
          best = time;
          choices[index] = track;
        }
      }
      current[offset] = best;
    }
    [current, next] = [next, current];
  }

  const rows = [];
  const purchased = start.slice();
  let hours = 0;
  let index = 0;
  while (index < size - 1 && rows.length < 20) {
    const track = choices[index];
    const cost = costs[track][purchased[track]];
    hours += cost / income(purchased, manualCatch);
    purchased[track]++;
    rows.push({ track, cost, level: purchased[track], rate: income(purchased, manualCatch), hours });
    index += stride[track];
  }
  return { rate: income(start, manualCatch), rows };
}

if (typeof self !== "undefined") {
  self.onmessage = ({ data }) => self.postMessage(Array.isArray(data) ? solve(data) : solve(data.levels, data.manualCatch));
}
if (typeof module !== "undefined") module.exports = { solve, maximum };
