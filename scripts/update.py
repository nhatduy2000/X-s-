"""Lấy kết quả từ nhiều nguồn, đối chiếu rồi chỉ thêm các kỳ còn thiếu vào data/.

    python3 scripts/update.py            # cập nhật
    python3 scripts/update.py --check    # báo lỗi nếu thiếu kỳ từ hôm qua trở về trước

Một nguồn hỏng thì bỏ qua và dùng nguồn khác. Hai nguồn cho số khác nhau thì
không ghi kỳ đó mà báo ra nhật ký. Chỉ dùng thư viện chuẩn của Python.
"""
import csv, datetime as dt, io, json, pathlib, re, sys, time, urllib.request

DATA = pathlib.Path(__file__).resolve().parent.parent / 'data'
RAW = 'https://raw.githubusercontent.com/'
# Địa chỉ các kho dữ liệu công khai. Muốn đổi nguồn thì sửa ở đây (và trong index.html).
MN_1 = RAW + 'Hpbt/xsmn-thong-ke/HEAD/data/{}.csv'
MN_2 = RAW + 'dtbinhtomaydt/xsmn-data/HEAD/data/xsmn.json'
MN_3 = RAW + 'Asssylium/vietnam-lottery-xsmn-analysis/HEAD/data/xsmn/{}.csv'
VIETLOTT = RAW + 'vietvudanh/vietlott-data/HEAD/data/{}.jsonl'
COUNT = [1, 1, 3, 1, 7, 2, 1, 1, 1]          # số giải từ G.8 đến Đặc biệt
WIDTH = [2, 3, 4, 4, 5, 5, 5, 5, 6]          # số chữ số của mỗi giải
NOW = dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=7)      # giờ Việt Nam
TODAY = NOW.date()
SINCE = TODAY - dt.timedelta(days=60)        # chỉ bù các kỳ thiếu trong 60 ngày
DAYS = {'tp-hcm': [0, 5], 'mega': [2, 4, 6], 'power': [1, 3, 5]}     # 0 = Thứ Hai
for day, names in enumerate(['dong-thap ca-mau', 'ben-tre vung-tau bac-lieu', 'dong-nai can-tho soc-trang', 'tay-ninh an-giang binh-thuan',
                             'vinh-long binh-duong tra-vinh', 'long-an binh-phuoc hau-giang', 'tien-giang kien-giang da-lat']):
    for n in names.split():
        DAYS[n] = [day]
STATIONS = [n for n in DAYS if n not in ('mega', 'power')]


def get(url, tries=2):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0', 'Accept-Language': 'vi'})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode('utf-8-sig', 'replace')
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(3)


def good_date(name, d):
    try:
        x = dt.date.fromisoformat(d)
    except ValueError:
        return False
    return SINCE <= x <= TODAY and x.weekday() in DAYS[name]


def prizes(name, d, tiers):
    """tiers: 9 nhóm giải từ G.8 đến Đặc biệt. Trả về None nếu thiếu giải hoặc thiếu chữ số."""
    ok = good_date(name, d) and [len(t) for t in tiers] == COUNT and all(re.fullmatch(r'\d{%d}' % w, v) for t, w in zip(tiers, WIDTH) for v in t)
    return [d, ''.join(v for t in tiers for v in t)] if ok else None


def balls(name, d, n):
    top, size = (45, 6) if name == 'mega' else (55, 7)
    ok = good_date(name, d) and len(n) == size and len(set(n)) == size and all(1 <= x <= top for x in n)
    return [d, *sorted(n[:6]), *n[6:]] if ok else None


# ---- Miền Nam ----
def parse_minhngoc(html, day):
    """Một trang chứa mọi đài quay trong ngày."""
    i = html.find('<div class="box_kqxs">')
    if i < 0:
        return {}
    j = html.find('<div class="box_kqxs">', i + 10)
    box, out = html[i:j if j > 0 else len(html)], {}
    title = re.search(r'class="title">.*?mien-nam/(\d\d-\d\d-\d{4})\.html', box, re.S)
    if not title or title[1] != f'{day:%d-%m-%Y}':     # trang tự chuyển sang ngày khác khi chưa có kết quả
        return {}
    for col in box.split('class="rightcl"')[1:]:
        st = re.search(r'/xo-so-mien-nam/([a-z0-9-]+)\.html', col)
        if not st or st[1] not in STATIONS:
            continue
        tiers = []
        for c in ['giai8', 'giai7', 'giai6', 'giai5', 'giai4', 'giai3', 'giai2', 'giai1', 'giaidb']:
            m = re.search(r'<td class="%s">(.*?)</td>' % c, col, re.S)
            tiers.append(re.findall(r'<div>\s*(\d+)\s*</div>', m[1]) if m else [])
        out[st[1]] = prizes(st[1], day.isoformat(), tiers)
    return out


def minhngoc(missing):
    rows = {}
    for d in sorted({d for n in STATIONS for d in missing[n]})[-10:]:
        day = dt.date.fromisoformat(d)
        for n, r in parse_minhngoc(get(f'https://www.minhngoc.net.vn/ket-qua-xo-so/mien-nam/{day:%d-%m-%Y}.html'), day).items():
            rows.setdefault(n, []).append(r)
        time.sleep(1)
    return rows


def kho_mn_1(missing):
    out = {}
    for n in STATIONS:
        if missing[n]:
            out[n] = [prizes(n, r[0], [c.split() for c in r[1:]]) for r in list(csv.reader(io.StringIO(get(MN_1.format(n)))))[-20:]]
    return out


