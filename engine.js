// Phần tính toán thuần, không đụng tới trang web, nên chạy được cả trong Node.
const Engine = (() => {
  const GAMES = {
    mega: { N: 45, K: 6, P: 6, days: [0, 3, 5], cut: 17.5 },
    power: { N: 55, K: 6, P: 6, days: [2, 4, 6], cut: 17.5 },
    xsmn: { N: 100, K: 18, P: 10, cut: 16 },
  };
  const METHODS = ['hot', 'cold', 'overdue', 'follow', 'random'];
  const methodsOf = (g) => (g === 'xsmn' ? ['digits', ...METHODS] : METHODS);
  const LENS = [2, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 6];
  const PRIZES = [
    'Giải Tám',
    'Giải Bảy',
    'Giải Sáu',
    'Giải Sáu',
    'Giải Sáu',
    'Giải Năm',
    ...Array(7).fill('Giải Tư'),
    'Giải Ba',
    'Giải Ba',
    'Giải Nhì',
    'Giải Nhất',
    'Đặc biệt',
  ];

  const split = (s) => {
    let i = 0;
    return LENS.map((n, j) => {
      const v = j === 17 ? s.slice(i) : s.slice(i, i + n);
      i += n;
      return v;
    });
  };
  // Các ô trên bảng số mà một kỳ quay rơi vào (tính từ 0).
  const cells = (g, row) => (g === 'xsmn' ? split(row[1]).map((v) => +v.slice(-2)) : row.slice(1, 7).map((n) => n - 1));

  function rng(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // W: '2y' hoặc '1y' (số năm trước ngày quay), một số kỳ, hoặc 0 là toàn bộ.
  const yearsAgo = (date, W) => date.slice(0, 4) - parseInt(W) + date.slice(4);
  const isYears = (W) => typeof W === 'string' && W.endsWith('y');
  // Cửa sổ trượt: add() thêm kỳ mới nhất, trim(ngày) bỏ các kỳ đã quá cũ so với ngày đó.
  function rolling(W, enter, leave) {
    const past = [];
    let start = 0;
    const drop = () => {
      leave(past[start], past[start + 1]);
      start++;
    };
    return {
      add(row, x) {
        past.push({ date: row[0], x });
        enter(x, past.length - 2 >= start ? past[past.length - 2].x : null, past.length - 1);
        if (W && !isYears(W)) while (past.length - start > +W) drop();
      },
      trim(date) {
        if (isYears(W)) {
          const c = yearsAgo(date, W);
          while (start < past.length && past[start].date < c) drop();
        }
      },
      get start() {
        return start;
      },
      get size() {
        return past.length;
      },
      get last() {
        return past.at(-1)?.x;
      },
    };
  }
  function makeState(N, W) {
    const count = Array(N).fill(0),
      seen = Array(N).fill(-1),
      base = Array(N).fill(0);
    const T = Array.from({ length: N }, () => Array(N).fill(0));
    const link = (a0, d, k) => {
      for (const a of a0) {
        base[a] += k;
        for (const b of d) T[a][b] += k;
      }
    };
    const R = rolling(
      W,
      (d, prev, i) => {
        for (const b of d) {
          count[b]++;
          seen[b] = i;
        }
        if (prev) link(prev, d, 1);
      },
      (old, nxt) => {
        for (const b of old.x) count[b]--;
        if (nxt) link(old.x, nxt.x, -1);
      },
    );
    return {
      push(row, d) {
        R.add(row, d);
      },
      trim: R.trim,
      raw(m, seed) {
        if (m === 'hot') return count.slice();
        if (m === 'cold') return count.map((c) => -c);
        if (m === 'overdue') return seen.map((s) => R.size - 1 - Math.max(s, R.start - 1));
        if (m === 'follow') {
          const r = Array(N).fill(0);
          for (const a of R.last || []) if (base[a]) for (let b = 0; b < N; b++) r[b] += T[a][b] / base[a];
          return r;
        }
        const f = rng('r' + seed);
        return Array.from({ length: N }, f);
      },
    };
  }
  // Đếm chữ số theo vị trí (0 = hàng đơn vị). Tỉ lệ mỗi vị trí được kéo về mức 10%
  // đúng bằng phần chênh lệch mà may rủi cũng tạo ra được.
  function digitCounter(W) {
    const c = Array.from({ length: 6 }, () => Array(10).fill(0));
    const add = (row, k) => {
      for (const v of split(row[1])) for (let p = 0; p < v.length; p++) c[p][+v[v.length - 1 - p]] += k;
    };
    const R = rolling(
      W,
      (row) => add(row, 1),
      (old) => add(old.x, -1),
    );
    return {
      push(row) {
        R.add(row, row);
      },
      trim: R.trim,
      probs() {
        return c.map((x) => {
          const n = x.reduce((a, b) => a + b, 0),
            e = n / 10,
            chi = x.reduce((a, b) => a + (b - e) ** 2 / e, 0);
          const keep = Math.max(0, 1 - 9 / chi);
          return x.map((k) => 0.1 + keep * (k / n - 0.1));
        });
      },
      counts: () => c.map((x) => x.slice()),
    };
  }
  // Ở mỗi kỳ cũ, lấy chữ số ít ra nhất của từng vị trí tính tới lúc đó, rồi xem nó ra bao nhiêu ở kỳ ấy.
  function rareTest(rows, W, since) {
    const dc = digitCounter(W);
    let n = 0,
      hit = 0;
    rows.forEach((r) => {
      dc.trim(r[0]);
      if (r[0] >= since) {
        const rare = dc
          .counts()
          .slice(0, 5)
          .map((x) => x.indexOf(Math.min(...x)));
        for (const v of split(r[1]))
          for (let p = 0; p < Math.min(5, v.length); p++) {
            n++;
            if (+v[v.length - 1 - p] === rare[p]) hit++;
          }
      }
      dc.push(r);
    });
    return { n, hit, rate: hit / n, z: (hit - n / 10) / Math.sqrt(n * 0.09) };
  }
  const uneven = (x) => {
    const e = x.reduce((a, b) => a + b, 0) / 10;
    return (x.reduce((a, b) => a + (b - e) ** 2 / e, 0) - 9) / Math.sqrt(18);
  };
  const pairs = (pr) => Array.from({ length: 100 }, (_, i) => pr[1][Math.floor(i / 10)] * pr[0][i % 10]);
  const digitChance = (pr, ticket) => {
    let run = 1;
    const upto = [1];
    for (let p = 0; p < 6; p++) upto.push((run *= pr[p][+ticket[5 - p]]));
    return 1 - LENS.reduce((a, L) => a * (1 - upto[L]), 1);
  };
  function standardise(x) {
    const m = x.reduce((a, b) => a + b, 0) / x.length;
    const s = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length) || 1;
    return x.map((v) => (v - m) / s);
  }
  function top(z, P, seed) {
    const f = rng('t' + seed),
      tie = z.map(f);
    return z
      .map((_, i) => i)
      .sort((a, b) => z[b] - z[a] || tie[a] - tie[b])
      .slice(0, P)
      .sort((a, b) => a - b);
  }
  // Vé gồm chữ số hay ra nhất ở từng vị trí; vị trí nào ra đều thì chọn ngẫu nhiên.
  function bestTicket(probs, seed) {
    const f = rng('v' + seed);
    return probs
      .map((p) => {
        const hi = Math.max(...p),
          c = [...p.keys()].filter((d) => hi - p[d] < 1e-9);
        return c[Math.floor(f() * c.length)];
      })
      .reverse()
      .join('');
  }
  function forecast(g, rows, W, seed, date) {
    const { N, P } = GAMES[g],
      st = makeState(N, W),
      out = {};
    for (const r of rows) st.push(r, cells(g, r));
    st.trim(date);
    for (const m of METHODS) {
      const z = standardise(st.raw(m, seed));
      out[m] = { z, picks: top(z, P, seed) };
    }
    if (g === 'xsmn') {
      const dc = digitCounter(W);
      for (const r of rows) dc.push(r);
      dc.trim(date);
      const probs = dc.probs(),
        z = standardise(pairs(probs));
      out.digits = { z, picks: top(z, P, seed), probs, counts: dc.counts() };
    }
    return out;
  }
  // Thử lại trên quá khứ: mỗi kỳ chỉ được dự đoán bằng các kỳ trước nó.
  function backtest(g, rows, W) {
    const { N, K, P } = GAMES[g],
      st = makeState(N, W),
      res = {},
      all = methodsOf(g),
      dc = g === 'xsmn' && digitCounter(W);
    for (const m of all) res[m] = { hits: 0, S: 0 };
    let n = 0;
    rows.forEach((r, t) => {
      const d = cells(g, r);
      st.trim(r[0]);
      if (dc) dc.trim(r[0]);
      if (isYears(W) ? yearsAgo(r[0], W) >= rows[0][0] : t >= Math.max(100, W)) {
        n++;
        for (const m of all) {
          const z = standardise(m === 'digits' ? pairs(dc.probs()) : st.raw(m, r[0])),
            p = new Set(top(z, P, r[0]));
          let h = 0;
          for (const b of d) {
            if (p.has(b)) h++;
            res[m].S += z[b];
          }
          res[m].hits += h;
        }
      }
      st.push(r, d);
      if (dc) dc.push(r);
    });
    const q = P / N,
      fpc = g === 'xsmn' ? 1 : (N - K) / (N - 1),
      v = K * q * (1 - q) * fpc,
      info = n * K * fpc;
    for (const m of all) {
      const o = res[m];
      o.mean = o.hits / n;
      o.z = (o.hits - n * K * q) / Math.sqrt(n * v);
      o.tilt = o.S / info;
      o.tiltSE = 1 / Math.sqrt(info);
    }
    return { n, expected: K * q, res };
  }
  const esp = (w, k) => {
    const e = [1, ...Array(k).fill(0)];
    for (const x of w) for (let j = k; j; j--) e[j] += x * e[j - 1];
    return e;
  };
  // Khả năng vé trúng ít nhất một giải nếu trọng số của cách dự đoán là đúng.
  function chance(g, z, tilt, ticket) {
    const w = z.map((v) => Math.exp(tilt * v));
    if (g === 'xsmn') {
      const p = w[+ticket.slice(-2)] / w.reduce((a, b) => a + b, 0);
      return 1 - LENS.reduce((a, L) => a * (1 - p * 10 ** (2 - L)), 1);
    }
    const mine = new Set(ticket.map((n) => n - 1));
    const a = esp(
        w.filter((_, i) => mine.has(i)),
        6,
      ),
      b = esp(
        w.filter((_, i) => !mine.has(i)),
        6,
      ),
      all = esp(w, 6)[6];
    let s = 0;
    for (let k = 3; k <= 6; k++) s += a[k] * b[6 - k];
    return s / all;
  }
  function scoreTicket(g, ticket, row) {
    if (g === 'xsmn')
      return split(row[1])
        .map((v, i) => (ticket.endsWith(v) && v.length === LENS[i] ? PRIZES[i] : ''))
        .filter(Boolean);
    const k = row.slice(1, 7).filter((n) => ticket.includes(n)).length;
    if (k === 5 && g === 'power' && ticket.includes(row[7])) return ['Jackpot 2'];
    return k > 2 ? [['Giải Ba', 'Giải Nhì', 'Giải Nhất', 'Jackpot'][k - 3]] : [];
  }
  const hits = (g, picks, row) => cells(g, row).filter((b) => picks.includes(b)).length;
  return {
    yearsAgo,
    bestTicket,
    GAMES,
    methodsOf,
    digitCounter,
    digitChance,
    rareTest,
    uneven,
    LENS,
    split,
    forecast,
    backtest,
    chance,
    scoreTicket,
    hits,
  };
})();
if (typeof module !== 'undefined') module.exports = Engine;
