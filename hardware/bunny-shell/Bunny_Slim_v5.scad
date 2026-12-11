// Bunny hairclip shell v5, millimeters.
// v5 changes vs v4 (from Alexia's v3 photos/feedback):
//  - Symmetric: the head is centered on the screen window again (no lopsided face).
//  - Tighter: side walls 1.3 mm, battery room 28.6 mm wide.
//  - Ears hollowed out from the inside (less plastic = cheaper), still closed from the outside.
//  - Floor ribs + an inside wall stop the battery and board sliding.
//  - 4 SCREWS instead of snaps (2 at the left end, 1 hidden inside each hollow ear): M2 x 8 mm self-tapping (for plastic) pan-head screws,
//    put in from the back. They thread into posts on the front piece.
// v4 changes vs v3:
//  - Much smaller and thinner: walls hug the board + battery (head 66 x 32 mm, ~20 mm deep vs 24.5).
//  - USB-C port moved to the RIGHT end (seen from the front), snug opening + recess for the cable plug.
//  - v3's loose flat divider is replaced by a stiff "tray": plate + two side rails.
//    The rails hold the board so it can't slide sideways, and the tray itself is a snug
//    fit in the back with small crush ribs (sand the ribs if it's too tight).
//  - Screen window is exactly the v3 window (43.5 x 23.5, same spot over the pixels).
// Board geometry from LILYGO's official model: dimensions/t-display-s3-full.stp.
// Coordinates: x = right (seen from the front), y = up (ears), z = toward the viewer.
// Front face of the clip is at z = total_depth.
$fn = 48;

// ---------- the parts you might tweak ----------
battery_l      = 48;    // v5.1: Alexia measured 47, Rokland lists 49 (±2). Using 48 as the middle.
battery_w      = 28;
battery_t      = 7.8;   // Rokland 1100 mAh. A thinner battery shrinks everything (see notes).
battery_room   = 0.4;   // extra space above the battery
battery_w_room = 28.6;  // inside width (battery is 28 wide)
skin           = 1.3;   // plastic in front of the screen glass (same as v3)
floor_t        = 1.2;   // back wall behind the battery
plate_t        = 1.2;   // tray plate
plate_gap      = 1.8;   // space between board back and tray plate (small chips)
side_wall      = 1.3;
rib            = 0.3;   // crush ribs on the tray outside
ear_depth      = 99;    // v5: ears full thickness like v3 (clamped to the head depth below)
seam           = 2.2;   // front piece thickness

// ---------- screen window (unchanged from v3) ----------
window_width  = 43.5;
window_height = 23.5;

// ---------- board (T-Display S3), board turned so USB-C points right ----------
board_glass_to_back = 6.38;   // glass front face to PCB back face
pcb_t   = 1.2;
usb_x   = 34.74;              // USB-C face, x
far_x   = -27.24;             // other end of the board, x
board_w = 26.4;               // gap between rails (glass is 25.95)
ledge_in = 12.1;              // rails step in under the PCB edge (PCB rests on it)
usb_d   = skin + (6.38 - 2.73);  // USB center depth from the front face

// ---------- derived ----------
pocket_x0 = -(usb_x + 0.15);   // v5: symmetric around the screen
pocket_x1 = usb_x + 0.15;
pocket_l  = pocket_x1 - pocket_x0;
cx        = (pocket_x0 + pocket_x1) / 2;
d_pcb     = skin + board_glass_to_back + 0.05;    // PCB back, depth from front
d_plate0  = d_pcb + plate_gap;
d_plate1  = d_plate0 + plate_t;
d_floor   = d_plate1 + battery_t + battery_room;
total_depth = d_floor + floor_t;
head_w = pocket_l + 2 * side_wall;
head_h = battery_w_room + 2 * side_wall;
function Z(d) = total_depth - d;   // depth from front -> z

echo(str("TOTAL DEPTH = ", total_depth, " mm, head ", head_w, " x ", head_h));

