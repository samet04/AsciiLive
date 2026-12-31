//! Video-Rahmen: Abtastung mit Schleife und Pause, Herunterrechnung aufs Zell-Raster.
use std::sync::OnceLock;
use super::{glyph_for_luminance, Grid};

/// Ein dekodierter Rahmen als RGB8-Pixel.
pub struct Frame {
    pub rgb: Vec<u8>,
    pub w: u32,
    pub h: u32,
}

/// Zeigt nacheinander die Rahmen eines Videos und schleift am Ende von vorn.
pub struct Sampler {
    pub frames: usize,
    pos: usize,
    paused: bool,
}

impl Sampler {
    pub fn new(frames: usize) -> Sampler {
        Sampler { frames, pos: 0, paused: false }
    }

    pub fn set_paused(&mut self, paused: bool) {
        self.paused = paused;
    }

    /// Liefert den gerade zu zeigenden Rahmenindex; ohne Pause rückt er weiter und schleift.
    pub fn next(&mut self) -> usize {
        let i = self.pos;
        if !self.paused && self.frames > 0 {
            self.pos = (self.pos + 1) % self.frames;
        }
        i
    }
}

/// Gamma-Tabelle wie cells.js (pow 0.6, gain 1.25): Blockhelligkeit auf Punktschwelle 0..1.
fn gamma() -> &'static [f32; 256] {
    static G: OnceLock<[f32; 256]> = OnceLock::new();
    G.get_or_init(|| {
        let mut t = [0f32; 256];
        for (i, v) in t.iter_mut().enumerate() {
            *v = ((i as f32 / 255.0).powf(0.6) * 1.25).min(1.0);
        }
        t
    })
}

/// Bayer 4x4 als Schwellen (0..1), Phase je Subzelle
const BAYER: [f32; 16] = [
    0.03125, 0.53125, 0.15625, 0.65625, 0.78125, 0.28125, 0.90625, 0.40625, 0.21875, 0.71875,
    0.09375, 0.59375, 0.96875, 0.46875, 0.84375, 0.34375,
];

