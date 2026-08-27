#!/usr/bin/env python3
"""Generate 组织架构图.png in the reference chart style."""

from PIL import Image, ImageDraw, ImageFont

# Reference palette sampled from the example chart
BG = (0, 0, 0, 255)
BOX = (68, 132, 255, 255)
LINE = (67, 166, 255, 255)
TEXT = (255, 255, 255, 255)

FONT_PATH = "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc"

# Draw at 2x then downscale for crisp edges
SCALE = 2
OUT_W, OUT_H = 2400, 900
W, H = OUT_W * SCALE, OUT_H * SCALE


def font(size):
    return ImageFont.truetype(FONT_PATH, size * SCALE)


def text_wh(fnt, s):
    bbox = fnt.getbbox(s)
    return bbox[2] - bbox[0], bbox[3] - bbox[1]


def wrap_by_width(fnt, text, max_w):
    if not text:
        return []
    lines, cur = [], ""
    for ch in text:
        trial = cur + ch
        if text_wh(fnt, trial)[0] <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = ch
    if cur:
        lines.append(cur)
    return lines


def draw_rect(draw, xy, fill=BOX):
    x0, y0, x1, y1 = xy
    draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=fill)


def vline(draw, x, y0, y1, width=2):
    w = width * SCALE
    draw.line([(x, y0), (x, y1)], fill=LINE, width=w)


def hline(draw, x0, x1, y, width=2):
    w = width * SCALE
    draw.line([(x0, y), (x1, y)], fill=LINE, width=w)