module rrect(w, h, r, c = [0, 0]) {
    translate(c) offset(r = r) square([w - 2 * r, h - 2 * r], center = true);
}
face_grow = 2.1;     // v5.1: rounder face. Grows 2.1 mm each side so the 10 mm corners keep 1 mm+ walls
module head2d() { rrect(head_w + 2 * face_grow, head_h + 2 * face_grow, 10, [cx, 0]); }
module ears2d() {
    // v5: Alexia's v3 ears, same size and shape (v3 head top was y=24: ears at 29 and 28)
    // v5.2: balanced ears, mirror images of each other (v3 shape, both tilted 12 deg outward)
    for (sx = [-1, 1]) translate([sx * 19.5, head_h / 2 + face_grow + 5]) rotate(-sx * 12) scale([0.55, 1]) circle(r = 15.5);
}
module outline2d(ears = true) {
    offset(r = 2) offset(delta = -2) union() { head2d(); if (ears) ears2d(); }
}
module pocket2d() { rrect(pocket_l, battery_w_room, 1, [cx, 0]); }

// Extrude a 2D shape from z0 to z1 with rounded top and/or bottom edges.
module rounded_slab(z0, z1, rt = 0, rb = 0, n = 6) {
    function ins(r, s) = r - sqrt(r * r - pow(r - s, 2));
    if (rb > 0) for (i = [0:n-1])
        translate([0, 0, z0 + i * rb / n])
            linear_extrude(height = rb / n + 0.001) offset(delta = -ins(rb, (i + 0.5) * rb / n)) children();
    translate([0, 0, z0 + rb]) linear_extrude(height = z1 - z0 - rb - rt) children();
    if (rt > 0) for (i = [0:n-1])
        translate([0, 0, z1 - (i + 1) * rt / n])
            linear_extrude(height = rt / n + 0.001) offset(delta = -ins(rt, (i + 0.5) * rt / n)) children();
}

// USB-C: snug hole for the metal plug, plus a shallow recess so the plug's rubber head can sit close.
module usb_cut() {
    end = cx + head_w / 2;
    // through hole (plug metal is 8.4 x 2.6)
    translate([pocket_x1 - 1, 0, Z(usb_d)]) rotate([0, 90, 0])
        linear_extrude(height = 10) rotate(90) rrect(9.4, 3.8, 1.6);
    // recess for the cable's plug head, leaves 0.9 mm of wall; square top so no slivers at the seam
    translate([pocket_x1 + 0.9, 0, Z(usb_d)]) rotate([0, 90, 0])
        linear_extrude(height = 10) rotate(90) union() {
            rrect(12.6, 6.4, 3.0);
            translate([-6.3, 0]) square([12.6, 3.2]);
        }
}

wall_x1 = far_x - 0.15;          // inside wall face the board stops against
wall_x0 = wall_x1 - 1.2;
screw_pos = [[(pocket_x0 + wall_x0) / 2, 8], [(pocket_x0 + wall_x0) / 2, -8],
             [-19.8, head_h / 2 + face_grow + 5.5], [19.8, head_h / 2 + face_grow + 5.5]];   // 2 at the left end + 1 hidden inside each hollow ear
peg_pos = [];
pad_h = 2.0;                      // floor pad under the left screws
d_post_end = d_floor - pad_h - 0.1;   // front posts stop just above the pads
module screw_cut() {   // from the back: counterbore for the head + clearance hole
    for (p = screw_pos) translate([p[0], p[1], 0]) {
        translate([0, 0, -1]) cylinder(d = 4.4, h = 1 + 1.5);
        translate([0, 0, -1]) cylinder(d = 2.4, h = Z(d_post_end) + 1.1);
    }
}

// v5: hollow ears. Pockets open toward the seam, so no powder gets trapped in printing.
module ear_hollow2d(post_d = 0) {
    difference() {
        offset(delta = -1.2) difference() { outline2d(); offset(delta = 1.2) head2d(); }
        if (post_d > 0) for (p = screw_pos) translate(p) circle(d = post_d);
    }
}

module front() {
    difference() {
        union() {
            rounded_slab(Z(seam), Z(0), rt = 1.0) outline2d();
            // screw posts (the screws bite into these)
            for (p = screw_pos) translate([p[0], p[1], Z(d_post_end)]) cylinder(d = 5.0, h = d_post_end - seam + 0.01);
        }
        // pocket under the skin: board glass sits against the skin, tray rails come up into it
        translate([0, 0, Z(seam) - 1]) linear_extrude(height = seam - skin + 1) difference() { pocket2d(); for (p = screw_pos) translate(p) circle(d = 5.2); }
        translate([0, 0, Z(seam) - 1]) linear_extrude(height = 1 + seam - 1.3) ear_hollow2d(5.2);
        // screen window, exactly v3 size and place
        translate([0, 0, Z(0) - 5]) linear_extrude(height = 10) rrect(window_width, window_height, 0.8);
        usb_cut();
        // pilot holes for the self-tapping screws (stop 1.2 mm under the front face)
        for (p = screw_pos) translate([p[0], p[1], Z(d_post_end) - 0.1]) cylinder(d = 1.7, h = d_post_end - 1.2 + 0.1);
    }
}

