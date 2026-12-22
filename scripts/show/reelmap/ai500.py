"""AI-500 Reel: a control room. One agent buckles under five jobs, splits into a team, and the course's three stages
light up on big monitors one after another (design, build, operate), down to the 3:47 alarm. The monitors already
shown wait as a row of small screens at the top."""
import math

import numpy as np
import skia

from common import (Base, BLUE, GREEN, YELLOW, RED, INK, INK2, MUTE, LINE, PURPLE, TEAL, hexc, clamp, prog, ease_out,
                    ease_io, back, lerp, paint, rrect, text, measure, path_part, Group, pop, icon)

ORANGE = "#F7630C"
STAGES = [("DESIGN", BLUE, "c04"), ("BUILD", GREEN, "c05"), ("OPERATE", ORANGE, "c06")]
JOBS = [("doc", BLUE), ("mail", TEAL), ("phone", GREEN), ("image", YELLOW), ("shield", RED)]


def bot(c, x, y, r, col, amp=0.0, t=0.0, stress=0.0):
    """A round agent with a visor; stress turns it red and shakes it."""
    sx = stress * 4 * math.sin(t * 40)
    x += sx
    base = hexc(col) if stress < 0.5 else hexc(RED)
    p = paint(base)
    p.setImageFilter(skia.ImageFilters.DropShadow(0, r * 0.12, r * 0.25, r * 0.25, hexc("#1e293b", 0.18)))
    c.drawCircle(x, y, r, p)
    rrect(c, x - r * 0.7, y - r * 0.42, r * 1.4, r * 0.7, r * 0.35, fill=hexc("#16213a"))
    blink = 1 if (t % 2.7) > 0.1 else 0.15
    for d in (-1, 1):
        rrect(c, x + d * r * 0.3 - r * 0.1, y - r * 0.07 - r * 0.13 * blink, r * 0.2, r * 0.26 * blink, r * 0.1,
              fill=hexc("#7fdcff" if stress < 0.5 else "#ffd2c2"))
    mh = r * (0.05 + 0.16 * amp)
    rrect(c, x - r * 0.18, y + r * 0.45, r * 0.36, mh, mh / 2, fill=hexc("#ffffff", 0.9))
    if stress > 0.3:
        for k in range(2):
            dy = ((t * 1.4 + k * 0.5) % 1.0)
            c.drawCircle(x + r * 0.95 + k * 12, y - r * 0.6 + dy * r * 0.9, 7, paint(hexc(SKYD, 1 - dy)))


SKYD = "#4FC3F7"
icon_names = {"mail": "chat"}


