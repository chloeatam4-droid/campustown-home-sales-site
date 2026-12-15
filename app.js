"use strict";

const DATA_URL = "data/college_town_home_sales.csv";
const MIN_PRICE = 10000;
const MAX_PRICE = 5000000;
const SVG_NS = "http://www.w3.org/2000/svg";
const DAY_MS = 86400000;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0
});
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1
});
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];
    if (character === '"') {
      if (quoted && next === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && next === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  if (field || row.length) {
    row.push(field);
    if (row.some((value) => value !== "")) rows.push(row);
  }
  return rows;
}

function numberOrNull(value) {
  if (value === undefined || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseDate(value) {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === value ? date : null;
}

function readData(text) {
  const records = parseCsv(text);
  const headers = records.shift();
  if (!headers) throw new Error("The CSV is empty.");
  const index = Object.fromEntries(headers.map((header, position) => [header, position]));
  const required = ["listing_id", "city", "university", "sale_date", "sale_price", "list_date", "contract_date"];
  const missing = required.filter((column) => index[column] === undefined);
  if (missing.length) throw new Error(`The CSV is missing required columns: ${missing.join(", ")}.`);

  return records.map((record) => {
    const value = (column) => record[index[column]] ?? "";
    const price = numberOrNull(value("sale_price"));
    const listDate = parseDate(value("list_date"));
    const contractDate = parseDate(value("contract_date"));
    const saleDate = parseDate(value("sale_date"));
    return {
      listingId: value("listing_id"),
      city: value("city"),
      campus: value("university"),
      price,
      beds: numberOrNull(value("beds")),
      tax: numberOrNull(value("tax_annual_amount")),
      miles: numberOrNull(value("miles_to_campus")),
      listDate,
      contractDate,
      saleDate,
      daysOnMarket: listDate && contractDate
        ? (contractDate.getTime() - listDate.getTime()) / DAY_MS
        : null
    };
  });
}

function median(values) {
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function mode(values) {
  const counts = new Map();
  values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
}

function mean(values) {
  if (!values.length) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function byGroup(records, keyFunction) {
  const groups = new Map();
  records.forEach((record) => {
    const key = keyFunction(record);
    if (key === null || key === undefined || key === "") return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  });
  return groups;
}

function isValidPrice(record) {
  return record.price !== null && record.price >= MIN_PRICE && record.price <= MAX_PRICE;
}

function textNode(parent, tag, attributes, text) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, String(value)));
  node.textContent = text;
  parent.append(node);
  return node;
}

function svgElement(target, title, width, height) {
  target.replaceChildren();
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", title);
  const titleNode = document.createElementNS(SVG_NS, "title");
  titleNode.textContent = title;
  svg.append(titleNode);
  target.append(svg);
  return svg;
}

function renderEmpty(target, message) {
  target.replaceChildren();
  const empty = document.createElement("p");
  empty.className = "empty-chart";
  empty.textContent = message;
  target.append(empty);
}

function renderHorizontalBars(target, options) {
  const { title, rows, formatValue, tooltip, axisLabel = "", sort = false } = options;
  const data = sort ? rows.slice().sort((a, b) => b.value - a.value) : rows;
  if (!data.length) {
    renderEmpty(target, "No sales match these criteria.");
    return;
  }

  const width = 900;
  const top = 46;
  const bottom = 54;
  const left = 220;
  const right = 46;
  const rowHeight = 27;
  const height = top + bottom + data.length * rowHeight;
  const values = data.map((item) => item.value);
  let min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  if (min === max) max = min + 1;
  const span = max - min;
  const paddedMin = min < 0 ? min - span * 0.04 : 0;
  const paddedMax = max > 0 ? max + span * 0.08 : 0;
  const plotWidth = width - left - right;
  const scaleX = (value) => left + ((value - paddedMin) / (paddedMax - paddedMin)) * plotWidth;
  const zeroX = scaleX(0);
  const svg = svgElement(target, title, width, height);
  textNode(svg, "text", { x: left, y: 22, class: "chart-title" }, title);

  for (let tick = 0; tick <= 4; tick += 1) {
    const value = paddedMin + ((paddedMax - paddedMin) * tick) / 4;
    const x = scaleX(value);
    textNode(svg, "line", {
      x1: x, y1: top - 4, x2: x, y2: height - bottom + 2,
      class: Math.abs(value) < span / 1000 ? "axis-line" : "grid-line"
    }, "");
    textNode(svg, "text", {
      x, y: height - bottom + 20, class: "axis-label", "text-anchor": "middle"
    }, formatValue(value));
  }
  textNode(svg, "line", {
    x1: left, y1: height - bottom + 2, x2: width - right, y2: height - bottom + 2,
    class: "axis-line"
  }, "");
  if (axisLabel) {
    textNode(svg, "text", {
      x: (left + width - right) / 2, y: height - 8, class: "axis-label", "text-anchor": "middle"
    }, axisLabel);
  }

  data.forEach((item, index) => {
    const centerY = top + index * rowHeight + rowHeight / 2;
    textNode(svg, "text", {
      x: left - 10, y: centerY + 4, class: "category-label", "text-anchor": "end"
    }, item.label);
    const valueX = scaleX(item.value);
    const rect = textNode(svg, "rect", {
      x: Math.min(zeroX, valueX),
      y: centerY - 7,
      width: Math.max(1, Math.abs(valueX - zeroX)),
      height: 14,
      rx: 3,
      class: item.secondary ? "bar-mark secondary" : "bar-mark",
      tabindex: 0
    }, "");
    const tip = document.createElementNS(SVG_NS, "title");
    tip.textContent = tooltip ? tooltip(item) : `${item.label}: ${formatValue(item.value)}`;
    rect.append(tip);
  });
}

function renderRankDumbbell(target, rows) {
  if (!rows.length) {
    renderEmpty(target, "No city rankings are available.");
    return;
  }
  const title = "City rank by mean sale price: all sales vs. valid-price sales";
  const width = 900;
  const top = 52;
  const bottom = 46;
  const left = 210;
  const right = 48;
  const rowHeight = 26;
  const height = top + bottom + rows.length * rowHeight;
  const svg = svgElement(target, title, width, height);
  textNode(svg, "text", { x: left, y: 22, class: "chart-title" }, title);
  const maxRank = rows.length;
  const scaleX = (rank) => left + ((rank - 1) / Math.max(1, maxRank - 1)) * (width - left - right);

  for (let rank = 1; rank <= maxRank; rank += 1) {
    const x = scaleX(rank);
    textNode(svg, "line", {
      x1: x, y1: top - 4, x2: x, y2: height - bottom + 1, class: "grid-line"
    }, "");
    textNode(svg, "text", {
      x, y: height - bottom + 19, class: "axis-label", "text-anchor": "middle"
    }, String(rank));
  }
  textNode(svg, "text", {
    x: (left + width - right) / 2, y: height - 6, class: "axis-label", "text-anchor": "middle"
  }, "Mean-price rank (1 = highest)");
  rows.forEach((item, index) => {
    const y = top + index * rowHeight + rowHeight / 2;
    textNode(svg, "text", {
      x: left - 10, y: y + 4, class: "category-label", "text-anchor": "end"
    }, item.city);
    textNode(svg, "line", {
      x1: scaleX(item.allRank), y1: y, x2: scaleX(item.validRank), y2: y, class: "dumbbell-line"
    }, "");
    [
      { rank: item.allRank, className: "dot-mark", name: "All rows", value: item.allMean },
      { rank: item.validRank, className: "dot-mark secondary", name: "Valid price", value: item.validMean }
    ].forEach((point) => {
      const circle = textNode(svg, "circle", {
        cx: scaleX(point.rank), cy: y, r: 5, class: point.className, tabindex: 0
      }, "");
      const tip = document.createElementNS(SVG_NS, "title");
      tip.textContent = `${item.city} · ${point.name}: rank ${point.rank}, mean ${money.format(point.value)}`;
      circle.append(tip);
    });
  });
  const legend = document.createElement("div");
  legend.className = "chart-legend";
  legend.innerHTML = '<span><i class="legend-swatch"></i>All rows</span><span><i class="legend-swatch secondary"></i>Valid-price sales</span>';
  target.append(legend);
}

function renderMonthlyLine(target, counts, city, year) {
  const title = `Monthly home sale closings · ${city} · ${year}`;
  const width = 840;
  const height = 330;
  const left = 62;
  const right = 26;
  const top = 48;
  const bottom = 54;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxCount = Math.max(1, ...counts);
  const step = Math.max(1, Math.ceil(maxCount / 4));
  const axisMax = Math.ceil(maxCount / step) * step;
  const x = (month) => left + (month / 11) * plotWidth;
  const y = (count) => top + plotHeight - (count / axisMax) * plotHeight;
  const svg = svgElement(target, title, width, height);
  textNode(svg, "text", { x: left, y: 22, class: "chart-title" }, title);
  for (let value = 0; value <= axisMax; value += step) {
    const tickY = y(value);
    textNode(svg, "line", { x1: left, y1: tickY, x2: width - right, y2: tickY, class: "grid-line" }, "");
    textNode(svg, "text", {
      x: left - 10, y: tickY + 4, class: "axis-label", "text-anchor": "end"
    }, whole.format(value));
  }
  const points = counts.map((count, month) => `${x(month)},${y(count)}`).join(" ");
  textNode(svg, "polyline", { points, class: "series-line" }, "");
  counts.forEach((count, month) => {
    const circle = textNode(svg, "circle", {
      cx: x(month), cy: y(count), r: 5, class: "line-dot", tabindex: 0
    }, "");
    const tip = document.createElementNS(SVG_NS, "title");
    tip.textContent = `${monthNames[month]} ${year}: ${whole.format(count)} sales`;
    circle.append(tip);
    textNode(svg, "text", {
      x: x(month), y: height - bottom + 20, class: "axis-label", "text-anchor": "middle"
    }, monthNames[month]);
  });
  textNode(svg, "text", {
    x: (left + width - right) / 2, y: height - 8, class: "axis-label", "text-anchor": "middle"
  }, "Month of sale date");
  textNode(svg, "text", {
    x: 14, y: top + plotHeight / 2, class: "axis-label",
    transform: `rotate(-90 14 ${top + plotHeight / 2})`, "text-anchor": "middle"
  }, "Number of sales");
}

function renderDistanceHistogram(target, values, medianValue, title) {
  if (!values.length) {
    renderEmpty(target, "No sales match these criteria.");
    return;
  }
  const width = 840;
  const height = 330;
  const left = 65;
  const right = 28;
  const top = 48;
  const bottom = 55;
  const observedMin = Math.min(...values);
  const observedMax = Math.max(...values);
  const padding = observedMin === observedMax ? Math.max(0.5, Math.abs(observedMin) * 0.05) : 0;
  const min = Math.max(0, observedMin - padding);
  const max = observedMin === observedMax ? observedMax + padding : observedMax;
  const binCount = Math.min(12, Math.max(5, Math.ceil(Math.sqrt(values.length))));
  const range = max - min;
  const binWidth = range / binCount;
  const bins = Array.from({ length: binCount }, (_, index) => ({
    low: min + index * binWidth,
    high: index === binCount - 1 ? max : min + (index + 1) * binWidth,
    count: 0
  }));
  values.forEach((value) => {
    const index = Math.min(binCount - 1, Math.floor((value - min) / binWidth));
    bins[index].count += 1;
  });
  const maxCount = Math.max(1, ...bins.map((bin) => bin.count));
  const yMax = Math.ceil(maxCount / 4) * 4 || 1;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const x = (value) => left + ((value - min) / range) * plotWidth;
  const y = (count) => top + plotHeight - (count / yMax) * plotHeight;
  const svg = svgElement(target, title, width, height);
  textNode(svg, "text", { x: left, y: 22, class: "chart-title" }, title);
  for (let count = 0; count <= yMax; count += Math.max(1, Math.ceil(yMax / 4))) {
    const tickY = y(count);
    textNode(svg, "line", { x1: left, y1: tickY, x2: width - right, y2: tickY, class: "grid-line" }, "");
    textNode(svg, "text", {
      x: left - 10, y: tickY + 4, class: "axis-label", "text-anchor": "end"
    }, whole.format(count));
  }
  bins.forEach((bin, index) => {
    const x1 = left + (index / binCount) * plotWidth;
    const rect = textNode(svg, "rect", {
      x: x1 + 1,
      y: y(bin.count),
      width: Math.max(1, plotWidth / binCount - 2),
      height: Math.max(1, top + plotHeight - y(bin.count)),
      class: "histogram-mark",
      tabindex: 0
    }, "");
    const tip = document.createElementNS(SVG_NS, "title");
    tip.textContent = `${decimal.format(bin.low)}–${decimal.format(bin.high)} miles: ${whole.format(bin.count)} sales`;
    rect.append(tip);
  });
  [0, 0.25, 0.5, 0.75, 1].forEach((fraction) => {
    const value = min + range * fraction;
    textNode(svg, "text", {
      x: x(value), y: height - bottom + 20, class: "axis-label", "text-anchor": "middle"
    }, decimal.format(value));
  });
  const medianX = x(medianValue);
  textNode(svg, "line", {
    x1: medianX, y1: top, x2: medianX, y2: top + plotHeight, class: "median-line"
  }, "");
  const medianTip = textNode(svg, "circle", {
    cx: medianX, cy: top + 5, r: 4, class: "dot-mark", tabindex: 0
  }, "");
  const tip = document.createElementNS(SVG_NS, "title");
  tip.textContent = `Median distance: ${decimal.format(medianValue)} miles`;
  medianTip.append(tip);
  textNode(svg, "text", {
    x: (left + width - right) / 2, y: height - 8, class: "axis-label", "text-anchor": "middle"
  }, "Miles to campus");
  textNode(svg, "text", {
    x: 14, y: top + plotHeight / 2, class: "axis-label",
    transform: `rotate(-90 14 ${top + plotHeight / 2})`, "text-anchor": "middle"
  }, "Number of sales");
  const legend = document.createElement("div");
  legend.className = "chart-legend";
  legend.innerHTML = '<span><i class="legend-swatch"></i>Dashed line: median distance</span>';
  target.append(legend);
}

function renderRankTable(target, rows) {
  renderDataTable(target, [
    { key: "city", label: "City" },
    { key: "allRank", label: "All rows", className: "number" },
    { key: "validRank", label: "Valid-price rows", className: "number" },
    { key: "rankChange", label: "Rank change", className: "number" }
  ], rows.map((item) => ({
    city: item.city,
    allRank: String(item.allRank),
    validRank: String(item.validRank),
    rankChange: item.change === 0 ? "No change" : `${item.change > 0 ? "+" : ""}${item.change} places`
  })));
}

function renderDataTable(target, columns, rows) {
  target.replaceChildren();
  if (!rows.length) return;
  const wrapper = document.createElement("div");
  wrapper.className = "table-wrap";
  const table = document.createElement("table");
  const head = document.createElement("thead");
  const headerRow = document.createElement("tr");
  columns.forEach((column) => {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = column.label;
    if (column.className) cell.className = column.className;
    headerRow.append(cell);
  });
  head.append(headerRow);
  const body = document.createElement("tbody");
  rows.forEach((item) => {
    const row = document.createElement("tr");
    columns.forEach((column) => {
      const cell = document.createElement("td");
      if (column.className) cell.className = column.className;
      cell.textContent = item[column.key] ?? "—";
      row.append(cell);
    });
    body.append(row);
  });
  table.append(head, body);
  wrapper.append(table);
  target.append(wrapper);
}

function setAnswer(id, content) {
  const answer = document.querySelector(`#${id}`);
  answer.replaceChildren();
  if (typeof content === "string") {
    answer.textContent = content;
  } else {
    answer.append(content);
  }
}

function emphasizedAnswer(parts) {
  const fragment = document.createDocumentFragment();
  parts.forEach((part) => {
    if (part.strong) {
      const strong = document.createElement("strong");
      strong.textContent = part.text;
      fragment.append(strong);
    } else {
      fragment.append(document.createTextNode(part.text));
    }
  });
  return fragment;
}

function rankMeans(groupedRows, cityNames) {
  return cityNames.map((city) => {
    const prices = (groupedRows.get(city) || [])
      .map((record) => record.price)
      .filter((value) => value !== null);
    return { city, mean: mean(prices) };
  }).sort((a, b) => b.mean - a.mean || a.city.localeCompare(b.city))
    .map((item, index) => ({ ...item, rank: index + 1 }));
}

function renderStaticQuestions(records) {
  const valid = records.filter(isValidPrice);
  const allByCity = byGroup(records, (record) => record.city);
  const validByCity = byGroup(valid, (record) => record.city);
  const cityNames = [...allByCity.keys()].sort((a, b) => a.localeCompare(b));

  const cityMedians = cityNames.map((city) => {
    const prices = (validByCity.get(city) || []).map((record) => record.price);
    return { label: city, value: median(prices), count: prices.length };
  }).filter((item) => item.value !== null).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const topPrice = cityMedians[0];
  const topCities = cityMedians.filter((item) => item.value === topPrice.value).map((item) => item.label);
  const topCitySummary = topCities.map((city) =>
    `${city} (${whole.format((validByCity.get(city) || []).length)} sales)`
  ).join(", ");
  setAnswer("q1-answer", emphasizedAnswer([
    { text: `${topCitySummary} ${topCities.length === 1 ? "has" : "share"} the highest median at ` },
    { text: money.format(topPrice.value), strong: true },
    { text: "." }
  ]));
  renderHorizontalBars(document.querySelector("#q1-chart"), {
    title: "Median sale price by city · valid-price sales",
    rows: cityMedians,
    formatValue: (value) => money.format(value),
    axisLabel: "Median sale price ($)",
    tooltip: (item) => `${item.label}: ${money.format(item.value)} median from ${whole.format(item.count)} sales`
  });
  renderDataTable(document.querySelector("#q1-table"), [
    { key: "city", label: "City" },
    { key: "median", label: "Median sale price", className: "number" },
    { key: "count", label: "Valid-price sales", className: "number" }
  ], cityMedians.map((item) => ({
    city: item.label,
    median: money.format(item.value),
    count: whole.format(item.count)
  })));

  const cityAllStats = cityNames.map((city) => {
    const rows = allByCity.get(city);
    const prices = rows.map((record) => record.price).filter((value) => value !== null);
    const cityMedian = median(prices);
    const cityMean = mean(prices);
    return {
      city,
      mean: cityMean,
      median: cityMedian,
      gap: cityMedian ? (cityMean - cityMedian) / cityMedian : null,
      count: prices.length,
      aboveMaxCount: prices.filter((price) => price > MAX_PRICE).length,
      highestPrice: Math.max(...prices)
    };
  }).filter((item) => item.gap !== null).sort((a, b) => b.gap - a.gap || a.city.localeCompare(b.city));
  const largestGap = cityAllStats[0];
  const largestGapCities = cityAllStats.filter((item) => item.gap === largestGap.gap);
  const outlierExplanation = largestGap.aboveMaxCount
    ? ` ${whole.format(largestGap.aboveMaxCount)} sale${largestGap.aboveMaxCount === 1 ? "" : "s"} in this city exceed $5,000,000 (the highest is ${money.format(largestGap.highestPrice)}), pulling the mean upward while the median is less affected.`
    : ` The mean is more sensitive than the median to the upper end of this city's sale prices.`;
  setAnswer("q2-answer", emphasizedAnswer([
    { text: `${largestGapCities.map((item) => item.city).join(", ")} ${largestGapCities.length === 1 ? "has" : "share"} the largest gap: ` },
    { text: percent.format(largestGap.gap), strong: true },
    { text: ` above its median (mean ${money.format(largestGap.mean)}; median ${money.format(largestGap.median)}).${outlierExplanation}` }
  ]));
  renderHorizontalBars(document.querySelector("#q2-chart"), {
    title: "Mean above median by city · all rows",
    rows: cityAllStats.map((item) => ({
      label: item.city, value: item.gap, mean: item.mean, median: item.median, count: item.count
    })),
    formatValue: (value) => percent.format(value),
    axisLabel: "Mean-minus-median gap (% of median)",
    tooltip: (item) => `${item.label}: ${percent.format(item.value)} gap · mean ${money.format(item.mean)} · median ${money.format(item.median)} · ${whole.format(item.count)} sales`
  });
  renderDataTable(document.querySelector("#q2-table"), [
    { key: "city", label: "City" },
    { key: "mean", label: "Mean sale price", className: "number" },
    { key: "median", label: "Median sale price", className: "number" },
    { key: "gap", label: "Gap (% of median)", className: "number" }
  ], cityAllStats.map((item) => ({
    city: item.city,
    mean: money.format(item.mean),
    median: money.format(item.median),
    gap: percent.format(item.gap)
  })));

  const allRanks = rankMeans(allByCity, cityNames);
  const validRanks = rankMeans(validByCity, cityNames);
  const validRankByCity = new Map(validRanks.map((item) => [item.city, item]));
  const rankRows = allRanks.map((item) => {
    const validItem = validRankByCity.get(item.city);
    return {
      city: item.city,
      allRank: item.rank,
      validRank: validItem.rank,
      change: validItem.rank - item.rank,
      allMean: item.mean,
      validMean: validItem.mean
    };
  });
  const changedRows = rankRows.filter((item) => item.change !== 0)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.city.localeCompare(b.city));
  const q3Text = changedRows.length
    ? changedRows.map((item) => `${item.city} ${item.change > 0 ? "fell" : "rose"} ${Math.abs(item.change)} ${Math.abs(item.change) === 1 ? "place" : "places"}`).join("; ")
    : "No cities changed rank.";
  setAnswer("q3-answer", q3Text);
  renderRankDumbbell(document.querySelector("#q3-chart"), rankRows);
  renderRankTable(document.querySelector("#q3-table"), rankRows.slice().sort((a, b) => a.allRank - b.allRank));

  const campusGroups = byGroup(records, (record) => record.campus);
  const q4Rows = [...campusGroups.entries()].map(([campus, rows]) => {
    const prices2024 = rows.filter((record) =>
      isValidPrice(record) && record.saleDate && record.saleDate.getUTCFullYear() === 2024
    ).map((record) => record.price);
    const prices2025 = rows.filter((record) =>
      isValidPrice(record) && record.saleDate && record.saleDate.getUTCFullYear() === 2025
    ).map((record) => record.price);
    const median2024 = median(prices2024);
    const median2025 = median(prices2025);
    return {
      label: campus,
      value: median2024 && median2025 ? (median2025 - median2024) / median2024 : null,
      median2024,
      median2025
    };
  }).filter((item) => item.value !== null).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const largestIncrease = q4Rows[0];
  const topIncreases = q4Rows.filter((item) => item.value === largestIncrease.value);
  const decreases = q4Rows.filter((item) => item.value < 0);
  const decreaseText = decreases.length
    ? ` Decreases: ${decreases.map((item) => `${item.label} (${percent.format(item.value)})`).join("; ")}.`
    : " No campus areas had a decrease.";
  setAnswer("q4-answer", emphasizedAnswer([
    { text: `${topIncreases.map((item) => item.label).join(", ")} ${topIncreases.length === 1 ? "had" : "shared"} the largest increase at ` },
    { text: percent.format(largestIncrease.value), strong: true },
    { text: ` (2024 median ${money.format(largestIncrease.median2024)}; 2025 median ${money.format(largestIncrease.median2025)}).${decreaseText}` }
  ]));
  renderHorizontalBars(document.querySelector("#q4-chart"), {
    title: "Percent change in median sale price by campus · 2024 to 2025",
    rows: q4Rows,
    formatValue: (value) => percent.format(value),
    axisLabel: "Change in median sale price (%)",
    tooltip: (item) => `${item.label}: ${percent.format(item.value)} · 2024 ${money.format(item.median2024)} · 2025 ${money.format(item.median2025)}`
  });
  renderDataTable(document.querySelector("#q4-table"), [
    { key: "campus", label: "Campus area" },
    { key: "median2024", label: "2024 median", className: "number" },
    { key: "median2025", label: "2025 median", className: "number" },
    { key: "change", label: "Percent change", className: "number" }
  ], q4Rows.map((item) => ({
    campus: item.label,
    median2024: money.format(item.median2024),
    median2025: money.format(item.median2025),
    change: percent.format(item.value)
  })));

  const q5Rows = [...campusGroups.entries()].map(([campus, rows]) => {
    const days = rows.filter((record) => isValidPrice(record) && record.daysOnMarket !== null)
      .map((record) => record.daysOnMarket);
    return { label: campus, value: median(days), count: days.length };
  }).filter((item) => item.value !== null).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const slowest = q5Rows[0];
  const slowestAreas = q5Rows.filter((item) => item.value === slowest.value);
  const fastestValue = Math.min(...q5Rows.map((item) => item.value));
  const fastestAreas = q5Rows.filter((item) => item.value === fastestValue);
  setAnswer("q5-answer", emphasizedAnswer([
    { text: "Slowest: " }, { text: slowestAreas.map((item) => item.label).join(", "), strong: true },
    { text: ` at ${decimal.format(slowest.value)} days. Fastest: ` },
    { text: fastestAreas.map((item) => item.label).join(", "), strong: true },
    { text: ` at ${decimal.format(fastestValue)} days.` }
  ]));
  renderHorizontalBars(document.querySelector("#q5-chart"), {
    title: "Median days on market by campus · valid-price sales with both dates",
    rows: q5Rows,
    formatValue: (value) => `${decimal.format(value)} d`,
    axisLabel: "Median days from listing to contract",
    tooltip: (item) => `${item.label}: ${decimal.format(item.value)} median days · ${whole.format(item.count)} sales with both dates`
  });
  renderDataTable(document.querySelector("#q5-table"), [
    { key: "campus", label: "Campus area" },
    { key: "median", label: "Median days on market", className: "number" },
    { key: "count", label: "Sales used", className: "number" }
  ], q5Rows.map((item) => ({
    campus: item.label,
    median: `${decimal.format(item.value)} days`,
    count: whole.format(item.count)
  })));

  const q6Rows = [...campusGroups.entries()].map(([campus, rows]) => {
    const eligible = rows.filter((record) => isValidPrice(record)
      && record.tax !== null && record.tax > 0 && record.tax < record.price * 0.1);
    const saleTotal = eligible.reduce((total, record) => total + record.price, 0);
    const taxTotal = eligible.reduce((total, record) => total + record.tax, 0);
    return {
      label: campus,
      value: saleTotal ? taxTotal / saleTotal : null,
      taxTotal,
      saleTotal,
      count: eligible.length
    };
  }).filter((item) => item.value !== null).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const highestTax = q6Rows[0];
  const lowestTax = q6Rows[q6Rows.length - 1];
  const highestTaxAreas = q6Rows.filter((item) => item.value === highestTax.value);
  const lowestTaxValue = Math.min(...q6Rows.map((item) => item.value));
  const lowestTaxAreas = q6Rows.filter((item) => item.value === lowestTaxValue);
  setAnswer("q6-answer", emphasizedAnswer([
    { text: "Highest: " }, { text: highestTaxAreas.map((item) => item.label).join(", "), strong: true },
    { text: ` at ${percent.format(highestTax.value)}. Lowest: ` },
    { text: lowestTaxAreas.map((item) => item.label).join(", "), strong: true },
    { text: ` at ${percent.format(lowestTaxValue)}.` }
  ]));
  renderHorizontalBars(document.querySelector("#q6-chart"), {
    title: "Annual property tax as a share of sale price · campus area",
    rows: q6Rows,
    formatValue: (value) => percent.format(value),
    axisLabel: "Annual tax ÷ sale price (%)",
    tooltip: (item) => `${item.label}: ${percent.format(item.value)} · tax sum ${money.format(item.taxTotal)} ÷ sale-price sum ${money.format(item.saleTotal)} · ${whole.format(item.count)} sales`
  });
  renderDataTable(document.querySelector("#q6-table"), [
    { key: "campus", label: "Campus area" },
    { key: "tax", label: "Annual tax sum", className: "number" },
    { key: "salePrice", label: "Sale-price sum", className: "number" },
    { key: "burden", label: "Tax burden", className: "number" },
    { key: "count", label: "Sales used", className: "number" }
  ], q6Rows.map((item) => ({
    campus: item.label,
    tax: money.format(item.taxTotal),
    salePrice: money.format(item.saleTotal),
    burden: percent.format(item.value),
    count: whole.format(item.count)
  })));

  return { valid, cityNames, campusNames: [...campusGroups.keys()].sort((a, b) => a.localeCompare(b)) };
}

function fillSelect(select, values, formatter = String) {
  select.replaceChildren();
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = String(value);
    option.textContent = formatter(value);
    select.append(option);
  });
}

