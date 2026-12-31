//! Glyphen-Atlas: zerlegt Zeichen in eine einzeilige Bitmap-Textur, mit Kasten als Ersatz.
use std::collections::HashMap;
use crate::engine::text::{Coverage, Fonts};

pub struct Atlas {
    pub cell: u32,
    pub w: u32,
    pub h: u32,
    /// premultiplizierte RGBA8-Pixel; eine Zeile, die Zellen nebeneinander
    pub rgba: Vec<u8>,
    /// Zeichencode zu Zellen-Index
    pub index: HashMap<u32, u16>,
    /// Index der Kasten-Zelle für Zeichen ohne Glyph
    pub box_index: u16,
}

fn blit(rgba: &mut [u8], stride: usize, cell: usize, slot: usize, cov: &Coverage) {
    let cx = slot as i32 * cell as i32 + (cell as i32) / 2;
    let cy = (cell as i32) / 2;
    for py in 0..cov.h as i32 {
        for px in 0..cov.w as i32 {
            let v = cov.data[py as usize * cov.w as usize + px as usize];
            if v == 0 {
                continue;
            }
            let x = cx + cov.x + px;
            let y = cy + cov.y + py;
            if x < 0 || y < 0 || x as usize >= stride || y as usize >= cell {
                continue;
            }
            let p = (y as usize * stride + x as usize) * 4;
            rgba[p] = v;
            rgba[p + 1] = v;
            rgba[p + 2] = v;
            rgba[p + 3] = v;
        }
    }
}

/// Rastert `chars` nebeneinander in `cell` große Zellen; die erste Familie ist primär,
/// fehlende Zeichen greift der System-Fallback von `text.rs`, ganz fehlende werden zum Kasten.
pub fn build(cell: u32, chars: &[char], families: &[&str]) -> Atlas {
    let cell = (cell.max(1)) as usize;
    let box_index = chars.len() as u16;
    let stride = cell * (chars.len() + 1);
    let mut rgba = vec![0u8; stride * cell * 4];
    let mut fonts = Fonts::new();
    let fam = families.first().copied().unwrap_or("consolas");
    let mut font = fonts.parse(&format!("{cell}px \"{fam}\""));
    let mut index = HashMap::new();
    for (i, &c) in chars.iter().enumerate() {
        if c.is_whitespace() {
            index.insert(c as u32, i as u16);
            continue;
        }
        if !fonts.knows(&mut font, c) {
            index.insert(c as u32, box_index);
            continue;
        }
        if let Some(k) = fonts.render(&mut font, &c.to_string(), 0.0, 0.0, 1, 1, [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], None) {
            if k.data.iter().any(|&v| v > 0) {
                blit(&mut rgba, stride, cell, i, &k);
            }
            index.insert(c as u32, i as u16);
        } else {
            index.insert(c as u32, box_index);
        }
    }
    // Kasten als Rahmen in der letzten Zelle
    let bx = box_index as usize * cell;
    for k in 0..cell {
        for (x, y) in [(bx + k, 0), (bx + k, cell - 1), (bx, k), (bx + cell - 1, k)] {
            let p = (y * stride + x) * 4;
            rgba[p] = 255;
            rgba[p + 1] = 255;
            rgba[p + 2] = 255;
            rgba[p + 3] = 255;
        }
    }
    Atlas { cell: cell as u32, w: stride as u32, h: cell as u32, rgba, index, box_index }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn atlas_lays_out_one_row_with_box_slot() {
        let a = build(8, &['A', 'B', '\u{3042}'], &["cascadia mono", "consolas", "ms gothic"]);
        assert_eq!(a.w, 8 * 4);
        assert_eq!(a.h, 8);
        assert_eq!(a.rgba.len(), 8 * 4 * 8 * 4);
        assert_eq!(a.box_index, 3);
        let slot = a.index[&('A' as u32)];
        assert_ne!(slot, a.box_index);
        let mut ink = 0;
        for p in 0..64 {
            if a.rgba[p * 4 + 3] > 0 {
                ink += 1;
            }
        }
        assert!(ink > 0);
    }

    #[test]
    fn missing_char_gets_the_box() {
        // Kontrollzeichen kennt keine Schriftdatei -> Kasten.
        let missing = '\u{1}';
        let a = build(8, &['A', missing], &["consolas"]);
        let b = a.index[&(missing as u32)];
        assert_eq!(b, a.box_index);
        let stride = 8 * 3;
        let s = b as usize * 8;
        let mut border = 0;
        for k in 0..8 {
            for (x, y) in [(s + k, 0), (s + k, 7), (s, k), (s + 7, k)] {
                if a.rgba[(y * stride + x) * 4 + 3] > 0 {
                    border += 1;
                }
            }
        }
        assert!(border > 0);
    }
}