def draw_centered_lines(draw, box, lines, fonts, gap=6):
    """lines: list of str; fonts: list of ImageFont (or one font for all)."""
    x0, y0, x1, y1 = box
    if isinstance(fonts, ImageFont.FreeTypeFont):
        fonts = [fonts] * len(lines)
    gap_px = gap * SCALE
    heights = []
    sizes = []
    for s, fnt in zip(lines, fonts):
        tw, th = text_wh(fnt, s)
        sizes.append((tw, th))
        heights.append(th)
    total_h = sum(heights) + gap_px * (len(lines) - 1 if lines else 0)
    cy = y0 + (y1 - y0 - total_h) // 2
    cx = (x0 + x1) // 2
    y = cy
    for (tw, th), s, fnt in zip(sizes, lines, fonts):
        # Micro Hei bbox y0 is often slightly negative; use anchor mm via manual
        draw.text((cx - tw // 2, y - fnt.getbbox(s)[1]), s, font=fnt, fill=TEXT)
        y += th + gap_px


def box_text(draw, xy, title, subtitle, title_font, sub_font, pad=16):
    x0, y0, x1, y1 = xy
    draw_rect(draw, xy)
    max_w = (x1 - x0) - 2 * pad * SCALE
    title_lines = wrap_by_width(title_font, title, max_w)
    sub_lines = wrap_by_width(sub_font, subtitle, max_w) if subtitle else []
    lines = title_lines + sub_lines
    fonts = [title_font] * len(title_lines) + [sub_font] * len(sub_lines)
    draw_centered_lines(draw, xy, lines, fonts, gap=8)


def main():
    img = Image.new("RGBA", (W, H), BG)
    draw = ImageDraw.Draw(img)

    sub_f = font(22)
    name_f = font(22)
    small_f = font(16)
    header_f = font(32)

    s = SCALE
    margin_x = 8 * s
    top_w, top_h = 1140 * s, 110 * s
    top_x = (W - top_w) // 2
    top_y = 24 * s
    top = (top_x, top_y, top_x + top_w, top_y + top_h)

    deputies = [
        ("副组长：迟晓旭", "党委书记、副局长"),
        ("副组长：王建和", "党委副书记、副局长"),
        ("副组长：高妍岭", "党委委员、纪委书记"),
        ("副组长：乌恩图", "党委委员、副局长"),
        ("副组长：特木其勒", "呼和浩特分局党委书记、局长"),
        ("副组长：胡文强", "包头分局党委书记、局长"),
        ("副组长：张世君", "乌兰察布分局党委书记、局长"),
    ]
    n_dep = len(deputies)
    dep_gap = 8 * s
    dep_h = 120 * s
    dep_w = (W - 2 * margin_x - (n_dep - 1) * dep_gap) // n_dep
    dep_y = top_y + top_h + 70 * s
    dep_boxes = []
    for i in range(n_dep):
        x0 = margin_x + i * (dep_w + dep_gap)
        dep_boxes.append((x0, dep_y, x0 + dep_w, dep_y + dep_h))

    members = [
        ("冯世君", "党群工作处负责人"),
        ("黄东", "办公室主任"),
        ("金黎光", "人事教育处处长"),
        ("李树阁", "资源保护处处长"),
        ("邹晓林", "经营管理处处长"),
        ("张俊华", "科研监测处处长"),
        ("张新宇", "生态修复处处长"),
        ("刘梦全", "执法监督处负责人"),
    ]
    mem_header_w, mem_header_h = 300 * s, 90 * s
    mem_header_x = (W - mem_header_w) // 2
    mem_header_y = dep_y + dep_h + 70 * s
    mem_header = (
        mem_header_x,
        mem_header_y,
        mem_header_x + mem_header_w,
        mem_header_y + mem_header_h,
    )

    cols = 4
    cell_gap = 8 * s
    grid_w = 1680 * s
    cell_w = (grid_w - (cols - 1) * cell_gap) // cols
    cell_h = 120 * s
    grid_x = (W - grid_w) // 2
    grid_y = mem_header_y + mem_header_h + 60 * s
    mem_boxes = []
    for i, _ in enumerate(members):
        r = i // cols
        c = i % cols
        x0 = grid_x + c * (cell_w + cell_gap)
        y0 = grid_y + r * (cell_h + cell_gap)
        mem_boxes.append((x0, y0, x0 + cell_w, y0 + cell_h))

    # --- connectors ---
    line_w = 2
    top_cx = (top[0] + top[2]) // 2
    top_bottom = top[3]
    bus_y = (top_bottom + dep_y) // 2
    dep_centers = [(b[0] + b[2]) // 2 for b in dep_boxes]

    vline(draw, top_cx, top_bottom, bus_y, line_w)
    hline(draw, dep_centers[0], dep_centers[-1], bus_y, line_w)
    for cx in dep_centers:
        vline(draw, cx, bus_y, dep_y, line_w)

    # lower bus under all deputies, then down to 成员
    lower_bus_y = (dep_y + dep_h + mem_header_y) // 2
    for cx in dep_centers:
        vline(draw, cx, dep_y + dep_h, lower_bus_y, line_w)
    hline(draw, dep_centers[0], dep_centers[-1], lower_bus_y, line_w)
    mem_cx = (mem_header[0] + mem_header[2]) // 2
    vline(draw, mem_cx, lower_bus_y, mem_header_y, line_w)

    # 成员 header to grid bus
    grid_bus_y = (mem_header[3] + grid_y) // 2
    vline(draw, mem_cx, mem_header[3], grid_bus_y, line_w)
    top_row_centers = [(b[0] + b[2]) // 2 for b in mem_boxes[:cols]]
    hline(draw, top_row_centers[0], top_row_centers[-1], grid_bus_y, line_w)
    for cx in top_row_centers:
        vline(draw, cx, grid_bus_y, grid_y, line_w)
    # verticals between the two member rows
    for c in range(cols):
        upper = mem_boxes[c]
        lower = mem_boxes[c + cols]
        cx = (upper[0] + upper[2]) // 2
        vline(draw, cx, upper[3], lower[1], line_w)

    # --- boxes (drawn after lines so they sit on top of connectors) ---
    box_text(draw, top, "组长：牛喜山", "党委副书记、局长", header_f, sub_f)

    for box, (title, sub) in zip(dep_boxes, deputies):
        box_text(draw, box, title, sub, name_f, small_f, pad=10)

    box_text(draw, mem_header, "成员", "", header_f, sub_f)

    for box, (name, role) in zip(mem_boxes, members):
        box_text(draw, box, name, role, name_f, small_f)

    out = img.resize((OUT_W, OUT_H), Image.Resampling.LANCZOS).convert("RGB")
    dest = "/workspace/组织架构图.png"
    out.save(dest, "PNG", optimize=True)
    print("wrote", dest, out.size)


if __name__ == "__main__":
    main()