/// Rechnet einen Rahmen blockweise aufs Zell-Raster um: je Zelle acht Subzellen (2x4),
/// Gamma + Bayer-Dithering setzen Braille-Punkte, die Farbe kommt getönt aus dem Block.
pub fn frame_to_grid(f: &Frame, grid: &mut Grid, cell: u32) {
    let cell = cell.max(1) as usize;
    let cols = (f.w as usize / cell).max(1);
    let rows = (f.h as usize / cell).max(1);
    if grid.cols as usize != cols || grid.rows as usize != rows {
        grid.resize(cols as u32, rows as u32);
    }
    let gam = gamma();
    for ry in 0..rows {
        for rx in 0..cols {
            // Blockmittel als Tönung, Aufhellung wie cells.js (boost)
            let x1 = ((rx + 1) * cell).min(f.w as usize);
            let y1 = ((ry + 1) * cell).min(f.h as usize);
            let (mut r, mut g, mut b, mut n) = (0u32, 0u32, 0u32, 0u32);
            for y in (ry * cell)..y1 {
                for x in (rx * cell)..x1 {
                    let i = (y * f.w as usize + x) * 3;
                    r += f.rgb[i] as u32;
                    g += f.rgb[i + 1] as u32;
                    b += f.rgb[i + 2] as u32;
                    n += 1;
                }
            }
            let (r, g, b) = if n > 0 { (r / n, g / n, b / n) } else { (0, 0, 0) };
            let mx = r.max(g).max(b) as f32;
            let boost = if mx <= 0.0 { 1.0 } else { (255.0 / mx).min(1.35 + 60.0 / mx) };
            let tone = |v: u32| ((v as f32 * boost).min(255.0)) as u32;
            let c = ry * cols + rx;
            let mut bits = 0u32;
            if cell >= 4 {
                for sy in 0..4usize {
                    for sx in 0..2usize {
                        let x0 = rx * cell + (sx * cell) / 2;
                        let x1 = rx * cell + ((sx + 1) * cell) / 2;
                        let y0 = ry * cell + (sy * cell) / 4;
                        let y1 = ry * cell + ((sy + 1) * cell) / 4;
                        let (mut s, mut m) = (0u32, 0u32);
                        for y in y0..y1.min(f.h as usize) {
                            for x in x0..x1.min(f.w as usize) {
                                let i = (y * f.w as usize + x) * 3;
                                s += (f.rgb[i] as u32 * 299 + f.rgb[i + 1] as u32 * 587 + f.rgb[i + 2] as u32 * 114) / 1000;
                                m += 1;
                            }
                        }
                        if m == 0 {
                            continue;
                        }
                        // Punktdichte wie cells.js: Pegel 0..7, Bayer streut die Schwelle
                        let lum = (s / m) as usize;
                        let g7 = (lum as f32 / 255.0).powf(0.6) * 7.74;
                        if g7 > 7.0 * BAYER[((ry * 4 + sy) & 3) * 4 + ((rx * 2 + sx) & 3)] {
                            bits |= if sx == 0 { [1u32, 2, 4, 64][sy] } else { [8u32, 16, 32, 128][sy] };
                        }
                    }
                }
                grid.chars[c] = if bits == 0 { 0 } else { (10 + bits) as u16 };
            } else {
                // kleine Zellen: Helligkeitsrampe
                let lum = (r * 299 + g * 587 + b * 114) / 1000;
                grid.chars[c] = glyph_for_luminance((gam[(lum as usize).min(255)] * 255.0) as u8);
            }
            grid.rgba[c] = (tone(r) << 24) | (tone(g) << 16) | (tone(b) << 8) | 255;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn gray(v: u8) -> Frame {
        Frame { rgb: vec![v; 4 * 4 * 3], w: 4, h: 4 }
    }

    #[test]
    fn sampler_advances_and_loops() {
        let mut s = Sampler::new(3);
        assert_eq!(s.next(), 0);
        assert_eq!(s.next(), 1);
        assert_eq!(s.next(), 2);
        assert_eq!(s.next(), 0);
    }

    #[test]
    fn sampler_holds_while_paused() {
        let mut s = Sampler::new(3);
        assert_eq!(s.next(), 0);
        s.set_paused(true);
        assert_eq!(s.next(), 1);
        assert_eq!(s.next(), 1);
        s.set_paused(false);
        assert_eq!(s.next(), 1);
        assert_eq!(s.next(), 2);
    }

    #[test]
    fn grid_follows_luminance_and_tints_from_the_frame() {
        let mut f = gray(0);
        for y in 0..4 {
            for x in 2..4 {
                let i = (y * 4 + x) * 3;
                let v = if y < 2 { 128 } else { 255 };
                f.rgb[i] = v;
                f.rgb[i + 1] = v;
                f.rgb[i + 2] = v;
            }
        }
        let mut grid = Grid::new(2, 2);
        frame_to_grid(&f, &mut grid, 2);
        // dunkle Zelle links oben, helle rechts unten, mittlere daneben
        assert!(grid.chars[0] < grid.chars[1]);
        assert!(grid.chars[1] < grid.chars[3]);
        assert_eq!(grid.chars[0], 0);
        assert_eq!(grid.chars[3], 9);
    }

    #[test]
    fn tint_copies_frame_color_into_every_cell() {
        let mut f = gray(128);
        for i in 0..16 {
            f.rgb[i * 3] = 200;
            f.rgb[i * 3 + 1] = 100;
            f.rgb[i * 3 + 2] = 50;
        }
        let mut grid = Grid::new(2, 2);
        frame_to_grid(&f, &mut grid, 2);
        // Tönung mit dem cells.js-Boost: hellste Kanal < 255 wird angehoben
        for c in 0..4 {
            assert_eq!(grid.rgba[c] >> 24, 255);
            assert_eq!((grid.rgba[c] >> 16) & 0xff, 127);
            assert_eq!((grid.rgba[c] >> 8) & 0xff, 63);
        }
        assert!(grid.chars.windows(2).all(|w| w[0] == w[1]));
    }

    #[test]
    fn grid_resizes_to_the_frame_resolution() {
        let mut grid = Grid::new(4, 4);
        let f = gray(10);
        frame_to_grid(&f, &mut grid, 2);
        assert_eq!((grid.cols, grid.rows), (2, 2));
        assert_eq!(grid.chars.len(), 4);
    }
}