function renderQ7(records, bedCount) {
  const byCity = byGroup(records.filter((record) => isValidPrice(record) && record.beds === bedCount), (record) => record.city);
  const rows = [...byCity.entries()].map(([city, sales]) => ({
    label: city,
    value: median(sales.map((record) => record.price)),
    count: sales.length
  })).sort((a, b) => a.value - b.value || a.label.localeCompare(b.label));
  if (!rows.length) {
    setAnswer("q7-answer", `No valid-price sales are recorded with exactly ${bedCount} bedrooms.`);
  } else {
    const lowestCities = rows.filter((item) => item.value === rows[0].value);
    const citySummary = lowestCities.map((item) => `${item.label} (${whole.format(item.count)} sales)`).join(", ");
    setAnswer("q7-answer", emphasizedAnswer([
      { text: `${citySummary} ${lowestCities.length === 1 ? "has" : "share"} the lowest median at ` },
      { text: money.format(rows[0].value), strong: true },
      { text: ` with exactly ${bedCount} bedrooms.` }
    ]));
  }
  renderHorizontalBars(document.querySelector("#q7-chart"), {
    title: `Median sale price by city · exactly ${bedCount} bedrooms`,
    rows,
    formatValue: (value) => money.format(value),
    axisLabel: "Median sale price ($)",
    tooltip: (item) => `${item.label}: ${money.format(item.value)} median · ${whole.format(item.count)} sales`
  });
  renderDataTable(document.querySelector("#q7-table"), [
    { key: "city", label: "City" },
    { key: "median", label: "Median sale price", className: "number" },
    { key: "count", label: "Sales used", className: "number" }
  ], rows.map((item) => ({
    city: item.label,
    median: money.format(item.value),
    count: whole.format(item.count)
  })));
}

