"""AI-901 Reel: a deck of swipe cards. Each line of the voice is one card; a finger swipes it away to show the next:
the question, the ideas, six principles flipping over, the split of the exam, the five things you build, the badge."""
import math

import skia

from common import (Base, BLUE, GREEN, YELLOW, RED, INK, INK2, MUTE, LINE, PURPLE, TEAL, hexc, clamp, prog, ease_out,
                    ease_io, back, lerp, paint, rrect, text, measure, path_part, Group, pop, icon)

ORANGE = "#F7630C"
CARDS = [("d01", PURPLE, "THE QUESTION"), ("d02", BLUE, "THE IDEAS"), ("d03", GREEN, "RESPONSIBLE AI"),
         ("d04", YELLOW, "THE EXAM"), ("d05", ORANGE, "YOU BUILD"), ("d06", PURPLE, "THE BADGE")]
PRINCIPLES = [("Fairness", "scale"), ("Reliability & safety", "shield"), ("Privacy & security", "lock"),
              ("Inclusiveness", "team"), ("Transparency", "eye"), ("Accountability", "check")]
X, Y, CW, CH = 110, 360, 860, 900


def extra_icon(c, name, cx, cy, s, col, sw=None):
    sw = sw or s * 0.085
    u = s / 2
    st = paint(col, "stroke", sw)
    if name == "scale":
        c.drawLine(cx, cy - u * 0.8, cx, cy + u * 0.8, st)
        c.drawLine(cx - u * 0.8, cy - u * 0.5, cx + u * 0.8, cy - u * 0.5, st)
        c.drawLine(cx - u * 0.45, cy + u * 0.8, cx + u * 0.45, cy + u * 0.8, st)
        for d in (-1, 1):
            p = skia.Path(); p.addArc(skia.Rect.MakeXYWH(cx + d * u * 0.62 - u * 0.32, cy - u * 0.32, u * 0.64, u * 0.5), 0, 180)
            p.close(); c.drawPath(p, paint(col))
    elif name == "lock":
        rrect(c, cx - u * 0.6, cy - u * 0.1, u * 1.2, u * 0.95, u * 0.18, fill=col)
        p = skia.Path(); p.addArc(skia.Rect.MakeXYWH(cx - u * 0.38, cy - u * 0.75, u * 0.76, u * 0.9), 180, 180); c.drawPath(p, st)
    elif name == "eye":
        p = skia.Path(); p.moveTo(cx - u, cy); p.quadTo(cx, cy - u * 0.95, cx + u, cy); p.quadTo(cx, cy + u * 0.95, cx - u, cy); p.close()
        c.drawPath(p, st); c.drawCircle(cx, cy, u * 0.32, paint(col))
    else:
        icon(c, name, cx, cy, s, col, sw)