def kho_mn_2(missing):
    keys = ['g8', 'bay', 'sau', 'nam', 'tu', 'ba', 'nhi', 'nhat', 'db']
    return {n: [prizes(n, r[0], [r[2].get(k, []) for k in keys]) for r in v] for n, v in json.loads(get(MN_2)).items() if n in STATIONS}


def kho_mn_3(missing):
    keys = [['prize8'], ['prize7'], ['prize6_1', 'prize6_2', 'prize6_3'], ['prize5'], [f'prize4_{i}' for i in range(1, 8)],
            ['prize3_1', 'prize3_2'], ['prize2'], ['prize1'], ['special']]
    out = {}
    for n in STATIONS:
        if missing[n]:
            rows = csv.DictReader(io.StringIO(get(MN_3.format('tphcm' if n == 'tp-hcm' else n))))
            out[n] = [prizes(n, r['date'], [[r[k] for k in t] for t in keys]) for r in rows if r['date'] >= SINCE.isoformat()]
    return out


# ---- Vietlott ----
def kho_vietlott(missing):
    out = {}
    for n, f in (('mega', 'power645'), ('power', 'power655')):
        rows = [json.loads(x) for x in get(VIETLOTT.format(f)).splitlines() if x.strip()]
        out[n] = [balls(n, r['date'], r['result']) for r in rows]
    return out


def parse_kqd(name, html):
    out = []
    for tr in re.findall(r'<tr[\s\S]*?</tr>', html, re.I):
        d = re.search(r'(\d{2})/(\d{2})/(\d{4})', tr)
        b = re.findall(r'home-mini-whiteball([^">]*)">\s*(\d{1,2})\s*<', tr)
        if d and b:
            main = [int(v) for c, v in b if 'jphu' not in c and 'power2' not in c]
            extra = [int(v) for c, v in b if 'jphu' in c or 'power2' in c]
            out.append(balls(name, f'{d[3]}-{d[2]}-{d[1]}', main + extra))
    return out


def ketquadientoan(missing):
    return {n: parse_kqd(n, get(f'https://www.ketquadientoan.com/tat-ca-ky-xo-so-{p}.html')) for n, p in (('mega', 'mega-6-45'), ('power', 'power-655')) if missing[n]}


def same(name, a, b):
    """So hai kết quả, bỏ qua thứ tự các số trong cùng một giải."""
    if name in ('mega', 'power'):
        return a == b
    def tiers(s):
        out, i = [], 0
        for c, w in zip(COUNT, WIDTH):
            out.append(sorted(s[i + k * w:i + (k + 1) * w] for k in range(c)))
            i += c * w
        return out
    return tiers(a[1]) == tiers(b[1])


def load(name):
    return json.loads((DATA / f'{name}.json').read_text('utf-8'))


def find_missing(until, rows):
    out = {}
    for n in DAYS:
        have = {r[0] for r in rows[n]}
        span = [until - dt.timedelta(days=i) for i in range((until - SINCE).days + 1)]
        out[n] = [d.isoformat() for d in span if d.weekday() in DAYS[n] and d.isoformat() not in have]
    return out


def update(sources):
    rows = {n: load(n) for n in DAYS}
    missing, found, worked = find_missing(TODAY, rows), {}, 0
    for src in sources:
        try:
            got, k = src(missing), 0
            for n, rs in got.items():
                for r in filter(None, rs):
                    k += 1
                    found.setdefault((n, r[0]), []).append((src.__name__, r))
            worked += 1
            print(f'{src.__name__}: đọc được {k} kỳ')
        except Exception as e:
            print(f'{src.__name__}: LỖI {e}')
    if not worked:
        sys.exit('Không nguồn nào hoạt động.')
    added = 0
    for (n, d), vs in sorted(found.items()):
        first = vs[0][1]
        old = next((r for r in rows[n] if r[0] == d), None)
        if any(not same(n, first, v) for _, v in vs[1:]) or (old and not same(n, old, first)):
            print(f'CHÚ Ý {n} {d}: các nguồn không khớp, giữ nguyên. Nguồn: ' + ', '.join(s for s, _ in vs))
        elif not old:
            rows[n].append(first)
            added += 1
            print(f'+ {n} {d} ({len(vs)} nguồn)')
    for n in DAYS:
        out = [json.dumps(r, separators=(',', ':')) for r in sorted(rows[n], key=lambda r: r[0])]
        text = '[\n' + ',\n'.join(out) + '\n]\n'
        path = DATA / f'{n}.json'
        if path.read_text('utf-8') != text:
            path.write_text(text, 'utf-8')
    print(f'Thêm {added} kỳ.')


SOURCES = [minhngoc, kho_mn_1, kho_mn_2, kho_mn_3, kho_vietlott, ketquadientoan]

if __name__ == '__main__':
    if '--check' in sys.argv:
        late = {n: v[0] for n, v in find_missing(TODAY - dt.timedelta(days=1), {n: load(n) for n in DAYS}).items()
                if v and v[0] >= (TODAY - dt.timedelta(days=8)).isoformat()}
        if late:
            sys.exit('Thiếu kết quả (có thể do nghỉ quay dịp Tết): ' + ', '.join(f'{n} {d}' for n, d in late.items()))
        print('Dữ liệu đủ đến hôm qua.')
    else:
        update(SOURCES)
