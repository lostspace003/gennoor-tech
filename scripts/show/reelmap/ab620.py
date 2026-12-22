"""AB-620 Reel: a drag-and-drop agent builder. A pointer drags instructions, knowledge and tools into an agent, then the
exam's three parts open as tabs of the same builder, each one worked by hand: a sign-in card and an approval tapped,
cables to connectors and an MCP server, a test set ticking and a pipeline going live."""
import math

import skia

from common import (Base, BLUE, GREEN, YELLOW, RED, INK, INK2, MUTE, LINE, PURPLE, hexc, clamp, prog, ease_out, ease_io,
                    back, lerp, paint, rrect, text, measure, path_part, Group, pop, icon)

ORANGE = "#F7630C"
TABS = [("Plan & configure", BLUE), ("Integrate & extend", GREEN), ("Test & manage", ORANGE)]
BLOCKS = [("Instructions", "list", BLUE, "instructions"), ("Knowledge", "doc", GREEN, "knowledge"), ("Tools", "wrench", ORANGE, "tools")]
QUESTIONS = ["Where is my order?", "How many leave days do I have?", "How do I raise a request?"]


def agent_face(c, x, y, r, col=BLUE, amp=0.0, t=0.0, mood=1.0):
    """Our builder's agent: a rounded square face with two eyes; the mouth moves with the voice."""
    rrect(c, x - r, y - r, 2 * r, 2 * r, r * 0.42, fill=hexc(col), shadow=r * 0.25)
    rrect(c, x - r * 0.74, y - r * 0.62, r * 1.48, r * 1.12, r * 0.3, fill=hexc("#ffffff"))
    blink = 1.0 if (t % 3.1) > 0.12 else 0.2
    for d in (-1, 1):
        rrect(c, x + d * r * 0.32 - r * 0.11, y - r * 0.3 - r * 0.17 * blink, r * 0.22, r * 0.34 * blink, r * 0.11, fill=hexc(INK))
    mh = r * (0.08 + 0.22 * amp)
    rrect(c, x - r * 0.22, y + r * 0.12, r * 0.44, mh, mh / 2, fill=hexc(col if mood > 0 else RED))