class Film(Base):
    PRE = 0.9
    KEY = {"ai", "ai901", "build", "ideas", "generative", "model", "agents", "speech", "vision", "six", "responsible",
           "fairness", "accountability", "half", "building", "foundry", "prompts", "chat", "agent", "documents",
           "certified", "fundamentals", "youtube", "playlist", "bio", "comments", "website", "coming"}
    MUSIC = {"bpm": 124, "chords": [(64, 67, 71), (60, 64, 67), (62, 65, 69), (59, 62, 67)]}
    playlist_title = "AI-901 · full course"

    def setup(self):
        c = self.cue
        self.q = c("d01", "What", f=700)
        self.exam = c("d01", "AI-901", f=600)
        self.buildw = c("d01", "build", f=1000)
        self.writes = c("d02", "writes")
        self.model = c("d02", "model")
        self.icons3 = [c("d02", "agents"), c("d02", "speech"), c("d02", "vision")]
        self.six = c("d03", "six", f=800)
        self.fair = c("d03", "fairness", f=1000)
        self.acc = c("d03", "accountability", f=1300)
        self.half = c("d04", "half")
        self.building = c("d04", "building", f=1000)
        self.foundry = c("d04", "Foundry")
        self.items = [c("d05", "prompts"), c("d05", "chat"), c("d05", "agent"), c("d05", "speech"), c("d05", "documents")]
        self.pass_ = c("d06", "Pass", f=700)
        self.cert = c("d06", "Fundamentals", f=1320)
        for ln in ("d02", "d03", "d04", "d05", "d06", "x99"):
            self.events.append((self.start(ln) - 0.2, "whoosh", 0))

    def hook_words(self):
        return [("WHAT CAN AI", PURPLE), ("DO FOR YOU?", BLUE)]

    def word_color(self, t, line):
        return dict((ln, col) for ln, col, _ in CARDS).get(line, PURPLE) if line != "d04" else "#E3A500"

    # ------------------------------------------------------------------
    def draw(self, c, t, real, glimpse):
        if glimpse:
            self.deck(c, self.start("d05") + 3.5, glimpse=True)
            return
        if t < self.start("x99") + 0.2:
            self.deck(c, t)
        self.playlist_end(c, t, "x99", PURPLE, coming=True)

    def deck(self, c, t, glimpse=False):
        starts = [self.start(ln) for ln, _, _ in CARDS] + [self.start("x99")]
        cur = 0
        for i in range(len(CARDS)):
            if t >= starts[i] - 0.35:
                cur = i
        # progress dots
        for i in range(len(CARDS)):
            on = i <= cur
            col = CARDS[i][1]
            w = 64 if i == cur else 26
            x0 = 540 - (len(CARDS) * 40 + 40) / 2 + sum(64 if j == cur else 26 for j in range(i)) + i * 14
            rrect(c, x0, 300, w, 18, 9, fill=hexc(col if on else LINE))
        # cards waiting underneath
        for k in (2, 1):
            j = cur + k
            if j < len(CARDS):
                rot = (-3 if j % 2 else 3) * k
                c.save(); c.translate(540, Y + CH / 2); c.rotate(rot); c.translate(-540, -(Y + CH / 2))
                rrect(c, X + 10 * k, Y + 14 * k, CW - 20 * k, CH, 44, fill=hexc("#ffffff"), stroke=hexc(CARDS[j][1], 0.5), sw=3, shadow=14)
                c.restore()
        # the card going away, then the card on top
        out_at = starts[cur + 1] - 0.35 if cur + 1 <= len(CARDS) else 1e9
        self.card(c, t, cur, out_at, glimpse)

    def card(self, c, t, i, out_at, glimpse=False):
        ln, col, title = CARDS[i]
        st = self.start(ln) - 0.35
        grow = ease_out(prog(t, st, 0.4)) if i > 0 else ease_out(prog(t, -0.3, 0.5))
        sw = 0 if glimpse else ease_io(prog(t, out_at, 0.55))
        side = -1 if i % 2 == 0 else 1
        dx = side * 1300 * sw
        rot = side * 22 * sw + (1 - grow) * (3 if i % 2 else -3)
        c.save()
        c.translate(540 + dx, Y + CH / 2 + 120 * sw); c.rotate(rot); c.scale(0.94 + 0.06 * grow, 0.94 + 0.06 * grow); c.translate(-540, -(Y + CH / 2))
        rrect(c, X, Y, CW, CH, 44, fill=hexc("#ffffff"), shadow=30)
        rrect(c, X, Y, CW, 110, 44, fill=hexc(col)); c.drawRect(skia.Rect.MakeXYWH(X, Y + 60, CW, 50), paint(hexc(col)))
        tc = hexc(INK if col == YELLOW else "#ffffff")
        text(c, title, X + 50, Y + 72, 36, tc, "Black")
        text(c, f"{i + 1}/{len(CARDS)}", X + CW - 50, Y + 72, 30, tc, "ExtraBold", "right")
        [self.c1, self.c2, self.c3, self.c4, self.c5, self.c6][i](c, t)
        c.restore()
        # the finger that swipes it
        if 0 < sw < 1:
            fx = 540 + side * 520 * ease_out(prog(t, out_at, 0.45))
            self.cursor(c, fx, 980, 0.0)

    # ------------------------------------------------------------------ the cards
    def c1(self, c, t):
        qa, qs = pop(t, self.q, 0.5)
        bob = 10 * math.sin(t * 2.2)
        if qa > 0:
            with Group(c, qa, qs, 540, 640):
                rrect(c, 330, 500 + bob, 420, 290, 70, fill=hexc(PURPLE, 0.12), stroke=hexc(PURPLE), sw=6)
                p = skia.Path(); p.moveTo(430, 786 + bob); p.lineTo(400, 850 + bob); p.lineTo(490, 786 + bob); c.drawPath(p, paint(hexc(PURPLE)))
                text(c, "?", 540, 720 + bob, 200, hexc(PURPLE), "Black", "center")
        ea, es = pop(t, self.exam, 0.4)
        if ea > 0:
            with Group(c, ea, es * (1.6 - 0.6 * ease_out(prog(t, self.exam, 0.25))), 760, 920):
                c.save(); c.translate(760, 920); c.rotate(-10); c.translate(-760, -920)
                rrect(c, 600, 870, 320, 104, 22, stroke=hexc(RED), sw=7)
                text(c, "AI-901", 760, 942, 58, hexc(RED), "Black", "center")
                c.restore()
        for k in range(3):
            ba = ease_out(prog(t, self.buildw + 0.12 * k, 0.4))
            if ba > 0:
                y = lerp(700, 1080 - k * 76, ba)
                rrect(c, 210, y, 150, 70, 14, fill=hexc([BLUE, GREEN, YELLOW][k]))
                text(c, "build", 285, 1190, 30, hexc(INK2), "ExtraBold", "center") if k == 2 and ba > 0.9 else None

    def c2(self, c, t):
        # how it writes: one word at a time
        words = ["Generative", "AI", "writes", "one", "word", "at", "a", "time"]
        x, y = 170, 540
        for k, w in enumerate(words):
            wa = prog(t, self.writes - 0.6 + 0.12 * k, 0.15)
            if wa <= 0:
                break
            tw = measure(w + " ", 46, "ExtraBold")
            if x + tw > 930:
                x, y = 170, y + 62
            text(c, w, x, y, 46, hexc(INK if k > 2 else BLUE, wa), "ExtraBold")
            x += tw
        if t > self.writes - 0.6 and (t * 2) % 1 < 0.6:
            rrect(c, x + 2, y - 40, 20, 50, 5, fill=hexc(BLUE))
        # which model fits the job
        ma = prog(t, self.model - 0.2, 0.4)
        if ma > 0:
            for k, (lab, s) in enumerate((("small", 54), ("medium", 74), ("large", 96))):
                cx = 270 + k * 270
                pick = k == 1 and t > self.model + 0.4
                with Group(c, ma, 0.6 + 0.4 * back(ma), cx, 730):
                    c.drawCircle(cx, 720, s, paint(hexc(BLUE, 0.15 if not pick else 0.9)))
                    c.drawCircle(cx, 720, s, paint(hexc(BLUE), "stroke", 4))
                    text(c, lab, cx, 850, 28, hexc(INK2), "Bold", "center")
                    if pick:
                        icon(c, "check", cx, 720, 50, hexc("#ffffff"), 6)
        # agents, speech and vision
        for k, (ic, lab) in enumerate((("team", "agents"), ("mic", "speech"), ("eye", "vision"))):
            ia, isc = pop(t, self.icons3[k], 0.4)
            if ia > 0:
                cx = 270 + k * 270
                with Group(c, ia, isc, cx, 990):
                    rrect(c, cx - 100, 900, 200, 180, 34, fill=hexc(BLUE))
                    extra_icon(c, ic, cx, 970, 72, hexc("#ffffff"), 6)
                    text(c, lab, cx, 1055, 28, hexc("#ffffff"), "ExtraBold", "center")

    def c3(self, c, t):
        sa, ss = pop(t, self.six, 0.4)
        if sa > 0:
            with Group(c, sa, ss, 540, 540):
                c.drawCircle(540, 540, 62, paint(hexc(GREEN)))
                text(c, "6", 540, 568, 80, hexc("#ffffff"), "Black", "center")
        span = max(0.3, self.acc - self.fair)
        for k, (lab, ic) in enumerate(PRINCIPLES):
            at = self.fair + span * k / 5
            f = ease_io(prog(t, at - 0.15, 0.4))  # a flip: width goes to 0 and back
            col, row = k % 2, k // 2
            x, y = 150 + col * 400, 650 + row * 190
            sx = abs(math.cos(math.pi * f))
            front = f >= 0.5
            with Group(c, 1, 1, x + 180, y + 80):
                c.save(); c.translate(x + 180, y + 80); c.scale(max(0.02, sx), 1); c.translate(-(x + 180), -(y + 80))
                if front:
                    rrect(c, x, y, 360, 160, 30, fill=hexc(GREEN), shadow=10)
                    extra_icon(c, ic, x + 66, y + 80, 58, hexc("#ffffff"), 5.5)
                    words = lab.split(" & ")
                    if len(words) == 2:
                        text(c, words[0] + " &", x + 120, y + 72, 28, hexc("#ffffff"), "ExtraBold")
                        text(c, words[1], x + 120, y + 108, 28, hexc("#ffffff"), "ExtraBold")
                    else:
                        text(c, lab, x + 120, y + 92, 28 if len(lab) < 13 else 25, hexc("#ffffff"), "ExtraBold")
                else:
                    rrect(c, x, y, 360, 160, 30, fill=hexc(GREEN, 0.1), stroke=hexc(GREEN, 0.5), sw=3)
                    text(c, "?", x + 180, y + 106, 70, hexc(GREEN, 0.5), "Black", "center")
                c.restore()

    def c4(self, c, t):
        g = ease_out(prog(t, self.start("d04") - 0.1, 1.0))
        b = ease_out(prog(t, self.building - 0.2, 0.9))
        y = 600
        rrect(c, 150, y, 780, 120, 30, fill=hexc(LINE))
        w1 = 780 * 0.42 * g
        rrect(c, 150, y, w1, 120, 30, fill=hexc(BLUE))
        if g > 0.3:
            text(c, "ideas", 150 + w1 / 2, y + 56, 30, hexc("#ffffff"), "ExtraBold", "center")
            text(c, "40-45%", 150 + w1 / 2, y + 96, 26, hexc("#ffffff", 0.9), "Bold", "center")
        if b > 0:
            w2 = (780 - w1 - 10) * b
            rrect(c, 150 + w1 + 10, y, w2, 120, 30, fill=hexc(ORANGE))
            text(c, "building", 150 + w1 + 10 + w2 / 2, y + 56, 34, hexc("#ffffff"), "Black", "center")
            text(c, "55-60%", 150 + w1 + 10 + w2 / 2, y + 96, 26, hexc("#ffffff", 0.9), "Bold", "center")
        ha = math.sin(math.pi * prog(t, self.half, 0.9))
        if ha > 0:
            c.drawLine(540, y - 40, 540, y + 160, paint(hexc(INK, ha), "stroke", 5))
            text(c, "half", 540, y - 56, 30, hexc(INK, ha), "Black", "center")
        fa, fs = pop(t, self.foundry, 0.45)
        if fa > 0:
            with Group(c, fa, fs, 540, 920):
                rrect(c, 200, 840, 680, 170, 40, fill=hexc("#ffffff"), stroke=hexc(BLUE), sw=4, shadow=16)
                rrect(c, 236, 876, 100, 100, 26, fill=hexc(BLUE))
                icon(c, "cloud", 286, 926, 64, hexc("#ffffff"))
                text(c, "Microsoft", 370, 912, 34, hexc(INK2), "Bold")
                text(c, "Foundry", 370, 960, 46, hexc(INK), "Black")

    def c5(self, c, t):
        rows = [("chat", "Write prompts"), ("answer", "A small chat app"), ("team", "Your first agent"), ("mic", "Add speech"),
                ("doc", "Facts out of documents")]
        for k, (ic, lab) in enumerate(rows):
            at = self.items[k]
            y = 520 + k * 140
            on = prog(t, at - 0.1, 0.3)
            rrect(c, 160, y, 760, 118, 30, fill=hexc(ORANGE, 0.06 + 0.1 * on), stroke=hexc(ORANGE, 0.25 + 0.75 * on), sw=3)
            c.drawCircle(234, y + 59, 40, paint(hexc(ORANGE if on > 0 else LINE)))
            extra_icon(c, ic, 234, y + 59, 44, hexc("#ffffff"), 4)
            text(c, lab, 300, y + 72, 34, hexc(INK if on > 0 else MUTE), "ExtraBold")
            if on > 0:
                with Group(c, on, 0.5 + 0.5 * back(on), 860, y + 59):
                    c.drawCircle(860, y + 59, 28, paint(hexc(GREEN)))
                    icon(c, "check", 860, y + 59, 32, hexc("#ffffff"), 4.5)
        # documents: fields fly out into a table
        da = prog(t, self.items[4] + 0.2, 0.8)
        if da > 0:
            for k in range(3):
                kx = lerp(250, 640 + k * 92, ease_out(clamp(da * 1.4 - k * 0.2)))
                rrect(c, kx, 1112, 80, 26, 8, fill=hexc(ORANGE, 0.85))

    def c6(self, c, t):
        pa, ps = pop(t, self.pass_ - 0.1, 0.5)
        if pa <= 0:
            return
        with Group(c, pa, ps, 540, 760):
            p = skia.Path()
            for k in range(6):
                an = math.pi / 3 * k - math.pi / 2
                (p.moveTo if k == 0 else p.lineTo)(540 + 230 * math.cos(an), 740 + 230 * math.sin(an))
            p.close()
            c.drawPath(p, paint(hexc(PURPLE)))
            c.drawPath(p, paint(hexc("#ffffff", 0.3), "stroke", 8))
            text(c, "AI-901", 540, 760, 76, hexc("#ffffff"), "Black", "center")
            for d in (-1, 1):
                rp = skia.Path(); rp.moveTo(540 + d * 60, 940); rp.lineTo(540 + d * 130, 1120); rp.lineTo(540 + d * 80, 1090); rp.lineTo(540 + d * 40, 1130); rp.lineTo(540 + d * 10, 960)
                c.drawPath(rp, paint(hexc(BLUE)))
        ca = prog(t, self.cert - 0.3, 0.4)
        if ca > 0:
            text(c, "Azure AI Fundamentals", 540, 1180, 44, hexc(INK, ca), "Black", "center")
            for k in range(6):
                an = k * math.pi / 3 + t
                icon(c, "spark", 540 + 300 * math.cos(an), 740 + 300 * math.sin(an), 30, hexc(YELLOW, ca))
