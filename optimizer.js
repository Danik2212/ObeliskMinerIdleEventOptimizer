const costs = [
  [10,14,20,28,39,55,77,108,151,211,295,413,578,809,1133,1586,2220,3108,4351,6091,8527,11938,16713,23398,32757],
  [10,13,16,20,25,31,39,49,61,76,95,119,149,186,233,291,364,455,569,711],
  [100,140,196,274,384,538,753,1054,1476,2066,2892,4049,5669,7937,11112],
  [250,350,490,686,960,1344,1882,2635,3689,5165],
  [250,350,490,686,960,1344,1882,2635,3689,5165],
  [1000,1400,1960,2744,3842,5379,7531,10543,14760,20664,28930,40502,56703,79384,111138],
];
const maximum = costs.map(track => track.length);

function income([catchLevel, snowfall, goldChance, goldMultiplier, rainbowChance, rainbowMultiplier]) {
  const gold = goldChance * 0.02;
  const rainbow = rainbowChance * 0.01;
  const reward = 1 - gold + gold * (5 + goldMultiplier) * (1 + rainbow * (4 + rainbowMultiplier));
  return 225 * (1 + 0.05 * snowfall) * 0.04 * catchLevel * reward;
}

function solve(start) {
  if (start[0] === 0) return { rate: 0, rows: [] };
  const widths = maximum.map((cap, i) => cap - start[i] + 1);
  let size = 1;
  const stride = widths.map(width => {
    const current = size;
    size *= width;
    return current;
  });
  // Only the current and next rainbow-multiplier layers are needed for future times.
  const layerSize = stride[5];
  let current = new Float64Array(layerSize);
  let next = new Float64Array(layerSize);
  const choices = new Uint8Array(size);
  const levels = maximum.slice();

  for (let layer = widths[5] - 1; layer >= 0; layer--) {
    levels[5] = start[5] + layer;
    for (let offset = layerSize - 1; offset >= 0; offset--) {
      const index = layer * layerSize + offset;
      if (index === size - 1) {
        current[offset] = 0;
        continue;
      }
      for (let i = 0; i < 5; i++) {
        levels[i] = start[i] + Math.floor(offset / stride[i]) % widths[i];
      }
      const rate = income(levels);
      let best = Infinity;
      for (let i = 0; i < levels.length; i++) {
        const level = levels[i];
        if (level === maximum[i]) continue;
        const remaining = i === 5 ? next[offset] : current[offset + stride[i]];
        const time = costs[i][level] / rate + remaining;
        if (time < best) {
          best = time;
          choices[index] = i;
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
    hours += cost / income(purchased);
    purchased[track]++;
    rows.push({ track, cost, level: purchased[track], rate: income(purchased), hours });
    index += stride[track];
  }
  return { rate: income(start), rows };
}

if (typeof self !== "undefined") {
  self.onmessage = ({ data }) => self.postMessage(solve(data));
}
if (typeof module !== "undefined") module.exports = { solve, maximum };
