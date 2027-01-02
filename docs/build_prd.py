"""Regenerate the project PRD with Python 3 and ReportLab 4 from the repo root."""

from pathlib import Path
import reportlab
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output/pdf/Benchrift-PRD.pdf"
OUT.parent.mkdir(parents=True, exist_ok=True)
for name, file in [("R", "Vera"), ("B", "VeraBd")]:
    fm.registerFont(
        TTFont(name, str(Path(reportlab.__file__).parent / "fonts" / (file + ".ttf")))
    )
W, H = A4
M = 44
U = W - 2 * M
INK, MUTED, VIOLET, JADE, LINE, WASH, WHITE = (
    "#16192E",
    "#4B536D",
    "#5C38BA",
    "#086B62",
    "#DBE0EB",
    "#F3F4FA",
    "#FFFFFF",
)
REPO = "https://github.com/ritesh-1912/BenchRift"
DOC = REPO + "/blob/main/docs/"
c = canvas.Canvas(str(OUT), pagesize=A4, pageCompression=1)
c.setTitle("Benchrift | Product requirements | Phase 3.59")
c.setCreator("Benchrift documentation")
c.setAuthor("Benchrift")
c.setSubject("Browser-based engineering experiments, architecture and resilience")
n = 0
y = 0


def fill(col):
    c.setFillColor(colors.HexColor(col))


def rect(x, top, w, h, col, radius=0):
    fill(col)
    c.roundRect(x, H - top - h, w, h, radius, stroke=0, fill=1)


def label(x, top, value, size=10, color=INK, font="R", right=False):
    fill(color)
    c.setFont(font, size)
    draw = c.drawRightString if right else c.drawString
    draw(x, H - top - size, value)


def para(text, x, top, width, size=10, col=INK, bold=False, draw=True):
    p = Paragraph(
        escape(text),
        ParagraphStyle(
            "body",
            fontName="B" if bold else "R",
            fontSize=size,
            leading=size * 1.44,
            textColor=colors.HexColor(col),
            splitLongWords=False,
        ),
    )
    _, height = p.wrap(width, 900)
    if draw:
        p.drawOn(c, x, H - top - height)
    return height


def logo(x, top, scale=1):
    c.saveState()
    c.translate(x, H - top)
    c.scale(scale, -scale)
    fill("#986DFB")
    p = c.beginPath()
    p.moveTo(8, 3)
    p.lineTo(23, 3)
    p.curveTo(31, 3, 34, 14, 28, 16)
    p.lineTo(25, 18)
    p.curveTo(33, 23, 28, 33, 20, 33)
    for pt in [(3, 33), (11, 21), (19, 21), (15, 27), (20, 27)]:
        p.lineTo(*pt)
    p.curveTo(23, 27, 25, 22, 21, 21)
    for pt in [(16, 18), (24, 12)]:
        p.lineTo(*pt)
    p.curveTo(25, 11, 24, 9, 22, 9)
    for pt in [(18, 9), (3, 30), (3, 11)]:
        p.lineTo(*pt)
    p.close()
    c.drawPath(p, stroke=0, fill=1)
    c.restoreState()


def link(x, top, width, height, dest):
    coords = (x, H - top - height, x + width, H - top)
    if isinstance(dest, int):
        c.linkRect("", "p" + str(dest), coords, thickness=0)
    else:
        c.linkURL(dest, coords, relative=0, thickness=0)


def page(section, title, lead):
    global n, y
    n += 1
    c.bookmarkPage("p" + str(n))
    c.addOutlineEntry(title, "p" + str(n))
    logo(M, 24, 0.56)
    label(M + 25, 27, "Benchrift", 11, INK, "B")
    label(W - M, 28, "PRODUCT REQUIREMENTS     /     3.59", 8, MUTED, "B", True)
    rect(M, 56, U, 0.8, LINE)
    label(M, 76, section.upper(), 9, VIOLET, "B")
    size = min(25, U / fm.stringWidth(title, "B", 1))
    label(M, 94, title, size, INK, "B")
    y = 135 + para(lead, M, 135, U, 11.4, MUTED) + 13


def end(source="", file=""):
    global y
    print(n, "last content", round(y))
    assert y < 777, (n, y)
    rect(M, 787, U, 0.8, LINE)
    label(M, 798, "Contents", 8, VIOLET, "B")
    link(M, 793, 50, 18, 2)
    if source:
        label(M + 68, 798, source, 8, VIOLET, "B")
        from urllib.parse import urljoin

        link(M + 68, 793, 275, 18, urljoin(DOC, file) if file else REPO)
    label(W - M, 798, "BR-PRD-0359    /    " + str(n).zfill(2), 8, MUTED, "B", True)
    c.showPage()


def head(value):
    global y
    y += 8
    label(M, y, value, 13, INK, "B")
    y += 24


def body(value):
    global y
    y += para(value, M, y, U, 10.1) + 9


def table(headers, rows, widths, size=9.4):
    if n in (12, 15):
        size = 8.9
    global y
    widths = [U * w / 100 for w in widths]
    assert abs(sum(widths) - U) < 0.1
    for i, row in enumerate([headers] + rows):
        size0 = size if i else 8.7
        pad = 8
        h = max(
            para(v, 0, 0, w - 2 * pad, size0, bold=(j == 0 or i == 0), draw=False)
            for j, (w, v) in enumerate(zip(widths, row))
        ) + (11 if n == 21 else 14)
        rect(M, y, U, h, INK if not i else (WASH if i % 2 else WHITE))
        x = M
        for j, (v, w) in enumerate(zip(row, widths)):
            para(
                v,
                x + pad,
                y + 6,
                w - 2 * pad,
                size0,
                WHITE if not i else (VIOLET if not j else INK),
                j == 0 or not i,
            )
            x += w
        y += h
    rect(M, y, U, 0.7, LINE)
    y += 11


def note(title, value):
    global y
    h = para(value, 0, 0, U - 32, 9.7, draw=False) + 41
    rect(M, y, U, h, "#EEFAF7", 7)
    rect(M, y + 7, 3, h - 14, JADE)
    label(M + 15, y + 9, title, 10, JADE, "B")
    para(value, M + 15, y + 26, U - 32, 9.7)
    y += h + 7


def picture(file, caption, height=166):
    global y
    img = ImageReader(str(ROOT / "docs" / file))
    w, h = img.getSize()
    # Crop the navigation and lower controls to keep the center stage legible.
    off = {
        "playground.png": 0.164,
        "benchmark.png": 0.172,
        "flash-sale.png": 0.18,
        "studio.png": 0.19,
        "false-recovery.png": 0.267,
        "domino-effect.png": 0.228,
        "midnight-drop.png": 0.233,
        "last-pair.png": 0.24,
        "missing-order.png": 0.349,
        "phantom-refund.png": 0.358,
        "uninvited-traffic.png": 352 / h,
        "vanishing-cache.png": 607 / h,
        "blank-canvas.png": 246 / h,
        "billion-link.png": 617 / h,
        "black-friday.png": 672 / h,
        "midnight-storm.png": 670 / h,
        "final-whistle.png": 574 / h,
        "dinner-rush.png": 618 / h,
        "surge-hour.png": 650 / h,
        "viral-post.png": 579 / h,
        "nexa-city.png": 476 / h,
        "truth-map.png": 366 / h,
        "rush-universe.png": 380 / h,
        "query-universe.png": 374 / h,
        "lock-universe.png": 384 / h,
        "loop-universe.png": 384 / h,
        "pool-universe.png": 460 / h,
        "ghost-universe.png": 354 / h,
        "release-universe.png": 493 / h,
        "live-ops.png": 312 / h,
        "black-lens.png": 319 / h,
        "config-map.png": 527 / h,
        "backup-time.png": 530 / h,
        "migration-control.png": 576 / h,
        "finops-overview.png": 572 / h,
        "meltdown-tower.png": 515 / h,
        "time-observatory.png": 581 / h,
        "tls-journey.png": 410 / h,
        "storage-atlas.png": 446 / h,
        "memory-monster.png": 427 / h,
        "forge-results.png": 486 / h,
        "nexa-command.png": 470 / h,
        "nexa-atlas.png": 515 / h,
        "platform-studio.png": 636 / h,
        "breaking-point.png": 520 / h,
        "growing-pains.png": 322 / h,
        "going-viral.png": 404 / h,
        "customers.png": 540 / h,
        "garage.png": 433 / h,
        "600-credit-challenge.png": 460 / h,
        "maya-intelligence.png": 445 / h,
        "million-fan-rush.png": 624 / h,
        "perfect-storm.png": 383 / h,
        "continental-blackout.png": 589 / h,
        "double-charge.png": 526 / h,
        "double-booking.png": 525 / h,
        "two-kings.png": 530 / h,
        "overloaded-shard.png": 648 / h,
        "great-reshuffle.png": 594 / h,
        "invisible-bottleneck.png": 780 / h,
        "retry-storm.png": 0.598,
    }[file]
    c.saveState()
    p = c.beginPath()
    p.roundRect(M, H - y - height, U, height, 8)
    c.clipPath(p, stroke=0)
    # Exclude the side controls when enlarging the map or waterfall.
    left, span = {
        "phantom-refund.png": (64, 934),
        "uninvited-traffic.png": (64, 942),
        "vanishing-cache.png": (64, 1252),
        "blank-canvas.png": (50, 1340),
        "billion-link.png": (50, 1340),
        "black-friday.png": (50, 970),
        "midnight-storm.png": (50, 970),
        "final-whistle.png": (72, 770),
        "dinner-rush.png": (72, 770),
        "surge-hour.png": (72, 770),
        "viral-post.png": (72, 770),
        "nexa-city.png": (95, 789),
        "truth-map.png": (46, 792),
        "rush-universe.png": (78, 830),
        "query-universe.png": (76, 824),
        "lock-universe.png": (76, 832),
        "loop-universe.png": (76, 832),
        "pool-universe.png": (75, 823),
        "ghost-universe.png": (76, 1208),
        "release-universe.png": (76, 1208),
        "live-ops.png": (198, 1121),
        "black-lens.png": (276, 1055),
        "config-map.png": (44, 990),
        "backup-time.png": (44, 990),
        "migration-control.png": (44, 990),
        "finops-overview.png": (44, 990),
        "meltdown-tower.png": (44, 990),
        "time-observatory.png": (66, 946),
        "tls-journey.png": (40, 1280),
        "storage-atlas.png": (40, 1280),
        "memory-monster.png": (36, 824),
        "forge-results.png": (95, 880),
        "nexa-command.png": (252, 815),
        "nexa-atlas.png": (254, 817),
        "platform-studio.png": (225, 835),
        "breaking-point.png": (72, 1296),
        "growing-pains.png": (72, 1296),
        "going-viral.png": (72, 1296),
        "customers.png": (80, 820),
        "garage.png": (93, 792),
        "600-credit-challenge.png": (81, 894),
        "maya-intelligence.png": (96, 1258),
        "million-fan-rush.png": (89, 666),
        "perfect-storm.png": (64, 942),
        "continental-blackout.png": (64, 942),
        "double-charge.png": (64, 942),
        "double-booking.png": (64, 942),
        "two-kings.png": (64, 942),
        "overloaded-shard.png": (64, 942),
        "great-reshuffle.png": (64, 942),
        "invisible-bottleneck.png": (64, 942),
    }.get(file, (0, w))
    scale = U / span
    c.drawImage(
        img, M - left * scale, H - y - (1 - off) * scale * h, scale * w, scale * h
    )
    c.restoreState()
    link(M, y, U, height, DOC + file)
    y += height + 7
    y += para(caption, M, y, U, 8.6, MUTED) + 10


def req(rows):
    table(["ID", "User requirement", "Acceptance check"], rows, [14, 39, 47])


# Cover
n = 1
c.bookmarkPage("p1")
c.addOutlineEntry("Benchrift", "p1")
rect(0, 0, W, H, INK)
logo(M, 40, 1.1)
label(M + 50, 44, "Benchrift", 22, WHITE, "B")
label(W - M, 51, "PRODUCT  /  ENGINEERING", 9, "#C1B5FF", "B", True)
label(M, 148, "Product requirements", 37, WHITE, "B")
label(M, 198, "Engineering experiments in the browser", 18, "#BBA6FF", "B")
para(
    "Trace a checkout failure across five regions. Find the settings that survived rollback and release a repaired feature one group at a time.",
    M,
    247,
    U - 36,
    14,
    "#E3E5F4",
)
# A circuit trace echoes the editable connections in Studio.
for k, xx in enumerate([M, M + 180, M + 360]):
    rect(xx, 368, 145, 88, "#292C46", 10)
    label(
        xx + 13,
        383,
        ["01     PLAN", "02     TEST", "03     LAUNCH"][k],
        8.5,
        "#B9A0FF",
        "B",
    )
    label(xx + 13, 411, ["Brief", "DuckDB", "Review"][k], 14, WHITE, "B")
    if k < 2:
        rect(xx + 145, 410, 35, 2, "#A48BFB")
        for at in [145, 180]:
            rect(xx + at - 3, 408, 6, 6, "#BAA5FC", 3)
# Servers differing from the stable baseline.
for i, (key, at, tint) in enumerate(
    [
        ("Opening", 100, "#B6A1FF"),
        ("After 30 s", 80, "#FFAF88"),
        ("Repaired", 0, "#53D6B5"),
    ]
):
    yy = 480 + 29 * i
    label(M, yy, key, 10, "#E3E5F4", "B")
    x = M + 105
    width = round((U - 105) * at / 100)
    rect(x, yy, U - 105, 16, "#292C46", 3)
    if width:
        rect(x, yy, width, 16, tint, 3)
    label(
        x + 8 if width > 40 else x + width + 6,
        yy + 3,
        f"{at:,}",
        8,
        INK if width > 40 else WHITE,
        "B",
    )