battery_stop_x = wall_x1 + battery_l + 0.6;   // v5.1: stop rib just past the battery end
module back() {
    difference() {
        union() {
            difference() {
                union() {
                    rounded_slab(Z(total_depth), Z(seam), rb = 1.5) head2d();
                    // thinner ears, joined to the head
                    rounded_slab(Z(min(ear_depth, total_depth)), Z(seam), rb = 1.5) outline2d();
                }
                // one pocket for battery + tray + board
                translate([0, 0, Z(d_floor)]) linear_extrude(height = d_floor) pocket2d();
                translate([0, 0, Z(min(ear_depth, total_depth) - floor_t)]) linear_extrude(height = total_depth) ear_hollow2d();
                // v5.1: hollow the extra plastic in the rounder walls (hidden under the front piece)
                translate([0, 0, Z(d_floor)]) linear_extrude(height = total_depth) difference() {
                    offset(delta = -1.2) head2d();
                    offset(delta = 1.2) pocket2d();
                    translate([pocket_x1 - 2, -8]) square([10, 16]);   // keep solid around the USB-C hole
                }
            }
            // inside wall: board and battery stop here; the space past it holds the left screws
            translate([wall_x0, -battery_w_room / 2 - 0.01, Z(d_floor) - 0.01]) cube([1.2, battery_w_room + 0.02, d_floor - seam - 1.0 + 0.01]);   // v5.1: 1 mm lower, the tray tab sits on top
            // floor pads under the left screws
            for (p = screw_pos) translate([p[0], p[1], Z(d_floor) - 0.01]) cylinder(d = 6.6, h = pad_h + 0.01);
            // v5.1: legs that hold the tray up at the USB end, so it doesn't rest on the battery
            for (sy = [-1, 1]) translate([28, sy > 0 ? battery_w_room / 2 - 1.3 : -battery_w_room / 2 - 0.01, Z(d_floor) - 0.01])
                cube([4, 1.31, d_floor - d_plate1 - 0.05 + 0.01]);
            // battery stop ribs (gap in the middle for the wires)
            for (s = [-1, 1]) translate([battery_stop_x, s > 0 ? 9.0 : -battery_w_room / 2 - 0.01, Z(d_floor) - 0.01])
                cube([1.6, battery_w_room / 2 - 9.0 + 0.01, 3]);
        }
        screw_cut();
        usb_cut();
    }
}