function renderQ8(records, minimum, maximum) {
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || minimum > maximum) {
    setAnswer("q8-answer", "Enter a valid minimum and maximum price; the minimum must not exceed the maximum.");
    renderEmpty(document.querySelector("#q8-chart"), "Waiting for a valid inclusive price range.");
    return;
  }
  const byCity = byGroup(records.filter((record) =>
    isValidPrice(record) && record.price >= minimum && record.price <= maximum && record.daysOnMarket !== null
  ), (record) => record.city);
  const rows = [...byCity.entries()].map(([city, sales]) => ({
    label: city,
    value: median(sales.map((record) => record.daysOnMarket)),
    count: sales.length
  })).sort((a, b) => a.value - b.value || a.label.localeCompare(b.label));
  if (!rows.length) {
    setAnswer("q8-answer", `No sales with both listing dates fall within ${money.format(minimum)}–${money.format(maximum)} and the valid-price scope.`);
  } else {
    const shortestCities = rows.filter((item) => item.value === rows[0].value);
    const citySummary = shortestCities.map((item) => `${item.label} (${whole.format(item.count)} sales)`).join(", ");
    setAnswer("q8-answer", emphasizedAnswer([
      { text: `${citySummary} ${shortestCities.length === 1 ? "is" : "are"} shortest at ` },
      { text: `${decimal.format(rows[0].value)} days`, strong: true },
      { text: ` in the inclusive price range.` }
    ]));
  }
  renderHorizontalBars(document.querySelector("#q8-chart"), {
    title: `Median days on market · ${money.format(minimum)}–${money.format(maximum)}`,
    rows,
    formatValue: (value) => `${decimal.format(value)} d`,
    axisLabel: "Median days from listing to contract",
    tooltip: (item) => `${item.label}: ${decimal.format(item.value)} median days · ${whole.format(item.count)} sales`
  });
  renderDataTable(document.querySelector("#q8-table"), [
    { key: "city", label: "City" },
    { key: "median", label: "Median days on market", className: "number" },
    { key: "count", label: "Sales used", className: "number" }
  ], rows.map((item) => ({
    city: item.label,
    median: `${decimal.format(item.value)} days`,
    count: whole.format(item.count)
  })));
}