class Film(Base):
    PRE = 0.9
    KEY = {"agent", "copilot", "studio", "instructions", "knowledge", "tools", "ab620", "three", "configure", "half",
           "signs", "approve", "integrate", "connectors", "mcp", "team", "test", "manage", "pipeline", "live", "youtube",
           "playlist", "bio", "comments", "website", "parts"}
    MUSIC = {"bpm": 120, "chords": [(62, 66, 69), (59, 62, 66), (55, 59, 62), (57, 61, 64)]}
    playlist_title = "AB-620 · full course"

    def setup(self):
        c = self.cue
        self.q0 = self.start("b01")
        self.agent1 = c("b01", "agent", f=700)
        self.drop = [c("b02", w, f=1100) for (_, _, _, w) in BLOCKS]
        self.browser = c("b02", "browser", sound=None)
        self.badge = c("b03", "AB-620", f=650)
        self.three = c("b03", "three", f=800)
        self.half = c("b04", "half")
        self.signs = c("b04", "signs")
        self.approve = c("b04", "approve", f=1300)
        self.conn = c("b05", "connectors")
        self.mcp = c("b05", "MCP", f=1000)
        self.team = c("b05", "team")
        self.test = c("b06", "test")
        self.pipe = c("b06", "pipeline")
        self.live = c("b06", "live", f=1320)
        self.course = c("b07", "course", f=700)
        self.parts = c("b07", "parts")
        for ln in ("b02", "b03", "b04", "b05", "b06", "b07", "x99"):
            self.events.append((self.start(ln) - 0.15, "whoosh", 0))

    def hook_words(self):
        return [("DRAG. DROP.", BLUE), ("AGENT.", GREEN)]

    def word_color(self, t, line):
        return {"b04": BLUE, "b05": GREEN, "b06": ORANGE, "b02": PURPLE}.get(line, BLUE)

    # ------------------------------------------------------------------
    def draw(self, c, t, real, glimpse):
        if glimpse:
            self.builder(c, self.start("b03") - 0.01, 1.0)
            return
        a = self.scene_alpha(t, -1, self.start("b02") - 0.05, 0.3)
        if a > 0:
            self.chat(c, t, a)
        a = self.scene_alpha(t, self.start("b02") - 0.05, self.start("b03") + 0.6, 0.3)
        if a > 0 or self.start("b03") <= t < self.start("b04"):
            self.builder(c, t, 1.0)
        if self.start("b03") - 0.1 <= t < self.start("b04") + 0.3:
            self.exam(c, t, self.scene_alpha(t, self.start("b03"), self.start("b04") - 0.05, 0.3))
        if self.start("b04") - 0.3 <= t < self.start("b07") + 0.3:
            self.tabs_scene(c, t, self.scene_alpha(t, self.start("b04"), self.start("b07"), 0.3))
        a = self.scene_alpha(t, self.start("b07"), self.start("x99") - 0.05, 0.3)
        if a > 0:
            self.course_card(c, t, a)
        self.playlist_end(c, t, "x99", BLUE)

    # ------------------------------------------------------------------ b01: the same questions, every day
    def chat(self, c, t, a):
        x, y, w, h = 110, 300, 860, 960
        with Group(c, a, 1 + 0.03 * prog(t, 0, 6), 540, 780):
            rrect(c, x, y, w, h, 40, fill=hexc("#ffffff"), shadow=26)
            rrect(c, x, y, w, 96, 40, fill=hexc("#5B5FC7"))
            c.drawRect(skia.Rect.MakeXYWH(x, y + 60, w, 36), paint(hexc("#5B5FC7")))
            text(c, "Team chat", x + 40, y + 62, 34, hexc("#ffffff"), "ExtraBold")
            n = int(clamp((t - self.q0) / 0.42, 0, 40))
            badge = 12 + n * 7 if t < self.agent1 else 12 + n * 7
            rrect(c, x + w - 150, y + 26, 110, 46, 23, fill=hexc(RED))
            text(c, f"{badge}", x + w - 95, y + 59, 28, hexc("#ffffff"), "Black", "center")
            # bubbles stack upward; the newest is at the bottom
            c.save(); c.clipRect(skia.Rect.MakeXYWH(x, y + 96, w, h - 96))
            solved = prog(t, self.agent1 + 0.3, 1.2)
            for k in range(n + 1):
                age = (t - self.q0) - k * 0.42
                if age < 0:
                    continue
                pos = n - k
                by = y + h - 150 - pos * 118 + 30 * (1 - ease_out(clamp(age / 0.3)))
                if by < y + 96 - 120:
                    continue
                q = QUESTIONS[k % 3]
                tw = measure(q, 30, "SemiBold") + 60
                ba = clamp(age / 0.2)
                rrect(c, x + 40, by, tw, 84, 30, fill=hexc("#eef1f6", ba))
                c.drawCircle(x + 40, by + 84, 0.1, paint(hexc(INK)))
                text(c, q, x + 70, by + 53, 30, hexc(INK, ba), "SemiBold")
                if solved * 6 > pos:
                    c.drawCircle(x + 40 + tw + 34, by + 42, 22, paint(hexc(GREEN)))
                    icon(c, "check", x + 40 + tw + 34, by + 42, 26, hexc("#ffffff"), 3)
            c.restore()
            ga, gs = pop(t, self.agent1, 0.5)
            if ga > 0:
                with Group(c, ga, gs, x + w - 120, y + h - 120):
                    agent_face(c, x + w - 120, y + h - 120, 70, BLUE, self.amp(t), t)

    # ------------------------------------------------------------------ b02: the builder in the browser
    def builder(self, c, t, a):
        bs = self.start("b02")
        enter = ease_out(prog(t, bs - 0.2, 0.55))
        # in b03 the window moves up and shrinks to make room for the exam badge
        up = ease_io(prog(t, self.start("b03") - 0.1, 0.6))
        out = 1 - prog(t, self.start("b04") - 0.2, 0.3)
        if out <= 0:
            return
        sc = lerp(0.9 + 0.1 * back(enter), 0.42, up)
        with Group(c, a * enter * out, sc, 540, 780, dy=lerp(0, -330, up)):
            x, y, w, h = 72, 300, 936, 960
            rrect(c, x, y, w, h, 36, fill=hexc("#ffffff"), shadow=28)
            rrect(c, x, y, w, 78, 36, fill=hexc("#eef1f6")); c.drawRect(skia.Rect.MakeXYWH(x, y + 50, w, 28), paint(hexc("#eef1f6")))
            for k, col in enumerate((RED, YELLOW, GREEN)):
                c.drawCircle(x + 42 + k * 34, y + 40, 11, paint(hexc(col)))
            hl = math.sin(math.pi * prog(t, self.browser, 0.8))
            rrect(c, x + 160, y + 18, 560, 44, 22, fill=hexc("#ffffff"), stroke=hexc(PURPLE, 0.2 + 0.8 * hl), sw=2 + 3 * hl)
            text(c, "Copilot Studio", x + 190, y + 49, 26, hexc(INK2), "Bold")
            # palette
            text(c, "ADD", x + 40, y + 140, 22, hexc(MUTE), "ExtraBold")
            for k, (lab, ic, col, _) in enumerate(BLOCKS):
                bx, by = x + 34, y + 170 + k * 132
                rrect(c, bx, by, 250, 108, 24, fill=hexc(col, 0.1), stroke=hexc(col, 0.5), sw=2)
                rrect(c, bx + 18, by + 20, 68, 68, 18, fill=hexc(col))
                icon(c, ic, bx + 52, by + 54, 36, hexc("#ffffff"))
                text(c, lab, bx + 102, by + 64, 26, hexc(INK), "Bold")
            # the agent card
            ax, ay, aw, ah = x + 320, y + 120, 580, 800
            rrect(c, ax, ay, aw, ah, 30, fill=hexc("#fbfcfe"), stroke=hexc(LINE), sw=3)
            agent_face(c, ax + 80, ay + 80, 44, PURPLE, self.amp(t) if t > bs else 0, t)
            text(c, "My agent", ax + 148, ay + 92, 34, hexc(INK), "Black")
            for k, (lab, ic, col, _) in enumerate(BLOCKS):
                sx, sy = ax + 36, ay + 170 + k * 200
                d = self.drop[k]
                if t < d:
                    p = skia.Paint(AntiAlias=True, Color=hexc(col, 0.6)); p.setStyle(skia.Paint.kStroke_Style); p.setStrokeWidth(3)
                    p.setPathEffect(skia.DashPathEffect.Make([14, 10], t * 30))
                    c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(sx, sy, aw - 72, 170), 24, 24), p)
                    text(c, f"Drop {lab.lower()} here", sx + (aw - 72) / 2, sy + 96, 24, hexc(col, 0.7), "SemiBold", "center")
                else:
                    sa, ss = pop(t, d, 0.4)
                    with Group(c, sa, ss, sx + (aw - 72) / 2, sy + 85):
                        rrect(c, sx, sy, aw - 72, 170, 24, fill=hexc(col, 0.12), stroke=hexc(col), sw=3)
                        rrect(c, sx + 22, sy + 22, 72, 72, 18, fill=hexc(col))
                        icon(c, ic, sx + 58, sy + 58, 38, hexc("#ffffff"))
                        text(c, lab, sx + 116, sy + 66, 30, hexc(INK), "ExtraBold")
                        self.block_detail(c, k, sx, sy, aw - 72, t - d)
            # the pointer drags each block on its word
            self.drag(c, t, x, y, ax, ay, aw)

    def block_detail(self, c, k, sx, sy, w, age):
        if k == 0:
            for i, ww in enumerate((0.78, 0.6, 0.7)):
                ln = ease_out(clamp((age - 0.15 - i * 0.12) / 0.35))
                rrect(c, sx + 26, sy + 112 + i * 0 - 0, (w - 52) * ww * ln, 14, 7, fill=hexc(BLUE, 0.35)) if i == 0 else None
            for i, ww in enumerate((0.55, 0.42)):
                ln = ease_out(clamp((age - 0.3 - i * 0.12) / 0.35))
                rrect(c, sx + 26, sy + 136 + i * 0, (w - 52) * ww * ln, 14, 7, fill=hexc(BLUE, 0.2)) if i == 0 else None
            text(c, "\"Answer HR and order questions\"", sx + 116, sy + 100, 20, hexc(INK2), "SemiBold") if age > 0.2 else None
        elif k == 1:
            for i in range(4):
                da = clamp((age - 0.1 - i * 0.1) / 0.25)
                if da > 0:
                    with Group(c, da, 0.6 + 0.4 * back(da), sx + 150 + i * 62, sy + 128):
                        icon(c, "doc", sx + 150 + i * 62, sy + 128, 40, hexc(GREEN), 3.2)
            text(c, "your documents", sx + 116, sy + 100, 20, hexc(INK2), "SemiBold") if age > 0.2 else None
        else:
            for i, ic in enumerate(("cloud", "plug", "gear")):
                da = clamp((age - 0.1 - i * 0.1) / 0.25)
                if da > 0:
                    with Group(c, da, 0.6 + 0.4 * back(da), sx + 150 + i * 70, sy + 128):
                        icon(c, ic, sx + 150 + i * 70, sy + 128, 40, hexc(ORANGE), 3.4)
            text(c, "so it can act", sx + 116, sy + 100, 20, hexc(INK2), "SemiBold") if age > 0.2 else None

    def drag(self, c, t, x, y, ax, ay, aw):
        if not (self.start("b02") <= t < self.start("b03") + 0.2):
            return
        home = (x + 700, y + 980)
        pos, press, ghost = home, 0.0, None
        for k, (lab, ic, col, _) in enumerate(BLOCKS):
            d = self.drop[k]
            grab_at, src = d - 0.9, (x + 34 + 125, y + 170 + k * 132 + 54)
            dst = (ax + 36 + (aw - 72) / 2, ay + 170 + k * 200 + 85)
            prev = home if k == 0 else (ax + 36 + (aw - 72) / 2, ay + 170 + (k - 1) * 200 + 85)
            if grab_at - 0.45 <= t < grab_at:
                q = ease_io(prog(t, grab_at - 0.45, 0.45)); pos = (lerp(prev[0], src[0], q), lerp(prev[1], src[1], q))
            elif grab_at <= t < d:
                q = ease_io(prog(t, grab_at + 0.1, 0.8)); pos = (lerp(src[0], dst[0], q), lerp(src[1], dst[1], q))
                press = 0.0; ghost = (k, pos)
            elif d <= t < d + 0.5:
                pos, press = dst, prog(t, d, 0.4)
            if t >= d + 0.5:
                pos = dst
        if ghost:
            k, (gx, gy) = ghost
            lab, ic, col, _ = BLOCKS[k]
            with Group(c, 0.92, 1.06, gx, gy):
                c.save(); c.translate(gx, gy); c.rotate(-4); c.translate(-gx, -gy)
                rrect(c, gx - 125, gy - 54, 250, 108, 24, fill=hexc("#ffffff"), stroke=hexc(col), sw=3, shadow=22)
                rrect(c, gx - 107, gy - 34, 68, 68, 18, fill=hexc(col))
                icon(c, ic, gx - 73, gy, 36, hexc("#ffffff"))
                text(c, lab, gx - 23, gy + 10, 26, hexc(INK), "Bold")
                c.restore()
        self.cursor(c, pos[0] + 10, pos[1] + 10, press)

    # ------------------------------------------------------------------ b03: the exam and its three parts
    def exam(self, c, t, a):
        if a <= 0:
            return
        ba, bs = pop(t, self.badge, 0.5)
        with Group(c, a, 1, 540, 800):
            if ba > 0:
                with Group(c, ba, bs, 540, 835):
                    p = skia.Path()
                    for i in range(12):
                        r = 178 if i % 2 == 0 else 158
                        an = math.pi * 2 * i / 12 + t * 0.4
                        (p.moveTo if i == 0 else p.lineTo)(540 + r * math.cos(an), 835 + r * math.sin(an))
                    p.close()
                    c.drawPath(p, paint(hexc(PURPLE, 0.15)))
                    c.drawCircle(540, 835, 145, paint(hexc(PURPLE)))
                    c.drawCircle(540, 835, 128, paint(hexc("#ffffff", 0.18), "stroke", 4))
                    text(c, "AB-620", 540, 850, 62, hexc("#ffffff"), "Black", "center")
                    text(c, "MICROSOFT EXAM", 540, 895, 20, hexc("#ffffff", 0.85), "ExtraBold", "center")
            for k, (lab, col) in enumerate(TABS):
                ta, ts = pop(t, self.three + 0.12 * k, 0.4)
                if ta <= 0:
                    continue
                tx = 72 + k * 318
                with Group(c, ta, ts, tx + 150, 1060):
                    rrect(c, tx, 1010, 300, 110, 28, fill=hexc("#ffffff"), stroke=hexc(col), sw=4, shadow=14)
                    c.drawCircle(tx + 46, 1065, 26, paint(hexc(col)))
                    text(c, str(k + 1), tx + 46, 1075, 28, hexc("#ffffff"), "Black", "center")
                    words = lab.split(" & ")
                    text(c, words[0] + " &", tx + 86, 1058, 24, hexc(INK), "ExtraBold")
                    text(c, words[1], tx + 86, 1090, 24, hexc(INK), "ExtraBold")

    # ------------------------------------------------------------------ b04-b06: one tab at a time
    def tabs_scene(self, c, t, a):
        if a <= 0:
            return
        active = 0 if t < self.start("b05") else 1 if t < self.start("b06") else 2
        with Group(c, a, 1, 540, 800):
            # tab bar
            for k, (lab, col) in enumerate(TABS):
                tx = 72 + k * 318
                on = k == active
                rrect(c, tx, 300, 300, 92, 26, fill=hexc(col if on else "#ffffff"), stroke=hexc(col, 0.5), sw=2, shadow=10 if on else 0)
                c.drawCircle(tx + 40, 346, 20, paint(hexc("#ffffff" if on else col)))
                text(c, str(k + 1), tx + 40, 354, 22, hexc(col if on else "#ffffff"), "Black", "center")
                words = lab.split(" & ")
                tc = hexc("#ffffff" if on else INK2)
                text(c, words[0] + " &", tx + 72, 340, 21, tc, "ExtraBold")
                text(c, words[1], tx + 72, 368, 21, tc, "ExtraBold")
            sw = ease_io(prog(t, [self.start("b04"), self.start("b05"), self.start("b06")][active] - 0.25, 0.5))
            ux = lerp(72 + max(active - 1, 0) * 318, 72 + active * 318, sw)
            rrect(c, ux + 30, 402, 240, 8, 4, fill=hexc(TABS[active][1]))
            # the panel
            rrect(c, 72, 430, 936, 840, 36, fill=hexc("#ffffff"), shadow=26)
            c.save(); c.clipRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(72, 430, 936, 840), 36, 36), True)
            for k, fn in enumerate((self.plan, self.integrate, self.testm)):
                st = [self.start("b04"), self.start("b05"), self.start("b06")][k]
                en = [self.start("b05"), self.start("b06"), self.start("b07")][k]
                pa = self.scene_alpha(t, st, en - 0.05, 0.25)
                if pa > 0:
                    with Group(c, pa, 1, 540, 850, dx=120 * (1 - ease_out(prog(t, st - 0.25, 0.5))) - 120 * prog(t, en - 0.05, 0.25)):
                        fn(c, t)
            c.restore()

    def plan(self, c, t):
        # about half the exam: a ring half full
        ha = ease_out(prog(t, self.half - 0.1, 0.8))
        cx, cy = 300, 650
        r = skia.Rect.MakeXYWH(cx - 120, cy - 120, 240, 240)
        c.drawArc(r, -90, 360, False, paint(hexc(LINE), "stroke", 34, cap="butt"))
        if ha > 0:
            c.drawArc(r, -90, 180 * ha, False, paint(hexc(BLUE), "stroke", 34, cap="butt"))
        text(c, "about", cx, cy - 10, 26, hexc(MUTE), "SemiBold", "center")
        text(c, "half", cx, cy + 34, 52, hexc(INK), "Black", "center")
        text(c, "of the exam", cx, cy + 210, 24, hexc(INK2), "SemiBold", "center")
        # who it signs in as
        sa, ss = pop(t, self.signs, 0.45)
        if sa > 0:
            with Group(c, sa, ss, 760, 640):
                rrect(c, 560, 520, 400, 240, 30, fill=hexc(BLUE, 0.08), stroke=hexc(BLUE), sw=3)
                agent_face(c, 650, 610, 50, BLUE, 0, t)
                text(c, "Signs in as", 720, 590, 24, hexc(MUTE), "SemiBold")
                rrect(c, 720, 608, 210, 44, 22, fill=hexc(BLUE))
                text(c, "its own ID", 825, 639, 22, hexc("#ffffff"), "ExtraBold", "center")
                icon(c, "id", 760, 710, 56, hexc(BLUE), 4)
                for i in range(3):
                    rrect(c, 810, 690 + i * 16, 110 - i * 24, 8, 4, fill=hexc(BLUE, 0.3))
        # an approval, tapped
        aa, asc = pop(t, self.approve - 0.55, 0.45)
        if aa > 0:
            with Group(c, aa, asc, 540, 1000):
                rrect(c, 120, 860, 840, 290, 30, fill=hexc("#ffffff"), stroke=hexc(YELLOW), sw=4, shadow=16)
                c.drawCircle(196, 940, 40, paint(hexc(YELLOW)))
                icon(c, "person", 196, 940, 46, hexc(INK))
                text(c, "Approval needed", 260, 930, 32, hexc(INK), "Black")
                text(c, "Refund over the limit", 260, 968, 24, hexc(INK2), "SemiBold")
                done = prog(t, self.approve + 0.05, 0.3)
                rrect(c, 160, 1040, 360, 76, 38, fill=hexc(GREEN if done > 0 else "#e6f4d9"))
                text(c, "Approved" if done > 0 else "Approve", 340, 1089, 30, hexc("#ffffff" if done > 0 else GREEN), "ExtraBold", "center")
                if done > 0:
                    icon(c, "check", 210, 1078, 30, hexc("#ffffff"), 4)
                rrect(c, 560, 1040, 360, 76, 38, fill=hexc("#f3f4f6"))
                text(c, "Reject", 740, 1089, 30, hexc(MUTE), "ExtraBold", "center")
            mv = ease_io(prog(t, self.approve - 0.45, 0.45))
            self.cursor(c, lerp(760, 360, mv), lerp(1220, 1090, mv), prog(t, self.approve, 0.4), aa)

    def integrate(self, c, t):
        ax, ay = 540, 760
        agent_face(c, ax, ay, 78, GREEN, self.amp(t), t)
        conn = [("doc", 190, 560), ("cloud", 160, 760), ("list", 190, 960)]
        for k, (ic, x, y) in enumerate(conn):
            at = self.conn + 0.12 * k
            pr = ease_out(prog(t, at, 0.5))
            if pr <= 0:
                continue
            p = skia.Path(); p.moveTo(x + 60, y); p.cubicTo(x + 200, y, ax - 220, ay, ax - 84, ay)
            c.drawPath(path_part(p, pr), paint(hexc(GREEN), "stroke", 7))
            ca, cs = pop(t, at, 0.35)
            with Group(c, ca, cs, x, y):
                rrect(c, x - 60, y - 60, 120, 120, 28, fill=hexc("#ffffff"), stroke=hexc(GREEN), sw=4, shadow=10)
                icon(c, ic, x, y, 56, hexc(GREEN), 4.5)
        if t > self.conn:
            text(c, "connectors", 175, 1070, 26, hexc(INK2), "Bold", "center")
        mp = ease_out(prog(t, self.mcp, 0.55))
        if mp > 0:
            p = skia.Path(); p.moveTo(ax + 84, ay); p.cubicTo(ax + 200, ay, 700, ay - 10, 760, ay)
            c.drawPath(path_part(p, mp), paint(hexc(BLUE), "stroke", 7))
            ma, ms = pop(t, self.mcp, 0.4)
            with Group(c, ma, ms, 860, ay):
                rrect(c, 760, ay - 100, 200, 200, 32, fill=hexc(BLUE), shadow=14)
                icon(c, "plug", 860, ay - 22, 70, hexc("#ffffff"), 6)
                text(c, "MCP server", 860, ay + 70, 26, hexc("#ffffff"), "ExtraBold", "center")
        for k, d in enumerate((-1, 1)):
            ta, ts = pop(t, self.team + 0.15 * k, 0.45)
            if ta <= 0:
                continue
            tx, ty = ax + d * 170, 1080
            p = skia.Path(); p.moveTo(ax, ay + 84); p.lineTo(tx, ty - 60)
            dp = paint(hexc(GREEN, 0.7 * ta), "stroke", 5); dp.setPathEffect(skia.DashPathEffect.Make([10, 10], -t * 40))
            c.drawPath(p, dp)
            with Group(c, ta, ts, tx, ty):
                agent_face(c, tx, ty, 54, [YELLOW, RED][k], 0, t + k)
        if t > self.team:
            text(c, "a team of agents", ax, 1190, 26, hexc(INK2), "Bold", "center")

    def testm(self, c, t):
        rows = 4
        for k in range(rows):
            at = self.test + 0.25 + k * 0.28
            ra = ease_out(prog(t, at - 0.15, 0.35))
            if ra <= 0:
                continue
            y = 500 + k * 100
            with Group(c, ra, 1, 540, y + 40, dx=60 * (1 - ra)):
                rrect(c, 120, y, 840, 80, 22, fill=hexc("#f8fafc"), stroke=hexc(LINE), sw=2)
                text(c, f"Test {k + 1}", 150, y + 50, 26, hexc(INK2), "Bold")
                rrect(c, 290, y + 30, 460 - k * 50, 20, 10, fill=hexc(LINE))
                ok = prog(t, at + 0.15, 0.25)
                if ok > 0:
                    with Group(c, ok, 0.5 + 0.5 * back(ok), 900, y + 40):
                        c.drawCircle(900, y + 40, 26, paint(hexc(GREEN)))
                        icon(c, "check", 900, y + 40, 30, hexc("#ffffff"), 4)
        # pipeline
        pa = ease_out(prog(t, self.pipe - 0.2, 0.5))
        if pa <= 0:
            return
        nodes = [("Build", 220), ("Test", 540), ("Live", 860)]
        y = 1060
        c.drawLine(220, y, 860, y, paint(hexc(LINE), "stroke", 12))
        prog_x = lerp(220, 860, ease_io(prog(t, self.pipe, self.live - self.pipe + 0.1)))
        c.drawLine(220, y, prog_x, y, paint(hexc(ORANGE), "stroke", 12))
        for k, (lab, x) in enumerate(nodes):
            on = prog_x >= x - 2
            live = k == 2 and on
            r = 52 + (8 * math.sin(t * 6) if live else 0)
            c.drawCircle(x, y, r, paint(hexc(GREEN if live else ORANGE if on else "#ffffff")))
            c.drawCircle(x, y, r, paint(hexc(ORANGE), "stroke", 5))
            text(c, lab, x, y + 100, 28, hexc(INK), "ExtraBold", "center")
            if live:
                text(c, "LIVE", x, y + 10, 28, hexc("#ffffff"), "Black", "center")
            elif on:
                icon(c, "check", x, y, 40, hexc("#ffffff"), 5)
        tok_x = prog_x
        c.drawCircle(tok_x, y, 14, paint(hexc("#ffffff")))

    # ------------------------------------------------------------------ b07: our course covers all three
    def course_card(self, c, t, a):
        enter = ease_out(prog(t, self.start("b07") - 0.2, 0.5))
        with Group(c, a, 0.9 + 0.1 * back(enter), 540, 800):
            rrect(c, 120, 380, 840, 820, 40, fill=hexc("#ffffff"), shadow=26)
            c.drawCircle(540, 520, 96, paint(hexc(PURPLE)))
            text(c, "AB-620", 540, 538, 46, hexc("#ffffff"), "Black", "center")
            text(c, "Our course", 540, 680, 40, hexc(INK), "Black", "center")
            for k, (lab, col) in enumerate(TABS):
                at = self.parts - 0.25 + 0.22 * k
                ra = ease_out(prog(t, at, 0.35))
                y = 740 + k * 140
                rrect(c, 180, y, 720, 112, 28, fill=hexc(col, 0.1 * ra + 0.02), stroke=hexc(col, 0.3 + 0.7 * ra), sw=3)
                c.drawCircle(250, y + 56, 34, paint(hexc(col if ra > 0 else LINE)))
                if ra > 0:
                    with Group(c, ra, 0.5 + 0.5 * back(ra), 250, y + 56):
                        icon(c, "check", 250, y + 56, 34, hexc("#ffffff"), 4.5)
                text(c, f"{k + 1}  {lab}", 310, y + 68, 32, hexc(INK), "ExtraBold")