class Film(Base):
    PRE = 0.9
    KEY = {"agent", "five", "jobs", "overloaded", "ai500", "team", "safely", "insurers", "claims", "seventeen", "design",
           "state", "split", "talk", "mcp", "search", "memory", "secure", "trace", "budget", "alarm", "347", "expert",
           "youtube", "playlist", "bio", "comments", "website", "run", "connect"}
    MUSIC = {"bpm": 112, "chords": [(57, 60, 64), (53, 57, 60), (60, 64, 67), (55, 59, 62)]}
    playlist_title = "AI-500 · full course"

    def setup(self):
        c = self.cue
        self.well = c("c01", "well", f=760)
        self.five = c("c01", "five", f=520)
        self.split = c("c02", "Instead", f=700)
        self.badge = c("c02", "AI-500", f=650)
        self.team = c("c02", "team")
        self.safe = c("c02", "safely", f=1200)
        self.insurer = c("c03", "insurer")
        self.seventeen = c("c03", "seventeen", f=1000)
        self.state = c("c04", "state")
        self.splitw = c("c04", "split")
        self.talk = c("c04", "talk")
        self.mcp = c("c05", "MCP", f=1000)
        self.search = c("c05", "search")
        self.memory = c("c05", "memory")
        self.secure = c("c05", "secure", f=1250)
        self.trace = c("c06", "trace")
        self.budget = c("c06", "budget")
        self.alarm = c("c06", "alarm", f=1500)
        self.morning = c("c06", "morning", sound=None)
        self.expert = c("c07", "expert", f=700)
        for ln in ("c02", "c03", "c04", "c05", "c06", "c07", "x99"):
            self.events.append((self.start(ln) - 0.15, "whoosh", 0))
        self.events.append((self.alarm + 0.15, "pop", 1500))
        self.events.append((self.alarm + 0.3, "pop", 1500))

    def hook_words(self):
        return [("ONE AGENT?", RED), ("BUILD A TEAM.", BLUE)]

    def word_color(self, t, line):
        return {"c04": BLUE, "c05": GREEN, "c06": ORANGE, "c01": RED}.get(line, PURPLE)

    def draw(self, c, t, real, glimpse):
        if glimpse:
            self.wall(c, self.start("c07") + 2.0, 1.0)
            return
        a = self.scene_alpha(t, -1, self.start("c03") - 0.05, 0.3)
        if a > 0:
            self.overload(c, t, a)
        a = self.scene_alpha(t, self.start("c03"), self.start("c04") - 0.05, 0.3)
        if a > 0:
            self.insurer_scene(c, t, a)
        a = self.scene_alpha(t, self.start("c04"), self.start("x99") - 0.05, 0.3)
        if a > 0:
            self.wall(c, t, a)
        self.playlist_end(c, t, "x99", PURPLE)

    # ------------------------------------------------------------------ c01-c02: one agent, five jobs, then a team
    def overload(self, c, t, a):
        cx, cy = 540, 800
        sp = ease_io(prog(t, self.split, 0.9))          # 0: one agent, 1: a team
        stress = clamp(prog(t, self.five + 0.2, 1.2)) * (1 - sp)
        with Group(c, a, 1 + 0.03 * prog(t, 0, 8), 540, 800):
            # status panel
            if sp < 1:
                with Group(c, 1 - sp, 1, cx, 420):
                    rrect(c, 250, 360, 580, 120, 30, fill=hexc("#ffffff"), shadow=16)
                    load = 0.22 + 0.78 * clamp(prog(t, self.five + 0.1, 1.4))
                    col = GREEN if load < 0.5 else YELLOW if load < 0.8 else RED
                    text(c, "LOAD", 290, 410, 22, hexc(MUTE), "ExtraBold")
                    rrect(c, 290, 428, 360, 28, 14, fill=hexc(LINE))
                    rrect(c, 290, 428, 360 * load, 28, 14, fill=hexc(col))
                    lab = "OK" if load < 0.5 else "OVERLOADED"
                    text(c, lab, 800, 452, 30 if lab == "OK" else 24, hexc(col), "Black", "right")
                    wa = math.sin(math.pi * prog(t, self.well, 0.8))
                    if wa > 0 and load < 0.5:
                        c.drawCircle(740, 440, 30 + 30 * wa, paint(hexc(GREEN, 0.4 * (1 - wa)), "stroke", 5))
            # jobs fly in and stack on the agent, then each goes to its own agent
            team_pos = [(cx + 300 * math.cos(-math.pi / 2 + k * 2 * math.pi / 5), cy + 40 + 280 * math.sin(-math.pi / 2 + k * 2 * math.pi / 5)) for k in range(5)]
            if sp > 0:
                for k, (tx, ty) in enumerate(team_pos):
                    lp = ease_out(prog(t, self.team + k * 0.06, 0.5))
                    if lp > 0:
                        p = skia.Path(); p.moveTo(cx, cy + 40); p.lineTo(tx, ty)
                        lp_ = paint(hexc(JOBS[k][1], 0.8), "stroke", 6); lp_.setPathEffect(skia.DashPathEffect.Make([12, 10], -t * 40))
                        c.drawPath(path_part(p, lp), lp_)
                # the hub
                ha, hs = pop(t, self.team - 0.1, 0.5)
                if ha > 0:
                    with Group(c, ha, hs, cx, cy + 40):
                        c.drawCircle(cx, cy + 40, 64, paint(hexc(PURPLE)))
                        icon(c, "team", cx, cy + 40, 64, hexc("#ffffff"))
                # safely: a ring around the team
                sa = ease_out(prog(t, self.safe, 0.7))
                if sa > 0:
                    r = skia.Rect.MakeXYWH(cx - 420, cy + 40 - 420, 840, 840)
                    c.drawArc(r, -90, 360 * sa, False, paint(hexc(GREEN, 0.85), "stroke", 10))
                    sha, shs = pop(t, self.safe + 0.3, 0.4)
                    if sha > 0:
                        with Group(c, sha, shs, cx + 300, cy - 300):
                            c.drawCircle(cx + 300, cy - 300, 46, paint(hexc(GREEN)))
                            icon(c, "shield", cx + 300, cy - 300, 50, hexc("#ffffff"), 4)
            for k, (ic, col) in enumerate(JOBS):
                at = self.five + 0.12 * k
                fa = ease_out(prog(t, at, 0.45))
                if fa <= 0:
                    continue
                stack = (cx + (k - 2) * 26, cy - 130 - k * 30)
                start = (cx + (k - 2) * 260, 200)
                px, py = lerp(start[0], stack[0], fa), lerp(start[1], stack[1], fa)
                tx, ty = team_pos[k]
                px, py = lerp(px, tx + 64, sp), lerp(py, ty - 70, sp)
                rot = (k - 2) * 6 * (1 - sp)
                c.save(); c.translate(px, py); c.rotate(rot)
                rrect(c, -64, -40, 128, 80, 18, fill=hexc("#ffffff"), stroke=hexc(col), sw=4, shadow=10)
                icon(c, icon_names.get(ic, ic), -28, 0, 40, hexc(col if col != YELLOW else "#b37f00"), 3.6)
                rrect(c, 4, -14, 42, 10, 5, fill=hexc(LINE)); rrect(c, 4, 4, 30, 10, 5, fill=hexc(LINE))
                c.restore()
            # the agent(s)
            if sp < 1:
                with Group(c, 1 - sp, 1 - 0.4 * sp, cx, cy + 40):
                    bot(c, cx, cy + 40, 120, BLUE, self.amp(t), t, stress)
            if sp > 0:
                for k, (tx, ty) in enumerate(team_pos):
                    ba, bs = pop(t, self.split + 0.1 + k * 0.07, 0.45)
                    if ba > 0:
                        with Group(c, ba, bs, tx, ty):
                            bot(c, tx, ty, 62, JOBS[k][1] if JOBS[k][1] != YELLOW else "#E3A500", 0, t + k)
            # the course badge
            ba, bs = pop(t, self.badge, 0.45)
            if ba > 0:
                with Group(c, ba, bs, 540, 340):
                    rrect(c, 360, 300, 360, 84, 42, fill=hexc(PURPLE), shadow=14)
                    text(c, "AI-500", 540, 360, 46, hexc("#ffffff"), "Black", "center")

    # ------------------------------------------------------------------ c03: one insurer, seventeen modules
    def insurer_scene(self, c, t, a):
        enter = ease_out(prog(t, self.start("c03") - 0.2, 0.5))
        with Group(c, a, 0.9 + 0.1 * back(enter), 540, 760):
            ia, isc = pop(t, self.start("c03") - 0.1, 0.5)
            if ia > 0:
                with Group(c, ia, isc, 540, 620):
                    rrect(c, 300, 380, 480, 440, 40, fill=hexc("#ffffff"), shadow=24)
                    # a building with columns
                    p = skia.Path(); p.moveTo(400, 520); p.lineTo(540, 440); p.lineTo(680, 520); p.close()
                    c.drawPath(p, paint(hexc(PURPLE)))
                    for k in range(4):
                        rrect(c, 418 + k * 70, 536, 34, 130, 10, fill=hexc(PURPLE, 0.85))
                    rrect(c, 392, 672, 296, 26, 10, fill=hexc(PURPLE))
                    text(c, "Claims platform", 540, 760, 32, hexc(INK), "Black", "center")
                    text(c, "one insurer", 540, 796, 24, hexc(MUTE), "SemiBold", "center")
                    # a claim flying through
                    k = (t * 0.7) % 1
                    icon(c, "doc", lerp(260, 820, k), 470 - 40 * math.sin(math.pi * k), 40, hexc(BLUE, math.sin(math.pi * k)), 3)
            sa = prog(t, self.seventeen - 0.2, 1.6)
            if sa > 0:
                n = int(clamp(sa * 17.99, 0, 17))
                for k in range(17):
                    col = [BLUE, GREEN, ORANGE][0 if k < 9 else 1 if k < 13 else 2]
                    x = 108 + (k % 9) * 100 + (50 if k >= 9 else 0)
                    y = 900 + (k // 9) * 112
                    on = k < n
                    rrect(c, x, y, 84, 92, 18, fill=hexc(col if on else "#ffffff"), stroke=hexc(col, 0.6), sw=3)
                    text(c, str(k + 1), x + 42, y + 58, 32, hexc("#ffffff" if on else col), "Black", "center")
                text(c, f"{n} modules", 540, 1170, 34, hexc(INK), "Black", "center") if n else None

    # ------------------------------------------------------------------ c04-c07: the monitors
    def wall(self, c, t, a):
        with Group(c, a, 1, 540, 800):
            cur = None
            for k, (lab, col, ln) in enumerate(STAGES):
                st = self.start(ln)
                if t >= st - 0.3:
                    cur = k
            final = t >= self.start("c07") - 0.3
            # thumbnails of the earlier stages, and at the end all three side by side
            for k, (lab, col, ln) in enumerate(STAGES):
                st = self.start(ln)
                if t < st - 0.3:
                    continue
                big = (k == cur) and not final
                grow = ease_io(prog(t, st - 0.3, 0.6))
                shrink = ease_io(prog(t, (self.start(STAGES[k + 1][2]) if k < 2 else self.start("c07")) - 0.3, 0.6))
                fx = 72 + k * 318
                small = (fx, 300, 300, 230)
                full = (72, 300, 936, 930)
                if final:
                    fin = ease_io(prog(t, self.start("c07") - 0.3, 0.6))
                    end = (72 + k * 318, 700, 300, 260)
                    src = small if k < 2 else full
                    box = [lerp(src[i], end[i], fin) for i in range(4)]
                else:
                    seed = (fx + 150, 415, 0, 0)
                    box = [lerp(seed[i], full[i], grow) for i in range(4)]
                    box = [lerp(box[i], small[i], shrink) for i in range(4)]
                self.monitor(c, t, k, *box)
            if final:
                ea, es = pop(t, self.expert, 0.55)
                if ea > 0:
                    with Group(c, ea, es, 540, 470):
                        rrect(c, 200, 360, 680, 230, 40, fill=hexc(PURPLE), shadow=22)
                        text(c, "EXPERT EXAM", 540, 430, 28, hexc("#ffffff", 0.8), "ExtraBold", "center")
                        text(c, "AI-500", 540, 520, 84, hexc("#ffffff"), "Black", "center")
                        for k in range(5):
                            an = -math.pi / 2 + (k - 2) * 0.32
                            icon(c, "spark", 540 + 300 * math.cos(an), 640 + 120 * math.sin(an) - 0, 26, hexc(YELLOW))
                text(c, "design · build · operate", 540, 1030, 30, hexc(INK2), "Bold", "center") if ea > 0 else None

    def monitor(self, c, t, k, x, y, w, h):
        lab, col, ln = STAGES[k]
        if w < 4:
            return
        s = w / 936
        rrect(c, x, y, w, h, 34 * s + 8, fill=hexc("#ffffff"), shadow=20)
        rrect(c, x, y, w, max(40, 84 * s), 34 * s + 8, fill=hexc(col))
        c.drawRect(skia.Rect.MakeXYWH(x, y + max(40, 84 * s) / 2, w, max(40, 84 * s) / 2), paint(hexc(col)))
        fs = max(20, 40 * s)
        text(c, f"{k + 1}  {lab}", x + 24 * s + 14, y + max(40, 84 * s) / 2 + fs * 0.36, fs, hexc("#ffffff"), "Black")
        # the content is drawn at full size and scaled into the screen
        c.save()
        c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, h), 34 * s + 8, 34 * s + 8), True)
        c.translate(x, y + 84 * s); c.scale(s, s); c.translate(-72, -384)
        [self.design, self.build, self.operate][k](c, t)
        c.restore()

    def design(self, c, t):
        # keep their state: a loop with checkpoints
        cx, cy = 300, 620
        r = skia.Rect.MakeXYWH(cx - 150, cy - 150, 300, 300)
        lp = ease_out(prog(t, self.state - 0.3, 0.8))
        c.drawArc(r, -90, 330 * lp, False, paint(hexc(BLUE), "stroke", 14))
        if lp > 0.98:
            an = math.radians(240)
            hp = skia.Path(); hp.moveTo(cx + 150 * math.cos(an) - 20, cy + 150 * math.sin(an)); hp.lineTo(cx + 150 * math.cos(an), cy + 150 * math.sin(an) - 24)
            hp.lineTo(cx + 150 * math.cos(an) + 22, cy + 150 * math.sin(an) + 4)
        for i in range(4):
            an = math.radians(-90 + 80 * i)
            ca = prog(t, self.state + 0.1 * i, 0.3)
            if ca > 0:
                c.drawCircle(cx + 150 * math.cos(an), cy + 150 * math.sin(an), 18 * ca, paint(hexc(YELLOW)))
                c.drawCircle(cx + 150 * math.cos(an), cy + 150 * math.sin(an), 18 * ca, paint(hexc(INK), "stroke", 3))
        bot(c, cx, cy, 70, BLUE, self.amp(t), t)
        text(c, "keeps its state", cx, cy + 230, 28, hexc(INK2), "Bold", "center") if t > self.state else None
        # split the work: one task card breaks into three
        sp = ease_io(prog(t, self.splitw, 0.7))
        if t > self.splitw - 0.3:
            for i in range(3):
                x = lerp(700, 610 + i * 120, sp)
                y = lerp(560, 760, sp)
                rrect(c, x - 52, y - 40, 104, 80, 16, fill=hexc("#ffffff"), stroke=hexc(BLUE), sw=4, shadow=8)
                icon(c, "list", x, y, 40, hexc(BLUE), 3.4)
            if sp > 0.9:
                for i in range(3):
                    bot(c, 610 + i * 120, 880, 42, [BLUE, TEAL, PURPLE][i], 0, t + i)
            text(c, "split the work", 730, 490, 28, hexc(INK2), "Bold", "center")
        # talk to each other: messages travel between the agents
        if t > self.talk:
            for i in range(2):
                k = ((t - self.talk) * 1.3 + i * 0.5) % 1
                x = lerp(610 + i * 120, 730 + i * 120, k)
                y = 880 - 70 * math.sin(math.pi * k)
                rrect(c, x - 22, y - 16, 44, 32, 12, fill=hexc(YELLOW))
            text(c, "talk to each other", 730, 990, 28, hexc(INK2), "Bold", "center")
        # long view under it: hub, hierarchy, parallel (the patterns the course names)
        for i, lab in enumerate(("hub and spoke", "hierarchy", "parallel")):
            pa = prog(t, self.talk + 0.6 + 0.2 * i, 0.4)
            if pa > 0:
                rrect(c, 110 + i * 290, 1080, 270, 70, 35, fill=hexc(BLUE, 0.1 * pa), stroke=hexc(BLUE, 0.5 * pa), sw=2)
                text(c, lab, 245 + i * 290, 1124, 24, hexc(BLUE, pa), "Bold", "center")

    def build(self, c, t):
        cx, cy = 540, 700
        ma, ms = pop(t, self.mcp, 0.45)
        tools = [("wrench", 260, 520), ("cloud", 820, 520), ("doc", 260, 900), ("gear", 820, 900)]
        for i, (ic, x, y) in enumerate(tools):
            lp = ease_out(prog(t, self.mcp + 0.1 + 0.08 * i, 0.5))
            if lp <= 0:
                continue
            p = skia.Path(); p.moveTo(cx, cy); p.lineTo(x, y)
            c.drawPath(path_part(p, lp), paint(hexc(GREEN), "stroke", 7))
            with Group(c, lp, 0.5 + 0.5 * back(lp), x, y):
                rrect(c, x - 62, y - 62, 124, 124, 28, fill=hexc("#ffffff"), stroke=hexc(GREEN), sw=4, shadow=10)
                icon(c, ic, x, y, 56, hexc(GREEN), 4.5)
            # secure every step: a lock on each line
            la, ls = pop(t, self.secure + 0.1 * i, 0.35)
            if la > 0:
                lx, ly = lerp(cx, x, 0.5), lerp(cy, y, 0.5)
                with Group(c, la, ls, lx, ly):
                    c.drawCircle(lx, ly, 30, paint(hexc(INK)))
                    rrect(c, lx - 13, ly - 4, 26, 20, 5, fill=hexc(YELLOW))
                    ap = skia.Path(); ap.addArc(skia.Rect.MakeXYWH(lx - 9, ly - 18, 18, 22), 180, 180)
                    c.drawPath(ap, paint(hexc(YELLOW), "stroke", 4))
        if ma > 0:
            with Group(c, ma, ms, cx, cy):
                c.drawCircle(cx, cy, 96, paint(hexc(GREEN)))
                icon(c, "plug", cx, cy - 16, 66, hexc("#ffffff"), 6)
                text(c, "MCP", cx, cy + 58, 30, hexc("#ffffff"), "Black", "center")
        # search and memory
        sa, ss = pop(t, self.search, 0.4)
        if sa > 0:
            with Group(c, sa, ss, 330, 1110):
                rrect(c, 160, 1050, 340, 120, 30, fill=hexc(GREEN, 0.1), stroke=hexc(GREEN), sw=3)
                mx = 230 + 20 * math.sin(t * 4)
                c.drawCircle(mx, 1100, 26, paint(hexc(GREEN), "stroke", 7))
                c.drawLine(mx + 18, 1118, mx + 38, 1138, paint(hexc(GREEN), "stroke", 9))
                text(c, "search", 380, 1122, 32, hexc(INK), "ExtraBold", "center")
        ma2, ms2 = pop(t, self.memory, 0.4)
        if ma2 > 0:
            with Group(c, ma2, ms2, 750, 1110):
                rrect(c, 580, 1050, 340, 120, 30, fill=hexc(GREEN, 0.1), stroke=hexc(GREEN), sw=3)
                fill = clamp(prog(t, self.memory, 1.2))
                for i in range(3):
                    c.drawOval(skia.Rect.MakeXYWH(620, 1074 + i * 22, 70, 24), paint(hexc(GREEN, 0.35 + 0.65 * (fill > i / 3))))
                text(c, "memory", 810, 1122, 32, hexc(INK), "ExtraBold", "center")

    def operate(self, c, t):
        # trace: a waterfall of steps drawing itself
        if t > self.trace - 0.2:
            for i in range(5):
                at = self.trace + 0.12 * i
                lp = ease_out(prog(t, at, 0.5))
                x0 = 130 + i * 70
                rrect(c, x0, 470 + i * 52, (200 + (i % 3) * 90) * lp, 38, 12, fill=hexc([BLUE, TEAL, PURPLE, GREEN, BLUE][i], 0.85))
            text(c, "trace", 130, 450, 28, hexc(INK2), "Bold")
        # budget: a gauge whose needle stays in the green
        ba = ease_out(prog(t, self.budget - 0.2, 0.5))
        if ba > 0:
            gx, gy = 780, 640
            r = skia.Rect.MakeXYWH(gx - 140, gy - 140, 280, 280)
            for i, col in enumerate((GREEN, YELLOW, RED)):
                c.drawArc(r, 180 + i * 60, 60 * ba, False, paint(hexc(col), "stroke", 28, cap="butt"))
            ang = math.radians(180 + 40 + 10 * math.sin(t * 2))
            c.drawLine(gx, gy, gx + 110 * math.cos(ang) * ba, gy + 110 * math.sin(ang) * ba, paint(hexc(INK), "stroke", 8))
            c.drawCircle(gx, gy, 16, paint(hexc(INK)))
            text(c, "budget", gx, gy + 70, 28, hexc(INK2), "Bold", "center")
        # the alarm at 3:47 in the morning
        aa = prog(t, self.alarm - 0.1, 0.25)
        if aa > 0:
            ring = clamp(1 - prog(t, self.morning + 0.25, 0.3))
            sh = 8 * ring * math.sin(t * 60)
            with Group(c, aa, 0.6 + 0.4 * back(aa), 540, 980, dx=sh):
                rrect(c, 150, 860, 780, 260, 40, fill=hexc("#16213a"), shadow=20)
                glow = 0.5 + 0.5 * math.sin(t * 14) if ring > 0 else 0
                text(c, "3:47", 400, 1030, 130, hexc(RED if ring > 0 else "#7fdcff", 0.65 + 0.35 * glow), "Black", "center")
                text(c, "AM", 600, 1030, 44, hexc(RED if ring > 0 else "#7fdcff"), "Black")
                if ring > 0:
                    for d in (-1, 1):
                        p = skia.Path(); p.addArc(skia.Rect.MakeXYWH(760 - 50, 990 - 50, 100, 100), -60 if d > 0 else 120, 120)
                        c.drawPath(p, paint(hexc(RED, glow), "stroke", 6))
                    text(c, "ALERT", 800, 1005, 30, hexc(RED), "Black", "center")
                else:
                    c.drawCircle(800, 990, 40, paint(hexc(GREEN)))
                    icon(c, "check", 800, 990, 44, hexc("#ffffff"), 5)
                    text(c, "handled", 800, 1070, 24, hexc("#7fdcff"), "Bold", "center")