function renderQ9(records, city, year) {
  const counts = Array.from({ length: 12 }, () => 0);
  records.forEach((record) => {
    if (record.city === city && record.saleDate && record.saleDate.getUTCFullYear() === year) {
      counts[record.saleDate.getUTCMonth()] += 1;
    }
  });
  const maximum = Math.max(...counts);
  const topMonths = counts.map((count, month) => ({ count, month }))
    .filter((item) => item.count === maximum)
    .map((item) => monthNames[item.month]);
  const total = counts.reduce((sum, count) => sum + count, 0);
  setAnswer("q9-answer", total
    ? emphasizedAnswer([
      { text: `Most sales closed in ${topMonths.join(", ")} with ` },
      { text: `${whole.format(maximum)} ${maximum === 1 ? "sale" : "sales"}`, strong: true },
      { text: ` (${whole.format(total)} sales across the year).` }
    ])
    : `No sales with a valid sale date are recorded for ${city} in ${year}.`);
  renderMonthlyLine(document.querySelector("#q9-chart"), counts, city, year);
  renderDataTable(document.querySelector("#q9-table"), [
    { key: "month", label: "Month" },
    { key: "sales", label: "Sales", className: "number" }
  ], counts.map((count, month) => ({ month: monthNames[month], sales: whole.format(count) })));
}

