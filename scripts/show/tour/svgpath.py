import re, skia
TOK = re.compile(r'[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?')
def parse(d):
    toks = TOK.findall(d); i = 0; p = skia.Path(); cx = cy = sx = sy = 0.0; cmd = None; lc = None
    def num():
        nonlocal i; v = float(toks[i]); i += 1; return v
    def flag():
        nonlocal i
        s = toks[i]
        # flags may be glued ("01") in compact paths
        if len(s) > 1 and s[0] in '01' and not s.startswith(('0.',)) and s.replace('.', '').isdigit():
            toks[i] = s[1:]; return int(s[0])
        i += 1; return int(float(s))
    while i < len(toks):
        if re.match(r'[A-Za-z]', toks[i]): cmd = toks[i]; i += 1
        rel = cmd.islower(); c = cmd.upper()
        if c == 'Z':
            p.close(); cx, cy = sx, sy; lc = None; continue
        if c == 'M':
            x, y = num(), num()
            if rel: x += cx; y += cy
            p.moveTo(x, y); cx, cy = sx, sy = x, y; cmd = 'l' if rel else 'L'; lc = None
        elif c == 'L':
            x, y = num(), num()
            if rel: x += cx; y += cy
            p.lineTo(x, y); cx, cy = x, y; lc = None
        elif c == 'H':
            x = num(); x = x + cx if rel else x; p.lineTo(x, cy); cx = x; lc = None
        elif c == 'V':
            y = num(); y = y + cy if rel else y; p.lineTo(cx, y); cy = y; lc = None
        elif c == 'C':
            x1, y1, x2, y2, x, y = (num() for _ in range(6))
            if rel: x1 += cx; y1 += cy; x2 += cx; y2 += cy; x += cx; y += cy
            p.cubicTo(x1, y1, x2, y2, x, y); lc = (x2, y2); cx, cy = x, y
        elif c == 'S':
            x2, y2, x, y = (num() for _ in range(4))
            if rel: x2 += cx; y2 += cy; x += cx; y += cy
            x1, y1 = (2 * cx - lc[0], 2 * cy - lc[1]) if lc else (cx, cy)
            p.cubicTo(x1, y1, x2, y2, x, y); lc = (x2, y2); cx, cy = x, y
        elif c == 'Q':
            x1, y1, x, y = (num() for _ in range(4))
            if rel: x1 += cx; y1 += cy; x += cx; y += cy
            p.quadTo(x1, y1, x, y); lc = (x1, y1); cx, cy = x, y
        elif c == 'T':
            x, y = num(), num()
            if rel: x += cx; y += cy
            x1, y1 = (2 * cx - lc[0], 2 * cy - lc[1]) if lc else (cx, cy)
            p.quadTo(x1, y1, x, y); lc = (x1, y1); cx, cy = x, y
        elif c == 'A':
            rx, ry, rot = num(), num(), num(); la, sw = flag(), flag(); x, y = num(), num()
            if rel: x += cx; y += cy
            p.arcTo(rx, ry, rot, skia.Path.ArcSize.kLarge_ArcSize if la else skia.Path.ArcSize.kSmall_ArcSize,
                    skia.PathDirection.kCW if sw else skia.PathDirection.kCCW, x, y)
            cx, cy = x, y; lc = None
    return p
