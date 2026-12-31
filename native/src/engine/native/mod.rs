//! Der native Wallpaper-Pfad: Zell-Raster und Helligkeit-zu-Glyph-Zuordnung.
//! Die CPU füllt nur dieses Raster; der Renderer zeichnet alle Glyphen aus dem Atlas.
pub mod video;
pub mod atlas;
pub mod render;
pub mod mf;
pub mod wallpaper;

/// Pro Zelle ein Glyphen-Index (in den kombinierten Zeichensatz) und ein premultipliziertes RGBA8-Farbwort.
pub struct Grid {
    pub cols: u32,
    pub rows: u32,
    pub chars: Vec<u16>,
    pub rgba: Vec<u32>,
}

impl Grid {
    pub fn new(cols: u32, rows: u32) -> Grid {
        let n = cols as usize * rows as usize;
        Grid { cols, rows, chars: vec![0; n], rgba: vec![0; n] }
    }

    /// Für eine neue Zellgröße neu allozieren; Inhalt wird nullt.
    pub fn resize(&mut self, cols: u32, rows: u32) {
        self.cols = cols;
        self.rows = rows;
        let n = cols as usize * rows as usize;
        self.chars.clear();
        self.chars.resize(n, 0);
        self.rgba.clear();
        self.rgba.resize(n, 0);
    }
}

/// Geordnet von leer bis dicht; der Index ist die Dichte des Glyphen für eine Helligkeitsstufe.
pub const GLYPH_RAMP: &str = " .:-=+*#%@";

/// Atlas-Zeichenbestand: Rampe plus alle 256 Braille-Muster (Index 10 + Punktbits),
/// die der Video-Pfad als 2x4-Punkte-Halbton nutzt.
pub fn atlas_chars() -> Vec<char> {
    let mut v: Vec<char> = GLYPH_RAMP.chars().collect();
    v.extend((0u32..256).map(|b| char::from_u32(0x2800 + b).unwrap_or(' ')));
    v
}

/// Bildest Helligkeit 0..255 auf einen Index der Glyphen-Rampe (monoton).
pub fn glyph_for_luminance(l: u8) -> u16 {
    let n = GLYPH_RAMP.len();
    ((l as usize * n) / 256).min(n - 1) as u16
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grid_has_one_slot_per_cell() {
        let g = Grid::new(4, 3);
        assert_eq!(g.chars.len(), 12);
        assert_eq!(g.rgba.len(), 12);
        assert_eq!((g.cols, g.rows), (4, 3));
    }

    #[test]
    fn resize_reallocates_and_zeroes() {
        let mut g = Grid::new(4, 4);
        g.chars[0] = 9;
        g.rgba[0] = 0xff00ff00;
        g.resize(2, 3);
        assert_eq!(g.chars.len(), 6);
        assert_eq!(g.rgba.len(), 6);
        assert_eq!(g.chars.iter().sum::<u16>(), 0);
        assert_eq!(g.rgba.iter().sum::<u32>(), 0);
    }

    #[test]
    fn ramp_is_monotonic_and_spans_the_range() {
        let mut prev = u16::MIN;
        let mut first = None;
        let mut last = None;
        for l in 0..=255u8 {
            let g = glyph_for_luminance(l);
            assert!(g < GLYPH_RAMP.len() as u16);
            assert!(g >= prev);
            prev = g;
            if l == 0 {
                first = Some(g);
            }
            if l == 255 {
                last = Some(g);
            }
        }
        assert_ne!(first.unwrap(), last.unwrap());
    }
}