function renderQ10(records, campus, budget, minimumBeds) {
  if (!Number.isFinite(budget) || !Number.isInteger(minimumBeds) || minimumBeds < 0) {
    setAnswer("q10-answer", "Enter a maximum budget and a whole-number minimum bedroom count.");
    renderEmpty(document.querySelector("#q10-chart"), "Waiting for valid criteria.");
    return;
  }
  const matches = records.filter((record) =>
    record.campus === campus && isValidPrice(record) && record.price <= budget
    && record.beds !== null && record.beds >= minimumBeds
    && record.miles !== null
  );
  const distances = matches.map((record) => record.miles);
  const medianDistance = median(distances);
  if (medianDistance === null) {
    setAnswer("q10-answer", `No valid-price sales match ${campus}, a maximum budget of ${money.format(budget)}, and at least ${minimumBeds} bedrooms.`);
    renderEmpty(document.querySelector("#q10-chart"), "No sales match these criteria.");
    return;
  }
  setAnswer("q10-answer", emphasizedAnswer([
    { text: `Median distance: ` },
    { text: `${decimal.format(medianDistance)} miles`, strong: true },
    { text: ` across ${whole.format(matches.length)} matching sales.` }
  ]));
  renderDistanceHistogram(
    document.querySelector("#q10-chart"),
    distances,
    medianDistance,
    `Distance-to-campus distribution · ${campus} · up to ${money.format(budget)} · ${minimumBeds}+ bedrooms`
  );
}