label(
    M,
    580,
    "The Configuration Catastrophe   /   Servers that differ from the clean v42 baseline.",
    9,
    "#C9CDE0",
)
rect(M, 637, U, 1, "#434563")
for i, (key, value) in enumerate(
    [
        ("Document", "BR-PRD-0359  /  v1.55"),
        ("Scope", "Phases 1 through 3.59"),
        ("Status", "For review"),
        ("Revision", "2 January 2027"),
    ]
):
    x = M + (i % 2) * 258
    top = 660 + (i // 2) * 52
    label(x, top, key.upper(), 8, "#B9A0FF", "B")
    label(x, top + 14, value, 11, WHITE, "B")
label(M, 791, "Open repository", 9, "#C6B4FF", "B")
link(M, 782, 99, 24, REPO)
label(W - M, 791, "Contents    /    02", 9, WHITE, "B", True)
link(W - M - 95, 782, 95, 24, 2)
c.showPage()

page(
    "01   /   Decision brief",
    "What this release should prove",
    "Can a new developer explain why a system fails, try one repair and defend the trade-off with evidence?",
)
head("Product decision")
body("Keep practice free. Measure a lookup and test a design locally.")
body("Phase 3.59 adds The Configuration Catastrophe on pages 120 and 121.")
table(
    ["Responsibility", "Review expectation"],
    [
        (
            "Product owner",
            "The maintainer confirms scope and release readiness.",
        ),
        (
            "Engineering & QA",
            "Check the model, user journeys, exports and browser support.",
        ),
        (
            "Review status",
            "Revision 1.55 is pending review and learner testing.",
        ),
    ],
    [27, 73],
)
head("Document map")
contents = [
    ("Users and the core journey", "03", 3),
    ("Playground and Benchmark", "04 - 05", 4),
    ("Canvas and Studio", "06 - 07", 6),
    ("Failure Lab and Retry Storm", "08 - 09", 8),
    ("Circuit breakers and the reference incident", "10 - 11", 10),
    ("Automatic failover and The Domino Effect", "12 - 13", 12),
    ("Auto scaling and The Midnight Drop", "14 - 15", 14),
    ("Consistency Lab and The Last Pair", "16 - 17", 16),
    ("Event Lab and The Missing Order", "18 - 19", 18),
    ("Saga Lab and The Phantom Refund", "20 - 21", 20),
    ("Trace Lab and The Invisible Bottleneck", "22 - 23", 22),
    ("Traffic Lab and The Uninvited Traffic", "24 - 25", 24),
    ("Cache Lab and The Vanishing Cache", "26 - 27", 26),
    ("Routing and The Great Reshuffle", "28 - 29", 28),
    ("Shard Lab and The Overloaded Shard", "30 - 31", 30),
    ("Consensus Lab and The Two Kings", "32 - 33", 32),
    ("Concurrency Lab and The Double Booking", "34 - 35", 34),
    ("Idempotency Lab and The Double Charge", "36 - 37", 36),
    ("Regional recovery and The Continental Blackout", "38 - 39", 38),
    ("Chaos Lab and The Perfect Storm", "40 - 41", 40),
    ("Interview Room and The Million Fan Rush", "42 - 43", 42),
    ("Maya Intelligence and prediction checks", "44 - 45", 44),
    ("Architecture Review and The 600-Credit Challenge", "46 - 47", 46),
    ("Architect and The Blank Canvas Challenge", "48 - 49", 48),
    ("Architecture Playground and the link challenge", "50 - 51", 50),
    ("NovaCart and The Black Friday Meltdown", "52 - 53", 52),
    ("Orbit and The Midnight Message Storm", "54 - 55", 54),
    ("Pulse and The Final Whistle", "56 - 57", 56),
    ("Dash and The Dinner Rush", "58 - 59", 58),
    ("Drift and The Surge Hour", "60 - 61", 60),
    ("Ripple and The Viral Post", "62 - 63", 62),
    ("Universe and The Night Everything Connected", "64 - 65", 64),
    ("Engineering Career Mode and The Garage", "66 - 67", 66),
    ("First Customers and the Engineering Desk", "68 - 69", 68),
    ("Going Viral and the Nexa Control Room", "70 - 71", 70),
    ("Growing Pains and Engineering HQ", "72 - 73", 72),
    ("The Breaking Point and Mission Control", "74 - 75", 74),
    ("Building an Ecosystem and Platform Studio", "76 - 77", 76),
    ("Going Global and Nexa Atlas", "78 - 79", 78),
    ("The Hundred Million Club and Nexa Command", "80 - 81", 80),
    ("Benchrift Forge and The 3 AM Deployment", "82 - 83", 82),
    ("The Memory Monster and Memory City", "84 - 85", 84),
    ("The Cache That Lied and the Truth Map", "86 - 87", 86),
    ("The Million Request Challenge", "88 - 89", 88),
    ("The Query That Killed Production", "90 - 91", 90),
    ("The Deadlock at Midnight", "92 - 93", 92),
    ("The Infinite Event Loop", "94 - 95", 94),
    ("The Connection Pool Crisis", "96 - 97", 96),
    ("The Ghost Bug", "98 - 99", 98),
    ("The Deployment That Broke Everything", "100 - 101", 100),
    ("LiveOps and The Silent Outage", "102 - 103", 102),
    ("The Black Box and Reality Lens", "104 - 105", 104),
    ("The Database Is Full and Storage Atlas", "106 - 107", 106),
    ("The Expired Certificate", "108 - 109", 108),
    ("The Day Time Broke", "110 - 111", 110),
    ("The Third-Party Meltdown", "112 - 113", 112),
    ("The Runaway Cloud Bill", "114 - 115", 114),
    ("The Great Migration", "116 - 117", 116),
    ("The Backup That Never Worked", "118 - 119", 118),
    ("The Configuration Catastrophe", "120 - 121", 120),
    ("Data, quality and operating constraints", "122 - 123", 122),
    ("Success criteria and release plan", "124 - 125", 124),
    ("Roadmap, risks and open decisions", "126", 126),
]
column = (U - 18) / 2
for index, (title, number, dest) in enumerate(contents):
    col, row = divmod(index, 32)
    left = M + col * (column + 18)
    top = y + row * 11.2
    size = min(9, (column - 40) * 9 / c.stringWidth(title, "R", 9))
    assert size > 7.2, (title, size)
    label(left, top, title, size, INK, "R")
    label(left + column, top, number, 8.2, VIOLET, "B", True)
    link(left, top - 2, column, 11.2, dest)
    rect(left, top + 10.8, column, 0.45, LINE)
y += 32 * 11.2
end("Project vision", "vision.md")

page(
    "02   /   Audience and scope",
    "One question, three kinds of evidence",
    "A student can draw a cache on a diagram and still struggle to explain when it helps. Benchrift makes that decision observable and repeatable.",
)
head("Who needs it")
table(
    ["Audience", "Job to be done", "Completion signal"],
    [
        (
            "New developer",
            "Choose an approach for a growing store and explain the cost of a cache.",
            "Names the simplest qualifying option and the traffic level where it fails.",
        ),
        (
            "Interview candidate",
            "Trace an individual request across two designs and defend a repair.",
            "Can show a delayed request, explain its cause and compare outcomes.",
        ),
        (
            "Mentor or reviewer",
            "Give two learners the same starting conditions.",
            "Can open shared inputs or import a design and reproduce the scenario.",
        ),
    ],
    [24, 38, 38],
)
head("Core journey")
body(
    "01   Start in Playground with a one-million-product catalog. Set a response goal and explore growth. Inspect the recommendation and save the inputs."
)
body(
    "02   Run Benchmark on the same device. Compare lookup timings and query plans. Explain why the local experiment answers a narrower question."
)
body(
    "03   Trace shopper #87 in Canvas. Build a variation in Studio, fork it, then run the same traffic through both designs."
)
body(
    "04   Open Failure Lab. Choose a recovery, compare it against the original, export the evidence and explain one disadvantage of the change."
)
body(
    "05   Defend a ticket sale in Interviews. Open a copy in Review. Find a cheaper design, verify the trade-off and save a fork."
)
note(
    "Scope boundary",
    "The current product uses synthetic data. Live traffic injection, production sizing, repository execution, accounts, collaboration and hosted AI agents are outside this release. A user can enter any module directly.",
)
head("Scope priorities")
body(
    "Launch blockers cover valid inputs, reproducible routing, accurate counts, accessible controls, data integrity and truthful evidence labels. Guided prompts and layout refinements can change after pilot feedback. The roadmap on page 126 is a separate set of proposals."
)
end("Product journey", "vision.md")
page(
    "03   /   Phase 1     •     Modeled estimates",
    "Playground",
    "Help a developer pick the simplest search strategy that meets a target average response time. Show when growth changes that recommendation.",
)
picture(
    "playground.png",
    "Playground uses a shared input set for the chart, strategy cards and decision.",
)
req(
    [
        (
            "PG-01",
            "Adjust traffic, catalog size, cache hits and the mean latency goal.",
            "Accept 0-1,200 searches/s, 100K-5M products, 0-100% hits and a 25-400 ms goal. Reset restores defaults.",
        ),
        (
            "PG-02",
            "Inspect a scan, an index and a cache backed by an index.",
            "Changing a slider or chart point updates every result. Strategy details expose the path, assumptions and costs.",
        ),
        (
            "PG-03",
            "Recommend the least complex qualifying option.",
            "Check scan, index and cache in order. Include equality. Show the first whole rate above target, no qualifying option or no crossing in range.",
        ),
        (
            "PG-04",
            "Revisit an experiment or send its inputs to a peer.",
            "Save, reopen and remove local runs. A versioned link restores valid inputs. Invalid values do not become active settings.",
        ),
    ]
)
note(
    "Reference case",
    "At 700 searches/s, one million products, 65% hits and a 150 ms target, choose the index. At 848 searches/s the index exceeds the goal. These curves are illustrative averages with no empirical calibration.",
)
end("Model and assumptions", "walkthrough.md")

page(
    "04   /   Phase 2     •     Local measurement",
    "Benchmark",
    "Let users measure three implementations of an exact product lookup, inspect the evidence and explain why different devices return different timings.",
)
picture(
    "benchmark.png",
    "DuckDB-Wasm runs in a temporary browser worker. The user can cancel the experiment.",
)
req(
    [
        (
            "BM-01",
            "Configure the generated catalog and workload.",
            "Support 100K-1M rows in 100K steps, cache hits in 5% steps and 3, 6 or 9 rounds. Use the same keys for each approach.",
        ),
        (
            "BM-02",
            "Compare equivalent data with a warm start.",
            "Build identical tables and index one. Warm up, rotate strategy order and time 20 sequential lookups per strategy per round. Exclude setup.",
        ),
        (
            "BM-03",
            "Reject invalid measurements.",
            "Verify each ID and price and check scan and index plans. A failure discards the timing. Show progress and clean up the worker on cancel, error or timeout.",
        ),
        (
            "BM-04",
            "Inspect and export measured results.",
            "Display medians and spread, round timings, SQL and plans. JSON includes configuration, engine, setup, samples and checks. Invalidate old results on input change.",
        ),
    ]
)
note(
    "Evidence boundary",
    "Six rounds verify 360 timed lookups. At 65% hits, the cached strategy uses 78 saved answers. This experiment measures sequential local work. It cannot establish concurrent server throughput or production tail latency.",
)
end("Benchmark protocol", "benchmark.md")

page(
    "05   /   Phase 3     •     Architecture replay",
    "Canvas",
    "Make queueing visible. Follow the same shopper through two stores, first with a direct lookup and then with a price cache.",
)
picture(
    "flash-sale.png",
    "Flash Sale Replay compares two designs using the same arrival order.",
    191,
)
req(
    [
        (
            "CV-01",
            "Watch the original store and a variation under identical traffic.",
            "Arrive in batches of ten every 100 ms for one second. At 1,000 ms the direct path has 80 replies and the cached path has 100.",
        ),
        (
            "CV-02",
            "Identify the bottleneck for shopper #87.",
            "Pause, step, rewind and inspect the wait list. Show #87 answered at 900 ms via cache and at 1,100 ms on the direct path.",
        ),
        (
            "CV-03",
            "Change one architectural choice.",
            "Disable B’s cache and match A. Add a reader and show the changed capacity. Keep both designs accessible on a small screen.",
        ),
        (
            "CV-04",
            "Return to a particular moment.",
            "Share the model version, design settings, replay time and shopper in a URL. Reset restores the original experiment.",
        ),
    ]
)
note(
    "Teaching rule",
    "A queue is unfinished work. Finish queue must continue serving the same arrivals. The direct store clears at 1,300 ms even though the sale ends at 1,000 ms.",
)
end("Replay walkthrough", "canvas.md")

page(
    "06   /   Phase 3.1     •     Architecture editor",
    "Benchrift Studio",
    "Give users an editable design that they can fork, compare and carry between devices without creating an account.",
)
picture(
    "studio.png",
    "Studio combines an editable graph with a component library, inspector and replay.",
    157,
)
req(
    [
        (
            "ST-01",
            "Start with Flash Sale Replay, Split traffic, Order processing or a blank project.",
            "Provide a client, API, price cache, database, load balancer, queue, worker and response. Offer drag, tap and inspector controls.",
        ),
        (
            "ST-02",
            "Connect, insert, move, tune and remove parts. Undo or redo an edit.",
            "Reject cycles and incompatible ports. A cache needs hit and miss routes. A balancer needs two destinations. Incomplete designs remain editable while playback is blocked.",
        ),
        (
            "ST-03",
            "Compare up to six designs.",
            "Send 10-500 arrivals through steady, ramp, late burst or spike patterns. At 100 steady arrivals, direct and cached finish 80 and 100. A late burst yields 8 and 73.",
        ),
        (
            "ST-04",
            "Name, fork, reopen, export, import and delete projects.",
            "Copy designs independently. Validate version 1 projects, up to 30 parts and 100 lines per design. Warn if edits are session-only.",
        ),
    ]
)
note(
    "Edit contract",
    "The library offers capacity, cache hit rate, queue limit and outage controls where applicable. Lab investigations must leave the saved architecture intact.",
)
end("Studio guide", "studio.md")

page(
    "07   /   Phase 3.2     •     Failure Lab",
    "Database Down",
    "Separate the moment a service is available again from the moment everyone waiting has finally received an answer.",
)

body(
    "The price cache answers 65% of requests. Work that misses the cache normally reaches a database with eight slots per 100 ms. At 400 ms, the database goes offline. At 600 ms, compare shoppers #41 and #42 to explain why only one is waiting."
)
req(
    [
        (
            "FL-01",
            "Run a guided incident or choose a component on a connected Studio design.",
            "Support a service outage, half capacity, cache bypass and a queue reduced to one slot. Only show faults supported by that component.",
        ),
        (
            "FL-02",
            "Schedule or inject a fault during playback.",
            "Honor the start and duration. With manual recovery, pause at the end of arrivals and wait for a decision. Keep prior work in line.",
        ),
        (
            "FL-03",
            "Try another recovery without changing the saved design.",
            "Restore at the selected time or try 2x capacity where supported. Preserve the original as A. Replacing B must keep the earlier history.",
        ),
        (
            "FL-04",
            "Explain impact for both individual shoppers and the whole store.",
            "Expose time travel, event details, queue peak, response times, recovery timing and a downloadable comparison against normal traffic.",
        ),
    ]
)
head("Acceptance fixture  /  100 shoppers")
table(
    ["Case", "Peak waiting", "Database back", "Queue clear"],
    [
        ("Healthy", "0", "Always online", "Always empty"),
        ("Scheduled repair", "11", "700 ms", "1,000 ms"),
        ("Early repair", "7", "600 ms", "800 ms"),
        ("Early repair at 2x", "7", "600 ms", "700 ms"),
    ],
    [37, 20, 21, 22],
)
note(
    "Model limit",
    "One fault is active per experiment. Doubling capacity takes effect immediately in the simulation. Real provisioning delay and cost are outside the experiment.",
)
end("Database Down guide", "failure-lab.md")

page(
    "08   /   Phase 3.3     •     Cascading failures",
    "Retry Storm",
    "Show how repeating a slow lookup can make every shopper wait longer. Let the user change the retry policy while the incident is in progress.",
)
picture(
    "retry-storm.png",
    "The first retry appears in the 1,100 ms snapshot. Shopper #89 has already received the original reply.",
    107,
)
req(
    [
        (
            "RS-01",
            "Distinguish a shopper from their attempts.",
            "A shopper can succeed once. A reply on the deadline counts. Earlier attempts can keep consuming resources after the winner or deadline.",
        ),
        (
            "RS-02",
            "Configure Fast, Limited, Backoff or Off.",
            "Allow up to three retries. Keep the retry timer, extra delay, doubling, repeatable jitter and shared budget separate from the shopper deadline.",
        ),
        (
            "RS-03",
            "Inspect the first duplicate and fork.",
            "The original timer expires at 1,000 ms. Limited at 1,100 ms keeps existing work and expiry times. The budget restricts future retries.",
        ),
        (
            "RS-04",
            "Compare healthy traffic, incident A and intervention B.",
            "Report shoppers, deadlines, retries, blocked retries, attempts per shopper, peak line, late or duplicate replies and P95 of successful shoppers.",
        ),
    ]
)
table(
    ["200 shoppers", "On time", "Retries", "Peak queue"],
    [
        ("Fast throughout", "179", "92", "64"),
        ("Limited from 1,100 ms", "200", "8", "24"),
    ],
    [42, 20, 18, 20],
)
body(
    "The cache is bypassed from 400 to 1,400 ms. At recovery, 42 attempts still wait. A later intervention at 1,400 ms serves 194 within the 500 ms deadline."
)
end("Retry Storm guide", "retry-storm.md")

page(
    "09   /   Phase 3.4     •     Automatic recovery",
    "Circuit breakers",
    "Protect one dependency at a time. Decide whether new calls can pass using observed results, with no advance knowledge of the repair schedule.",
)
head("Protection rules")
table(
    ["State", "What may pass", "Transition"],
    [
        (
            "Monitoring",
            "All calls. This is the unprotected baseline.",
            "Record failure streaks. Protection activates only when the user applies a policy.",
        ),
        (
            "Closed",
            "Normal traffic, including eligible retries.",
            "Open when consecutive failures or timed-out calls reach the threshold. A success resets the streak.",
        ),
        (
            "Open",
            "Block new calls on this line. Existing work may finish.",
            "After cooldown, admit limited tests. A user can try a probe early.",
        ),
        (
            "Half-open",
            "A bounded number of real lookups test the dependency.",
            "Close after enough successes. A failed test reopens the circuit, even if another test succeeds in the same step.",
        ),
    ],
    [22, 34, 44],
)
req(
    [
        (
            "CB-01",
            "Protect an eligible connection in Studio or Failure Lab.",
            "Attach to a line entering an API, database, worker or queue. Indicate the actual state on the line. Leave unrelated routes unaffected.",
        ),
        (
            "CB-02",
            "Configure opening, testing and closing.",
            "Offer Unprotected, Aggressive, Balanced and Conservative. Tune failures, cooldown, probe limit, checks to close and timeout.",
        ),
        (
            "CB-03",
            "Choose a blocked-call outcome.",
            "Fail fast or serve an older price only on a cache miss line into a database with eligible data. Count fallback answers separately.",
        ),
        (
            "CB-04",
            "Intervene, rewind and compare.",
            "Support manual opening, an early test and the guided trust decision. Keep A intact. Display service health, breaker state, calls, blocks and probes.",
        ),
        (
            "CB-05",
            "Combine protection and Retry Storm.",
            "Reuse the outage, graph, traffic, deadline and selected retry policy. Limit protection to an incoming line at the retry target.",
        ),
    ]
)
end("False Recovery guide", "false-recovery.md")

page(
    "10   /   Reference experiment     •     Phase 3.4",
    "False Recovery",
    "The database accepts calls for just 100 ms before failing again. Would you trust the first successful probe?",
)
picture(
    "false-recovery.png",
    "At 1,000 ms the first probe has passed and the service has already relapsed.",
    146,
)
body(
    "Use the cached design, 400 shoppers across four seconds, retries off and a 500 ms deadline. The database refuses calls at 400 ms, returns at 900 ms, fails again at 1,000 ms and recovers at 1,800 ms."
)
body(
    "Fork at 500 ms with Balanced. Three failures open the breaker for 400 ms. Permit one concurrent test, require two passes and time out after 200 ms. Keep testing at 1,000 ms. The breaker closes at 2,200 ms."
)
table(
    ["Policy at 500 ms", "On time", "Saved", "Errors", "Failed calls"],
    [
        ("A   Unprotected", "354", "0", "46", "46"),
        ("B   Balanced, fail fast", "340", "0", "60", "6"),
        ("B   Balanced, saved price", "340", "48", "12", "6"),
    ],
    [38, 14, 13, 13, 22],
)
note(
    "Decision to explain",
    "Balanced prevents 40 failed calls, yet 14 fewer shoppers receive normal answers. Older prices reduce errors only if a saved value is available. The product must make this cost visible.",
)
body(
    "Challenge acceptance requires at least 340 normal replies, at most eight failed calls, no early close and a close by 2,300 ms. Trusting one probe causes a premature close. The report preserves the comparison as JSON."
)
end("Recovery acceptance tests", "../tests/recovery.test.mjs")
page(
    "11   /   Phase 3.5     •     Routing",
    "Automatic failover",
    "Redirect traffic after a failure. Explain where a specific lookup went and how the system decided.",
)
req(
    [
        (
            "RT-01",
            "Create a replica group in Studio.",
            "Select a connected load balancer. Copy a destination, capacity and onward link in one undoable edit. Reload or import the project without losing the new replica.",
        ),
        (
            "RT-02",
            "Detect failure from observable evidence.",
            "Keep actual health separate from the router's view. Allow 100-500 ms intervals and one to five missed checks. Optional per-route breakers can act earlier.",
        ),
        (
            "RT-03",
            "Compare five routing strategies.",
            "Use fixed or healthy rotation, weighted shares, least unfinished work or earliest estimated completion. The last policy respects free processing slots.",
        ),
        (
            "RT-04",
            "Control overload and recovery.",
            "Choose fast rejection or a bounded wait. Restore after one check, after verification or in five steps. Isolate a replica manually and release it back to health checks.",
        ),
        (
            "RT-05",
            "Explain individual decisions.",
            "Show health, calls, capacity, utilization and waiting counts. Explain why a replica was skipped and compare the same attempt across runs.",
        ),
        (
            "RT-06",
            "Fork and export repeatable results.",
            "Keep evidence through the fork. Report replies, misses, diverted attempts, detection and failover delays, peak waiting, utilization and restoration timing. Include graph, controls, events and snapshots in JSON.",
        ),
    ]
)
head("Interaction and scope")
body(
    "Choose one balancer. Assigned calls stay in place. Retries can use a different replica. Combine retries with a Balanced breaker on each outgoing link. Other balancers retain their normal rotation."
)
note(
    "Assumption",
    "Replicas answer equivalent reads. The model excludes write promotion, replica lag, consensus and scaling. No live service is contacted.",
)
end("Routing walkthrough", "domino-effect.md")

page(
    "12   /   Reference experiment     •     Phase 3.5",
    "The Domino Effect",
    "An equal split gives two servers identical work even when one can serve twice as many shoppers. Compare the same 480 lookups before and after a routing change.",
)
picture(
    "domino-effect.png",
    "Request #148 goes to B under the new policy. Equal rotation sends it to C.",
    150,
)
body(
    "Send 120 lookups/s for four seconds. A, B and C have capacities of 60, 80 and 40/s. A fails at 800 ms. Two checks 200 ms apart detect the failure at 1,200 ms. The first redirected calls appear at 1,300 ms. Disable retries and breakers to isolate routing."
)
table(
    ["Policy from 1,200 ms", "On time", "Missed", "Peak waiting"],
    [
        ("Fixed round robin", "408", "72", "0"),
        ("Healthy round robin", "363", "117", "43"),
        ("Weighted by capacity", "464", "16", "0"),
        ("Least outstanding", "464", "16", "4"),
        ("Capacity-aware", "464", "16", "0"),
    ],
    [43, 17, 16, 24],
)
body(
    "Healthy rotation assigns six lookups to B and six to C every 100 ms. B can process eight and C can process four. C’s queue grows by two per step. Capacity-aware routing fills eight and four slots instead. Both runs lose 16 lookups before detection."
)
note(
    "Challenge acceptance",
    "Serve at least 460 shoppers within 500 ms. Keep peak waiting at four or fewer and reach full capacity by 3,800 ms. A returns at 2,600 ms, passes two checks and ramps from 10% to 25%, 50%, 75% and 100% in 200 ms steps.",
)
end("Routing model tests", "../tests/routing.test.mjs")

page(
    "13   /   Phase 3.6     •     Elastic infrastructure",
    "Auto scaling groups",
    "Let a learner grow and shrink capacity around a sale, explain the timing and defend the extra cost with a replay.",
)
req(
    [
        (
            "AS-01",
            "Configure a group on a Studio load balancer.",
            "Start with the selected replica’s rate and up to eight identical servers. Save a group on the design, undo it or reopen it after JSON import. Preserve older projects.",
        ),
        (
            "AS-02",
            "Choose how to scale.",
            "Offer fixed capacity, threshold, target tracking, queue length and scheduled scaling. Combine a scheduled minimum with each reactive strategy. Count pending orders once.",
        ),
        (
            "AS-03",
            "Show the life of a server.",
            "Animate orders, startup, readiness, load and draining. Only ready servers accept work. Exclude draining servers immediately and finish assigned calls before removal.",
        ),
        (
            "AS-04",
            "Explain and change a decision.",
            "Show the reason to add, hold or drain. Respect bounds, startup delay and scale-in cooldown. Allow manual edits. Fork at the playhead or apply from the start.",
        ),
        (
            "AS-05",
            "Balance demand, service and spending.",
            "Vary both waves, processing rate, waiting limit and budget. Account for ready, starting and draining time. Include refused work among misses. A budget scores the run without stopping it.",
        ),
        (
            "AS-06",
            "Compare equivalent workloads.",
            "Link the clock, capacity chart, queue, server history and shopper traces. Identify the first different action or outcome. Export settings, events, snapshots, jobs and full results as JSON.",
        ),
    ]
)
note(
    "Scope and free operation",
    "Isolate one group with a shared queue. Simulate capacity and credits locally. Downstream limits, outages, retries and real provider prices are outside this experiment.",
)
end("Scaling walkthrough", "midnight-drop.md")

page(
    "14   /   Reference experiment     •     Phase 3.6",
    "The Midnight Drop",
    "Can six servers be ready at midnight, absorb a second wave and return to two within 56 credits?",
)
picture(
    "midnight-drop.png",
    "Four new servers are starting. Only the two original servers can still take work.",
    140,
)
body(
    "Start at 23:59:57 with two servers at 60/s each. Send 80/s for three seconds, 300/s for three, 80/s for one, 240/s for one and 80/s for two. Fork two seconds before midnight. Allow 2 s to start and 1.5 s of lower demand to scale in."
)
table(
    ["Policy", "On time", "Missed", "Peak line", "Credits"],
    [
        ("Fixed at two", "1,032", "588", "90", "20.2"),
        ("Threshold", "1,272", "348", "90", "44.1"),
        ("Target at 85%", "1,350", "270", "90", "46.6"),
        ("Queue at 24", "1,248", "372", "90", "41.4"),
        ("Scheduled to six", "1,620", "0", "0", "54.6"),
    ],
    [35, 17, 16, 16, 16],
)
body(
    "Shopper #313 arrives 200 ms after midnight. With fixed capacity the wait leaves too little time for a 200 ms reply. Scheduled capacity serves the shopper immediately and replies in 200 ms. It costs 8 credits to start, 46.2 ready and 0.4 to drain."
)
note(
    "Challenge acceptance",
    "Serve at least 98% of 1,620 within 500 ms. Use at most eight servers and 56 credits. End with two ready, no pending servers and no work lost on shutdown. One credit buys one server-second through the last reply.",
)
end("Scaling model tests", "../tests/scaling.test.mjs")

page(
    "15   /   Phase 3.7     •     Distributed databases",
    "Consistency Lab",
    "Show learners why a fresh product page and a safe inventory reservation solve different problems.",
)
req(
    [
        (
            "CL-01",
            "Configure a Studio database cluster.",
            "Save a policy and workload on a database. Reopen, undo or import without losing the setup. Keep the original graph replay independent.",
        ),
        (
            "CL-02",
            "Control read freshness.",
            "Offer replica, primary, read-your-own-writes, bounded lag and wait-for-version reads. Distinguish product reads from post-order refreshes.",
        ),
        (
            "CL-03",
            "Protect a single inventory row.",
            "Compare unsafe checkout, atomic reservation, a version check with one retry and a 40 ms row lock. Repeated keys can reuse a receipt.",
        ),
        (
            "CL-04",
            "Reproduce operation ordering.",
            "Run a stable event queue in integer milliseconds. Edit arrival and checkout timing by dragging or keyboard. A fork preserves all events through the chosen instant.",
        ),
        (
            "CL-05",
            "Make evidence inspectable.",
            "Show both customers, versions, pending updates and receipt validity. Jump to a transaction and compare the first changed event. Export the complete replay as JSON.",
        ),
        (
            "CL-06",
            "Test progressively harder cases.",
            "Offer delayed inventory, concurrent reads, 100 buyers and repeated submissions. Bound custom runs to 500 shoppers, 100 items and five replicas.",
        ),
    ]
)
note(
    "Model boundary",
    "Simulate one primary and asynchronous read copies in the browser. No payment is taken. Network partitions, multi-writer consensus and real database isolation levels are outside this lab.",
)
end("Consistency walkthrough", "last-pair.md")

page(
    "16   /   Reference experiment     •     Phase 3.7",
    "The Last Pair",
    "Asha buys at 100 ms. Dev sees one pair at 200 ms and submits at 300 ms. Can the store still avoid an incorrect confirmation?",
)
picture(
    "last-pair.png",
    "At 200 ms the primary holds v2. Both replicas still show one available pair in v1.",
    146,
)
body(
    "Start with one pair, zero network delay and a 500 ms deadline. Replica A updates at 400 ms and B at 600 ms. Fork at 200 ms to change how checkout reserves inventory. Both histories keep Dev’s earlier read."
)
table(
    ["Experiment", "Stale reads", "Receipts", "Invalid"],
    [
        ("A   Replica and unsafe checkout", "1", "2", "1"),
        ("B   Atomic after 200 ms", "1", "1", "0"),
        ("Primary and unsafe from start", "0", "1", "0"),
        ("Simultaneous primary reads, unsafe", "0", "2", "1"),
        ("Simultaneous primary reads, atomic", "0", "1", "0"),
    ],
    [56, 16, 15, 13],
    size=9,
)
body(
    "The first changed outcome in B is a sold-out response at 300 ms. Repeat with both reads at zero. Both pages are current, but unsafe checkout still produces a second receipt. Count product-page reads separately from refreshes."
)
note(
    "Challenge acceptance",
    "Issue exactly one valid order in the guided sale. Allow no timeouts or invalid receipts. Respond within 500 ms and converge by 1 s. In the retry challenge, return each repeated key’s original receipt.",
)
end("Consistency model tests", "../tests/consistency.test.mjs")

page(
    "17   /   Phase 3.8     •     Event-driven architecture",
    "Event Lab",
    "Follow a confirmed order to the warehouse. Locate lost work, prevent repeat shipments and explain why acknowledging delivery changes recovery.",
)
req(
    [
        (
            "MQ-01",
            "Open The Missing Order in Studio or configure a message queue in a design.",
            "Preserve the planned broker policy and active workload through save, reload and design import. Keep base graph traffic independent.",
        ),
        (
            "MQ-02",
            "Follow one OrderConfirmed event through a single queue or three subscriptions.",
            "Show order, payload, attempt, worker, state and time. Shipping, Email and Analytics share an event ID and acknowledge independently.",
        ),
        (
            "MQ-03",
            "Compare a volatile publication with a transactional outbox. Pause and change policy at a chosen time.",
            "An outbox survives publisher failure only when the pending event was saved with the order. A later fork must preserve prior loss.",
        ),
        (
            "MQ-04",
            "Test early and late acknowledgements, worker crashes, timeouts and duplicate prevention.",
            "An early ACK can lose unfinished work. A late ACK can cause redelivery. Reuse the recorded result per subscription. Ignore stale timers.",
        ),
        (
            "MQ-05",
            "Inspect queued work, vary retry timing and repair a dead letter.",
            "Support immediate, fixed, exponential and repeatable jitter delays. Allow up to five retries. Redrive the same event ID and retain earlier attempts.",
        ),
        (
            "MQ-06",
            "Change capacity, batch size, backpressure and staffing. Compare two histories and export JSON.",
            "Show the first change, order counts, attempts, duplicate actions, losses and unfinished work. A report includes both configurations, interventions and event histories when B exists.",
        ),
    ]
)
note(
    "Operating boundary",
    "Run locally for up to 30 simulated seconds, 500 orders, three subscriptions and 100 interventions. Each queue supports 1 to 10 workers with 1 to 20 simultaneous messages each. No external broker, email, payment or shipment service is called.",
)
end("Event Lab walkthrough", "missing-order.md")

page(
    "18   /   Reference experiment     •     Phase 3.8",
    "The Missing Order",
    "At 100 ms checkout saves BR-1042. The publisher crashes at 150 ms, before the scheduled send at 200 ms. The customer has a receipt and the warehouse has no order.",
)
picture(
    "missing-order.png",
    "The second incident at 350 ms. Shipping has acted but its worker is offline before the ACK.",
    140,
)
body(
    "Replay with an outbox from the start. The first change is the save at 100 ms. Publication resumes at 450 ms. The worker receives the event at 500 ms, ships at 550 ms and acknowledges at 650 ms."
)
table(
    ["Challenge", "Original or fault", "Expected intervention"],
    [
        (
            "The Missing Order",
            "1 saved, 0 published, 0 shipped",
            "Outbox before save. 1 published, 1 shipped.",
        ),
        (
            "The Double Delivery",
            "2 shipments, 1 email, 1 sale",
            "Fork at 350 ms. Reuse the shipment at 650 ms. One retry still occurs.",
        ),
        (
            "The Poison Message",
            "1 invalid address, 3 attempts",
            "Repair and redrive EVT-1042. All 6 orders ship.",
        ),
        (
            "The Backlog",
            "47 of 100 dropped",
            "Backpressure, 4 workers and batches of 2. Last ACK at 2,215 ms.",
        ),
        (
            "Black Friday Chaos",
            "500 orders, 3 queues, 3 invalid addresses",
            "Add outbox and duplicate prevention to the backlog plan. Repair all at 10,200 ms. Finish at 10,400 ms.",
        ),
    ],
    [28, 27, 45],
    size=8.9,
)
note(
    "Challenge acceptance",
    "Require all planned orders, one shipment per order, no duplicate actions, losses, dead letters or unfinished work. Finish The Backlog by 5 seconds. In Chaos, use at most eight workers per queue. The reference run completes 500 actions on each queue and prevents two repeats.",
)
end("Message delivery tests", "../tests/messaging.test.mjs")

page(
    "19   /   Phase 3.9     •     Distributed transactions",
    "Saga Lab",
    "A customer has a cancellation receipt and no refund. Find the conflicting records, decide whether to retry and prove the final balance.",
)
req(
    [
        (
            "SG-01",
            "Follow one checkout from the customer and engineer perspectives.",
            "Use one playhead for the receipt, service map and ledger. Separate forward actions from compensation. Expand a Saga X-Ray event to inspect its key, attempt and balances.",
        ),
        (
            "SG-02",
            "Compare orchestration with choreography on the same orders.",
            "A coordinator restarts from a saved checkpoint. Subscribers receive an event after a modeled 50 ms hop and need no coordinator.",
        ),
        (
            "SG-03",
            "Configure payment, stock, shipping and compensation in Studio.",
            "Allow payment or inventory first, optional shipping, release and refund toggles, and either recovery order. Save a policy, scenario and seed on an API server or worker. Validate imported designs.",
        ),
        (
            "SG-04",
            "Interrupt a workflow and intervene without rewriting history.",
            "Inject a failure, duplicate, delay or lost reply. Crash and restart, retry, escalate or close a case. Invalidate old timers. Preserve history at a fork.",
        ),
        (
            "SG-05",
            "Prevent repeat effects and reconcile incomplete transactions.",
            "Support stable operation keys, pending receipts, saved events, bounded retries and record checks. Resume from committed work. Flag extra charges or credits for review. Never erase a ledger entry.",
        ),
        (
            "SG-06",
            "Compare two complete histories and preserve evidence.",
            "Seek the first changed service event. Export simulated histories and monetary totals in integer paise. Sum amounts owed and excess credits separately across orders.",
        ),
    ]
)
note(
    "Simulation boundary",
    "Run one or 500 independent checkouts for up to 60 simulated seconds. Allow 100 interventions and up to five automatic retries per step. Checkpoints survive a modeled crash. In-progress runs are temporary. No bank, broker or payment API is contacted.",
)
end("Saga Lab walkthrough", "phantom-refund.md")

page(
    "20   /   Reference experiment     •     Phase 3.9",
    "The Phantom Refund",
    "Payment captures INR 4,999 at 300 ms. Inventory fails at 500 ms. The store cancels at 650 ms and claims a refund at 800 ms, before any credit exists.",
)
picture(
    "phantom-refund.png",
    "At 900 ms the service crashes. The receipt says refunded while the ledger shows zero credited.",
    227,
)
body(
    "In a protected replay the receipt stays pending. The first retry at 1,400 ms finds the service offline. It restarts at 1,600 ms. The next request at 2,400 ms posts the credit at 2,500 ms."
)
table(
    ["Experiment", "Original evidence", "Protected orchestration"],
    [
        (
            "The Phantom Refund",
            "INR 4,999 still owed",
            "Balance back to INR 10,000.",
        ),
        (
            "The Double Refund",
            "INR 9,998 returned",
            "Verify the credit at 900 ms. Stop.",
        ),
        (
            "The Forgotten Transaction",
            "Progress lost at 400 ms",
            "Restore the saved step. Finish at 1,400 ms without a second charge.",
        ),
        (
            "The Broken Chain",
            "One stranded reservation and an unpaid refund",
            "Retry release, then refund. Both corrections finish by 1,750 ms.",
        ),
        (
            "Black Friday, seed 42",
            "208 unresolved, 72 duplicate charges",
            "344 fulfilled, 156 cancelled and none unresolved. Last event at 42,420 ms.",
        ),
    ],
    [30, 28, 42],
    size=8.5,
)
note(
    "Challenge acceptance",
    "Verify both modes. Require zero unresolved orders, unpaid balances, excess credits, duplicate charges or stranded reservations. A cancellation alone does not prove recovery.",
)
end("Saga model tests", "../tests/saga.test.mjs")

page(
    "21   /   Phase 3.10     •     Observability and root cause analysis",
    "Trace Lab",
    "Investigate a slow request using only the evidence the selected instruments can collect. Explain where the time went and test a repair with the same arrivals.",
)
req(
    [
        (
            "TR-01",
            "Follow one request through the service map and waterfall.",
            "Select a request, pause, seek, zoom and expand Inventory. Highlight the critical path. Measure uncovered time using the union of child intervals so parallel work counts once.",
        ),
        (
            "TR-02",
            "Correlate resource ownership, logs and metrics.",
            "Show active connections and waiting requests. Filter logs by ID, severity, service, time and text. Jump to the matching span. Synchronize charts, playhead and service state.",
        ),
        (
            "TR-03",
            "Choose which signals to collect and compare sampling costs.",
            "Offer full, head, random, tail, error-only and slow-only policies. Report retained traces, slow cases, storage and credits. Instrumentation changes must preserve execution times.",
        ),
        (
            "TR-04",
            "Test a hypothesis with or without hints.",
            "Pin observed spans, owners or logs. Require the complete supported diagnosis and a verified repair. Preserve up to 24 pins, selected causes and notes locally on explicit save.",
        ),
        (
            "TR-05",
            "Compare alternatives and export a postmortem.",
            "Retain A while testing B and C from the start. Use a shared time scale for the selected request. Include impact, evidence, action, outcome, cost and prevention in printable and JSON reports.",
        ),
        (
            "TR-06",
            "Monitor a connected Studio project.",
            "Save per-component metrics, tracing, logs, context and sampling. Use actual routes and 100 ms ticks. Inject bounded failures. Compare ordinary and boosted recovery without changing the design.",
        ),
    ]
)
note(
    "Operating boundary",
    "Run up to 5,000 synthetic checkouts locally. Each recorded span costs 240 modeled bytes. Logs add 160 bytes per retained trace. Round up to one credit per 20,000 bytes. Metrics, ownership and worker visibility add 3, 4 and 3 credits respectively. No telemetry leaves the browser.",
)
end("Trace Lab walkthrough", "invisible-bottleneck.md")

page(
    "22   /   Reference experiment     •     Phase 3.10",
    "The Invisible Bottleneck",
    "Health checks pass. BR-1042 takes eight seconds. Ten export workers finish reading at 2,100 ms but retain their database connections until uploads finish at 9,600 ms.",
)
picture(
    "invisible-bottleneck.png",
    "BR-1042 starts at 2,000 ms. The waterfall uses request time. The long striped bar shows a 7,500 ms wait.",
    143,
)
body(
    "Payment takes 600 ms in parallel with Inventory. In A, Inventory takes 7,700 ms including a 200 ms query. In B, release connections before uploading. Payment now sets the pace. Add 100 ms at the gateway and 200 ms at confirmation for a 900 ms checkout."
)
table(
    ["Experiment", "Evidence in A", "Verification"],
    [
        (
            "Invisible Bottleneck",
            "198 of 240 take at least one second.",
            "B has no slow requests. Keep ten slots and finish the export at 9,600 ms.",
        ),
        (
            "The Slowest 1%",
            "P99 is 900 ms. Ten of 1,000 take 5,900 ms.",
            "Pin the pricing call. Cache the lookup and confirm a 900 ms maximum.",
        ),
        (
            "The Missing Span",
            "4,200 ms hidden inside Inventory.",
            "Restore parent context, then fix pricing. The 5 s request falls to 900 ms.",
        ),
        (
            "The Butterfly Effect",
            "Repeated scans drive P95 to 8,986 ms.",
            "Index the stock scan. Confirm no retries and P95 of 980 ms.",
        ),
        (
            "Black Friday: Blindspot",
            "5,000 arrivals. Full signals cost 485 credits.",
            "At 15% head sampling retain all three clues for 82 credits. The repaired run uses 71 credits and P99 is 220 ms.",
        ),
    ],
    [29, 29, 42],
    size=8.7,
)
note(
    "Expert acceptance",
    "Diagnose all three causes. Finish the export, remove slow pricing and retries, keep errors below 1%, P95 below 500 ms and P99 below 1 s. Use at most 100 monitoring credits per run.",
)
end("Trace model tests", "../tests/tracing.test.mjs")

page(
    "23   /   Phase 3.11     •     Rate limiting and backpressure",
    "Traffic Lab",
    "Help learners protect checkout under overload. They should be able to explain why a smaller queue can still leave customers without service.",
)
req(
    [
        (
            "TF-01",
            "Inspect a sale from normal traffic through recovery.",
            "Pause at 5.1 s. Separate live counts from full-run outcomes. Link the traffic map, chart, step controls and selected request.",
        ),
        (
            "TF-02",
            "Compare five rate limiting algorithms on identical inputs.",
            "Show fixed and sliding counters, a sliding log, token bucket and leaky bucket. Display client use, admitted calls and the configured limit.",
        ),
        (
            "TF-03",
            "Prioritize checkout and respond to slower service.",
            "Apply shared, client and endpoint limits. Support reserved slots, lending, bounded waits, concurrency caps, feedback and optional work shedding.",
        ),
        (
            "TF-04",
            "Follow a shopper through refusals and retries.",
            "Connect the storefront to decision history and Trace Lab spans. Honor configured retry advice, backoff, jitter and budgets. Count each shopper once.",
        ),
        (
            "TF-05",
            "Compare policies against the same original arrivals.",
            "Keep A intact. Replace B and C independently. Include the selected journey and evidence in JSON and printable reports. Check all five challenge goals.",
        ),
        (
            "TF-06",
            "Add protection to a saved Studio design.",
            "Route checkout and catalog through a gateway or limit one route. Replay local arrivals. Validate policies on JSON import and restore settings on reload.",
        ),
    ]
)
note(
    "Operating boundary",
    "Run synthetic traffic in a browser worker with 100 ms steps. Ten identical lanes share capacity equally in guided incidents. Studio uses one lane at the selected component. The full graph applies admission rules. Timed retries and challenge scoring stay in Traffic Lab.",
)
end("Traffic Lab walkthrough", "uninvited-traffic.md")

page(
    "24   /   Reference experiment     •     Phase 3.11",
    "The Uninvited Traffic",
    "At five seconds, demand rises from 2,000 to 46,500 calls per second before retries. Capacity is 5,000/s and briefly falls to 2,000/s from 13 to 14 seconds.",
)
picture(
    "uninvited-traffic.png",
    "At 5.1 s, 8,300 calls are waiting. The map shows rates per second for this 100 ms step.",
    139,
)
body(
    "BR-1507 arrives at 5,100 ms. It waits 900 ms and takes 100 ms to serve. A shared cap makes this checkout fast, yet just 51.24% finish on time. Balanced protects all 31,500 checkouts and serves 98.46% of browsing requests."
)
table(
    ["Experiment", "Evidence in A", "Reference result"],
    [
        (
            "Uninvited Traffic",
            "6,570 on time. Peak line of 50,000.",
            "Balanced uses 40% reservation and four tokens per second per client. No queue.",
        ),
        (
            "Boundary Burst",
            "20 calls cross a reset in 100 ms.",
            "A sliding log caps the rolling second at 10 calls for client 1.",
        ),
        (
            "Never-Ending Queue",
            "Peak line of 2,500 as service slows.",
            "Backpressure limits admission for one second. All checkouts finish on time.",
        ),
        (
            "Rejection Storm",
            "Extra attempts reach 77.13% of arrivals.",
            "Budget 40 retries per tick with jitter and backoff. Extra attempts fall to 1.44%.",
        ),
        (
            "Black Friday",
            "735,000 original calls compete for capacity.",
            "Balanced gives a 100 ms checkout P95, 1% lost shoppers and 2.3 s recovery.",
        ),
    ],
    [29, 29, 42],
    size=8.7,
)
note(
    "Expert acceptance",
    "At least 99% of checkouts within 500 ms, at least 95% of browsing served, checkout P95 up to 500 ms, peak queue up to 500, less than 2% lost shoppers and recovery within five seconds.",
)
end("Traffic model tests", "../tests/traffic.test.mjs")

page(
    "25   /   Phase 3.12     •     Caching and invalidation",
    "Cache Lab",
    "A shopper needs a fast answer and a correct price. Let learners inspect individual copies, explain where a request waited and test how a policy changes both outcomes.",
)
req(
    [
        (
            "CA-01",
            "Follow one product from memory to the database and the shopper’s cart.",
            "Pause at 1,990 ms. Step to midnight and inspect SKU-1042. Show version, price, expiry, size, activity and history for the chosen copy.",
        ),
        (
            "CA-02",
            "Replay the same demand with up to three policies. Keep the original intact.",
            "Compare independent and shared reads. Vary expiry spread, warming, background refresh, grace and coordination. Pin a span and export the selected key’s evidence.",
        ),
        (
            "CA-03",
            "Choose what to keep when copies compete for space.",
            "Enforce one budget across layers. Compare FIFO, LRU, LFU, seeded random removal and refusing new entries. Inspect eviction reasons and the hit rate after demand shifts.",
        ),
        (
            "CA-04",
            "Explain how stale prices return after an update and protect the next purchase.",
            "Try three write strategies. Reject an older fill after invalidation, replay a missed message and show the loss of a pending write after a writer crash. Verify price and reserve stock together.",
        ),
        (
            "CA-05",
            "Test a design with local and shared caches, update messages and shared refreshes.",
            "Use arrivals at the selected Studio component. Store validated rules in the project and restore them on reload. Preserve percentage routing in ordinary graph playback.",
        ),
        (
            "CA-06",
            "Distinguish a measured lookup from a modeled service.",
            "Verify 180 local lookups over 100,000 products. Apply median index and hit times rounded up to at least 1 ms. Keep setup and prefill costs separate. Allow cancellation.",
        ),
    ]
)
note(
    "Operating boundary",
    "Use a local worker and an ordered event clock. The default model gives each database read 100 ms in one of 100 slots and each hit 5 ms. The replay drains the queue after arrivals stop. Prices, capacity and checkout decisions are simulated.",
)
end("Cache Lab walkthrough", "vanishing-cache.md")

page(
    "26   /   Reference experiment     •     Phase 3.12",
    "The Vanishing Cache",
    "At midnight 1,000 shoppers request the same shoe. Its saved price has just expired. The first 100 reads start and 900 wait. BR-2000 waits 900 ms for a 100 ms lookup.",
)
picture(
    "vanishing-cache.png",
    "At 2,100 ms striped cells mark active loads. The inspector shows 1,100 pending reads for one product.",
    199,
)
body(
    "Replay 14,900 arrivals. A makes 9,223 reads and serves 41.46% within 500 ms. B shares one refresh per key. It makes 196 reads and serves everyone on time. C also spreads expiry and warms 80 products. It makes 82 reads including warm-up. BR-2000 finishes in 5 ms."
)
table(
    ["Investigation", "Failure in A", "Expected result with Protected"],
    [
        (
            "The Vanishing Cache",
            "9,125 duplicate reads.",
            "Zero duplicates. Peak starts stay within 1,000 per second.",
        ),
        (
            "The Wrong Price",
            "A late read restores v17.",
            "Reject the old fill. Serve v18 and prevent wrong charges and overselling.",
        ),
        (
            "The Memory Puzzle",
            "65.87% fresh hits after the shift.",
            "With 1 MB, serve 86.47% from current copies after 3 seconds.",
        ),
        (
            "The Forgotten Update",
            "Server C misses the update.",
            "All local copies reach v18 by 2.5 seconds. No stale replies to later arrivals.",
        ),
        (
            "Black Friday",
            "A refresh fails during a slowdown.",
            "Retry safely. Serve 99.56% from fresh copies with no checkout errors.",
        ),
    ],
    [29, 29, 42],
    size=8.7,
)
note(
    "A faster mistake",
    "In The Wrong Price, sharing a refresh alone raises outdated replies from 2 to 42. A version check stops the older fill. Checkout still needs its own price and stock check.",
)
end("Cache model tests", "../tests/cache.test.mjs")

page(
    "27   /   Phase 3.13     •     Load balancing and service discovery",
    "Routing and consistent hashing",
    "A store adds a healthy server during a sale. Learners should explain why the database queue grows, identify a changed destination and choose a routing strategy that keeps work balanced.",
)
req(
    [
        (
            "RH-01",
            "Inspect a single product across the architecture, ring, movement grid and trace.",
            "At 4,600 ms, East and West disagree on 7,449 products in A. Choose SKU-1042. Show the original owner, current destination and database wait for a matching request.",
        ),
        (
            "RH-02",
            "Compare stable ownership with decisions made on each request.",
            "Support modulo, consistent and rendezvous hashing, round robin with or without weights, least connections and power of two. Omit ownership totals for dynamic policies.",
        ),
        (
            "RH-03",
            "Preview changes before starting the next experiment.",
            "Vary weights and 1 to 256 virtual positions per unit of weight. Move a marker by dragging or using its slider. Keep unaffected keys on their owners when a new ring member joins.",
        ),
        (
            "RH-04",
            "Separate real server health from the directory and two independent router views.",
            "Model startup, registration, heartbeats, push or polling, delivery delay and local checks. Reject obsolete updates. Compare a crash with a planned drain and allow one stale-route retry.",
        ),
        (
            "RH-05",
            "Explain how an even distribution of products can still overload one server.",
            "Direct 40% of the sale traffic to SKU-1042. Compare one copy with extra copies and a load-aware choice. Track each server queue and the shared database backlog.",
        ),
        (
            "RH-06",
            "Keep the baseline, compare two alternatives and reuse a Studio design.",
            "Run five guided investigations and an unscored sandbox. Save validated routing settings to a design. Export a JSON report with selected visits and offer a printable comparison.",
        ),
    ]
)
note(
    "Operating boundary",
    "The browser worker models 10,000 products, up to six servers and 12 scheduled events. Each 100 ms step respects server and database capacity. A 5 ms memory hit and a 100 ms database read are simulated. No external service receives traffic.",
)
end("Routing walkthrough", "great-reshuffle.md")

page(
    "28   /   Reference experiment     •     Phase 3.13",
    "The Great Reshuffle",
    "Replay 17,250 arrivals. Server D starts at 4 s and registers at 4.5 s. In A, East learns first. Shopper BR-6901 moves from C to D and needs 100 ms. With the ring, C answers in 5 ms.",
)
picture(
    "great-reshuffle.png",
    "Run B at 4,600 ms. The highlighted arc switches to D. The inner band preserves original ownership.",
    240,
)
table(
    ["Plan", "Keys moved", "Peak reads/s", "P95", "On time"],
    [
        ("A   Modulo", "7,449", "1,474", "2,000 ms", "67.79%"),
        ("B   One position", "1,524", "321", "205 ms", "100%"),
        ("C   Optimized", "2,471", "509", "100 ms", "100%"),
    ],
    [29, 18, 20, 17, 16],
    size=8.7,
)
body(
    "B leaves D with 39.04% fewer keys than an equal share. C uses 64 positions per server, faster discovery and gradual admission. It makes 2,441 database reads against B’s 1,473 but cuts the peak server queue from 230 to six."
)
note(
    "Acceptance",
    "Move under 35% of keys. Keep ownership within 20% of equal and demand at or below 1,000 reads per second. Serve at least 99% within 500 ms with no failures. Also test a ghost server, an uneven ring, a popular product and simultaneous failures.",
)
end("Routing model tests", "../tests/reshuffle.test.mjs")

page(
    "29   /   Phase 3.14     •     Database partitioning and migration",
    "Shard Lab",
    "A busy group can overload a database with plenty of free space. Learners should locate that group, move it safely and prove that a confirmed order is still visible.",
)
req(
    [
        (
            "SH-01",
            "Compare space, traffic and pending changes on a shared timeline.",
            "Show 100 groups on two to six shards. Drag or select to preview demand. Split or merge halves. Move several groups from one source.",
        ),
        (
            "SH-02",
            "Explore placement rules and the cost of asking every shard.",
            "Compare directory, range, hash, consistent hash and hybrid placement. Test a regional promotion. On customer reports, targeting the owner reduces requests per report from three to one.",
        ),
        (
            "SH-03",
            "Compare a direct switch, paused writes, live change capture and dual writes.",
            "Respect storage, bandwidth, batch size and queue pressure. Show the snapshot, replay lag, write pause, ownership switch and retirement. Verification must block missing or duplicate changes.",
        ),
        (
            "SH-04",
            "Find one confirmed order before and after a switch. Recover interrupted moves.",
            "Trace BR-1042 across both copies. Test worker restarts, outages, delayed or repeated changes and stale routing. Reconcile before rollback. Block rollback after cleanup.",
        ),
        (
            "SH-05",
            "Check the difference between a simulated cluster and a measured local table.",
            "Test three DuckDB lookup paths on 10k, 100k or 1M rows. Detect missing and stale versions. Replay to zero differences. Export timings separately.",
        ),
        (
            "SH-06",
            "Keep the original run, try two alternatives and reuse a Studio component.",
            "Provide five investigations, free play, a printable report and JSON export. Repeat the selected component’s arrivals. Support migration and change capture controls. Validate saved policies on import.",
        ),
    ]
)
note(
    "Operating boundary",
    "Model 30 seconds in 100 ms steps. Track base rows as ranges and moving groups’ changes individually. SQL runs separately in one disposable local database. Both labs are free.",
)
end("Shard Lab walkthrough", "overloaded-shard.md")

page(
    "30   /   Reference experiment     •     Phase 3.14",
    "The Overloaded Shard",
    "Shard A receives 1,200 requests per second and can serve 800. Group 42 holds 1% of the rows but accounts for 500 requests per second. Moving it to B balances demand at 700, 700 and 400.",
)
picture(
    "overloaded-shard.png",
    "At 2,400 ms, A confirms Asha’s order. The snapshot is 75% copied and predates that order.",
    227,
)
table(
    ["Plan", "Switch", "Pause", "Missing writes", "P95"],
    [
        ("A   Copy and switch", "2,900 ms", "0 ms", "183", "810 ms"),
        ("B   Pause writes", "3,100 ms", "2,200 ms", "0", "710 ms"),
        ("C   Live capture", "4,800 ms", "200 ms", "0", "1,510 ms"),
    ],
    [28, 18, 17, 20, 17],
    size=8.7,
)
body(
    "A switches without the later writes. B holds new writes during the copy. C records them and catches up before switching. C keeps writes available longer than B but leaves a larger queue. P95 covers completed replies across the full 30 seconds."
)
note(
    "Acceptance",
    "Move group 42 within eight seconds of the 1,000 ms start. Keep demand below 90% per shard, drain the queues and preserve every confirmed change. Serve at least 99% of arrivals in the final three seconds within 500 ms. B and C both pass.",
)
end("Migration model tests", "../tests/shard.test.mjs")

page(
    "31   /   Phase 3.15     •     Distributed consensus and leader election",
    "Consensus Lab",
    "A network split leaves two servers claiming authority. Learners should distinguish a leader’s claim from a committed decision and explain why picking one winner cannot recall a courier.",
)
req(
    [
        (
            "KG-01",
            "Inspect a cluster from above or through one voter’s last messages.",
            "Show three to nine voters, terms and timers. Display the last report from each peer in local view. Keep global counters clearly identified. Moving a server must preserve the result.",
        ),
        (
            "KG-02",
            "Investigate who voted and why.",
            "Require a majority of the fixed voter set. Grant at most one vote per term. Show replies when they arrive. With history checks enabled, reject a candidate whose log is behind.",
        ),
        (
            "KG-03",
            "Trace a proposed change from a local log to a majority commit.",
            "Show pending and committed positions. Advance through a majority acknowledgment in the current term. Step down on a newer term. Reconcile conflicting pending entries on recovery.",
        ),
        (
            "KG-04",
            "Prevent duplicate courier pickups outside the database.",
            "Compare local and committed dispatch. Preserve external actions after recovery. The courier service checks the newest token it has seen and recognizes repeated order IDs.",
        ),
        (
            "KG-05",
            "Change a failure and replay its consequences.",
            "Offer guided pauses, link edits, one-way blocks, outages, freezes, delay, loss and retries. Preserve prior dispatches when forking. Support keyboard scheduling and 20 actions.",
        ),
        (
            "KG-06",
            "Compare three branches and save a Studio policy.",
            "Provide five challenges, free play, JSON export and print. Replay arrivals to a database or shard cluster. Validate imported settings. Keep incident history temporary.",
        ),
    ]
)
note(
    "Model boundary",
    "A browser worker simulates 30 seconds. It sends complete log prefixes and uses repeatable timing variation. The model assumes fixed membership and durable logs through crashes. It measures no real network or storage service.",
)
end("Consensus Lab walkthrough", "two-kings.md")

page(
    "32   /   Reference experiment     •     Phase 3.15",
    "The Two Kings",
    "A split at 3,000 ms isolates A and B. C wins term 8 at 3,275 ms with votes from C, D and E. A remains in term 7. Both can contact the courier service.",
)
picture(
    "two-kings.png",
    "At 3,975 ms, A still claims leadership. Only C can reach a majority of the five voters.",
    240,
)
table(
    ["Challenge", "Original behavior", "Acceptance check"],
    [
        (
            "The Two Kings",
            "Meera and Kabir both leave.",
            "Wait for a majority. Dispatch Kabir once at 4,325 ms.",
        ),
        (
            "The Silent King",
            "Replacement takes 1,075 ms.",
            "Elect within 750 ms. The preset takes 275 ms.",
        ),
        (
            "The Endless Election",
            "Equal timers repeat a tie.",
            "Vary timeouts. Elect within one second.",
        ),
        (
            "The Forgotten History",
            "20 committed orders disappear.",
            "Reject B’s older history and lose no committed orders.",
        ),
        (
            "Black Friday",
            "Five dispatches for BR-1042.",
            "Block one stale command and two retries. Dispatch once.",
        ),
    ],
    [28, 29, 43],
    size=8.5,
)
note(
    "Acceptance",
    "All protected runs must converge with one courier, zero conflicting commits and no lost committed orders. The default split commits 2,470 of 2,500 background orders. The other 30 never commit and count against availability.",
)
end("Consensus model tests", "../tests/kings.test.mjs")

page(
    "33   /   Phase 3.16     •     Distributed locking and concurrency control",
    "Concurrency Lab",
    "Two fans can each hold a ticket even though the database shows one owner. Learners should locate the conflicting operations, protect a booking and explain why a repeated charge requires a separate check.",
)
req(
    [
        (
            "BK-01",
            "Follow a seat and both customers through checkout.",
            "Synchronize the arena, architecture, race timeline, holds and receipts. Count owners, tickets and charges separately. A pair receives two tickets for one payment.",
        ),
        (
            "BK-02",
            "Change the order of operations and find a failing schedule.",
            "Move reads, payments and writes with a pointer or keyboard. Keep dependencies intact. Search up to 40 timings on one seat and replay a failure. State the search limit.",
        ),
        (
            "BK-03",
            "Compare seven ways to handle concurrent access.",
            "Offer unprotected writes, local mutexes, atomic claims, row locks, version checks, timed locks and protected leases. Reject expired tokens at storage in the protected mode.",
        ),
        (
            "BK-04",
            "Diagnose a circular wait and recover without selling half a pair.",
            "Show who holds each seat, wait direction and time remaining. Allow ordered acquisition, rollback, timeouts and retries. Support up to 16 scheduled disruptions.",
        ),
        (
            "BK-05",
            "Verify the storage rule using real local queries.",
            "Run two DuckDB connections with either first writer. Verify conditional updates, version checks, unique tickets, conflicting writes and rollback. Label measured timings separately.",
        ),
        (
            "BK-06",
            "Compare three runs and reuse a policy in Studio.",
            "Keep prior events through a fork. Offer five challenges, free play, JSON and print. Sample database or shard arrivals. Save and validate policies independently of incident history.",
        ),
    ]
)
note(
    "Operating boundary",
    "A browser worker simulates five seconds for the pair or 30 seconds for the sale. Expirations precede writes on the same tick. The model captures payment and issues tickets together. It never contacts a payment provider.",
)
end("Concurrency Lab walkthrough", "double-booking.md")

page(
    "34   /   Reference experiment     •     Phase 3.16",
    "The Double Booking",
    "Asha and Dev read version 17 of H12 at 0 and 50 ms. Pause at 190 ms. Asha writes at 200 ms. Dev replaces her name at 250 ms. Both leave with a ticket.",
)
picture(
    "double-booking.png",
    "Rift Arena at 190 ms. The striped seat has two contenders and no owner. Select it to follow either buyer.",
    230,
)
table(
    ["Incident", "Original", "Acceptance check"],
    [
        (
            "The Double Booking",
            "Two tickets and two charges for H12.",
            "An atomic claim issues one ticket and captures one payment.",
        ),
        (
            "The Invisible Lock",
            "Three servers use independent locks.",
            "Keep one ticket with at least two servers. Reducing the fleet to one only hides the race.",
        ),
        (
            "The Expired Promise",
            "Token 41 expires at 300 ms. Asha returns at 450 ms.",
            "Dev writes with token 42 at 350 ms. Reject the late write and keep Dev’s ticket.",
        ),
        (
            "The Deadlock",
            "At 50 ms both buyers wait for each other.",
            "Acquire H11 before H12. Complete one pair, charge once and release both rows.",
        ),
        (
            "The Ticket War",
            "10,000 buyers. Timed locks issue 43 extra tickets. Atomic claims issue 41 extra.",
            "Sell at least 900 seats with zero excess tickets, duplicate charges, unfinished requests or abandoned holds.",
        ),
    ],
    [27, 30, 43],
    size=8.5,
)
note(
    "Reference sale",
    "The protected preset sells 961 seats with 961 tickets and 941 charges. It blocks 39 repeats and rejects 12 stale writes. The simulated P95 is 270 ms across successful checkouts. A group pays once.",
)
end("Booking model tests", "../tests/booking.test.mjs")

page(
    "35   /   Phase 3.17     •     Idempotency and exactly-once processing",
    "Idempotency Lab",
    "A checkout timeout can hide a successful payment. Learners should trace the original attempt, recover an uncertain outcome and prevent a repeated delivery from taking money twice.",
)
req(
    [
        (
            "ID-01",
            "Inspect a timeout from the customer and service perspectives.",
            "Synchronize checkout, wallet, architecture, attempt history, key registry and ledger. Count requests, deliveries, worker runs, provider calls, debits and receipts independently.",
        ),
        (
            "ID-02",
            "Distinguish a retry from a new purchase.",
            "Compare two attempts by request ID, order, payment key, amount and server. Let learners resend up to 1,000 attempts. Reject a changed amount under the protected policy.",
        ),
        (
            "ID-03",
            "Compare seven strategies and their limits.",
            "Offer unprotected requests, button suppression, local memory, shared cache, durable claims, provider keys and combined protection. Show key expiry and uncertain state.",
        ),
        (
            "ID-04",
            "Expose the gap between payment and confirmation.",
            "Schedule up to 24 actions. Support lost replies, crashes, repeated messages and webhooks. Preserve earlier debits on a fork. Check provider history before recovery.",
        ),
        (
            "ID-05",
            "Explain the difference between prevention and repair.",
            "Trace a bank debit back to its attempt. Reconcile the selected order. Refund each extra debit at most once. Keep historical duplicates visible after a refund.",
        ),
        (
            "ID-06",
            "Verify the design and retain evidence.",
            "Run two local DuckDB connections. Test unique claims, changed amounts and rollback. Compare A/B/C, print and export JSON. Save a policy on an API server or worker.",
        ),
    ]
)
note(
    "Operating boundary",
    "The simulation assumes reliable provider lookup by order and a durable application claim in protected mode. Exactly once refers to the resulting debit and receipt. Delivery can repeat. Only the local SQL checks measure real execution.",
)
end("Idempotency Lab walkthrough", "double-charge.md")

page(
    "36   /   Reference experiment     •     Phase 3.17",
    "The Double Charge",
    "The provider takes INR 2,499 at 250 ms. Its reply disappears at 300 ms. Checkout times out at 500 ms. The original policy retries at 700 ms and debits Asha again at 950 ms.",
)
picture(
    "double-charge.png",
    "At the decision point Asha has one bank debit and no receipt. The application cannot infer failure from silence.",
    214,
)
table(
    ["Investigation", "Original", "Acceptance check"],
    [
        (
            "The Double Charge",
            "Two debits for one ticket and one receipt.",
            "Recover the original payment at 600 ms in protected mode. Keep one receipt.",
        ),
        (
            "The Identical Twins",
            "Two servers accept simultaneous clicks.",
            "One claim wins. Only one call reaches the provider.",
        ),
        (
            "The Forgotten Payment",
            "A worker crashes before recording success.",
            "Check provider history. Recover the missing receipt without another debit.",
        ),
        (
            "The Ghost Retry",
            "The key expires before a replay at 45 seconds.",
            "Ignore the late retry. Allow a second genuine purchase of the same amount.",
        ),
        (
            "The Black Friday rush",
            "Both original and local policies create 4,007 extra debits.",
            "Complete at least 99% of 10,000 orders. Allow no duplicate debit, unmatched receipt or unresolved discrepancy.",
        ),
    ],
    [26, 30, 44],
    size=8.5,
)
note(
    "Protected sale",
    "12,415 API attempts and 10,770 deliveries lead to 10,000 debits and 10,000 receipts. Recovery confirms 1,071 uncertain payments. The simulated P95 is 600 ms from arrival to first receipt for completed orders.",
)
end("Payment model tests", "../tests/charge.test.mjs")

page(
    "37   /   Phase 3.18     •     Multi-region architecture and disaster recovery",
    "Global Resilience Lab",
    "A customer has a receipt. The nearest standby has no matching order. Learners must choose when to switch sites, protect the purchase and bring the original region back into service.",
)
req(
    [
        (
            "RG-01",
            "Investigate one failure from five views.",
            "Synchronize the world map, architecture, replication, order passport and recovery views. Pause at the decision point. Support keyboard selection, event stepping and replay.",
        ),
        (
            "RG-02",
            "Trace confirmed purchases across independent copies.",
            "Locate BR-1042 at each site. Show the age and size of a gap before promotion. Distinguish unreachable orders, permanent loss and records recoverable from a snapshot or peer.",
        ),
        (
            "RG-03",
            "Compare recovery time, data safety and capacity.",
            "Offer six architectures and seven routing policies. Vary zones, servers, bandwidth, delays, detection time and DNS caching. Compare recovery objectives and peak credits.",
        ),
        (
            "RG-04",
            "Recover without allowing two sites to sell the same seat.",
            "For a protected switch, require a connected majority and a complete copy. Fence the old writer. Copy missing batches before verified failback and shift traffic over ten seconds.",
        ),
        (
            "RG-05",
            "Experiment without rewriting history.",
            "Support up to 32 timed actions, live interventions and a surprise drill. A fork applies protection after the selected instant. Keep the baseline and all earlier confirmations intact.",
        ),
        (
            "RG-06",
            "Compare outcomes and reuse a plan.",
            "Export A/B/C inputs, events, downtime windows and results as JSON. Offer print. Save a validated policy on a Studio API, gateway, database or sharded database. Keep custom runs unscored.",
        ),
    ]
)
note(
    "Operating boundary",
    "The browser simulates 90 seconds in 100 ms steps. Active-active spreads traffic while one database accepts writes. Protected confirmation assumes an immediate remote acknowledgement from a current replica. Credits are fictional. No cloud account, map API or live payment is required.",
)
end("Regional recovery walkthrough", "continental-blackout.md")

page(
    "38   /   Reference experiment     •     Phase 3.18",
    "The Continental Blackout",
    "Singapore stops copying at 18 s. Asha buys H12 at 24 s. Mumbai goes offline at 25 s. At the pause, Singapore holds 195 of 277 confirmed purchases.",
)
picture(
    "continental-blackout.png",
    "At 30 s, 81 missing orders are recoverable. One remains in Mumbai.",
    242,
)
table(
    ["Incident", "Original design", "Protected acceptance check"],
    [
        (
            "Continental Blackout",
            "Checkout stops for 35 s.",
            "Resume in 8 s with every order. Fast takes 5.3 s but lacks 82 orders.",
        ),
        (
            "Missing Continent",
            "Singapore lacks H12.",
            "Copy BR-1042 before the switch. Retain every confirmed purchase.",
        ),
        (
            "Divided World",
            "Two sites sell H12.",
            "Fence the isolated writer. Record zero conflicts.",
        ),
        (
            "Dangerous Comeback",
            "Mumbai lacks 243 orders at switch.",
            "Catch up before moving writes to Mumbai. Keep checkout open.",
        ),
        (
            "Global Meltdown",
            "250 duplicate payments.",
            "25,000 purchases. Outages of 5.4 s and 3.1 s. All browsing served. Peak of 606 credits.",
        ),
    ],
    [27, 30, 43],
    size=8.5,
)
note(
    "Scoring",
    "Switch with no missing orders, duplicate charges or conflicts. Allow 15 s per outage and 650 credits. The sale requires two switches, at least 99% browsing success and all purchases confirmed.",
)
end("Regional model tests", "../tests/regions.test.mjs")

page(
    "39   /   Phase 3.19     •     Chaos engineering and resilience testing",
    "Chaos Lab",
    "Can learners predict how a service will fail, isolate the trigger and prove that their change works under the same load? Use the guided sale or a connected Studio design.",
)
req(
    [
        (
            "CH-01",
            "State a prediction and set safety limits.",
            "Compare a prediction with each result. Set success, latency, recovery and credit targets. A safety stop clears faults next second and prevents a passing result.",
        ),
        (
            "CH-02",
            "Design a repeatable fault schedule.",
            "Support 19 fault types and up to 24 timed faults. Drag to a compatible component. Move or resize tracks. Offer precise keyboard controls, local saves and validated JSON imports.",
        ),
        (
            "CH-03",
            "Trace impact from a symptom to its source.",
            "Link the architecture, customer examples, charts, event log and blast radius. Separate local errors from downstream effects and count retries independently of arrivals.",
        ),
        (
            "CH-04",
            "Test a repair with a fair comparison.",
            "Support 11 protections and up to 24 live changes. Preserve earlier history on a live repair. Remove selected faults with What If. Synchronize two runs on one clock.",
        ),
        (
            "CH-05",
            "Build evidence across five challenges.",
            "Keep the diagnosis hidden until submission or reveal. Require three consecutive seeds in survival mode. Modified fault schedules, imports and custom traffic use free play.",
        ),
        (
            "CH-06",
            "Explain the score and export results.",
            "Show all five score components, first error, service impact and fallback counts. Compare three runs. Support printable reports and JSON with inputs and event history.",
        ),
    ]
)
note(
    "Operating boundary",
    "Faults affect only the browser simulation. Use a worker, a 120-second horizon and at most 2,500 new arrivals per second. Customer IDs and a seed keep draws repeatable. A high score cannot override lost confirmations, duplicate payments, a safety stop or unverified recovery.",
)
end("Chaos Lab walkthrough", "perfect-storm.md")

page(
    "40   /   Reference experiment     •     Phase 3.19",
    "The Perfect Storm",
    "Seed 42 sends 100,000 customers through the sale. At 20 s, database demand jumps from 203 to 1,136 attempts per second. The next second adds 736 retries.",
)
picture(
    "perfect-storm.png",
    "At 42 seconds the cache is offline. The database receives 1,500 attempts and the API rejects excess work.",
    175,
)
table(
    ["Challenge", "Original evidence", "Acceptance check"],
    [
        (
            "The Perfect Storm",
            "29,346 completions. 13 confirmations lost.",
            "With protection, complete all requests including 73,436 fallbacks. P95 is 455 ms. Removing only the cache outage gives 65,487 completions.",
        ),
        (
            "Death by a Thousand Cuts",
            "P95 rises to 2,415 ms.",
            "Reduce P95 to 415 ms. Count 96 retries separately.",
        ),
        (
            "The Domino Experiment",
            "8,653 retries.",
            "Serve the same sale with no retries and no failed orders.",
        ),
        (
            "The Unknown Enemy",
            "15,653 failures.",
            "Reveal packet loss at the gateway only after diagnosis or reveal. Protected success exceeds 99%.",
        ),
        (
            "Black Friday",
            "100 duplicate payments on seed 42.",
            "Pass seeds 42, 43 and 44. Prevent duplicate payments and preserve confirmed orders in each replay.",
        ),
    ],
    [26, 27, 47],
    size=8.5,
)
note(
    "Guided release checks",
    "Require at least 99% success, P95 at most 500 ms, recovery within 15 s and at most 650 credits. Count fallback responses as served. Require three stable seconds through the end. Allocate 30 points for success, 25 for integrity, 20 for recovery, 15 for latency and 10 for cost.",
)
end("Chaos model tests", "../tests/chaos.test.mjs")

page(
    "41   /   Phase 3.20     •     System design interviews",
    "Interview Room",
    "Can a learner turn an ambiguous brief into a working design, test its limits and defend a trade-off? Keep conversation, design and evidence together in one local session.",
)
req(
    [
        (
            "IV-01",
            "Offer five cases and three ways to practise.",
            "Pause guided practice. Keep the 45-minute mock and 25-minute challenge running across reloads. Allow two hints and ten tests per challenge.",
        ),
        (
            "IV-02",
            "Clarify the problem and estimate size.",
            "Maya matches questions to ten topics. Count each once and freeze credit on reveal. Check eight estimates within 2%. Show formulas in practice and apply combined demand to server count.",
        ),
        (
            "IV-03",
            "Build and explain the request path.",
            "Edit and connect components. Route reads and writes separately. Report invalid wiring or missing storage. Offer contextual follow-ups and let learners record reasons, risks and alternatives by component.",
        ),
        (
            "IV-04",
            "Exercise contracts and constraints.",
            "Check six local routes. Let a learner hold, confirm, release and retry. Show both DuckDB connections, statements and outcomes for the competing writes. Mark older schema evidence after a change.",
        ),
        (
            "IV-05",
            "Test a claim under pressure.",
            "Show capacity, read latency, cost and recovery. Require six passes on the same design and targets. A weaker claim cannot relax the brief. Separate unresolved safety issues from the numerical score.",
        ),
        (
            "IV-06",
            "Review evidence and try again.",
            "Explain nine score categories totaling 100. Suggest related lessons. Persist history locally. Replay up to 150 steps. Copy a design and its claims into fresh practice. Support print and JSON export.",
        ),
    ]
)
note(
    "Assessment boundary",
    "Scoring uses local rules. Optional AI follow-ups never change the score. Ask a person to assess reasoning.",
)
end("Interview Room walkthrough", "million-fan-rush.md")

page(
    "42   /   Reference experiment     •     Phase 3.20",
    "The Million Fan Rush",
    "One million fans refresh every ten seconds. Model 100,000 reads and 5,000 writes per second for 20,000 seats. Allow five-minute holds and four tickets per customer.",
)
picture(
    "million-fan-rush.png",
    "Cache hits skip storage. Every write still reaches the database. Nodes show base rates.",
    154,
)
table(
    ["Check", "Experiment", "Acceptance evidence"],
    [
        (
            "Opening load",
            "Compare the three designs on the cover.",
            "10 servers and 2 partitions serve 9,523 reads/s. At 75 and 3, direct lookup serves 14,285. Caching serves all 100,000 reads and 5,000 writes.",
        ),
        (
            "Traffic spike",
            "Multiply reads by five. Enable elastic capacity.",
            "With 75 servers, 3 partitions, indexed lookups and a guarded standby, cost rises from 655 to 815 credits. Target read P95 is 300 ms.",
        ),
        (
            "Concurrent writes",
            "Asha and Dev both see H12 open.",
            "DuckDB records two claims without protection. A unique constraint leaves one. Expiry releases the unpaid seat after 300 seconds.",
        ),
        (
            "Lost reply",
            "Retry payment with the same key.",
            "Return the first receipt and count one effect. Reject a different key after confirmation.",
        ),
        (
            "Regional outage",
            "Singapore is eight seconds behind Mumbai.",
            "Early reopening risks 40,000 writes. Waiting for catch-up takes 12 seconds, within the 15-second target.",
        ),
        (
            "Budget cut",
            "Cut 1,000 credits to 600.",
            "With 60 servers and 3 partitions, cost falls to 580. Read P95 rises from 184 to 203 ms. Repeat all six tests.",
        ),
    ],
    [23, 30, 47],
    size=8.5,
)
note(
    "What the test covers",
    "Only SQL runs on a real database. Peak load is modeled. Discuss fairness, ticket limits and monthly uptime separately.",
)
end("Interview model tests", "../tests/interviews.test.mjs")

page(
    "43   /   Phase 3.21     •     On-device interview coaching",
    "Maya Intelligence",
    "Can a learner make a claim about a design and revise it after seeing evidence? Start with The Million Fan Rush. All five prediction checks must work without an AI download.",
)
req(
    [
        (
            "MY-01",
            "Choose local AI or standard Maya.",
            "Check WebGPU and show estimated storage, download size and memory needs. Download only after explicit enablement. Offer progress, cancel, retry, turn off and clear cache.",
        ),
        (
            "MY-02",
            "Ask a relevant follow-up.",
            "Use the current claim, diagram, settings and evidence. Accept one short, relevant question. Keep the standard prompt on an error, duplicate or unsuitable reply. Discard late responses.",
        ),
        (
            "MY-03",
            "Match the interview format.",
            "Offer plain language in guided practice. Hold explanations until review in timed modes. Count Maya checks and Verify together against the ten challenge runs.",
        ),
        (
            "MY-04",
            "Predict and test without editing the design.",
            "Preview a specific experiment and require a yes or no prediction. Run only on request. Separate measured SQL from modeled results. Mark prior evidence when the design changes.",
        ),
        (
            "MY-05",
            "Carry context into the defense.",
            "Show recent statements, decisions and checks. Ask three defense questions. Keep predictions and coaching separate from the engineering grade. Export the review as JSON.",
        ),
        (
            "MY-06",
            "Keep learning history and speech optional.",
            "Ask before using past reviews for averages. Allow export, reset and removal. Offer local English speech when supported. Require a click for dictation and a separate send action.",
        ),
    ]
)
note(
    "Model boundary",
    "Run Qwen 2.5 0.5B in a WebLLM worker. A generated question can be wrong. Only application code runs tests, reports figures and calculates points. Keep typing available on every device.",
)
end("Maya Intelligence walkthrough", "maya-intelligence.md")

page(
    "44   /   Reference experiment     •     Phase 3.21",
    "Predict before testing",
    "Predict one active claim for H12. Run SQL, explain why the prediction failed and repeat with a unique constraint. Keep the first result in memory.",
)
picture(
    "maya-intelligence.png",
    "Select a prediction to enable the experiment. The database settings on the left determine the outcome.",
    184,
)
table(
    ["Experiment", "Candidate action", "Acceptance evidence"],
    [
        (
            "Seat ownership",
            "Let Asha and Dev both read an open seat.",
            "DuckDB shows two claims before protection and one with a unique key. Release unpaid holds after five simulated minutes.",
        ),
        (
            "Duplicate payment",
            "Repeat the same confirmation key.",
            "Count two effects before protection and one after enabling reuse of the original result.",
        ),
        (
            "Cache hit rate",
            "Use 75 API servers, three partitions and 90% hits. Preview 70%.",
            "The copy serves 82,857 reads and 2,142 writes per second. The original hit rate stays at 90%.",
        ),
        (
            "Double reads",
            "Double the opening read peak only.",
            "Offer 200,000 reads and 5,000 writes per second at default targets. A prediction cannot certify a Verify round.",
        ),
        (
            "Regional recovery",
            "Start a standby eight seconds behind.",
            "Early promotion risks 40,000 writes. Verified promotion takes 12 seconds with zero modeled exposure.",
        ),
    ],
    [24, 31, 45],
    size=8.5,
)
note(
    "Release checks",
    "Open a fresh session with no AI network requests. Confirm standard coaching still works without WebGPU. Separately opt in, inspect a generated question and clear the cache. Check dark and light themes, keyboard access, saved evidence and narrow screens.",
)
end("Maya acceptance tests", "../tests/maya.test.mjs")

page(
    "45   /   Phase 3.22     •     Architecture review and optimization",
    "Architecture Review",
    "Help a learner trace a costly failure to one service, move capacity to that service and justify the change with repeatable checks.",
)
req(
    [
        (
            "AR-01",
            "Start the guided challenge or review a copy of an existing design.",
            "Copy a Studio graph or finished Million Fan Rush design. Allow repairs before testing.",
        ),
        (
            "AR-02",
            "Select a service or a finding and inspect the evidence.",
            "Overlay usage, traffic, time, cost or risk. Preview cache changes without rescoring.",
        ),
        (
            "AR-03",
            "Understand Maya’s advice and its limits.",
            "Distinguish detected and reproduced risks from advice. Optional local AI only asks questions.",
        ),
        (
            "AR-04",
            "Search under a budget or a different objective.",
            "Run a cancellable worker. Offer 80, 854 or 5,152 combinations before locks. Preview supported text requests. Label custom targets and any over-budget option.",
        ),
        (
            "AR-05",
            "Preview a proposal and reject a change independently.",
            "Show up to three alternatives, the cost and latency curve and a field comparison. Rerun checks on edits. Save a fork without changing the source.",
        ),
        (
            "AR-06",
            "Compare ten checks and run the seat test locally.",
            "Show original and copy together. Sample 40 loads. Hide stale SQL when the schema changes. Export SVG, JSON and a printable report. Validate imports.",
        ),
    ]
)
head("Scoring and acceptance")
body(
    "Performance earns 20 points, scaling 15, reliability 20, data correctness 20, cost 15 and simplicity 5. Service count approximates simplicity. Show observability as untested and leave its five points out of the denominator."
)
note(
    "Decision rule",
    "Require all ten checks at the original targets. Report local SQL separately. A passing simulation cannot guarantee production capacity.",
)
end("Architecture Review walkthrough", "600-credit-challenge.md")

page(
    "46   /   Reference experiment     •     Phase 3.22",
    "The 600-Credit Challenge",
    "One million fans browse 20,000 seats. Offer 100,000 reads and 5,000 write attempts per second. Allow 300 ms for read P95 and 15 seconds for recovery.",
)
picture(
    "600-credit-challenge.png",
    "At 85% hits, 20,000 requests reach storage each second. Three partitions can serve 15,000.",
    187,
)
table(
    ["Design", "API / DB", "Steady", "Burst total", "P95", "Reserve", "Passes"],
    [
        ("Original", "75 / 3", "655", "815", "184 ms", "0%", "7 / 10"),
        ("Economy", "53 / 4", "580", "716", "186 ms", "0.9%", "10 / 10"),
        ("Balanced", "57 / 4", "600", "742", "175 ms", "7.9%", "10 / 10"),
        ("Above budget", "80 / 5", "750", "943", "133 ms", "34.4%", "9 / 10"),
    ],
    [21, 13, 12, 16, 12, 13, 13],
    size=8.5,
)
head("What to verify")
body(
    "Check half load, opening peak, cache pressure, fivefold reads, storage outage, seat H12, payment retry, regional recovery, steady cost and combined stress. Reject writes while all storage is offline. Track dropped work separately from latency."
)
body(
    "At 90% hits, measure spare capacity at the busiest metered component. Of 854 candidates, 240 meet the technical checks and five also fit the budget. Removing 18 API copies saves 90 credits. Spend 35 on a fourth partition."
)
note(
    "What the budget buys",
    "The burst total includes five minutes of fivefold API and storage capacity. Only steady cost counts toward 600. At 85% hits, the balanced design uses all storage capacity.",
)
end("Architecture Review acceptance tests", "../tests/review.test.mjs")

page(
    "47   /   Phase 3.23     •     AI-assisted architecture generation",
    "Benchrift Architect",
    "Turn a ticket booking brief into a working diagram. Let learners question the generation process and test each decision against a fixed workload.",
)
req(
    [
        (
            "AC-01",
            "Start guided, describe a ticket sale or build manually.",
            "Ask for missing traffic and budget inputs. Distinguish assumptions from confirmed and calculated values. Flag conflicts and unsupported domains.",
        ),
        (
            "AC-02",
            "Confirm a read path before building.",
            "Offer cached or direct reads. Standard planning works locally. Opt-in AI can suggest a path. Test both choices and ignore invalid model output.",
        ),
        (
            "AC-03",
            "Watch the design evolve and inspect a service.",
            "Generate five checkpoints. Pause, replay or jump ahead. Show why each component exists, when it appeared and what removal does.",
        ),
        (
            "AC-04",
            "Edit the diagram or request a change in words.",
            "Preview before applying. Reject individual changes. Block incomplete paths. Fork changed targets and preserve earlier versions.",
        ),
        (
            "AC-05",
            "Challenge Maya with the same workload.",
            "Compare versions. Test a colder cache, budget cut, double reads and a regional failure. Run the local H12 experiment per version.",
        ),
        (
            "AC-06",
            "Defend the result and take the evidence home.",
            "Unlock seven prompts after ten passing checks. Save a decision journal. Export Markdown, JSON and print. Send copies to Review and Studio.",
        ),
    ]
)
head("Learning score")
body(
    "Allow 15 points each for requirements, sizing, correctness and failure handling, 20 for design choices and 10 each for cost and defense. Credit recorded answers for coverage. A person assesses their quality."
)
note(
    "Scope and privacy",
    "Keep the learning score separate from design health. Store projects, answers and prompts locally. A Studio copy contains the graph. Review also receives fleet settings and targets. No hosted execution is required.",
)
end("Architect walkthrough", "blank-canvas.md")

page(
    "48   /   Reference experiment     •     Phase 3.23",
    "The Blank Canvas Challenge",
    "One million fans arrive in ten seconds. Confirm 100,000 reads and 5,000 write attempts per second. Protect one contested seat and keep steady cost within 600 credits.",
)
picture(
    "blank-canvas.png",
    "Maya explains the recovery step. Inspect a service in the center and check the steady budget at right.",
    195,
)
table(
    ["Version", "Design change", "Credits", "Checks"],
    [
        ("V1", "One server and one database partition", "40", "1 / 10"),
        ("V2", "Pool of 75 API servers", "410", "1 / 10"),
        ("V3", "90% cache hits and three partitions", "525", "4 / 10"),
        ("V4", "Unique seat claims and payment reuse", "525", "6 / 10"),
        ("V5", "Verified standby and elastic scaling", "655", "7 / 10"),
        ("Repair", "57 copies and four partitions", "600", "10 / 10"),
    ],
    [14, 54, 15, 17],
    size=8.6,
)
head("Reproduce the decision")
body(
    "With 85% cache hits, storage receives 20,000 operations each second. V5 drops 5,000. Reject the fourth partition to see two checks fail. Restore it and verify the design. A burst costs 742 credits in total."
)
note(
    "Acceptance boundary",
    "Verify one active H12 claim in DuckDB. Save a branch, reopen it, and confirm the original stays intact. Change the budget to 480 in practice. This must not count as a guided win.",
)
end("Architect acceptance tests", "../tests/architect.test.mjs")

page(
    "49   /   Phase 3.24     •     Multi-domain architecture generation",
    "Architecture Playground",
    "Help a first-time designer choose a product, build two approaches from the same brief and explain how a failure changes the customer experience.",
)
req(
    [
        (
            "UL-01",
            "Choose a domain by description, difficulty or saved work.",
            "Open and compare eight labs including Ride Hailing and Social Media. Clarify ambiguous input.",
        ),
        (
            "UL-02",
            "Turn a link brief into a contract I can correct.",
            "Label extracted, edited and suggested fields. Reject conflicting values and peaks below daily averages. Keep custom targets separate from the guided workload.",
        ),
        (
            "UL-03",
            "Generate a cache design and a replica design for the same traffic.",
            "Show capacity, cost and five simulated checks. Keep standard generation local. Optional Maya may propose a route. Apply only the learner’s choice.",
        ),
        (
            "UL-04",
            "Follow a short code through a replay and see the result in a browser preview.",
            "Inspect nodes by keyboard or pointer. Play, pause, seek and vary traffic. Show failures and stale redirects. Never contact a destination. Store at most 100 sample URLs per project.",
        ),
        (
            "UL-05",
            "Predict each failure and prove that a repair works.",
            "Verify fixed loads independently of practice settings. Require a two-connection DuckDB result for duplicate prevention. Recheck the full design and SQL evidence before defense.",
        ),
        (
            "UL-06",
            "Compare both designs and explain the extra cost.",
            "Match time, growth and faults. Prefer a pass, then lower cost, then lower P95. Keep 50 design snapshots. Reopen local work and export decisions in Markdown or a full JSON report.",
        ),
    ]
)
note(
    "Evidence and privacy",
    "The browser models traffic using counts. Only the small collision exercise runs SQL. JSON includes sample URLs and notes. Use synthetic data. A human evaluates the reasoning behind a defense.",
)
end("Architecture Playground walkthrough", "billion-link.md")

page(
    "50   /   Reference experiment     •     Phase 3.24",
    "The One-Billion-Link Challenge",
    "Add 1 million links and serve 100 million visits daily. Peak demand is 50,000 redirects and 500 creates per second. Keep P95 below 100 ms within 400 credits.",
)
picture(
    "billion-link.png",
    "At 90% cache hits, 45,000 visits skip storage. The store handles 5,000 misses and 500 new links each second.",
    217,
)
table(
    ["Mission", "Test condition", "Expected result"],
    [
        (
            "First link",
            "Reserve room for one more day of links.",
            "Five Base62 positions fail. Six fit. Create and preview a 302 redirect.",
        ),
        (
            "Viral link",
            "One destination gets 80% of visits.",
            "A single store drops 40,500 operations/s. A 90% hit rate cuts drops to zero.",
        ),
        (
            "Expired campaign",
            "Cache for 30 seconds. End the sale at 8 s.",
            "A stale 302 becomes 410 when every hit checks the campaign deadline.",
        ),
        (
            "Duplicate code",
            "Both writers find abc123 available.",
            "A unique constraint blocks the second claim. Retry with abc124. Verify two distinct codes.",
        ),
        (
            "Global launch",
            "Take the primary region offline at peak.",
            "Standby protects writes. With edge routing, P95 is 66 ms for cache and 79 ms for replicas.",
        ),
    ],
    [23, 32, 45],
    size=8.6,
)
note(
    "Battle acceptance test",
    "At second 10 of Global launch, cache wins on cost, 305 versus 397 credits. Add a cache outage. The cheaper design drops 40,500 operations per second. Five extra readers keep the replica design within target.",
)
end("Short link acceptance tests", "../tests/links.test.mjs")

page(
    "51   /   Phase 3.25     •     E-commerce architecture",
    "NovaCart",
    "Help a developer explain a failed purchase from three perspectives. Follow a shopper, find the fault in the architecture and measure the effect on sales.",
)
req(
    [
        (
            "NC-01",
            "Start a guided sale or describe a custom workload.",
            "Parse traffic, units, latency and budget. Label suggestions and edits. Offer Budget, Performance and Resilient. Reject failing AI suggestions. Only the user applies a plan.",
        ),
        (
            "NC-02",
            "Change service capacity, see the request path and test a fault.",
            "Inspect 12 services by pointer or keyboard. Replay 180 seconds. Pause, seek, change speed, inject faults and vary traffic. Recompute from the start after each edit.",
        ),
        (
            "NC-03",
            "Predict a failure and test each of five repairs.",
            "Use fixed traffic for verification. Race two DuckDB connections on the last unit. Require the guarded result and four prior snapshots before final sign-off.",
        ),
        (
            "NC-04",
            "Experience a checkout and inspect the receipt in Customer X-Ray.",
            "Offer two finishes from one stock pool. Support retries, reconciliation, cancellation and refunds. Reuse the original payment policy on retry. Trace every step to its service.",
        ),
        (
            "NC-05",
            "Compare financial impact across equivalent sales.",
            "Separate failed invitations, conflicting claims, extra charges and jobs awaiting delivery. Compare three plans on the same clock and faults. Reject over-budget or unsafe winners.",
        ),
        (
            "NC-06",
            "Restore a design, defend decisions and keep evidence.",
            "Save locally. Keep 50 versions and 30 sample receipts. Export notes in Markdown and a complete JSON report. Gate defense on current checks. Keep local AI optional.",
        ),
    ]
)
note(
    "Scope and trust",
    "The browser simulates a single product and grouped traffic. Sample receipts stay separate from crowd totals. No payment processor or customer details are required. Only the small stock race executes SQL.",
)
end("NovaCart walkthrough", "black-friday.md")

page(
    "52   /   Reference experiment     •     Phase 3.25",
    "The Black Friday Meltdown",
    "Five million visitors compete for 10,000 phones. Peak demand is 150,000 reads and 20,000 checkout attempts per second. Keep page P95 below 200 ms and checkout P95 below two seconds.",
)
picture(
    "black-friday.png",
    "At 01:35 the standby handles orders. The waiting room admits 67 shoppers from 20,000 attempts this second.",
    253,
)
table(
    ["Plan", "Credits", "Orders", "Peak P95*", "Outcome"],
    [
        (
            "Budget",
            "783",
            "7,019",
            "6,850 ms",
            "85 duplicate charges and 45 uncertain payments",
        ),
        ("Performance", "861", "7,184", "4,850 ms", "266 lost delivery jobs"),
        ("Resilient", "1,114", "10,000", "980 ms", "Every order delivered to workers"),
    ],
    [21, 13, 13, 17, 36],
    size=8.6,
)
body(
    "* Worst modeled checkout P95. Run Battle at 100% with scheduled incidents. Cache loss starts at 45 seconds. Bank replies go missing at 60 s. Stock claims collide at 75 s. The writer fails at 90 s and delivery stalls at 105 s."
)
note(
    "Release criteria",
    "Offer one invitation per unit over 150 seconds. Require at least 95% success, no overselling, duplicate charges, unresolved payments or lost jobs. Drain all jobs by 180 seconds within 1,500 credits. At INR 29,999 per phone the reference winner earns INR 299,990,000.",
)
end("NovaCart acceptance tests", "../tests/store.test.mjs")

page(
    "53   /   Phase 3.26     •     Real-time messaging architecture",
    "Orbit",
    "A sender sees a check mark while the recipient is offline. Help the learner discover what the service promised, prove that it can keep that promise and quantify the cost at midnight.",
)
req(
    [
        (
            "OR-01",
            "Start a guided storm or specify a messaging workload.",
            "Validate connections, users, rates, group size, delay and budget. Test three plans. Verify optional AI suggestions and let the learner apply a plan.",
        ),
        (
            "OR-02",
            "Follow one message through a restart and a retry.",
            "Disconnect Aarav, send from Riya and restart the gateway. Show storage, acknowledgment, delivery and read times. Sync the laptop from its own position.",
        ),
        (
            "OR-03",
            "Prove that retries preserve one ordered history.",
            "Run DuckDB locally. Retry one ID and fetch 43 and 44 after 42 in one room. Reorder packets, drop 2 and recover it. Show Happy New Year! once.",
        ),
        (
            "OR-04",
            "Explain how group size affects private messages.",
            "Compare write, read and hybrid fan-out. Exclude the sender. Show 499,500 copies for 500 posts to groups of 1,000. Test a dedicated private lane.",
        ),
        (
            "OR-05",
            "Make a prediction, trigger a fault and measure recovery.",
            "Inspect the map by keyboard. Seek across 240 seconds. Separate rejected sends from lost messages. Require SQL, packet evidence and all five mission checks.",
        ),
        (
            "OR-06",
            "Compare costs and defend a design with evidence.",
            "Offer six workloads and a 1,600-credit search. Keep up to 50 versions. Restore progress. Export notes and results in Markdown and JSON without chat history.",
        ),
    ]
)
note(
    "Scope and privacy",
    "Traffic, sockets and device delays are simulated. A companion tab can exchange sample messages in the same browser. SQL uses fixed rows. The guided lab needs no account, hosted chat service or AI download.",
)
end("Orbit walkthrough", "midnight-storm.md")

page(
    "54   /   Reference experiment     •     Phase 3.26",
    "The Midnight Message Storm",
    "Five million devices connect. At one million messages per second, restart gateways, slow the broker, fail storage and drop acknowledgments.",
)
picture(
    "midnight-storm.png",
    "At 00:00:30 the first 125,000 devices reconnect. The remaining 1,125,000 return over the next nine seconds.",
    272,
)
table(
    ["Plan", "Credits", "Blocked attempts", "Peak P95*", "Recovery", "Checks"],
    [
        ("Lean", "885", "49,125,000", "490,754 ms", "39 s", "2 / 5"),
        ("Throughput", "1,340", "49,125,000", "1,209 ms", "39 s", "4 / 5"),
        ("Resilient", "1,759", "4,875,000", "151 ms", "10 s", "5 / 5"),
        ("Tighter budget", "1,523", "4,875,000", "199 ms", "10 s", "5 / 5"),
    ],
    [21, 12, 22, 18, 15, 12],
    size=8.6,
)
body(
    "* Worst modeled online P95. Of 112,550,000 attempts, Resilient accepts 107,675,000. The rest never enter the system. The cheaper variant uses 50 gateways, six broker partitions, ten workers and read fan-out."
)
note(
    "Release criteria",
    "Stay within 2,000 credits. Reconnect within 30 seconds and keep online P95 and private delay below 300 ms. Drain queues and preserve every acknowledged message in order without duplicates. Report blocked attempts even when all five checks pass.",
)
end("Orbit acceptance tests", "../tests/orbit.test.mjs")

page(
    "55   /   Phase 3.27     •     Video streaming architecture",
    "Pulse",
    "Help learners keep a live football final playing through a regional outage. Follow a video segment from capture to playback, then explain why a friend can see the score first.",
)
req(
    [
        (
            "PL-01",
            "Start a guided final or specify broadcast limits.",
            "Validate viewers, resolution, delay and credits. Test Economy, Low Latency and Resilient. Verify optional on-device suggestions before recommending them.",
        ),
        (
            "PL-02",
            "Compare playback strategies on the same link.",
            "Pause and seek an original match. Compare fixed, throughput, buffer and hybrid choices. Track each viewer’s clock, quality, waiting and stalls separately.",
        ),
        (
            "PL-03",
            "Find a fault from a viewer’s perspective.",
            "Inspect nine pipeline stages and six locations by keyboard. Reroute Mumbai. Trace capture, publication, download and first frame. Retry or delay one file.",
        ),
        (
            "PL-04",
            "Show when a reaction spoils the winning goal.",
            "Pause two viewers by eight and twenty seconds. Deliver a temporary Orbit reaction before the goal. Allow screen alignment. Exclude chat from exports.",
        ),
        (
            "PL-05",
            "Measure interruptions and verify five predictions.",
            "Run DuckDB on 1,800 samples. Require evidence for the current design and four earlier records. Recheck the original final without practice overrides.",
        ),
        (
            "PL-06",
            "Defend a budget decision with evidence.",
            "Compare two players across six workloads. Search 16 variants. Restore up to 50 edits. Save answers locally and export Markdown and JSON reports.",
        ),
    ]
)
note(
    "Scope and measurement",
    "A browser animation illustrates quality changes. Six weighted regions represent viewers. Traffic, outages and credits are simulated. The lab requires no video hosting, paid service, account or AI download.",
)
end("Pulse walkthrough", "final-whistle.md")

page(
    "56   /   Reference experiment     •     Phase 3.27",
    "The Final Whistle",
    "Start with five million viewers at 87:00 and peak at twelve million. Fail Mumbai at 89:20, slow the encoders and score the winning goal at 90:30.",
)
picture(
    "final-whistle.png",
    "Riya sees the winning shot in London. The stadium clock is about 4.5 seconds ahead of her screen.",
    273,
)
table(
    ["Plan", "Credits", "Start P95", "Live P95", "Stalled", "Reroute", "Checks"],
    [
        ("Economy", "848", "5.75 s", "16.50 s", "0.89%", "10 s", "0 / 5"),
        ("Low Latency", "2,135", "0.75 s", "4.06 s", "1.09%", "5 s", "4 / 5"),
        ("Resilient", "2,579", "1.25 s", "4.49 s", "0%", "1 s", "5 / 5"),
        ("Tested variant", "1,900", "1.25 s", "5.44 s", "0.37%", "5 s", "5 / 5"),
    ],
    [20, 11, 14, 14, 13, 14, 14],
    size=8.5,
)
body(
    "Stalled time uses all viewer-seconds. Economy also leaves viewers waiting to start. The variant saves 679 credits with six workers, 13 Tb/s per edge, capacity routing and no shield."
)
note(
    "Release criteria",
    "Start all regions within 2 s. Require live P95 at most 6 s, stalls below 1%, at least 95% edge hits and adequate origin capacity. Restore routing within 15 s. Reach 99% within 8 s of the goal and keep the three friends within 2 s. Stay within 3,000 credits.",
)
end("Pulse acceptance tests", "../tests/pulse.test.mjs")

page(
    "57   /   Phase 3.28     •     Food delivery architecture",
    "Dash",
    "A rider is one block away but the road is congested. Help learners explain why another rider wins, then test whether that policy scales across an evening in Bengaluru.",
)
req(
    [
        (
            "DS-01",
            "Start a shift or specify delivery requirements.",
            "Validate orders, riders, restaurants, deadline and credits. Simulate three plans. Verify optional AI choices. Let the learner apply a design.",
        ),
        (
            "DS-02",
            "Find a nearby rider and the fastest path.",
            "Compare four spatial searches at 117 intersections. Match the full scan. Step through BFS, Dijkstra and A*. Respect closures and one-way streets.",
        ),
        (
            "DS-03",
            "Explain an assignment and protect delivery promises.",
            "Compare five strategies. Rank riders by travel, prep and workload. Evaluate up to six sequences for three stops. Reject detours and stale meals.",
        ),
        (
            "DS-04",
            "Track a sample order across three views.",
            "Collect, disconnect and reconnect. Inspect location age and service events. Exercise Orbit chat, guarded claims, NovaCart retries and refunds.",
        ),
        (
            "DS-05",
            "Reconcile the shift under failures.",
            "Inject faults and inspect 15 services. Verify five missions on the original rush. Run real DuckDB queries for proximity, competing claims and six zones.",
        ),
        (
            "DS-06",
            "Defend cost, service and fairness decisions.",
            "Compare two cities across eight workloads. Search 16 variants. Retain 50 edits. Export decisions in Markdown and JSON without temporary messages.",
        ),
    ]
)
note(
    "Scope and privacy",
    "The illustrated street graph and sample order are local experiments. The population model groups requests by minute and zone. Prices and incidents are fictional. No GPS permission, paid map or hosted delivery service is needed.",
)
end("Dash walkthrough", "dinner-rush.md")

page(
    "58   /   Reference experiment     •     Phase 3.28",
    "The Dinner Rush",
    "Route 50,000 requests in three hours with 8,000 riders and 500 kitchens. Peak demand is 800 orders per minute. Allow another hour for completion.",
)
picture(
    "dinner-rush.png",
    "At 19:31 rain and a rider shortage affect the city. The amber route follows a sample trip from Ember Pizza.",
    265,
)
table(
    ["Plan", "Credits", "Delivered", "Cancelled", "Rejected", "On time*", "Checks"],
    [
        ("Economy", "1,306", "32,961", "16,689", "350", "0%", "2 / 5"),
        ("Speed First", "3,896", "43,502", "6,498", "0", "87.00%", "3 / 5"),
        ("Balanced", "3,287", "49,730", "270", "0", "99.46%", "5 / 5"),
        ("Tested variant", "2,641", "49,530", "270", "200", "99.06%", "5 / 5"),
    ],
    [19, 11, 15, 15, 13, 14, 13],
    size=8.5,
)
body(
    "* Deliveries within 35 minutes divided by all 50,000 requests. Speed First meets every completed deadline but cancels 6,498 orders. The cheaper variant saves 646 credits versus Balanced and rejects 200 additional requests."
)
note(
    "Release criteria",
    "Stay within 4,000 credits. Serve at least 95% on time and cancel below 5%. Require positive contribution, base pay of at least INR 60, fees at most INR 60 and utilization at most 100%. No open orders, duplicate claims, repeat charges or unresolved refunds.",
)
end("Dash acceptance tests", "../tests/dash.test.mjs")

page(
    "59   /   Phase 3.29     •     Ride-hailing architecture",
    "Drift",
    "Give a learner control of a simulated marketplace. Can they explain how a lower pickup time, a higher price or a change in driver supply affects who gets home?",
)
req(
    [
        (
            "DR-01",
            "Start with a brief or the guided shift.",
            "Validate requests, drivers and budget. Compare three plans. Verify any on-device suggestion locally and keep manual choice available.",
        ),
        (
            "DR-02",
            "Match drivers and protect shared rides.",
            "Show five strategies. Minimize total travel on a two-car example. Check six or 90 legal pickup sequences for delay, detour and savings.",
        ),
        (
            "DR-03",
            "Stabilize fares and coverage.",
            "Compare five price rules. Forecast 15 minutes ahead. Move spare drivers with an eight-minute delay. Keep a local reserve and simulate overtime.",
        ),
        (
            "DR-04",
            "Trace an exclusive ride from offer to payout.",
            "Synchronize passenger, driver and trace. Expire an offer, reject a bad PIN, lose GPS, send an Orbit message and retry a NovaCart payment once.",
        ),
        (
            "DR-05",
            "Diagnose failure and verify evidence.",
            "Inspect 16 services. Combine faults in free play. Run local DuckDB queries for matching, competing claims and coverage. Invalidate stale coverage.",
        ),
        (
            "DR-06",
            "Defend cost and service trade-offs.",
            "Verify five missions without practice faults. Compare six loads. Search 36 worker configurations. Save 50 revisions and export notes and results without chat.",
        ),
    ]
)
note(
    "Scope and privacy",
    "Fictional roads and fares. The street exercises and sample ride run separately from the minute-by-district model. Map icons illustrate activity. No GPS permission, real payment, hosted endpoint or model download is required.",
)
end("Drift walkthrough", "surge-hour.md")

page(
    "60   /   Reference experiment     •     Phase 3.29",
    "The Surge Hour",
    "Model 100,000 requests across six districts with 15,000 drivers. Accept requests from 18:00 to 21:29. Return every car by 22:00. Count all lost requests, including those priced out.",
)
picture(
    "surge-hour.png",
    "Balanced at 19:07. Stadium fares are 1.25 times the base fare. The mint line follows a sample trip.",
    265,
)
table(
    ["Plan", "Credits", "Served", "Lost", "Peak fare", "Worst zone", "Checks"],
    [
        ("Economy", "1,825", "71,299", "28,701", "1.00x", "51.81%", "1 / 5"),
        ("Speed First", "4,260", "94,934", "5,066", "4.00x", "83.15%", "2 / 5"),
        ("Balanced", "3,890", "97,709", "2,291", "1.48x", "90.15%", "5 / 5"),
        ("Tested variant", "2,910", "97,390", "2,610", "1.47x", "90.02%", "5 / 5"),
    ],
    [19, 11, 13, 12, 14, 18, 13],
    size=8.5,
)
body(
    "Balanced averages 2.46 minutes to pickup. Its 95th percentile is four minutes. The variant saves 980 credits but loses 319 more rides and has 25 minutes of delayed location data."
)
note(
    "Release criteria",
    "Complete at least 95% overall and 85% per district. Lose at most 5%. Require mean pickup within 6 minutes and P95 within 12. Cap fares at 2.5 times base. Stay within 5,000 credits. Allow no double bookings or duplicate charges.",
)
end("Drift acceptance tests", "../tests/drift.test.mjs")

page(
    "61   /   Phase 3.30     •     Social media architecture",
    "Ripple",
    "Follow one stadium photo through six communities. Can a learner serve millions of readers without losing reactions, hiding smaller creators or leaking a private post?",
)
req(
    [
        (
            "RP-01",
            "Start a guided replay or describe a custom social network.",
            "Validate five inputs. Compare three designs on the same hour. Test Maya’s suggestion locally and keep all manual controls available.",
        ),
        (
            "RP-02",
            "Trace the celebrity repost and explain how the feed fills up.",
            "Seek through an hour in five-second steps. Compare push, pull and hybrid writes. Change the follower cutoff and inspect delays, freshness and queued work.",
        ),
        (
            "RP-03",
            "Try the feed from different accounts and explain who gets seen.",
            "Post, reply, follow, share and block. Compare five ranking rules. Check the first five slots for four creators, three topics and two posts from accounts below 10,000 followers.",
        ),
        (
            "RP-04",
            "Count each like once and recover after a delivery failure.",
            "Compare four counters. Replay a retry, keep durable events and reject duplicates. Reconcile lost and pending likes. Enforce the selected counter lag limit.",
        ),
        (
            "RP-05",
            "Stop access immediately when a post becomes private or is deleted.",
            "Probe six locations. Distinguish denied access from physical cleanup. Check current permissions even when an old feed still holds a post ID.",
        ),
        (
            "RP-06",
            "Prove a design works and defend the cost.",
            "Require a prediction per mission and four verified DuckDB exercises. Compare eight workloads. Isolate practice faults. Retest cheaper variants and export the journal.",
        ),
    ]
)
note(
    "Privacy and learning limits",
    "The replay groups fictional users. Feed edits, images and sample conversations stay in memory and reset on reload. Store design choices, notes and SQL evidence locally. No account, paid service or model download is required.",
)
end("Ripple walkthrough", "viral-post.md")

page(
    "62   /   Reference experiment     •     Phase 3.30",
    "The Viral Post",
    "Simulate 50M accounts, 10M active readers and 100,000 posts. A celebrity reposts at 20:05. The author restricts access at 20:40 and deletes the post at 20:45.",
)
picture(
    "viral-post.png",
    "By 20:15 the post reaches 5.13 million readers, including 2.41 million match fans.",
    287,
)
table(
    ["Plan", "Credits", "Feed P95", "Publish P95", "Fresh", "Cleanup", "Checks"],
    [
        ("Economy", "1,259", "4,687 ms", "717 ms", "100%", "300 s", "2 / 5"),
        ("Performance", "5,950", "111 ms", "1,622 ms", "87.82%", "49 s", "0 / 5"),
        ("Intelligent Hybrid", "4,792", "201 ms", "119 ms", "100%", "33 s", "5 / 5"),
        ("Tested variant", "3,806", "280 ms", "171 ms", "100%", "49 s", "5 / 5"),
    ],
    [21, 11, 14, 16, 12, 13, 13],
    size=8.5,
)
body(
    "Hybrid prepares 50 million feed references and counts 5,042,952 likes exactly once in the replay. The tested variant saves 986 credits. Feed P95 rises by 79 ms, leaving 20 ms before the limit."
)
note(
    "Release criteria",
    "Keep feed and publish P95 within 300 and 200 ms. Deliver 95% of references within five seconds. Allow zero lost, pending or duplicate likes and zero unauthorized reads. Clear copies within 60 seconds and alerts within 30 seconds. Stay within 6,000 credits.",
)
end("Ripple acceptance tests", "../tests/ripple.test.mjs")

page(
    "63   /   Phase 3.31     •     Cross-domain simulation",
    "Benchrift Universe",
    "Trace one event across eight products. Can a learner show how a shared queue delays an unrelated customer, contain the impact and defend the cost of recovery?",
)
req(
    [
        (
            "UN-01",
            "Explore Nexa as a city, an architecture and a customer.",
            "Share one clock across views. Select all eight products by pointer or keyboard. Show handoffs, demand and late counts. Preserve the standalone labs.",
        ),
        (
            "UN-02",
            "Connect products and see traffic move.",
            "Let learners change 11 conversion rates. Recalculate downstream work in order. Keep order confirmations out of the purchase loop. Propagate bounded message retries to the next minute.",
        ),
        (
            "UN-03",
            "Protect orders under pressure.",
            "Tune six capacity pools, priority, a dedicated queue and a payment key. Combine faults or diagnose one hidden cut. Keep earlier design settings and queued work when forking.",
        ),
        (
            "UN-04",
            "Follow four people through the evening.",
            "Show each action and its dependencies. Retry a lost receipt at 20:30. Show one charge with a stable key and two without. Label modeled order value at risk.",
        ),
        (
            "UN-05",
            "Explain and verify five decisions.",
            "Offer three rule-based Maya roles and free play. Require predictions. Check replay rows in DuckDB and retain the tested settings. Require the four earlier records and all current checks for the final mission.",
        ),
        (
            "UN-06",
            "Save and share a design privately.",
            "Save one local session. Open shared settings in a separate sandbox. Omit answers and notes from links. Export Markdown or JSON on request. No sign-in or paid service.",
        ),
    ]
)
note(
    "Performance targets",
    "On the reference desktop, aim for an event jump within 50 ms and plan updates within 500 ms. Sample the timeline from memory and recalculate designs in a worker. Test with the production build and record the browser and workload.",
)
end("Universe walkthrough", "universe.md")

page(
    "64   /   Reference experiment     •     Phase 3.31",
    "The Night Everything Connected",
    "Replay a viral clip, lost payment reply and broker outage from 18:00 to 22:30. Cut gateway capacity to 40% to test both designs under stress.",
)
picture(
    "nexa-city.png",
    "At 20:20, Ripple generates 33,650 shares, 20,190 plays and 6,730 clicks.",
    330,
)
table(
    ["Plan", "Credits", "Late requests", "On time", "Duplicates", "Late with fault"],
    [
        ("Economy", "5,640", "9,037,103", "77.85%", "1", "12,077,894"),
        ("Lean", "7,010", "0", "100%", "0", "9,266,040"),
        ("Protected", "8,630", "0", "100%", "0", "8,106,572"),
    ],
    [18, 13, 19, 13, 15, 22],
    size=8.5,
)
body(
    "Lean saves 1,620 credits over 40,807,782 requests. Protected avoids 1,159,468 delays under stress."
)
note(
    "Release criteria",
    "Meet all five missions. Keep conversion rates at baseline or higher. Require 99% on time, empty final queues and a maximum of 10,000 credits.",
)
end("Universe acceptance tests", "../tests/universe.test.mjs")

page(
    "65   /   Phase 3.32     •     From Zero to One Hundred Million",
    "Engineering Career Mode",
    "Give a first-time engineer responsibility for Nexa’s ticket launch. Can they reach 100 customers, explain a trade-off with evidence and try another path without losing progress?",
)
req(
    [
        (
            "GA-01",
            "Start a career with a deadline and a reason to choose it.",
            "Offer a day 21 campaign or day 30 pilot, three traffic levels and five assignments. Connect the office to the inbox, desk and servers. Show future chapters as planned.",
        ),
        (
            "GA-02",
            "Design a system within 500 monthly credits.",
            "Compare three architectures and up to four app instances. Enforce the budget, reserve launch days and show how a shared database limits added app capacity.",
        ),
        (
            "GA-03",
            "Measure a lookup before shipping search.",
            "Require a prediction. Check 180 timed lookups in DuckDB on 100,000 rows. Compare scan, index and cache medians. Separate measured time from simulated demand.",
        ),
        (
            "GA-04",
            "Balance work, hiring and reliability.",
            "Allow one hire and three optional tasks. Credit completed work only. Compare a single launch with two waves. Account for missed registrations and repeat bookings.",
        ),
        (
            "GA-05",
            "Recover the launch and defend the design.",
            "Clear the waitlist, reconcile repeats and reach 100 customers. Require three correct answers and a written reflection. Label the simulation and keep free text ungraded.",
        ),
        (
            "GA-06",
            "Compare branches and keep a portfolio.",
            "Store checkpoints in IndexedDB. Fork without changing the source. Restore backups as extra branches. Export Markdown, JSON and a printable review. Show storage failures.",
        ),
    ]
)
note(
    "Release scope",
    "All eight chapters are playable. The promotion is fictional. All play is local and free. Load the database only when requested and keep branch changes responsive.",
)
end("The Garage walkthrough", "garage.md")

page(
    "66   /   Reference experiment     •     Phase 3.32",
    "The Garage",
    "Select Apprentice, a 30-day pilot and a single launch. Compare three ways to handle a peak of 100 requests per second. Monthly costs include the app, search and team.",
)
picture(
    "garage.png",
    "The garage opens on day one. The desk, inbox and rack lead to the tasks behind each decision.",
    248,
)
table(
    ["Design", "Credits", "Launch", "Signed up", "Repeats", "Repair", "Finish"],
    [
        ("Solo scan", "120", "Day 6", "50", "6", "8 days", "Day 14"),
        ("Solo index", "225", "Day 9", "91", "10", "8 days", "Day 17"),
        ("With Meera", "415", "Day 21", "97", "0", "1 day", "Day 22"),
    ],
    [20, 12, 13, 15, 13, 14, 13],
    size=8.5,
)
body(
    "Solo uses one simple app for scanning or two for indexed search. Neither team completes safety tickets. Meera joins one scalable app with indexed search and all three safety tasks complete. All three paths eventually register 100 people."
)
body(
    "Two waves take two extra days and lower the peak by 35%. Keep the difficulty and brief fixed when comparing branches. Runway uses a fictional reserve of 1,500 credits and monthly revenue of three credits per registered user."
)
note(
    "Release criteria",
    "Reject overspending, missed launch deadlines and incomplete benchmark evidence. Verify that first attempts plus the waitlist equal 100. Check the promotion gate, fork isolation, backup import, mobile layouts and report privacy.",
)
end("The Garage acceptance tests", "../tests/career.test.mjs")

page(
    "67   /   Phase 3.33     •     Engineering Career Mode",
    "First Customers",
    "Help a new engineer grow Nexa from 100 to 10,000 registrations. Connect a customer complaint to a measured query, a capacity decision and a safe release.",
)
req(
    [
        (
            "FC-01",
            "Open the Engineering Desk without losing a career.",
            "Continue a promoted Garage branch with its plan, team costs and safety upgrades. Quick Start must isolate practice. Save locally and preserve older careers.",
        ),
        (
            "FC-02",
            "Diagnose a complaint and observe customer growth.",
            "Trace search to the database. Track signups separately from active customers. Show departures and allow another campaign. Unlock stages at 500, 2,000, 5,000, 8,000 and 10,000.",
        ),
        (
            "FC-03",
            "Verify a real query in SQL Studio.",
            "Provide Learn, Guided and Independent modes. Compare the ordered 20 rows on two catalogs. Measure ID lookups separately with six timed pairs after warm-up. Allow cancellation.",
        ),
        (
            "FC-04",
            "Reproduce a paging error in the companion app.",
            "Compare full delivery, offsets and cursors. Show the effect of inserting or removing a row. Require a tested cursor and pages of at most 36 KB. Expose request details and a response sample.",
        ),
        (
            "FC-05",
            "Keep the database responsive as demand grows.",
            "Play or scrub ten seconds. At 180 requests per second or more, require zero queued at the end, at most 85% busy and at most 1% rejected. Respect the connection limit.",
        ),
        (
            "FC-06",
            "Release safely and defend the decision.",
            "Support staged and direct releases, pause and rollback. At full rollout require fresh prices, safe retries, P95 at most 200 ms and at most 1,200 monthly credits. Review five answers and collect a reflection.",
        ),
    ]
)
note(
    "Evidence and privacy",
    "Keep all five assignments free. Label modeled outcomes. Save the verified SQL and branch history locally. Offer campaign forks and JSON, Markdown and print reports. Promotions are fictional.",
)
end("First Customers walkthrough", "first-customers.md")

page(
    "68   /   Reference experiment     •     Phase 3.33",
    "Why customers wait",
    "Start a practice branch. Keep two servers, 12 connections each, 180 requests per second, 120 waiting places and a 500 ms timeout. Change one setting at a time.",
)
picture(
    "customers.png",
    "A support ticket leads to the search trace. Select a step to investigate where the time went.",
    246,
)
table(
    ["Pool policy", "Finished", "Running", "Waiting", "Rejected", "Busy"],
    [
        ("Leak, 150 ms", "415", "0", "90", "1,295", "99.56%"),
        ("Return, 150 ms", "1,578", "24", "81", "117", "99.56%"),
        ("Return, 50 ms", "1,791", "9", "0", "0", "37.50%"),
    ],
    [27, 15, 14, 14, 15, 15],
    size=8.5,
)
body(
    "Each row accounts for 1,800 arrivals over ten seconds. The first run loses all 24 slots. Returning connections stops the leak. Shorter queries let the same pool handle the load. Nine requests are still running when the clock stops."
)
body(
    "Deploy the ID index, enable tracing and use a 20-event cursor page on 4G. With the last pool configuration, cache invalidation and unique booking keys, the practice release costs 660 credits and the slowest estimated P95 is 90 ms."
)
note(
    "Regression check",
    "With the cache enabled and expiry alone, a 5% canary returns ten stale prices in 200 probes. Pause, roll back, invalidate changed prices and retry. Verify zero stale probes, zero duplicate bookings and a report that survives reload.",
)
end("First Customers acceptance tests", "../tests/first.test.mjs")

page(
    "69   /   Phase 3.34     •     Engineering Career Mode",
    "Going Viral",
    "A festival sells tickets through Nexa. Can a backend engineer keep prices correct, confirmations intact and payments safe while registrations grow from 10,000 to 100,000?",
)
req(
    [
        (
            "GV-01",
            "Preserve a career or start a separate practice run.",
            "Inherit fleet, cost, cache, payment keys and active customers. Support older saves. Unlock 20K, 35K, 50K, 75K and 100K in order.",
        ),
        (
            "GV-02",
            "Operate the Control Room and replay a repair.",
            "Play, pause, scrub and rewind five simulated minutes. Pin and swap runs. Preserve earlier failures on edits. Warn when traffic differs and block release below the original load.",
        ),
        (
            "GV-03",
            "Find the hot event and protect the database.",
            "Execute a bounded DuckDB aggregation on 100,000 generated bookings. Event 1842 leads with 40,000. Simulate expiration, shared refresh and price changes. Keep reads within capacity.",
        ),
        (
            "GV-04",
            "Manage the fleet and route around outages.",
            "Offer five routing policies, scaling, health checks and faults. Sync the server loads, customer preview and inbox to one clock.",
        ),
        (
            "GV-05",
            "Protect every booking under stress.",
            "Move four jobs into the queue. Require recovery from the mail outage and zero lost confirmations or duplicate charges. Keep peak P95 below 250 ms, errors below 1%, satisfaction above 85% and cost within 5,000 credits.",
        ),
        (
            "GV-06",
            "Defend the architecture and revisit decisions.",
            "Save releases and risks. Score five answers and require reflection. Offer print, Markdown, JSON and replay branches.",
        ),
    ]
)
note(
    "Operating limits",
    "Keep the fictional career free and local. Load DuckDB on demand. Distinguish simulated traffic and payments from measured SQL times.",
)
end("Going Viral walkthrough", "going-viral.md")

page(
    "70   /   Reference experiment     •     Phase 3.34",
    "When requests succeed twice",
    "Replay The Biggest Night in practice. Hold the incoming workload at 1,660,800 requests. Compare the original starter fleet with two designs that can serve every request.",
)
picture(
    "going-viral.png",
    "The first spike overwhelms the practice fleet. Pin a timeline before changing the design.",
    218,
)
table(
    ["Finale design", "Failures", "Bookings", "Repeats", "P95 ms", "Credits"],
    [
        ("Starter fleet", "1,362,750", "7,290", "36", "10,425", "660"),
        ("Capacity fixed", "0", "41,520", "486", "946", "4,045"),
        ("Safe payments", "0", "41,520", "0", "131", "4,145"),
    ],
    [25, 17, 16, 15, 13, 14],
    size=8.5,
)
body(
    "Run five tier-two servers with adaptive routing and health checks. Use an 80-unit LRU cache with a 60-second expiry, shared refresh and price invalidation. Queue all four tasks with nine workers, a durable outbox and mail retries. Leave automatic scaling off."
)
body(
    "At 02:00 the payment provider slows down. The middle design has no request failures but repeats 486 charges. Return a pending response and reuse a unique key on payment retries. The repaired design processes 166,080 jobs and reaches 97% satisfaction."
)
note(
    "Release checks",
    "Count every queued job as pending, held for retry, processed or lost. Verify that a late repair cannot erase previous errors. Check six viewport widths, keyboard controls, backup compatibility and the printed portfolio.",
)
end("Going Viral acceptance tests", "../tests/viral.test.mjs")

page(
    "71   /   Phase 3.35     •     Engineering Career Mode",
    "Growing Pains",
    "Can a senior engineer change a live product without breaking payments? Compare a modular app with independent services while preserving the prior career.",
)
req(
    [
        (
            "GP-01",
            "Continue a release or start a practice branch.",
            "Carry forward the prior fleet, workers, spending, active users and risks. Keep older backups readable. Reach 200K, 350K, 500K, 750K and 1M in order.",
        ),
        (
            "GP-02",
            "Reduce coupling and compare architectures.",
            "Show callers and dependencies. Remove the pricing cycle. Test the discount and retry contract. Support module extraction by drag or keyboard and show the added cost.",
        ),
        (
            "GP-03",
            "Reconcile paid bookings and verify price totals.",
            "Choose table writers. Run a bounded LEFT JOIN in local DuckDB for 10K, 100K or 1M rows. Show counts before and after repair. Require zero remaining discrepancies.",
        ),
        (
            "GP-04",
            "Schedule five engineers and review changes.",
            "Model specialists, parallel work and dependencies. Limit work to 90 days. Isolate drafts, reset checks after edits and require a passing local pull request before each merge.",
        ),
        (
            "GP-05",
            "Deploy safely and handle 50,000 requests per second.",
            "Support five rollout policies. Block bad fees. Require correct prices, completed cutover, P95 below 300 ms, errors below 0.5%, satisfaction above 90% and safe bookings.",
        ),
        (
            "GP-06",
            "Defend the design and revisit the launch.",
            "Track spending and debt by release. Require five correct answers and a reflection for Tech Lead. Offer a branch replay, printable case study, Markdown, SVG and JSON.",
        ),
    ]
)
note(
    "Operating limits",
    "Keep the simulation local and free. Use generated data and fixed coding exercises. Separate measured query times from fictional traffic, engineering time and promotions.",
)
end("Growing Pains walkthrough", "growing-pains.md")

page(
    "72   /   Reference experiment     •     Phase 3.35",
    "What does isolation cost?",
    "Use the funded practice company and specialist assignments. Compare private schemas inside one application with a separate payments service and independently owned databases.",
)
picture(
    "growing-pains.png",
    "Engineering HQ starts with seven modules in one application. The change in cost appears before the learner merges a draft.",
    222,
)
table(
    ["Architecture", "Finish", "Credits", "Debt", "P95 ms", "Failures"],
    [
        ("Modular app", "Day 27", "17,695", "9", "149", "0"),
        ("Separate payments", "Day 32", "19,835", "12", "163", "0"),
    ],
    [29, 14, 15, 12, 15, 15],
    size=8.5,
)
body(
    "Use 11 app instances, 12 workers, four partitions, an analytics replica and a payment breaker. Queue side effects, enable both API versions and run integration tests. Both designs serve 10,680,000 requests at 96% satisfaction. Isolation costs 2,140 extra credits and five days."
)
body(
    "At 03:30 the system generates 3,280 jobs per second. Nine workers process 2,520. Twelve process 3,360. Compare the backlog and peak P95 before increasing the fleet."
)
note(
    "Release checks",
    "Verify 20 exceptions among 10,000 payments and zero after repair. Stop the 25% canary when the fee is 94 instead of 84. Roll back, correct the mapping and finish cutover. Restore a saved launch branch without changing the completed report.",
)
end("Growing Pains acceptance tests", "../tests/growth.test.mjs")

page(
    "73   /   Phase 3.36     •     Engineering Career Mode",
    "The Breaking Point",
    "As Nexa’s technical lead, find the cause of five incidents and decide how much protection five million customers need. Show the evidence behind each decision.",
)
req(
    [
        (
            "MC-01",
            "Take over the running system.",
            "Continue a promoted Chapter 04 branch with its fleet, costs, data layout and risks or practice separately. Save the five checkpoints from 1.5M to 5M locally.",
        ),
        (
            "MC-02",
            "Find the slow payment.",
            "Pin a log and trace at the same time during the trigger. Use DuckDB on 40,000 generated spans to compare the payment median of 15 ms with P99 of 8,310 ms.",
        ),
        (
            "MC-03",
            "Stop a retry storm.",
            "Rewind and compare two pinned timelines. Limit retries to two, space them out, open a circuit breaker and reserve at least 20% for login. Meet 99.9% request success.",
        ),
        (
            "MC-04",
            "Sell H12 only once.",
            "Reorder two buyers’ reads and writes. Prevent the second confirmation, release expired holds, reuse payment keys and deliver queued receipts without gaps.",
        ),
        (
            "MC-05",
            "Survive a regional outage.",
            "Switch writers in under 60 seconds. Block writes on the old primary, protect copies, drain pending traffic and reconcile on return. Keep peak cost within 100,000 credits.",
        ),
        (
            "MC-06",
            "Command the combined incident.",
            "Declare SEV-1, assign three leads, update customers, freeze and roll back. Keep healthy P95 below 300 ms and satisfaction above 90%. Complete five reflections and six review questions.",
        ),
    ]
)
note(
    "Operating limits",
    "Process five seconds per step in the browser. Offer three guidance levels, twelve fault types and repeatable mystery codes. Export local evidence. Simulated bookings, outages and promotions have no external effects.",
)
end("The Breaking Point walkthrough", "breaking-point.md")

page(
    "74   /   Reference experiment     •     Phase 3.36",
    "How much capacity is enough?",
    "Compare three Quick Start designs in the same eight-minute finale. A standby is a second site ready to take traffic when the primary fails.",
)
picture(
    "breaking-point.png",
    "At 01:30 the slowest payments take over eight seconds. Select Payments to investigate the delay.",
    220,
)
table(
    ["Design", "Credits", "Failures", "Success", "Recovery"],
    [
        ("Unprotected", "27,195", "75,328,500", "25.712%", "120 s"),
        ("250K/s standby", "72,395", "45,960", "99.955%", "30 s"),
        ("350K/s standby", "78,595", "0", "100%", "30 s"),
    ],
    [26, 17, 22, 18, 17],
    size=8.5,
)
body(
    "Start both protected runs at 00:00 with one retry, a 20% login reserve and an atomic seat update. Apply all safeguards in the walkthrough. Only standby capacity changes."
)
body(
    "Nexa can lose at most 101,400 of 101.4 million requests. Both protected designs pass. An extra 6,200 credits prevents 45,960 failures in this replay. Both buffer 7.5 million requests during the switch and finish with none waiting."
)
note(
    "Evidence boundary",
    "Healthy P95 excludes disrupted periods. Read it alongside failures and recovery time. Traffic and credits are model outputs. DuckDB runs real SQL on synthetic data and measures local query time.",
)
end("Incident acceptance tests", "../tests/mission.test.mjs")

page(
    "75   /   Phase 3.37     •     Engineering Career Mode",
    "Building an Ecosystem",
    "As Staff Engineer, open Nexa to eight partners over 90 days. Reach ten million customers while protecting direct bookings, partner records and monthly earnings.",
)
req(
    [
        (
            "PS-01",
            "Continue from five million customers.",
            "Inherit Chapter 05 infrastructure, debt, cost and safeguards or start a separate practice branch. Record five launches spaced 18 days apart. Restore progress locally.",
        ),
        (
            "PS-02",
            "Publish a booking endpoint.",
            "Issue a demo key and narrow permissions. Send an H12 booking for event 42. Return 201 on creation and 409 on a repeat. Reject missing scope and invalid identity.",
        ),
        (
            "PS-03",
            "Contain the noisy neighbor.",
            "Reserve at least 20% for login and share spare capacity fairly. Count quota blocks separately. Verify 10,000 own orders and zero foreign rows across three DuckDB layouts.",
        ),
        (
            "PS-04",
            "Recover missing receipts.",
            "Model 100,000 notifications during a 90-second outage. Verify senders, preserve order and ignore duplicate IDs. Deliver at least 99.9% in five minutes by retry or replay.",
        ),
        (
            "PS-05",
            "Upgrade without breaking partners.",
            "Test old clients against prices in paise. Allow rollback, migration or translation. Require fresh contract results at full rollout. Follow Aarav across six partner apps.",
        ),
        (
            "PS-06",
            "Defend the launch plan.",
            "Serve eight partners and 500K requests per second at peak. Require at least 90% satisfaction, positive earnings and the reliability targets on page 77. Review five decisions and export evidence.",
        ),
    ]
)
note(
    "Scope and controls",
    "Sandbox partners and five mystery cases cannot advance the career. Maya uses local rules. Simulated keys, prices and requests never contact external partners. The promotion is fictional.",
)
end("Platform Studio walkthrough", "building-an-ecosystem.md")

page(
    "76   /   Reference experiment     •     Phase 3.37",
    "How much spare capacity?",
    "Replay Nexa Connect with the same eight partners. Vary only gateway capacity. Compare the monthly cost of headroom with its effect on eligible customer requests.",
)
picture(
    "platform-studio.png",
    "At 07:00 the ticket drop brings traffic to 500,000 requests per second. Inspect a partner to see its quota.",
    243,
)
table(
    ["Capacity / s", "Cost (cr)", "Failures", "Success", "P95", "Net (cr)"],
    [
        ("400,000", "144,095", "23,850,000", "88.532%", "505 ms", "113,705"),
        ("500,000", "154,095", "0", "100%", "177 ms", "126,705"),
        ("550,000", "159,095", "0", "100%", "167 ms", "121,705"),
    ],
    [18, 16, 20, 16, 14, 16],
    size=8.5,
)
body(
    "Use Quick Start, a 25% login reserve, full protections and the legacy adapter. Choose Custom for Ripple and Pulse at 160K/s and 45,000 credits each. Keep the other six partners on Enterprise. No quota blocks occur across 207,975,000 requests."
)
body(
    "The largest design spends 5,000 more credits to lower peak modeled P95 by 10 ms. Both passing designs meet 99.95% eligible success, 99% quota coverage, P95 below 250 ms and the 200,000-credit ceiling."
)
note(
    "Evidence boundary",
    "Traffic runs in five-second batches. DuckDB measures local queries on synthetic records. Credit estimates include the inherited system. Subtract support and satisfaction penalties to calculate net earnings.",
)
end("Platform Studio acceptance tests", "../tests/platform.test.mjs")

page(
    "77   /   Phase 3.38     •     Engineering Career Mode",
    "Going Global",
    "As Principal Engineer, take Nexa into six markets within 180 days. Compare the experience of individual fans with the global results before opening ONEWORLD 2027.",
)
req(
    [
        (
            "AT-01",
            "Continue a platform career or start a practice run.",
            "Carry forward operating cost, debt, eight partner plans and selected safeguards. Save five releases at 15M, 22M, 30M, 40M and 50M. Keep earlier backups readable.",
        ),
        (
            "AT-02",
            "Deploy and route regionally.",
            "Offer a local map, rotating globe and latency probe. Configure API pools, replicas, edge sites and standby capacity. Charge build days and show monthly credits before launch.",
        ),
        (
            "AT-03",
            "Keep cached prices current.",
            "Compare old and refreshed content. Require checkout verification, origin protection and a DuckDB audit of the selected policy across 120,000 synthetic requests.",
        ),
        (
            "AT-04",
            "Trace restricted copies.",
            "Check seven destinations against a fictional agreement. Localize personal copies or anonymize logs. Remove live records and expire protected backups within 30 days.",
        ),
        (
            "AT-05",
            "Resolve simultaneous bookings.",
            "Step through the Singapore and Virginia H12 race. Require a single winner under partition. Compare two customers, original-currency refunds and a common UTC opening time.",
        ),
        (
            "AT-06",
            "Defend a global release.",
            "Replay 12 minutes at up to 2.5M requests per second. Compare pinned designs. Require seven correct answers and a written trade-off for promotion. Export local evidence.",
        ),
    ]
)
note(
    "Practice modes",
    "Sandbox accepts up to 24 scheduled faults and portable schedule codes. Mystery offers five repeatable diagnoses. The map uses local Natural Earth outlines. No partner call, payment or data deletion reaches a live system.",
)
end("Going Global walkthrough", "going-global.md")

page(
    "78   /   Reference experiment     •     Phase 3.38",
    "Can a faster result hide failures?",
    "Use Quick Start with two API pools per region, local replicas, refreshed edges, majority voting and protected payments. Change only automatic failover during the Mumbai capacity loss.",
)
picture(
    "nexa-atlas.png",
    "Atlas starts with centralized traffic. Compare response times after deploying regional APIs and replicas.",
    225,
)
table(
    ["Failover", "Peak P95", "Failures", "Recovery", "Success"],
    [
        ("Disabled", "119 ms", "7,380,000", "240 s", "98.856%"),
        ("Enabled", "162 ms", "0", "20 s", "100%"),
    ],
    [21, 19, 23, 17, 20],
    size=8.5,
)
body(
    "Rerouting adds travel time. The protected run queues 3.2 million requests, drains them all and serves 645 million requests for 1,102,695 monthly credits. The lower P95 in the first run hides failed requests. Compare both measures."
)
body(
    "Require 99.99% success, global P95 below 200 ms, each region below 300 ms, recovery under 60 seconds, no lost or duplicate confirmations, no duplicate charges, at least 95% satisfaction and cost within 1.5M credits."
)
note(
    "Measurement limits",
    "Compute a demand-weighted percentile of representative regional times every five seconds. Report the highest interval. Queue waiting time is separate. Only the local DuckDB query is timed on the learner’s device.",
)
end("Atlas acceptance tests", "../tests/atlas.test.mjs")

page(
    "79   /   Phase 3.39     •     Engineering Career Mode",
    "The Hundred Million Club",
    "Operate Nexa for one year with 140 engineers. Grow from 50M to 100M registrations while keeping one customer’s booking safe under peak demand.",
)
req(
    [
        (
            "CMD-01",
            "Inherit the launch.",
            "Continue a promoted Atlas branch or practice with Quick Start. Label saved and example histories. Compare earlier fleets under the same demand and save five releases from 60M to 100M.",
        ),
        (
            "CMD-02",
            "Plan for a surge.",
            "Estimate servers from activity, calls and utilization. Separate ordinary peaks from festival demand. Inspect five architecture levels and pin up to three alternatives.",
        ),
        (
            "CMD-03",
            "Prove data and cost decisions.",
            "Compare three local DuckDB queries over 200,000 rows. Check matching results. Spread hot writes, protect receipts, archive older records and lower cost per customer with backups enabled.",
        ),
        (
            "CMD-04",
            "Prepare eight teams.",
            "Transfer engineers, assign owners, test contracts and rehearse a payment rollback. Require on-call coverage, at least 14 reliability engineers and at most 20% debt.",
        ),
        (
            "CMD-05",
            "Protect Anaya’s ticket.",
            "Replay 20 minutes at five-second intervals. Preserve earlier failures after edits. Require ten successful steps, one seat owner, one charge, a receipt and no unresolved work.",
        ),
        (
            "CMD-06",
            "Defend the release.",
            "Require 85 points and a written trade-off. Offer local design comparison, JSON, Markdown, SVG and print. Unlock independent Infinite scenarios and challenge codes after promotion.",
        ),
    ]
)
note(
    "Operating limits",
    "Use fictional credits and simulated requests. Run Maya’s bounded search in a worker. Never send the learner’s designs, booking details or written reflection to a paid model.",
)
end("Nexa Command walkthrough", "hundred-million-club.md")
page(
    "80   /   Reference experiment     •     Phase 3.39",
    "What did the success rate miss?",
    "Replay CENTURION 2027 in Quick Start with all incident protections. Hold the cache at 94% and compare two ways of spending the same database budget.",
)
picture(
    "nexa-command.png",
    "Nexa Command at the final ticket release. Follow the company view down to Anaya’s request.",
    224,
)
table(
    ["Shards × replicas", "Credits", "Peak backlog", "Peak wait", "Success"],
    [
        ("16 × 3", "1,611,624", "259,290,000", "36 s", "100%"),
        ("24 × 2", "1,611,624", "0", "0 s", "100%"),
    ],
    [24, 19, 23, 17, 17],
    size=8.5,
)
body(
    "Both queues drain before the replay ends. More shards let independent writes proceed together. The third replica adds a copy but no extra write capacity in this model. Satisfaction rises from 62% to 98%."
)
body(
    "The second design recovers in 30 seconds. Peak P95 is 150 ms and P99 is 263 ms. Require less than 200 ms and 500 ms respectively, recovery under 60 seconds, at least 99.99% success and 95% satisfaction within 2M credits."
)
note(
    "Evidence limits",
    "Latency and queue delay are separate estimates. Count partner requests denied by quota separately from admitted requests. Only the browser database experiment measures execution time.",
)
end("Command acceptance tests", "../tests/command.test.mjs")

page(
    "81   /   Phase 3.40     •     Benchrift Forge",
    "The 3 AM Deployment",
    "At 03:07, a customer reports that the order list is slow. One query loads the orders and a loop sends another query for each customer. Repair the service without losing guest orders.",
)
req(
    [
        (
            "FG-01",
            "Investigate release #4821.",
            "Open Forge directly. Inspect the API, booking loop and database lookup. Highlight the relevant source lines. Trace any of 32 orders. Show the missing customer for order 8.",
        ),
        (
            "FG-02",
            "Repair the query.",
            "Edit one bounded two-table SELECT. Support completion, keyboard execution, focus mode and local drafts. Fork and compare two patches. Changing SQL invalidates prior test and release evidence.",
        ),
        (
            "FG-03",
            "Check the answer before timing.",
            "Require exactly one id, amount and name per order. Reject dropped rows, duplicates, wrong totals and wrong matches on 32 and 10,000 orders. Explain the first mismatch.",
        ),
        (
            "FG-04",
            "Compare with Maya.",
            "Give contextual guidance and four hints with optional reveal. Time the deployed loop, patch and reference on 32 orders. Compare both joins at 10,000. Show three samples and their median.",
        ),
        (
            "FG-05",
            "Rehearse a release.",
            "Offer six workloads and adjustable base traffic. Require a verified patch and zero pending requests after a modeled one-minute flash sale. Show service time, capacity and backlog.",
        ),
        (
            "FG-06",
            "Defend and reverse the change.",
            "Require a trade-off and monitoring lesson of at least 40 and 20 characters respectively. Allow simulated deployment, rollback and local Markdown or JSON export with code, evidence and reflection.",
        ),
    ]
)
note(
    "Execution boundary",
    "Load the editor and DuckDB on demand. Restrict SQL to the exercise grammar and synthetic tables. Cancel on request or after 30 seconds. Maya uses local rules. No production system is contacted.",
)
end("Forge walkthrough", "forge.md")
page(
    "82   /   Reference experiment     •     Phase 3.40",
    "Which four orders disappeared?",
    "Run the starter join. Customers are absent for orders 8, 16, 24 and 32. Use a left join on the customer ID to preserve all orders with a null name when no match exists.",
)
picture(
    "forge-results.png",
    "Local Chrome example. The first group measures all three designs. The second measures the two joins.",
    220,
)
table(
    ["32 orders", "Calls", "Rows kept", "Capacity/s", "Queued after 60 s"],
    [
        ("Deployed loop", "33", "32", "120", "40,800"),
        ("Starter join", "1", "28", "Disqualified", "Disqualified"),
        ("Left join", "1", "32", "3,703", "0"),
    ],
    [23, 12, 16, 21, 28],
    size=8.5,
)
body(
    "Local runs include result transfer and decoding. Exclude table setup, warm-up and verification. Rotate execution order. At 10,000 orders both correct joins retain 1,250 guest orders. Skip the 10,001-call loop at that size."
)
body(
    "For a simulated flash sale, multiply 100 requests per second by eight. Assume eight database lanes, 2 ms per call and 0.005 ms per order. Divide 8,000 by the service time in milliseconds and round down to get capacity per second."
)
note(
    "Interpretation",
    "The model assumes constant demand and an empty starting queue. Browser timings vary by device and do not predict production latency. A second experiment at 600 base requests per second overloads even the repaired service.",
)
end("Forge acceptance tests", "../tests/forge.test.mjs")

page(
    "83   /   Phase 3.41     •     Benchrift Forge",
    "The Memory Monster",
    "Nexa still has 50,000 active sessions at 07:05, yet its heap has grown from 504 to 3,743 MB. Find what survives collection and keep the service running for a full day.",
)
req(
    [
        (
            "MEM-01",
            "Trace a retained object.",
            "Show six districts and a heap table. Inspect grouped objects and reference paths. Compare two of six saved snapshots.",
        ),
        (
            "MEM-02",
            "Repair the lifecycle.",
            "Restrict edits to session and listener operations. Collection frees buffers but leaves objects held by a live map or window.",
        ),
        (
            "MEM-03",
            "Measure membership tests.",
            "Benchmark Array, Map, Set, sorted array and typed flags on 1k, 10k and 100k IDs. Verify all 128 answers per batch. Separate build and lookup medians. Allow cancellation of the local worker.",
        ),
        (
            "MEM-04",
            "Control the cache.",
            "Compare six policies. Vary capacity, expiry, traffic, reuse and logouts. Show sampled hits, evictions and reads. Require a bounded policy and 80% hits on the reference day.",
        ),
        (
            "MEM-05",
            "Survive 24 hours.",
            "Replay 288 intervals at three speeds. Support rewind, seek, manual collection and restart. Require an intervention-free reference run and a valid solution to every mission. Isolate Free Play.",
        ),
        (
            "MEM-06",
            "Defend the repair.",
            "Offer five Maya modes. Require five correct answers and a 40-character plan. Persist locally. Export Markdown, JSON, SVG and print.",
        ),
    ]
)
note(
    "Evidence boundary",
    "Only collection timings are measured. Model the heap, pauses, traffic and P95. Never execute pasted text as JavaScript.",
)
end("Memory Lab walkthrough", "memory-monster.md")
page(
    "84   /   Reference experiment     •     Phase 3.41",
    "Why did collection leave 152,320 IDs?",
    "At 07:05, collect the original heap. Temporary buffers release 29 MB. The session map still holds 152,320 expired IDs. Delete each ID on logout and detach each dashboard’s resize handler on close.",
)
picture(
    "memory-monster.png",
    "Memory City at 07:05. Select a district or use the heap table to inspect the reference path.",
    247,
)
table(
    ["Design", "Peak MB", "Crashes", "Worst P95", "Cache hits"],
    [
        ("Original", "4,204", "5", "1,220 ms", "88.80%"),
        ("Set + LRU", "970", "0", "139 ms", "89.66%"),
        ("Maya · Hybrid", "906", "0", "137 ms", "84.62%"),
    ],
    [25, 18, 17, 21, 19],
    size=8.5,
)
body(
    "Compare 256 MB LRU with Maya’s 192 MB Hybrid and 120-minute expiry. Both use Set and serve all 280,080,000 modeled requests. LRU avoids 2,350 more sampled reads."
)
body(
    "Require peak memory below 4,096 MB, no crashes, restarts or leaks, 99.99% or better success, worst P95 below 200 ms and at least 80% hits on the unassisted reference day."
)
note(
    "Measurement contract",
    "Warm each collection once and take the median of three timed batches. Use the same dense, shuffled IDs with 96 hits and 32 misses. Browser speed does not change survival outcomes.",
)
end("Memory acceptance tests", "../tests/memory.test.mjs")

page(
    "85   /   Phase 3.42     •     Benchrift Forge",
    "The Cache That Lied",
    "Anaya cancels NX-4824. The database records version 43, yet the venue accepts version 42. Trace the incorrect decision and keep legitimate fans moving during recovery.",
)
req(
    [
        (
            "CTL-01",
            "Compare five ticket views.",
            "Display the database, Redis, API cache and venue edge. Inspect source, version, age and expiry. Link mobile, desktop, support, scanner and booking outcomes to their reads.",
        ),
        (
            "CTL-02",
            "Reproduce the race.",
            "Move a reply across the invalidation boundary. Fork an event without changing its history. Count rejected writes, stale reads and unsafe admissions separately.",
        ),
        (
            "CTL-03",
            "Verify controlled repairs.",
            "Check supported cache operations. Run the approved SQL twice on 10,000 local DuckDB rows. Require one changed row. Verify 10,000 rejected old fills, fresh reads and expirations in a worker.",
        ),
        (
            "CTL-04",
            "Restore delivery.",
            "Offer seven faults and five protections including a durable outbox and reconciliation. Test convergence independently for each fault. Preserve past errors after a later repair.",
        ),
        (
            "CTL-05",
            "Protect the gate.",
            "Compare four offline policies. Simulate three hours of festival demand. Enforce safe actions, service for valid fans, freshness, latency, recovery and database limits.",
        ),
        (
            "CTL-06",
            "Defend and share.",
            "Require five correct answers and a 40-character reflection. Save locally. Export Markdown, JSON, SVG and print. Reproduce a design in Free Play without importing scores.",
        ),
    ]
)
note(
    "Operating limits",
    "Measure local SQL and JavaScript operations only. Model the network, broker, admissions, prices and service timings. Maya uses local rules. Never evaluate pasted code as a program.",
)
end("Truth Map walkthrough", "cache-that-lied.md")
page(
    "86   /   Reference experiment     •     Phase 3.42",
    "Can a high hit rate hide a bad decision?",
    "At 30 ms, cancellation commits. At 40 ms, the repair deletes the old API copy and remembers version 43. At 80 ms, an earlier request tries to store version 42. Reject the write even when the cache is empty.",
)
picture(
    "truth-map.png",
    "Original decision at 130 ms. The API and venue still hold an active ticket after cancellation.",
    196,
)
table(
    ["Reference run", "Public hits", "Invalid entries", "Peak reads/s", "P95"],
    [
        ("Original", "98.36%", "29,995", "27", "125 ms"),
        ("No public cache", "0%", "0", "1,908", "600 ms"),
        ("Repaired", "96.77%", "0", "1,133", "125 ms"),
    ],
    [24, 18, 22, 21, 15],
    size=8.5,
)
body(
    "Compare the original with two protected runs. Both verify payments, hold offline scans and recheck against the database. Set the public TTL to zero or 30 seconds. With caching, all 970,005 valid fans enter and 0.0233% of public reads are stale."
)
body(
    "Require one million scans, all legitimate fans served, zero invalid or duplicate admissions, wrong charges and owner violations. Require public stale reads below 0.1%, at least 85% hits, P95 under 150 ms, recovery within 30 seconds and at most 1,200 database reads per second."
)
note(
    "Interpretation",
    "API response time includes a reply asking a fan to wait. At 19:45 the protected queue holds 814,800 valid fans. Copies converge in 10 modeled seconds. Admission work drains separately by 20:00.",
)
end("Truth Map acceptance tests", "../tests/truth.test.mjs")

page(
    "87   /   Phase 3.43     •     Benchrift Forge",
    "The Million Request Challenge",
    "At 20:00, Nexa opens a concert sale. Let learners slow incoming work, protect payments and prove that every request has an outcome when three services struggle.",
)
req(
    [
        (
            "RUSH-01",
            "Find the boundary.",
            "Send 100 requests at 990 ms and 100 at 1,010 ms. Reset a fixed counter at one second. Show how 200 pass in 20 ms. Compare a shared counter with per-customer limits.",
        ),
        (
            "RUSH-02",
            "Repair a token bucket.",
            "Select four expressions and pass eight checks. Time six algorithms in a worker using the same 100,000 attempts. Report accepted work, peak bursts, scheduled work, live timestamps and client gaps.",
        ),
        (
            "RUSH-03",
            "Coordinate three servers.",
            "Vary demand on server C. Compare independent, shared, sticky, leased and hybrid limits. Disconnect the quota store. Demonstrate a single atomic claim for the last permit.",
        ),
        (
            "RUSH-04",
            "Push back safely.",
            "Compare six schedules for ten slots. Tune queue limits, retries and payment priority. Track backlog outside and inside the service. Let learners pause, scrub and inspect a first request per class.",
        ),
        (
            "RUSH-05",
            "Defend the sale.",
            "Run one million originals in ten seconds. Compare a saved design with Maya under identical demand and outages. Require all acceptance gates before awarding points. Offer a shifted peak in Blind mode.",
        ),
        (
            "RUSH-06",
            "Explain the decision.",
            "Require five missions, five correct interview answers and a reflection of at least 12 characters. Preserve local progress. Export Markdown, JSON, SVG and print. Import settings only in Free play.",
        ),
    ]
)
note(
    "Execution limits",
    "Use controlled expressions and local rules for Maya. Measure JavaScript on the learner’s device. Model traffic in 100 ms batches. Keep all requests in memory and make no calls to a live target.",
)
end("Traffic walkthrough", "million-request-challenge.md")
page(
    "88   /   Reference experiment     •     Phase 3.43",
    "How much work should enter?",
    "At three seconds the database slows. One second later an API server fails. The shared counter goes offline at six seconds. Keep excess work in a waiting room outside the admitted queue.",
)
picture(
    "rush-universe.png",
    "At 4.1 seconds, unrestricted intake leaves 369,086 requests inside the queue.",
    196,
)
table(
    ["Design", "Peak queue", "Payment p95", "On time", "Drain"],
    [
        ("Unrestricted", "823,500", "31,300 ms", "909", "42.9 s"),
        ("Bounded", "5,000", "500 ms", "50,000", "35.1 s"),
        ("Adaptive", "2,500", "100 ms", "50,000", "35.5 s"),
    ],
    [24, 18, 23, 18, 17],
    size=8.5,
)
body(
    "Run Maya’s policy and change only the intake setting for the bounded comparison. Both complete 804,690 requests and block 195,310 automated attempts. Adaptive intake gradually restores capacity and adds 0.4 seconds to the drain time."
)
body(
    "Require all 800,000 legitimate completions and at least 49,950 payments within 500 ms. Block at least 190,000 automated requests. Reach 95% fairness across three browsing groups at 20 seconds. Stay within the queue ceiling and finish before 60 seconds."
)
note(
    "Accounting",
    "At each tick, completed, blocked, waiting and admitted work must sum to original arrivals. Retries keep the original identity. Queue peaks include new admissions before service. Payment p95 is the time by which 95% of completed payments finished.",
)
end("Traffic acceptance tests", "../tests/traffic-forge.test.mjs")

page(
    "89   /   Phase 3.44     •     Benchrift Forge",
    "The Query That Killed Production",
    "At 09:42, a new order history feature fills Nexa’s connection pool. Investigate the SQL, protect guest orders and defend a repair under Black Friday traffic.",
)
req(
    [
        (
            "QRY-01",
            "Find excess calls.",
            "Fetch 1,000 orders using individual lookups, eight in flight, a batch or a join. Compare every position with expected IDs, customer names and amounts. Display the first difference. Require at most five calls.",
        ),
        (
            "QRY-02",
            "Measure index costs.",
            "Compare no index, a customer index and a second index. Measure creation, lookup and a rolled-back insert of 1,000 rows. Report the actual access path even if DuckDB chooses a scan.",
        ),
        (
            "QRY-03",
            "Read an execution plan.",
            "Compare a full sort and a limited ranking. Reject incorrect spend totals. Connect SQL clauses to reported operators. Show row counts and timing when available. Retain the raw plan.",
        ),
        (
            "QRY-04",
            "Keep pages stable.",
            "Move page depth from 1% to 95%. Insert or delete an earlier order. Check the next 20 results and a second boundary. Use time and unique ID together to resolve ties.",
        ),
        (
            "QRY-05",
            "Rehearse a sale.",
            "Keep local runs and one saved branch. Simulate two minutes of traffic under six battle rules. Require four matching proofs, payment and latency targets, storage limits and recovery before scoring.",
        ),
        (
            "QRY-06",
            "Share the evidence.",
            "Require five correct answers and a 40-character reflection. Export Markdown, JSON, SVG and print. Load settings in Free play without importing scores. Support cancellation and a small dataset.",
        ),
    ]
)
note(
    "Execution limits",
    "Run supported SQL patterns on synthetic data in a local DuckDB worker. Separate device timing and query plans from simulated service costs. Use local rules for Maya and require no account.",
)
end("Query walkthrough", "query-that-killed-production.md")
page(
    "90   /   Reference experiment     •     Phase 3.44",
    "Can a faster query lose orders?",
    "Use 10,000 orders. Every 47th order belongs to a guest. An inner join drops those orders and fills the page with later ones. The page still contains 1,000 rows. Compare row 47 with the expected guest order.",
)
picture(
    "query-universe.png",
    "At 60 seconds the original design reaches the modeled timeout with all 500 connections busy.",
    196,
)
table(
    ["Design", "Calls", "Page matches", "Sale p95", "Index budget used"],
    [
        ("Original", "1,001", "Yes", "12,800 ms", "0 KiB"),
        ("Batch", "2", "Yes", "77 ms", "235 KiB"),
        ("Left join", "1", "Yes", "84 ms", "235 KiB"),
    ],
    [20, 12, 23, 18, 27],
    size=8.5,
)
body(
    "For both repairs, use one customer index, the ten highest spenders and a composite cursor. Replay Balanced. Both protect all payments. The model assigns a lower service cost to batching. Actual local timings can favor a different strategy."
)
body(
    "Require correct results, five or fewer calls, modeled p95 below 300 ms, payment success of at least 99.9%, at most 24 MiB of index storage and recovery within 30 seconds. Invalidate evidence when the relevant settings change."
)
note(
    "Measurement scope",
    "Time local execution and result handling separately from dataset generation and plan collection. Inspect DuckDB’s reported operators. Server saturation, connection counts and storage estimates are teaching models.",
)
end("Query acceptance tests", "../tests/query-forge.test.mjs")

page(
    "91   /   Phase 3.45     •     Benchrift Forge",
    "The Deadlock at Midnight",
    "At midnight, 487 of 500 database sessions are blocked while CPU use is only 24%. Help learners distinguish a long queue from a circular dependency and recover without losing money.",
)
req(
    [
        (
            "LOCK-01",
            "Protect a wallet transfer.",
            "Interrupt a debit. Compare automatic commit with rollback. Reject insufficient funds. Verify one receipt and 15,000 rupees after retry.",
        ),
        (
            "LOCK-02",
            "Claim seat A17 once.",
            "Interleave two four-step bookings. Reproduce a stale claim. Test all five protected strategies across 70 schedules. Explain shared, exclusive and intention locks with a compatibility matrix.",
        ),
        (
            "LOCK-03",
            "Trace and break cycles.",
            "Trace lock waits and cycles with depth-first search. Compare six victim rules. Retry after rollback and test ordered locking.",
        ),
        (
            "LOCK-04",
            "Compare isolation.",
            "Explore dirty reads, changing prices, phantom seats and write skew. Select protection for each case. Show how a snapshot changes which wallet version is visible. Label the teaching assumptions.",
        ),
        (
            "LOCK-05",
            "Rehearse recovery.",
            "Run a two-minute simulation. Adjust ordering, scope, protection, pool size, timeouts, retries and payment receipts. Compare six battle modes under common traffic. Disqualify unsafe runs.",
        ),
        (
            "LOCK-06",
            "Defend a repair.",
            "Keep a saved branch and export a puzzle for Free play. Require five correct answers and a 40-character reflection. Export transaction histories, evidence and a case study as JSON, Markdown, SVG or print.",
        ),
    ]
)
note(
    "Execution limits",
    "Run wallet SQL locally in DuckDB. Model interruptions, lock scheduling, isolation and sale workloads separately. Keep model metrics separate from SQL evidence.",
)
end("Lock Universe walkthrough", "deadlock-at-midnight.md")
page(
    "92   /   Reference experiment     •     Phase 3.45",
    "What happens when a lock is released?",
    "At 60 ms, A holds the wallet and needs the seat. B holds the seat and needs the coupon. C holds the coupon and needs the wallet. Abort C so B and A can finish. Retry C from the beginning.",
)
picture(
    "lock-universe.png",
    "The arrow points from a waiting transaction to the owner of the required lock.",
    206,
)
table(
    ["Sale policy", "Completed", "Cycles", "Rollbacks", "Wait p95"],
    [
        ("Original", "54,865", "980", "298,988", "682 ms"),
        ("Detect and retry", "101,500", "980", "980", "28 ms"),
        ("Ordered locks", "101,500", "0", "0", "28 ms"),
    ],
    [26, 21, 14, 21, 18],
    size=8.5,
)
body(
    "Run Speed with Maya’s settings. Change only the lock order to reproduce the detection case. Both protected runs handle all 101,500 originals. Twelve interrupted confirmations require retries. Reuse the same receipt to prevent duplicate charges."
)
body(
    "Require no invalid bookings, duplicate charges, lost money, unresolved cycles or exhausted requests. Target at least 99.9% completion, p95 below 250 ms, rollbacks below 2% of attempts and recovery under 30 seconds."
)
note(
    "Interpretation",
    "Count retries separately from original demand. A single request can roll back more than once. Detecting a cycle is compatible with a passing result when recovery preserves every business rule.",
)
end("Midnight acceptance tests", "../tests/deadlock-forge.test.mjs")

page(
    "93   /   Phase 3.46     •     Benchrift Forge",
    "The Infinite Event Loop",
    "A payment takes four milliseconds to execute but waits over eight seconds after it becomes eligible. Help a developer find what kept it waiting and protect checkout during a sale.",
)
req(
    [
        (
            "LOOP-01",
            "Predict callback order.",
            "Step through stack changes, microtasks, timers and output. Check a prediction against browser callbacks and eight examples. Accept only supported patterns. Label the Node.js comparison as a model.",
        ),
        (
            "LOOP-02",
            "Keep essential results.",
            "Compare six scheduling strategies. Adjust delays, failures, dependencies and concurrency. Keep three required results when Discount fails and finish within 1,000 ms.",
        ),
        (
            "LOOP-03",
            "Unblock the store.",
            "Identify a microtask that replaces itself. Compare six strategies. Restore cart input with a modeled wait of 16 ms or less. Keep recursive work inside the simulation.",
        ),
        (
            "LOOP-04",
            "Measure background work.",
            "Compare three small samples and three full worker runs. Require matching checksums within each group and evidence of buffer transfer. Support cancellation and a worker interruption.",
        ),
        (
            "LOOP-05",
            "Protect payments.",
            "Replay one million requests across eight categories. Track each original through completion, cancellation, loss or backlog. Apply safety checks before awarding points in six modes.",
        ),
        (
            "LOOP-06",
            "Explain the trade-off.",
            "Keep a local campaign, a saved branch and separate Free play. Require five correct answers and a reflection of at least 40 characters. Export JSON, Markdown, SVG and a printable case study.",
        ),
    ]
)
note(
    "Evidence boundaries",
    "The browser runs supported callback patterns and worker workloads. Checkout timing, starvation and sale traffic are simulations. No remote service or paid account is required.",
)
end("Runtime walkthrough", "infinite-event-loop.md")
page(
    "94   /   Reference experiment     •     Phase 3.46",
    "Why did the timer have to wait?",
    "In the default puzzle A and D print immediately. Promise reaction C runs when the script returns. The timer prints B last. Imagine C continuously scheduling another microtask. The timer would keep waiting.",
)
picture(
    "loop-universe.png",
    "Step through the script and watch C enter the microtask queue while B waits.",
    198,
)
table(
    ["Speed policy", "Completed", "Cancelled", "Lost", "Lag p95"],
    [
        ("Original", "205,000", "0", "795,000", "8,420 ms"),
        ("Maya", "989,200", "10,800", "0", "18 ms"),
        ("Keep stale work", "1,000,000", "0", "0", "18 ms"),
    ],
    [25, 21, 18, 18, 18],
    size=8.5,
)
body(
    "Run Speed with Maya’s settings. All 50,000 payments meet the deadline and all 120 health checks pass. Turn off cancellation to keep stale recommendations. The same pool can finish those too."
)
body(
    "Require at least 49,950 on-time payments, all health checks, p95 lag below 50 ms, recovery under 30 seconds and cost at most 100 credits. Reject loss, duplicate charges, starvation and unfinished work."
)
note(
    "Reading the results",
    "Lag describes the simulated event loop. It is sampled once per active second. Worker timings depend on the learner’s device and do not set the simulated capacity.",
)
end("Runtime acceptance tests", "../tests/loop-forge.test.mjs")

page(
    "95   /   Phase 3.47     •     Benchrift Forge",
    "The Connection Pool Crisis",
    "Checkout times out although SQL takes only 35 ms. A learner should explain who still owns each connection, repair the failure path and show that a sale can recover safely.",
)
req(
    [
        (
            "POOL-01",
            "Inspect one loan.",
            "Show all slots on one server. Trace arrivals, waits, queries and releases. Replay a previous loan. Compare disposable, single and pooled connections under identical demand.",
        ),
        (
            "POOL-02",
            "Investigate before acting.",
            "Offer Guided, Mystery and On Call. Hide the answer in seven case files until the learner gathers two sources and tests a cause. Assess mitigation and two team updates against a 15-minute deadline.",
        ),
        (
            "POOL-03",
            "Repair cleanup.",
            "Inject a decline, SQL error, provider timeout or exception. Distinguish a missing return from an open transaction. Show rollback and replacement when cleanup fails.",
        ),
        (
            "POOL-04",
            "Shorten occupancy.",
            "Allow dragging or clicking to move payment and notification work. Estimate average slot demand. Protect atomic writes and stable payment keys. Test server growth, reserves, queues and a proxy.",
        ),
        (
            "POOL-05",
            "Replay the sale.",
            "Simulate one million requests, including an outage and retries. Compare up to four saved policies on the same traffic. Require every safety check before awarding points.",
        ),
        (
            "POOL-06",
            "Defend a decision.",
            "Require investigation evidence, comparison, patch verification, a safe replay, seven answers and a 40-character reflection. Export Markdown, JSON, an SVG summary and printable postmortem.",
        ),
    ]
)
note(
    "Scope",
    "All evidence is simulated locally. The one-minute loan trace, archived investigation and five-minute sale are separate exercises. No production credentials or payment API are used.",
)
end("Incident walkthrough", "connection-pool-crisis.md")
page(
    "96   /   Reference experiment     •     Phase 3.47",
    "Why did the pool run dry?",
    "At 39.2 seconds, inspect slot 27. Request 3,328 waited 2,990 ms, ran 35 ms of SQL and waited 2,500 ms for a payment decline. Its handler ended without returning the loan.",
)
picture(
    "pool-universe.png",
    "Diamonds mark leaks. Select a slot to inspect its owner and replay earlier loans.",
    236,
)
table(
    ["Standard sale", "Completed", "Leaks", "Wait p95", "Credits"],
    [
        ("Original", "7,984", "17", "2,950 ms", "420"),
        ("Cleanup and key", "8,272", "0", "2,950 ms", "420"),
        ("Maya", "1,000,000", "0", "<50 ms", "450"),
    ],
    [29, 22, 13, 19, 17],
    size=8.5,
)
body(
    "Cleanup and a payment key prevent leaks and repeat charges. Maya also moves external work outside the loan, uses 36 slots per server, enables a proxy and backpressure, and stops immediate retries."
)
body(
    "Require 999,000 completions, acquisition p95 below 100 ms, recovery under 30 seconds and at most 500 credits. Preserve reserved capacity, atomic writes and unique charges. Leave no leaks or unresolved transactions."
)
note(
    "Measurement",
    "Wait uses 50 ms buckets for admitted requests. Check losses separately. Under Hidden peak, Maya completes 984,481 requests. Reducing SQL time to 25 ms restores full completion.",
)
end("Pool acceptance tests", "../tests/pool-forge.test.mjs")

page(
    "97   /   Phase 3.48     •     Benchrift Forge",
    "The Ghost Bug",
    "The shopper chose five headphones. The cart shows two. Help learners reproduce an intermittent error, identify the conflicting events and defend a repair that protects both storage and display.",
)
req(
    [
        (
            "GH-01",
            "Capture a failure.",
            "Simulate cart edits and delays. Run seeded batches in a worker. Pause, resume or cancel. Verify replay on up to 12 failures.",
        ),
        (
            "GH-02",
            "Replay the evidence.",
            "Record up to 24 actions with integer timings. Break, step and scrub through intent, commit and delivery. Show before and after values and causal links. Adjust timing without losing the original.",
        ),
        (
            "GH-03",
            "Reduce the recording.",
            "Validate GH1 and JSON. Delete actions until no single removal preserves the same failed rules. Save up to five branches.",
        ),
        (
            "GH-04",
            "Explore schedules.",
            "Offer six labs, Mystery and Nightmare. Explore 20 increment orders. Compare logging on 1,000 paired seeds.",
        ),
        (
            "GH-05",
            "Evaluate a repair.",
            "Synchronize three designs. Check storage and display across one million runs. Report failures by group, p95 and credits.",
        ),
        (
            "GH-06",
            "Share a test.",
            "Export a standalone Node test of the reduced example. Require a repaired fixture, passing challenge, six answers and a reflection of at least 40 characters for the printable report, Markdown and JSON.",
        ),
    ]
)
note(
    "Limits",
    "Replay checks final states in the GH1 simulation. Coverage is limited to the schedules tested.",
)
end("Debugging walkthrough", "ghost-bug.md")
page(
    "98   /   Reference experiment     •     Phase 3.48",
    "When the old request finishes last",
    "A starts at 0 ms and asks for two. B starts at 100 ms and asks for five. B commits at 180 ms and displays five at 220 ms. A overwrites the store at 800 ms and the screen at 840 ms.",
)
picture(
    "ghost-universe.png",
    "Select First conflict to inspect the old write. Drag its handle to change the order.",
    248,
)
table(
    ["Opening policy", "Stored", "Visible", "Expected", "Outcome"],
    [
        ("Original", "2", "2", "5", "Both wrong"),
        ("Cancel delivery", "2", "5", "5", "Storage wrong"),
        ("Maya", "5", "5", "5", "Pass"),
    ],
    [28, 15, 15, 17, 25],
    size=8.5,
)
body(
    "Use seed 847291 with the Mobile profile. The original fails 463,075 of one million runs. Maya passes all seven groups at 240 ms modeled p95 and 480 credits. Require zero violations, p95 below 250 ms and at most 600 credits."
)
note(
    "Observer effect",
    "Adding 80 ms before the second edit reduces failures from 310 to 24 in 1,000 paired tests. Changing the timing can hide a race. A durable repair checks the revision on write and guards the response.",
)
end("Replay acceptance tests", "../tests/ghost-forge.test.mjs")

page(
    "99   /   Phase 3.49     •     Benchrift Forge",
    "The Deployment That Broke Everything",
    "A release passes its checks. During the Friday sale, Android shoppers in India start seeing UPI payment timeouts. Can the learner ship a working version within the failure budget?",
)
req(
    [
        (
            "DEL-01",
            "Gate the release.",
            "Edit 15 pipeline stages by dragging or using buttons. Schedule independent checks together. Block invalid prerequisites, failed tests, timeouts and pending approvals.",
        ),
        (
            "DEL-02",
            "Compare rollouts.",
            "Replay a million requests across 720 seconds. Compare recreate, rolling, blue-green and canary releases on identical demand. Inspect both fleets and in-flight orders.",
        ),
        (
            "DEL-03",
            "Limit exposure.",
            "Choose audiences, sample size and observation time. Require all five groups before canary promotion. Support a pause, rollback or feature shutdown when signals deteriorate.",
        ),
        (
            "DEL-04",
            "Test recovery.",
            "Record commands on the timeline. Show the effect of delayed flags, draining and incompatible readers. Use DuckDB to test old and new queries against synthetic records.",
        ),
        (
            "DEL-05",
            "Explain the result.",
            "Report failures, latency, data integrity, recovery time and credits. Compare a saved plan with Maya. Keep the interview and written explanation alongside the evidence.",
        ),
        (
            "DEL-06",
            "Reproduce safely.",
            "Validate imported BRD1 plans. Offer four local branches, a postmortem, printable report, runbook, diagram, configuration and CI template. Keep all deployment commands simulated.",
        ),
    ]
)
note(
    "Release boundary",
    "Only the migration exercise executes SQL. All traffic, service state and costs are modeled locally. The exported CI file requires project-specific npm scripts.",
)
end("Release walkthrough", "deployment-crisis.md")
page(
    "100   /   Reference experiment     •     Phase 3.49",
    "How much traffic reached the bug?",
    "Use guided mode, seed 847291 and the UPI timeout. At 05:00 payments begin to fail. Watch the candidate separately because the healthy version still receives most requests.",
)
picture(
    "release-universe.png",
    "At 05:25 compare the two fleets and inspect the payment error rate.",
    215,
)
table(
    ["Plan", "Failures", "Recovery", "Credits", "Result"],
    [
        ("Original", "8,219", "420 s", "367", "Fail"),
        ("Guarded repair", "96", "2 s", "463", "Pass"),
        ("Maya preflight", "0", "0 s", "530", "Pass"),
    ],
    [30, 17, 20, 17, 16],
    size=8.5,
)
body(
    "Set the canary to 5%, require 2,000 samples over 45 seconds and enable automatic promotion, rollback and a follow-up hotfix. Maya prepares the fix before launch. Recovery measures the longest unhealthy interval."
)
note(
    "Acceptance",
    "Require a verified pipeline, 60 healthy seconds at full release, at most 500 failures within budget, no order defects, p95 under 250 ms, recovery under 60 seconds and at most 750 credits.",
)
end("Release acceptance tests", "../tests/release-forge.test.mjs")

page(
    "101   /   Phase 3.50     •     Benchrift LiveOps",
    "The Silent Outage",
    "Nexa shoppers report failed purchases during a sale. The on-call engineer must explain why every payment pod still passes its checks, restore checkout and share the customer impact.",
)
req(
    [
        (
            "OPS-01",
            "Start a shift.",
            "Offer Guided, Independent and Nightmare modes. Replay six minutes from a seed. Alert at 03:42:16 and pause in Guided. Let the learner acknowledge, change speed and rewind.",
        ),
        (
            "OPS-02",
            "Trace the failure.",
            "Link eight metrics, a map, logs, traces and deploys. Run DuckDB through the playhead. At 03:43:00 verify retries began at 03:42:16 and the pool filled at 03:42:51.",
        ),
        (
            "OPS-03",
            "Control production.",
            "Preview commands before execution. Model retries, connection pressure, added capacity, a circuit breaker, restarts and an eight-second rollback. Reject unknown commands.",
        ),
        (
            "OPS-04",
            "Coordinate a response.",
            "Ask four teammates for evidence or advice. Escalate to the incident lead, send a status update and record a diagnosis. Keep replies tied to the state when the question was asked.",
        ),
        (
            "OPS-05",
            "Confirm recovery.",
            "Require 20 consecutive healthy seconds with pool use below 85%. Score detection, investigation, protection, recovery, communication and efficiency. Hold the final score at zero until verified.",
        ),
        (
            "OPS-06",
            "Compare decisions.",
            "Preserve four branches locally. Compare outcomes at the same endpoint. Export replay JSON, timeline, cause diagram and a postmortem with runbook and interview prompts.",
        ),
    ]
)
note(
    "Execution boundary",
    "Apply bounded local actions only. No remote shell, production access, hosted model or outbound messages. Synthetic orders and costs are teaching assumptions.",
)
end("On-call walkthrough", "liveops.md")
page(
    "102   /   Reference experiment     •     Phase 3.50",
    "A healthy process can still lose orders",
    "Guided, seed 1050. At 03:42:16 the provider takes 900 ms. Checkout stops waiting at 800 ms. Three retries repeat the wait, holding connections until other orders start failing.",
)
picture(
    "live-ops.png",
    "At 03:43:00 all 100 database slots are busy. The payment pods still pass checks.",
    223,
)
table(
    ["Decision", "Orders lost", "Recovery", "Verified"],
    [
        ("No intervention", "32,780", "Unresolved", "No"),
        ("Rollback at 60 s", "3,029", "63 s", "Yes"),
        ("Limit at 20 s, roll back at 60 s", "2,641", "52 s", "Yes"),
        ("Raise timeout at 60 s", "2,330", "51 s", "Yes"),
    ],
    [46, 20, 20, 14],
    size=8.5,
)
body(
    "Measure recovery from the alert to the start of the final healthy period. Compare all plans at 03:48:00. Each failed order costs a modeled 250 rupees."
)
note(
    "Counterexample",
    "Repeat in Nightmare. A 1,200 ms timeout still expires. Rolling back restores 1,500 ms, allowing the slower provider to respond.",
)
end("LiveOps acceptance tests", "../tests/liveops.test.mjs")

page(
    "103   /   Phase 3.51     •     Benchrift LiveOps",
    "The Black Box",
    "Shoppers have payment receipts but no orders. The operator must prove what happened even when charts, logs and traces conceal the fault.",
)
req(
    [
        (
            "BOX-01",
            "Compare signals.",
            "Display the age of the last sample. Mark stale intervals. Unlock the draggable Reality Lens after a payment audit and three more clues. Rewinding must hide later evidence.",
        ),
        (
            "BOX-02",
            "Investigate in any order.",
            "Record six clues across metrics, log delivery, biased sampling, latency, payments and alerts. Compare the mean with P99. Test a diagnosis and ask Maya for guidance.",
        ),
        (
            "BOX-03",
            "Tune monitoring.",
            "Show collector saturation, sampling, retention, probe frequency and label costs. Enforce 750, 500 and 350 simulated credits in Guided, Independent and Nightmare.",
        ),
        (
            "BOX-04",
            "Reconcile charges.",
            "Run a DuckDB audit. Restore the order deadline before settlement. Assign each gap exactly one order or refund. Repeat settlement and verify no duplicate resolution or pending charge.",
        ),
        (
            "BOX-05",
            "Test prevention.",
            "Replay the rule on the untreated incident. Require a critical on-call alert within 30 seconds, no false pages and a signal that reflects purchases.",
        ),
        (
            "BOX-06",
            "Verify recovery.",
            "Require six clues, a correct diagnosis, tested alert, verified ledger, budget compliance and 20 consecutive healthy seconds. Compare four saved branches and export the review and evidence.",
        ),
    ]
)
note(
    "Scope",
    "The service, commands, alerts and customer data are simulated. Only the SQL workload runs against a real local database. No payments or notifications leave the browser.",
)
end("Investigation guide", "black-box.md")
page(
    "104   /   Reference experiment     •     Phase 3.51",
    "The dashboard missed 2,127 payments",
    "Guided, seed 1050. Pause at 09:17:00. The dashboard reports 100% success using a sample from 09:10:00. Actual order success is 83.1% in the current second.",
)
picture(
    "black-lens.png",
    "Move the divider to compare the stale sample with current order success.",
    222,
)
table(
    ["Checkpoint", "Expected result"],
    [
        (
            "Audit at second 60",
            "18,270 paid, 2,127 unmatched, 1,061,373 rupees exposed.",
        ),
        (
            "Restore the deadline",
            "Raise 800 ms to 1,600 ms. Preserve charges already taken.",
        ),
        ("Reconcile and recheck", "1,702 orders restored, 425 refunded, zero gaps."),
        (
            "Detect independently",
            "Above zero unmatched for 10 samples. Page at 09:16:29.",
        ),
        (
            "Apply balanced policy",
            "214 credits. Confirm a passing probe and 20 healthy seconds.",
        ),
    ],
    [35, 65],
    size=8.5,
)
body(
    "Keep the clock paused during repairs. Advance to 09:17:40. The reference review awards 979 of 1,000 points. The lost points reflect affected shoppers."
)
note(
    "Counterexample",
    "A dashboard that was already stale can raise a warning before the outage. It cannot establish when purchases started failing. Compare it with independent payment records.",
)
end("Black Box acceptance tests", "../tests/black-box.test.mjs")

page(
    "105   /   Phase 3.52     •     Benchrift LiveOps",
    "The Database Is Full",
    "Nexa has 101 GB free and 11 minutes before the festival sale. Protect paid orders, restore disk headroom and demonstrate that historical records remain recoverable.",
)
req(
    [
        (
            "DSK-01",
            "Locate the growth.",
            "Switch the eight allocations between capacity, growth, potential recovery and risk. Show physical free space, reusable pages and temporary reservations separately.",
        ),
        (
            "DSK-02",
            "Stabilize writes.",
            "Keep error logging, rotate old files, stop the reporting spill and catch up replica C. Block a passing review if required transaction history was destroyed.",
        ),
        (
            "DSK-03",
            "Schedule maintenance.",
            "Scale concurrent tasks by disk demand. Model locks, work space and prerequisites. Compare vacuum, an orders rewrite, index replacement and three expansion sizes.",
        ),
        (
            "DSK-04",
            "Verify the archive.",
            "Allow 2022 or 2023 to move to warm or cold storage. Compare a DuckDB test restore in both directions. A missing row must prevent release until the copy is repaired.",
        ),
        (
            "DSK-05",
            "Survive zero space.",
            "Continue after exhaustion. Cap the queue at 12,000. Count rejected shoppers separately from paid receipts. Allow repeated reconciliation without creating a second order.",
        ),
        (
            "DSK-06",
            "Prove recovery.",
            "Require healthy direct checkout for six ticks, matching receipts, verified release, safe maintenance, 15% free disk, lifecycle protection and budget compliance. Compare four saved plans.",
        ),
    ]
)
note(
    "Execution boundary",
    "DuckDB runs SQL on synthetic records. Storage sizes, replication, locks, costs, queued purchases and teammate replies are simulated locally.",
)
end("Storage walkthrough", "database-full.md")
page(
    "106   /   Reference experiment     •     Phase 3.52",
    "Recover without expanding the disk",
    "Use Guided, seed 1052. The volume opens at 1,947 of 2,048 GB. Growth of 9.2 GB per minute fills it at 21:00 on the ten-second clock if nobody intervenes.",
)
picture(
    "storage-atlas.png",
    "Switch to Growth. The orders allocation is largest but debug logs grow fastest.",
    202,
)
table(
    ["Time", "Action and acceptance result"],
    [
        (
            "20:49:00",
            "Audit growth and WAL. Keep errors. Start rotation, catch-up, report cancellation and the 2022 copy. Omit order 42.",
        ),
        ("20:50:00", "Start the scheduled vacuum. Obsolete slots can be reused."),
        (
            "21:02:20",
            "Detect one difference. Recopy and verify all 2,200 rows. Release 110 GB. Enable prevention. Free space reaches 679.5 GB.",
        ),
        (
            "21:30:00",
            "Confirm 190,130 orders and no gaps. The shift costs 90 credits. Free space is 666.2 GB. Another 123.4 GB is reusable inside the file.",
        ),
    ],
    [23, 77],
    size=8.5,
)
body(
    "With the default daily assumptions, the 30-day projection ends at 1,451.4 GB of demand. Forecast expansion costs are separate from the shift budget."
)
note(
    "Counterexample",
    "A stalled consumer can pin transaction logs. Deleting required history breaks recovery even if the volume has ample room. Rewind and repair replication instead.",
)
end("Storage acceptance tests", "../tests/storage-live.test.mjs")

page(
    "107   /   Phase 3.53     •     Benchrift LiveOps",
    "The Expired Certificate",
    "A customer sees a browser warning at midnight. The application looks healthy. Trace the first failed step and restore secure checkout in every region.",
)
req(
    [
        (
            "TLS-01",
            "Locate the broken connection.",
            "Show ten stages. Compare a new handshake with a reused socket. Stop before HTTP when validation fails. Keep device clock experiments separate from fleet metrics.",
        ),
        (
            "TLS-02",
            "Inspect the public certificate.",
            "Compare six endpoints with stored bundles. Show hostname, validity and issuer failures. Reject mismatched keys before activation.",
        ),
        (
            "TLS-03",
            "Test a DNS change.",
            "Keep two independent resolver timers per origin. Apply a new lifetime at refresh. Limit each destination to 450 completed requests per second.",
        ),
        (
            "TLS-04",
            "Repair renewal.",
            "Expose the retired zone. Require visible proof before issuance. Allow a DNS record or simulated HTTP file. Separate storage, staging and activation.",
        ),
        (
            "TLS-05",
            "Verify recovery.",
            "Probe both endpoints per region. Require 30 stable seconds after verification. Invalidate probes after deployment or route changes.",
        ),
        (
            "TLS-06",
            "Prevent recurrence.",
            "Test a year with an injected fault. Require a validated renewal, monitoring, escalation and a simulated team update for full credit. Preserve replay and comparison locally.",
        ),
    ]
)
note(
    "Execution boundary",
    "No network diagnostics or certificate authority calls. The optional DuckDB audit groups six synthetic rows in the browser. The console recognizes five fixed commands.",
)
end("Incident walkthrough", "expired-certificate.md")
page(
    "108   /   Reference experiment     •     Phase 3.53",
    "Why the checkout logs went quiet",
    "Run the guided incident. Measure fresh connections separately from completed checkouts. All times below are simulated seconds from 23:58 UTC.",
)
picture(
    "tls-journey.png",
    "Validation fails on a new Mumbai connection. HTTP and all later stages stay idle.",
    205,
)
table(
    ["Time", "Action and acceptance result"],
    [
        (
            "T+119",
            "All 1,000 fresh connections succeed. The legacy certificate expires one second later.",
        ),
        (
            "T+140",
            "Mumbai loses 400 and Singapore loses 284. Frankfurt still serves 316. Inspect validation and compare DNS records. Publish proof to the current zone.",
        ),
        (
            "T+170",
            "Issue the certificate. Activate Mumbai A to reach 516 successful connections. Replace the three remaining expired endpoints and probe all regions.",
        ),
        (
            "T+200",
            "Confirm 30 stable seconds. Run a year with daily checks, one edge per batch, monitoring and verification. Post the team update to reach 1,000 points.",
        ),
    ],
    [23, 77],
    size=8.5,
)
note(
    "Alternate branch",
    "Redirect Mumbai to Frankfurt at T+140. At T+240 the two caches agree. Of 716 trusted connections, only 450 complete checkout. The region is at capacity.",
)
end("TLS acceptance tests", "../tests/tls-live.test.mjs")

page(
    "109   /   Phase 3.54     •     Benchrift LiveOps",
    "The Day Time Broke",
    "All twelve servers respond, yet customers lose sessions. Investigate conflicting timestamps and restore reliable ordering before the midnight sale.",
)
req(
    [
        (
            "TIME-01",
            "Compare twelve clocks.",
            "Show three cities, a UTC reference, offset lanes, a historical graph and a pair comparison. Measure six drifting clocks in Guided and seven in Nightmare.",
        ),
        (
            "TIME-02",
            "Reconstruct order NX-82491.",
            "Offer drag and keyboard controls. Compare recorded, corrected, Lamport and vector values. Accept every ordering that puts each parent before its children.",
        ),
        (
            "TIME-03",
            "Explain customer impact.",
            "Test login, cart, payment, sale, lease and scheduled work. Keep slider experiments separate from fleet verification.",
        ),
        (
            "TIME-04",
            "Repair the reference.",
            "Require diagnosis and independent peers. Allow two isolated repairs at once. Penalize large live jumps. Compare wall and monotonic durations.",
        ),
        (
            "TIME-05",
            "Verify recovery.",
            "Require all twelve clocks aligned and six customer checks. In Independent and Nightmare, finish verification before midnight. Save a comparison and replay locally.",
        ),
        (
            "TIME-06",
            "Evaluate prevention.",
            "Compare nine policy controls over 33 incidents in a year. Support ten individual fault types and a mixed test. Show exposure and rejection counts for the worst day.",
        ),
    ]
)
note(
    "Execution boundary",
    "Simulate all clocks and seven terminal commands locally. Run optional DuckDB queries on fictional event records. Never change a device clock or contact a time service.",
)
end("Incident walkthrough", "day-time-broke.md")
page(
    "110   /   Reference experiment     •     Phase 3.54",
    "A payment before its order",
    "Start Guided at T+30. The sale begins at T+780. The incident uses accelerated clock drift and illustrative customer impacts.",
)
picture(
    "time-observatory.png",
    "Compare each service with the UTC reference, then record the differences.",
    245,
)
table(
    ["Point", "Acceptance result"],
    [
        (
            "Opening",
            "Six clocks disagree. Login succeeds 61.4% of the time and checkout succeeds 74.8%. Correcting the payment timestamp puts capture at T+14, after creation at T+8.",
        ),
        (
            "T+30 to 120",
            "Restore independent peers. Isolate Auth and Orders, Payments and Cart, then Sale and Leases. Advance 30 seconds per pair. Verify all six journeys.",
        ),
        (
            "Year test",
            "The resilient preset reduces simulated rejected sessions from 57,600 to 2,040, duplicate jobs from 33 to zero and ordering errors from 5,280 to zero.",
        ),
    ],
    [23, 77],
    size=8.5,
)
note(
    "Counterexample",
    "Stepping a live clock by more than two seconds loses the safe recovery points even when the final offset is zero. Rewind and isolate the server first.",
)
end("Time acceptance tests", "../tests/time-live.test.mjs")

page(
    "111   /   Phase 3.55     •     Benchrift LiveOps",
    "The Third-Party Meltdown",
    "Nexa receives 4,000 checkout attempts per second. A payment provider loses responses. Restore throughput while protecting customers from duplicate charges.",
)
req(
    [
        (
            "DEP-01",
            "Trace the dependency.",
            "Inspect eight services across health, latency, traffic, errors, cost and blast radius. Inject an outage. Show confirmed volume, fees and value at risk separately.",
        ),
        (
            "DEP-02",
            "Investigate five payments.",
            "Replay requests and delayed confirmations. Require provider evidence and the matching remedy. An unsafe retry across providers blocks full credit.",
        ),
        (
            "DEP-03",
            "Contain retries.",
            "Compare deadlines, retry budgets, backoff and jitter. Expose connection and queue limits. Show closed, open and half-open states with cooldown and recovery probes.",
        ),
        (
            "DEP-04",
            "Route new attempts.",
            "Preview six strategies. Apply over 30 seconds. Require at least 98% success, P95 below two seconds, fees at most 2.2% and no unsupported or overloaded traffic.",
        ),
        (
            "DEP-05",
            "Keep checkout usable.",
            "Configure eight fallback paths. Preserve fraud assessment and uncertain payments. Review the storefront and reconcile the opening batch before closing the incident.",
        ),
        (
            "DEP-06",
            "Test ten faults.",
            "Compare the opening and applied policies under identical stress. Report held demand, duplicate risks and approvals. Save a local comparison and export a replay.",
        ),
    ]
)
note(
    "Execution boundary",
    "All services and charges are fictional. Use the local DuckDB worker to compare 12,840 synthetic order and payment pairs. The eight commands never contact providers.",
)
end("Incident walkthrough", "third-party-meltdown.md")
page(
    "112   /   Reference experiment     •     Phase 3.55",
    "Why the breaker alone is insufficient",
    "Run Guided at T+12. Isolating PayNova protects connections but its share of traffic still needs a new destination.",
)
picture(
    "meltdown-tower.png",
    "PayNova loses or delays 71.5% of its 3,200 responses each second.",
    239,
)
table(
    ["Point", "Acceptance result"],
    [
        (
            "Opening",
            "Confirm 1,712 of 4,000 attempts per second. Investigate five exceptions. After reconciliation, one refund remains under settlement tracking.",
        ),
        (
            "T+42",
            "Apply guardrails at T+12. After 30 seconds, the breaker blocks normal PayNova calls. The original backup allocations handle only 800 attempts per second.",
        ),
        (
            "T+72",
            "Shift new requests over 30 seconds. SwiftPay takes 2,400 per second and LedgerPay takes 1,600. P95 reaches 320 ms and the blended fee is 2.10%.",
        ),
    ],
    [23, 77],
    size=8.5,
)
note(
    "Capacity limit",
    "Both backups are full. In the fivefold Game Day test, 16,000 of 20,000 attempts per second must wait. A passing result can still include substantial unmet demand.",
)
end("Dependency acceptance tests", "../tests/meltdown-live.test.mjs")

page(
    "113   /   Phase 3.56     •     Benchrift LiveOps",
    "The Runaway Cloud Bill",
    "Nexa’s 30-day forecast rises from INR 200,000 to INR 4,800,000. Explain the increase and bring the forecast within INR 300,000 while protecting reliability.",
)
req(
    [
        (
            "FIN-01",
            "Separate actual and projected cost.",
            "Show hourly cost, accrued charges, the live run rate and posted billing. Model 60 and 120 seconds of reporting delay in the harder modes. Currency conversion affects display only.",
        ),
        (
            "FIN-02",
            "Trace six spending increases.",
            "Connect logs, transfers, worker retries, compute, storage and replicas to their deployments. Reconcile 248 resources and 104,160 synthetic charges in local DuckDB.",
        ),
        (
            "FIN-03",
            "Test a smaller fleet.",
            "Preview all thirteen controls. Test peak demand and spot interruptions. Deploy to 10%, 50% and 100% at ten-second intervals. Preserve audit records, events, data placement and backups.",
        ),
        (
            "FIN-04",
            "Compare architecture costs.",
            "Inspect cost, usage, excess spending and risk by component. Count transfer once. Compare successful order cost, customer cost and contribution at fixed demand.",
        ),
        (
            "FIN-05",
            "Defend the finance proposal.",
            "Use live budget and test evidence. Require a standby, 25% peak headroom, at least 99.95% modeled availability and a P95 no higher than 250 ms.",
        ),
        (
            "FIN-06",
            "Test the next 365 days.",
            "Replay twelve monthly faults. Allow at most one breach. Reject automatic production shutdown. Support local comparison and JSON, CSV, Markdown and SVG exports.",
        ),
    ]
)
note(
    "Model boundary",
    "The browser uses fictional prices, currency rates and capacity estimates. It cannot query a provider account or modify infrastructure. Historical records stay fixed after rollout.",
)
end("FinOps walkthrough", "runaway-cloud-bill.md")
page(
    "114   /   Reference experiment     •     Phase 3.56",
    "What a smaller fleet can sustain",
    "Start Guided. Compare the INR 320,000 already accrued with the forecast for the next 30 days. A successful rollout changes only future spending.",
)
picture(
    "finops-overview.png",
    "The weekend rollout coincides with a sharp rise in projected spending.",
    218,
)
table(
    ["Point", "Acceptance result"],
    [
        (
            "Opening",
            "Verify INR 4,600,000 in excess spending and 42 missing owners. Attach the six findings and assign owners from the service directory.",
        ),
        (
            "T+30",
            "Apply the balanced draft after both tests. Expect INR 269,760 per 30 days, 50% peak headroom, 163 ms P95 and INR 0.26976 per successful order.",
        ),
        (
            "Annual replay",
            "With safe controls and an INR 300,000 limit, expect INR 3,511,540 for the year. December is the only breach at INR 421,752. Maturity reaches 95 of 100.",
        ),
    ],
    [23, 77],
    size=8.5,
)
note(
    "Counterexample",
    "Removing the standby lowers the bill but sacrifices recovery coverage. Deleting protected snapshots also prevents full credit, even after a later rollout fixes the configuration.",
)
end("FinOps acceptance tests", "../tests/finops-live.test.mjs")

page(
    "115   /   Phase 3.57     •     Benchrift LiveOps",
    "The Great Migration",
    "Keep checkout open while moving Nexa’s orders. Learners must show which database owns writes and prove that every acknowledged change can survive a switch.",
)
req(
    [
        (
            "MIG-01",
            "Find the stalled copy",
            "Show snapshot progress separately from pending changes. Inspect eight partitions, restart stopped workers and compare a maintenance window, dual writes and change data capture.",
        ),
        (
            "MIG-02",
            "Prove integrity",
            "Offer ten local SQL investigations. Include an equal-count trap. Repair eight defects and require six passing checks at matching positions. Invalidate evidence after a fault or repair.",
        ),
        (
            "MIG-03",
            "Protect readers",
            "Keep both schemas available. Backfill the new fields and retire old readers. Compare at least 750 shadow reads before routing traffic. Block early removal of old columns.",
        ),
        (
            "MIG-04",
            "Transfer writes",
            "Require all reads on the destination, a checkpoint, reverse replication and P95 latency at or below 250 ms. Queue writes during a fence. Release them to the original writer after five seconds if transfer fails.",
        ),
        (
            "MIG-05",
            "Recover safely",
            "Inject a slow query ten seconds after promotion. Reject rollback until the old database has caught up and passed verification. Target zero lost writes and recovery within 60 seconds.",
        ),
        (
            "MIG-06",
            "Demonstrate recovery",
            "Patch the query and repeat the rollout. Require all ten rehearsals for full credit. Support three difficulties, replay, local comparisons and downloadable evidence.",
        ),
    ]
)
note(
    "Model boundary",
    "The 680 GB workload runs on counters. DuckDB-Wasm checks a smaller synthetic sample on demand. No external database, account or paid infrastructure is required.",
)
end("Migration walkthrough", "great-migration.md")
page(
    "116   /   Reference experiment     •     Phase 3.57",
    "Can we switch back?",
    "Use Guided mode. Keep time paused between steps. A successful backup alone cannot recover orders placed after the switch.",
)
picture(
    "migration-control.png",
    "At opening, 11,000 snapshot rows are still missing. The live stream also trails by 144,000 changes.",
    206,
)
table(
    ["Time", "Action and acceptance result"],
    [
        (
            "T+0 to 60",
            "Restart partition 04 with eight workers. Expect 54,000 pending at 30 seconds and zero at 48. Find order 41 missing and order 71 extra despite equal counts. Repair all eight cases and run six checks.",
        ),
        (
            "T+60 to 65",
            "Expand, backfill and retire legacy readers. Shadow 20% of reads for five seconds. Advance reads to 100%, save a checkpoint, arm reverse capture, fence and promote.",
        ),
        (
            "T+65 to 85",
            "Pause reverse capture for ten seconds. At 820 ms latency, block rollback with 30,000 changes outstanding. Resume for ten seconds. Verify the source, fence, switch back and patch the query.",
        ),
        (
            "T+90",
            "Repeat the read rollout and promote again. Pass ten rehearsals. Expect both positions at 414,000, recovery in ten seconds and 1,000 points.",
        ),
    ],
    [23, 77],
    size=8.5,
)
note(
    "Why it works",
    "Eight workers apply 6,000 changes per second while customers add 3,000. Each second removes 3,000 from the queue.",
)
end("Migration acceptance tests", "../tests/migration-live.test.mjs")
page(
    "117   /   Phase 3.58     •     Benchrift LiveOps",
    "The Backup That Never Worked",
    "Recover Nexa after a maintenance job damages 2.4 million records. A restore can finish while the recovery still lacks thousands of legitimate orders.",
)
req(
    [
        (
            "BKR-01",
            "Contain damage",
            "Model incoming requests, rejected writes and propagation. Require isolation, an independent queue and stopped replication. Losing containment discards the sandbox.",
        ),
        (
            "BKR-02",
            "Select a base",
            "Inspect 30 jobs and trace full, differential and incremental dependencies. Surface missing files, failed checksums, unavailable keys and regional outages. Reject an unusable chain.",
        ),
        (
            "BKR-03",
            "Recover to a second",
            "Zoom, pin and compare timestamps. Restore into isolation with explicit disk, bandwidth, worker and log replay limits. Report elapsed time, queued work and simulated cost.",
        ),
        (
            "BKR-04",
            "Rescue valid events",
            "Exclude destructive writes, preserve parent order, deduplicate payments and reconcile refunds. Fill log gaps from receipts. Replaying the damaging job must fail verification.",
        ),
        (
            "BKR-05",
            "Verify and reopen",
            "Use eight local SQL checks. Require zero discrepancies before increasing reads. Hold payments and background jobs until full release. Measure recovery against 20, 10 or 5 minutes by difficulty.",
        ),
        (
            "BKR-06",
            "Prove resilience",
            "Compare backup plans, run ten drills and model 40 incidents over 365 days. Require all drills and annual incidents to pass for the prevention goal. Preserve replay, comparison and report exports.",
        ),
    ]
)
note(
    "Evidence boundary",
    "Local DuckDB queries inspect synthetic ledger tables and a summarized damage batch. File transfers, queue release, outages and costs are modeled. No production systems are accessed.",
)
end("Recovery walkthrough", "backup-recovery.md")
page(
    "118   /   Reference experiment     •     Phase 3.58",
    "Which orders survived?",
    "Start Guided at 02:17 UTC. Keep playback paused. The upper clock controls incident time. The historical cursor chooses which version of the data to restore.",
)
picture(
    "backup-time.png",
    "The integrity drop marks the maintenance job at 02:15. Pin a point on either side to compare damage.",
    143,
)
table(
    ["Stage", "Action and acceptance result"],
    [
        (
            "Contain",
            "Isolate production, queue requests and stop replication. Select 02:14:59. Trace B4 through missing B6. Select the remote B2 differential and its B3 full base.",
        ),
        (
            "Restore",
            "Use eight workers, 4 GB/s, 800 GB disk and 60× log replay. Expect 766 GB and 207 seconds. The queue holds 8,280 new requests. The restored ledger lacks 18,420 orders.",
        ),
        (
            "Fail safely",
            "Replay without filters. Expect 84 duplicate payments, 12 orphans, 248 missing refunds and 2.4 million damaged records. Reject rollout.",
        ),
        (
            "Recover",
            "Enable all five protections and replay. Run SQL, verify eight zero results and advance five stages. Release the queue only at 100%.",
        ),
        (
            "Prevent",
            "Use daily full copies and tests, five-minute increments, five-second logs, 30 days of history, two regions, immutable copies and hot standby. Pass all drills and all 40 annual incidents for 1,000 points.",
        ),
    ],
    [22, 78],
    size=8.5,
)
note(
    "Accounting check",
    "Each synthetic payment adds 50,000 paise. Each refund subtracts 10,000. Compare the recovered net amount with 16,890 payments and 248 refunds.",
)
end("Recovery acceptance tests", "../tests/backup-live.test.mjs")
page(
    "119   /   Phase 3.59     •     Benchrift LiveOps",
    "The Configuration Catastrophe",
    "Investigate an outage without a code deployment. Separate the desired configuration from the values that actually govern checkout.",
)
req(
    [
        (
            "CFG-01",
            "Inspect the fleet",
            "Show 5, 8 or 12 regions with 100, 500 or 2,000 servers. Inspect a server, trace timeout precedence and distinguish the three causal changes from unrelated catalog edits.",
        ),
        (
            "CFG-02",
            "Limit exposure",
            "Keep customer buckets stable on retries. Support region and audience filters, an emergency bypass, regional isolation and a freeze. Label the user and revenue estimates.",
        ),
        (
            "CFG-03",
            "Prove delivery",
            "Model push, polling, cached values, disconnected clients and old software. Query server records locally with DuckDB. Count regional overrides even when the base version matches.",
        ),
        (
            "CFG-04",
            "Verify recovery",
            "Replay checkout under the chosen settings. Require a recorded trace, agreement across every region and removal of emergency controls before starting the employee canary.",
        ),
        (
            "CFG-05",
            "Release in stages",
            "Observe employees and six public cohorts. Require a clean final window. Excessive latency, errors or duplicate payments must pause or reverse the rollout.",
        ),
        (
            "CFG-06",
            "Prevent recurrence",
            "Test a draft against configurable safety rules. Run ten drills, compare saved runs and export evidence. Allow separate experiments up to 100 million simulated customers.",
        ),
    ]
)
note(
    "Evidence boundary",
    "Aggregate customer impact, delivery timing, latency and INR values are model estimates. DuckDB queries temporary server rows. Only the checkout flag drives incident failures.",
)
end("Configuration walkthrough", "configuration-catastrophe.md")
page(
    "120   /   Reference experiment     •     Phase 3.59",
    "When rollback reports success",
    "Start Guided at 18:42. Keep the clock paused between actions. One global flag exposes ten million customers to a new checkout with a 300 ms deadline.",
)
picture(
    "config-map.png",
    "The opening fleet shows a cached value, a local override, a disconnected region and an old client.",
    179,
)
table(
    ["Stage", "Action and acceptance result"],
    [
        (
            "Investigate",
            "Select Mumbai and inspect a server. Identify timeout, activation and exposure changes. Trace customer 48291. An 840 ms response misses the deadline.",
        ),
        (
            "T+0 to 30",
            "Reduce exposure to 1%, publish v42 and advance 30 seconds. SQL should count 40 on v42 and 60 on v43. Mumbai still overrides the timeout. Expect 80 servers differing and 35,280 customers affected.",
        ),
        (
            "Repair",
            "Clear Mumbai and refresh Singapore. Repair and refresh London and Virginia. Verify all 100 servers on v42 and confirm checkout.",
        ),
        (
            "Canary",
            "Inject slow payments for one 60-second window and verify automatic rollback. Remove the fault. Observe employees and 1%, 5%, 10%, 25%, 50% and 100% for 60 seconds each.",
        ),
        (
            "T+510",
            "Enable ten safeguards with default settings. Run all drills. Expect 1,000 points, zero baseline drift and a modeled 0.03% error rate for the repaired feature.",
        ),
    ],
    [22, 78],
    size=8.5,
)
note(
    "Acceptance distinction",
    "A successful central update is only the first step. A version acknowledgement can still conceal a conflicting local value.",
)
end("Configuration acceptance tests", "../tests/config-live.test.mjs")
page(
    "121   /   Technical contract",
    "Data and execution boundaries",
    "Distinguish shareable links, editable projects, local sessions and exported reports.",
)

body(
    "Load labs on demand. Read saves only for domains with local data. DuckDB uses a worker."
)
table(
    ["Record", "Location and lifetime", "User contract"],
    [
        (
            "Playground run",
            "Local storage plus versioned input URL.",
            "Reopening recomputes estimates. Validate limits and version. Handle missing or unreadable storage.",
        ),
        (
            "Benchmark",
            "One worker and in-memory results. Export JSON before replacing the run.",
            "Include units, configuration, plans, checks and samples. Keep setup separate from timed work.",
        ),
        (
            "Canvas moment",
            "Versioned link containing replay state.",
            "Recreate route choices, tick and selected shopper on the same application version.",
        ),
        (
            "Studio project",
            "Local version 1 design with JSON import and export.",
            "Save regional, payment, booking and consensus policies. Validate project imports.",
        ),
        (
            "Interview",
            "IndexedDB on this browser. Session memory if unavailable.",
            "Resume or delete locally. Exported JSON includes the conversation and scratchpad.",
        ),
        (
            "Review / Architect",
            "Local forks, journals and JSON exports.",
            "Restore local designs and evidence. Ripple excludes practice posts, images and account activity from project exports.",
        ),
        (
            "Incident report",
            "Temporary history with a downloadable JSON summary.",
            "Keep replays temporary. Studio imports only designs.",
        ),
    ],
    [22, 35, 43],
)
head("Simulation invariants")
body(
    "Payments and bookings use 10 ms steps. Consensus uses 25 ms. Regions, shards, traffic and routing use 100 ms. Chaos uses one second. Keep outcomes reproducible with stable IDs, independent of node position."
)
body(
    "Keep running timers intact. Batch simultaneous tests. Ignore stale observations when deciding whether to close a circuit."
)
note(
    "Data handling",
    "No account or analytics required. Exports may contain identifying names. Clearing browser data can erase work.",
)
end("Studio persistence", "studio.md")

page(
    "122   /   Nonfunctional requirements",
    "Quality and operating limits",
    "Bound work on each device. Explain interrupted experiments and keep core interactions accessible.",
)
table(
    ["ID", "Requirement", "Acceptance or release check"],
    [
        (
            "NFR-01",
            "Operate without a paid runtime service.",
            "Keep core assets local. Ask before fetching AI files. No API key or telemetry.",
        ),
        (
            "NFR-02",
            "Keep benchmarks interruptible.",
            "Load the engine on demand. Stop on cancel, invalid evidence, worker failure or the two-minute limit. Offer a smaller catalog on constrained devices.",
        ),
        (
            "NFR-03",
            "Bound incident execution.",
            "Traffic 735k, chaos 300k, regions 100k, shards 72k, routing 30k, cache 14.9k, seats and payments 10k, traces 5k, scaling 2,480, recovery 2k, retries 1k.",
        ),
        (
            "NFR-04",
            "Support keyboard and small-screen use.",
            "Keep an alternative to dragging, visible focus, named inputs and text for color-coded states. Check representative flows at 320, 390 and 1,360 px.",
        ),
        (
            "NFR-05",
            "Preserve theme and motion preferences.",
            "Keep light and dark appearance usable, animate from the toggle and respect reduced motion. A user can pause or step through the incident.",
        ),
        (
            "NFR-06",
            "Handle malformed or missing data.",
            "Reject invalid projects, unsafe IDs, out-of-range settings and bad links. Preserve valid drafts. Keep drafts in memory if writes fail.",
        ),
        (
            "NFR-07",
            "Make every metric interpretable.",
            "Label estimates, device timings and simulated incident results. Display units and count repeat attempts separately. A capped run must not appear fully recovered.",
        ),
    ],
    [17, 32, 51],
)
head("Hosting readiness")
body("Check deep links, MIME types and budget for the 36 MB uncompressed Wasm file.")
note(
    "Release boundary",
    "Validate on low-memory devices and other browsers before promising broad support. Hosting and future compute may carry costs.",
)
end("Repository and build instructions")

page(
    "123   /   Product validation",
    "How to judge success",
    "A successful session ends with a defensible decision. Opening the simulator or finishing an animation alone gives little evidence of learning.",
)
head("Proposed pilot measures")
table(
    ["Measure", "How to count it", "Review target"],
    [
        (
            "Primary outcome",
            "Participants who choose an intervention, justify it with two numbers and name one trade-off, divided by all who start.",
            "At least 4 of 5 participants in a first moderated pilot.",
        ),
        (
            "Activation",
            "First-time users who change one input and explain its effect without help.",
            "4 of 5 within five minutes.",
        ),
        (
            "Evidence literacy",
            "Participants who distinguish a modeled average, a local measurement and simulated capacity.",
            "4 of 5 during a short debrief.",
        ),
        (
            "Recovery literacy",
            "Participants who identify the false return and explain why one probe can mislead.",
            "4 of 5 before seeing the reference answer.",
        ),
        (
            "Portability",
            "Participants who reproduce a comparison from a shared moment or a design file.",
            "4 of 5 without facilitator help.",
        ),
    ],
    [25, 47, 28],
)
head("Study plan")
body(
    "Recruit five beginner developers for the first usability round. Ask them to choose a strategy at 700 searches/s, explain shopper #87 and resolve False Recovery. Rotate the order of the last two tasks. Record completion, wrong turns, time and what each participant says."
)
body(
    "Score the primary task with one point each for a policy, two correct figures and a stated cost. Count a pass only at three points. Record dropouts in the denominator. Review confusing controls before recruiting a second group."
)
note(
    "Measurement status",
    "All targets are proposed. There is no measured user baseline or adoption claim. Start with consent-based observation and anonymous notes. A small pilot identifies usability issues and cannot estimate population-wide success.",
)
end("Validation hypothesis", "vision.md")

page(
    "124   /   Delivery",
    "Release and verification plan",
    "Merge criteria protect the simulated results and the learner journey. Public hosting requires a separate operational review.",
)
head("Release gates")
table(
    ["Gate", "Evidence and owner", "Decision"],
    [
        (
            "G1   Model",
            "Engineering runs npm test. Check workload correctness, queues, deadlines, stale probes and deterministic forks.",
            "Block a release on any wrong reference result, lost request or incorrect winner.",
        ),
        (
            "G2   Interface",
            "QA runs npm run test:browser. This builds the app and exercises Chrome journeys, keyboard controls, themes and automated accessibility checks.",
            "Resolve regressions, unexpected network requests, unusable controls or broken exports.",
        ),
        (
            "G3   Product",
            "Maintainer follows the first-run guide from an empty profile, tests a custom design and reads the reports.",
            "Require an understandable recovery decision and accurate evidence labels. Review with learners.",
        ),
        (
            "G4   Public launch",
            "Maintainer selects a host, checks Wasm delivery, privacy, browser support, bandwidth limits and an earlier working release.",
            "Approve publishing separately. Retain the last verified static build for rollback.",
        ),
    ],
    [20, 45, 35],
)
head("Regression checklist")
body(
    "01   Reopen a saved and shared run. Cancel and rerun a benchmark. Check plans and JSON."
)
body(
    "02   Follow #87. Repair a Studio fork. Export and import it. Check the traffic settings."
)
body(
    "03   Verify recovery, routing #148, scaling #313 and the stock conflict at 300 ms."
)
body(
    "04   Verify all Forge incidents and exports, queues, refunds, traces, BR-1507, stale fills, BR-6901, elections, H12, failback, SQL, chaos, Maya offline and AI fallback. Check 600 credits, link races, stock, Orbit, Pulse, Dash, Drift, Ripple, Universe, career backups, rollback, festival replay and HQ migration."
)
note(
    "Rollback and support",
    "If published assets fail, restore the prior build as a unit. Preserve version 1 project compatibility. Ask for a minimal synthetic design, browser version, steps and expected result. Do not request sensitive production data.",
)
end("Browser regression suite", "../tests/browser.mjs")

page(
    "125   /   Roadmap and governance",
    "What comes next",
    "Expand the architecture lab only where users can observe a new engineering decision. Keep the free educational path independent of future hosted compute.",
)
head("Proposed roadmap  /  no delivery dates committed")
table(
    ["Candidate", "Learning outcome", "Dependency or decision gate"],
    [
        (
            "Local code experiments",
            "Compare candidate implementations against the same tests on a selected revision.",
            "Obtain explicit permission, isolate execution, set limits, record provenance and require human review.",
        ),
        (
            "Hosted coding agents",
            "Run comparable experiments for authorized users in isolated workspaces.",
            "Validate demand and costs first. Require identity, isolation, cleanup, quotas, spend controls and review before external writes.",
        ),
    ],
    [25, 35, 40],
)
head("Risks and open decisions")
body(
    "Misleading precision. Keep models visibly labeled and retain verified fixtures. Decide whether each future scenario needs a calibration exercise or only a qualitative lesson."
)
body(
    "Correctness. A closed stock count can hide invalid receipts. Always compare the order log with the initial inventory. Recheck refunds against credits. Look for rare slow traces even when P99 is low."
)
body(
    "Interaction complexity. Test whether users can distinguish the current policy from a pending change. Test whether learners can distinguish starting from ready, and explain the 34.4 extra credits spent to serve 588 more shoppers."
)
body(
    "Public access. Select a static host after measuring bandwidth. Decide which browsers to support and whether moderated studies answer the learning questions before proposing analytics."
)
note(
    "Change control",
    "Revision 1.55 adds Phase 3.59 and supersedes the Phase 3.58 baseline. Revise the acceptance fixtures, walkthroughs and this document together when simulation behavior changes.",
)
end("Product direction", "vision.md")
assert n == 126
c.save()
