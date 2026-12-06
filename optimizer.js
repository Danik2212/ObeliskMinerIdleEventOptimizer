const normalCosts = [
  [10,14,20,28,39,55,77,108,151,211,295,413,578,809,1133,1586,2220,3108,4351,6091,8527,11938,16713,23398,32757],
  [10,13,16,20,25,31,39,49,61,76,95,119,149,186,233,291,364,455,569,711],
  [100,140,196,274,384,538,753,1054,1476,2066,2892,4049,5669,7937,11112],
  [250,350,490,686,960,1344,1882,2635,3689,5165],
  [500,700,980,1372,1921,2689,3765,5271,7379,10331],
  [1000,1400,1960,2744,3842,5379,7531,10543,14760,20664,28930,40502,56703,79384,111138],
  [2500],
];
const corruptedCosts = [
  normalCosts[0],
  normalCosts[1],
  [100,140,196,274,384,538,753,1054,1476,2066,2893,4050,5669,7937,11112,15557,21780,30491,42688,59763,83668,117136,163990,229586,321420],
  [250,350,490,686,960,1345,1882,2635,3689,5165,7231,10124,14173,19843,27780,38892,54449,76228,106720,149408],
  [500,700,980,1372,1921,2689,3765,5271,7379,10331,14463,20248,28347,39686,55560,77784,108898,152457,213439,298815],
  [1000,1400,1960,2744,3842,5378,7530,10541,14758,20661,28925,40496,56694,79371,111120,155568,217795,304913,426879,597630],
  normalCosts[6],
];
const maximum = normalCosts.map(track => track.length);
const bonusSnowfallTrack = 6;
const resultLimit = 20;

function income(levels, manualCatch) {
  const autoCatch = levels[0] * 0.04;
  const catchChance = autoCatch + (1 - autoCatch) * manualCatch;
  const gold = levels[2] * 0.02;
  const rainbow = levels[4] * 0.01;
  const reward = 1 - gold + gold * (5 + levels[3]) * (1 + rainbow * (4 + levels[5]));
  // Only ordinary flakes can trigger a burst; bonus flakes have the same catch odds.
  const bonusSpawns = 1 + levels[6] * 0.005 * 10 * catchChance;
  return 225 * (1 + 0.05 * levels[1]) * catchChance * reward * bonusSpawns;
}

function solve(start, manualCatch = 0, mode = "normal") {
  if (start[0] === 0 && manualCatch === 0) return {rate: 0, rows: []};
  const costs = mode === "corrupted" ? corruptedCosts : normalCosts;
  const caps = costs.map(track => track.length);
  if (start.length === bonusSnowfallTrack) {
    start = [...start, 0];
    caps[bonusSnowfallTrack] = 0;
  }
  const widths = caps.map((cap, track) => cap - start[track] + 1);
  const outerTrack = widths.indexOf(Math.max(...widths));
  const innerTracks = widths.map((_, track) => track).filter(track => track !== outerTrack);
  const stride = [];
  let size = 1;
  for (const track of [...innerTracks, outerTrack]) {
    stride[track] = size;
    size *= widths[track];
  }
  const layerSize = stride[outerTrack];
  // Higher offsets already hold this layer. The current offset still holds the next layer.
  const times = new Float64Array(layerSize);
  // Only states reachable before the twentieth purchase need their choice retained.
  const choices = new Map();
  const levels = caps.slice();
  const maxDistance = widths.reduce((sum, width) => sum + width - 1, 0);

  for (let layer = widths[outerTrack] - 1; layer >= 0; layer--) {
    levels[outerTrack] = start[outerTrack] + layer;
    for (const track of innerTracks) levels[track] = caps[track];
    let distance = maxDistance - (caps[outerTrack] - levels[outerTrack]);
    for (let offset = layerSize - 1; offset >= 0; offset--) {
      const index = layer * layerSize + offset;
      if (index !== size - 1) {
        const rate = income(levels, manualCatch);
        let best = Infinity;
        let choice = 0;
        for (let track = 0; track < caps.length; track++) {
          const level = levels[track];
          if (level === caps[track]) continue;
          const remaining = times[track === outerTrack ? offset : offset + stride[track]];
          const time = costs[track][level] / rate + remaining;
          if (time < best) {
            best = time;
            choice = track;
          }
        }
        times[offset] = best;
        if (distance < resultLimit) choices.set(index, choice);
      }
      // Descend through the inner tracks like the digits of a mixed-radix number.
      for (const track of innerTracks) {
        if (levels[track] > start[track]) {
          levels[track]--;
          distance--;
          break;
        }
        levels[track] = caps[track];
        distance += widths[track] - 1;
      }
    }
  }

  const rows = [];
  const purchased = start.slice();
  let hours = 0;
  let index = 0;
  while (index < size - 1 && rows.length < resultLimit) {
    const track = choices.get(index);
    const cost = costs[track][purchased[track]];
    hours += cost / income(purchased, manualCatch);
    purchased[track]++;
    rows.push({track, cost, level: purchased[track], rate: income(purchased, manualCatch), hours});
    index += stride[track];
  }
  return {rate: income(start, manualCatch), rows};
}

if (typeof self !== "undefined") {
  self.onmessage = ({data}) => self.postMessage(Array.isArray(data) ? solve(data) : solve(data.levels, data.manualCatch, data.mode));
}
if (typeof module !== "undefined") module.exports = {solve, maximum};