function initializeDynamicQuestions(records, metadata) {
  const beds = [...new Set(records.map((record) => record.beds).filter((value) => value !== null))]
    .sort((a, b) => a - b);
  const q7Beds = document.querySelector("#q7-beds");
  fillSelect(q7Beds, beds, (value) => `${value} ${value === 1 ? "bedroom" : "bedrooms"}`);
  const defaultBeds = mode(records.map((record) => record.beds).filter((value) => value !== null));
  q7Beds.value = String(defaultBeds);

  const q8Min = document.querySelector("#q8-min");
  const q8Max = document.querySelector("#q8-max");
  q8Min.value = String(MIN_PRICE);
  q8Max.value = String(MAX_PRICE);

  const cities = metadata.cityNames;
  const q9City = document.querySelector("#q9-city");
  fillSelect(q9City, cities);
  const defaultCity = [...byGroup(records, (record) => record.city).entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0]?.[0];
  q9City.value = defaultCity;
  const years = [...new Set(records.filter((record) => record.saleDate)
    .map((record) => record.saleDate.getUTCFullYear()))].sort((a, b) => a - b);
  const q9Year = document.querySelector("#q9-year");
  fillSelect(q9Year, years);
  const yearCounts = byGroup(records.filter((record) => record.saleDate),
    (record) => record.saleDate.getUTCFullYear());
  const defaultYear = [...yearCounts.entries()]
    .sort((a, b) => b[1].length - a[1].length || b[0] - a[0])[0]?.[0];
  q9Year.value = String(defaultYear);

  const q10Campus = document.querySelector("#q10-campus");
  fillSelect(q10Campus, metadata.campusNames);
  const defaultCampus = [...byGroup(records, (record) => record.campus).entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0]?.[0];
  q10Campus.value = defaultCampus;
  const validPrices = metadata.valid.map((record) => record.price);
  const q10Budget = document.querySelector("#q10-budget");
  q10Budget.value = String(Math.round(median(validPrices)));
  const q10Beds = document.querySelector("#q10-beds");
  q10Beds.value = String(defaultBeds);

  const updateQ7 = () => renderQ7(records, Number(q7Beds.value));
  const numericInput = (input) => input.value.trim() === "" ? Number.NaN : Number(input.value);
  const updateQ8 = () => renderQ8(records, numericInput(q8Min), numericInput(q8Max));
  const updateQ9 = () => renderQ9(records, q9City.value, Number(q9Year.value));
  const updateQ10 = () => renderQ10(records, q10Campus.value, numericInput(q10Budget), numericInput(q10Beds));

  q7Beds.addEventListener("change", updateQ7);
  [q8Min, q8Max].forEach((input) => input.addEventListener("input", updateQ8));
  [q9City, q9Year].forEach((input) => input.addEventListener("change", updateQ9));
  [q10Campus].forEach((input) => input.addEventListener("change", updateQ10));
  [q10Budget, q10Beds].forEach((input) => input.addEventListener("input", updateQ10));

  updateQ7();
  updateQ8();
  updateQ9();
  updateQ10();
}

async function start() {
  const status = document.querySelector("#status");
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`Could not load the dataset (${response.status}).`);
    const records = readData(await response.text());
    if (!records.length) throw new Error("The dataset contains no usable sale records.");
    const metadata = renderStaticQuestions(records);
    initializeDynamicQuestions(records, metadata);
    document.querySelector("#dashboard").hidden = false;
    status.textContent = `${whole.format(records.length)} sales loaded · 10 questions ready`;
  } catch (error) {
    status.classList.add("error");
    status.textContent = `Unable to load the home sales analysis: ${error.message}`;
  }
}

start();