// Tray = the new divider. Plate over the battery + two rails that hold the board.
tray_w = battery_w_room - 0.3;
tray_x0 = wall_x1 + 0.15;
tray_x1 = pocket_x1 - 0.35;
plate_x1 = 21.0;   // plate stops before the battery wires and the tall parts at the USB end
rail_t = (tray_w - board_w) / 2;
module tray() {
    zt = Z(skin + 0.05);   // rails reach up to the front skin
    zb = Z(d_plate1);
    difference() {
        union() {
            // plate
            translate([tray_x0, -tray_w / 2, zb]) cube([plate_x1 - tray_x0, tray_w, plate_t]);
            for (s = [-1, 1]) {
                // rail wall
                translate([tray_x0, s > 0 ? board_w / 2 : -tray_w / 2, zb])
                    cube([tray_x1 - tray_x0, rail_t, zt - zb]);
                // ledge the PCB rests on
                translate([tray_x0, s > 0 ? ledge_in : -tray_w / 2, zb])
                    cube([tray_x1 - tray_x0, tray_w / 2 - ledge_in, Z(d_pcb + 0.05) - zb]);
                // crush ribs, outside (grip the shell) and inside (grip the glass)
                for (x = [-20, 2, 24]) {
                    translate([x - 0.5, s > 0 ? tray_w / 2 - 0.01 : -tray_w / 2 - rib + 0.01, zb])
                        cube([1, rib, zt - zb]);
                    translate([x + 6, s > 0 ? board_w / 2 - 0.1 : -board_w / 2 - 0.01, Z(d_pcb - pcb_t - 0.3)])   // v5.1: looser, ~0.12 mm room each side
                        cube([1, 0.11, zt - Z(d_pcb - pcb_t - 0.3)]);
                }
            }
            // v5.1: tab that hooks over the top of the inside wall, so the tray hangs on the wall
            //        at this end instead of resting on the battery
            translate([wall_x0 + 0.1, -tray_w / 2, Z(seam + 1.0) + 0.05]) cube([wall_x1 - wall_x0 - 0.15, tray_w, zt - Z(seam + 1.0) - 0.05]);
            for (sy = [-1, 1]) translate([wall_x0 + 0.1, sy > 0 ? board_w / 2 : -tray_w / 2, Z(seam + 1.0) + 0.05])
                cube([tray_x0 - wall_x0 + 1, rail_t, zt - Z(seam + 1.0) - 0.05]);
        }
        // holes for the taller chips on the back of the board
        for (h = [[4.5, 11, -4.2, 4.2], [16.5, 21.5, -6.5, -3], [13, 16.7, 6.2, 12.0]])
            translate([h[0], h[2], zb - 1]) cube([h[1] - h[0], h[3] - h[2], plate_t + 2]);
        // notch for a part that sits right at the board edge (near the USB end, bottom side)
        translate([19.3, -tray_w / 2 - 1, Z(d_plate0) - 0.01]) cube([7.9, tray_w / 2 + 1 - 11.3, d_plate0 - d_pcb + 0.6]);
        // (v5.1: finger notch removed; lift the tray by its wall tab)
    }
}

// ---------- hardware preview (not printed) ----------
// Board = LILYGO's official T-Display S3 model (T-Display-S3_LILYGO_official.stl, same folder),
// turned so USB-C is on the right and the lit pixels sit exactly under the window.
module board_hw() {
    color([0.12, 0.12, 0.16])
        multmatrix([[0, -1, 0, 33.54], [-1, 0, 0, 0], [0, 0, -1, total_depth - skin - 0.05 - 6.38], [0, 0, 0, 1]])
            import("T-Display-S3_LILYGO_official.stl");
    // lit screen area (170 x 320 px, 42.7 x 22.7 mm) shown in white
    color("White") translate([0, 0, Z(skin + 0.05) - 0.02]) linear_extrude(0.03) square([42.72, 22.68], center = true);
}
module battery_hw() {
    x0 = wall_x1 + 0.1;
    color("Silver") translate([x0, -battery_w / 2, Z(d_floor) + 0.01]) cube([battery_l, battery_w, battery_t]);
    // wires: battery end -> JST plug on the back of the board (near the USB end)
    for (w = [[-7.5, "Red"], [-9.5, "Black"]]) color(w[1]) hull() {
        translate([x0 + battery_l, w[0], Z(d_floor) + battery_t / 2]) sphere(d = 1.2, $fn = 12);
        translate([30.5, w[0], Z(d_plate1) + 0.5]) sphere(d = 1.2, $fn = 12);
    }
}

part = "assembly";     // "front", "back", "divider" (tray), "assembly", "cutaway_side", "cutaway_end"
exploded = false;
show_hardware = true;  // show the board + battery in the assembly and cutaways
cut_y = 0;             // cutaway_side: slice position across the clip (0 = middle)
cut_x = 10;            // cutaway_end: slice position along the clip
module everything() {
    color("Wheat") back();
    color("SkyBlue") tray();
    color("Ivory") front();
    if (show_hardware) { board_hw(); battery_hw(); }
}
if (part == "front") front();
if (part == "back") back();
if (part == "divider") tray();
if (part == "cutaway_side") difference() { everything(); translate([-100, cut_y, -50]) cube([200, 100, 100]); }
if (part == "cutaway_end")  difference() { everything(); translate([cut_x, -100, -50]) cube([100, 200, 100]); }
if (part == "assembly") {
    if (show_hardware && !exploded) { board_hw(); battery_hw(); }
    color("Wheat") back();
    color("SkyBlue") translate([0, 0, exploded ? 12 : 0]) tray();
    color("Ivory") translate([0, 0, exploded ? 30 : 0]) front();
}
